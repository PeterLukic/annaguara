# Transactional email setup

Phase F1 queues a customer and an administrator notice with every new persistent booking and lets a protected worker capture them in QA. QA and local environments never contact an email provider.

**Status, 2 January 2027.** Implemented and verified locally on `qa`, uncommitted on top of `2daa059`. Hosted application of the F1 migration: not done. Hosted application of its prerequisite `20270101000100`: unverified. [Test evidence](./qa-test-results.md#f1-local-engineering-verification) · [Roadmap](./production-roadmap.md#f-add-reliable-transactional-email)

## How it works

1. A booking inserts one `reservation_status_history` row. A trigger adds two `email_notifications` rows in the same transaction, so a booking and its notices commit or roll back together. Retrying a booking adds nothing.
2. The booking action starts the worker after its response. This start is best-effort. Anything it misses stays queued for the next booking or a call to `POST /api/notifications/dispatch`.
3. The worker leases one row at a time for two minutes, stores the exact message, delivers it and records the outcome. A worker whose lease was taken over can neither send nor record a result.

Bookings need only the migration. With a missing login, secret or environment name, or with dispatch paused, bookings still succeed and their rows wait or expire.

| State | Meaning |
|---|---|
| `queued`, `processing` | Waiting for its next attempt, or leased |
| `captured` | Rendered and stored outside production. Final |
| `accepted` | Production only. The provider took the message, which does not prove delivery. F3 adds delivery events |
| `failed` | Refused, or ten attempts without a possible acceptance |
| `uncertain` | Production only. The provider may have accepted it. Check the provider before any replay |
| `cancelled` | Expired unsent, after three days or at the appointment start, whichever is earlier |

**Retries.** Waits grow from one minute to six hours, or follow the provider's `Retry-After` when longer. A timeout or server error may hide an acceptance, so retries reuse the stored message and idempotency key. They stop 23 hours after the first unknown attempt because [Resend keeps keys for 24 hours](https://resend.com/docs/dashboard/emails/idempotency-keys). Refused credentials or a refused sender pause dispatch and set `paused_code`.

**Environment isolation.** These layers are independent:

- Each row keeps the environment of its database when it was created. Neither that value nor a named database environment can be changed, including by the operator.
- A worker whose `APP_ENV` differs from the database is refused before it reads a row.
- Outside production the database accepts only `.invalid` addresses and refuses the `accepted` state. Production refuses `.invalid` addresses and the `captured` state.
- Only `APP_ENV=production` on Vercel Production from `main` yields a live transport. That transport also refuses captured addresses.
- Rows created before an environment is named are never sent.

## 1. Apply the migration in QA

Requires authorization. Work only in **annaguara-qa**.

1. Run the [E3.3 verification query](./supabase-reservations-setup.md#e33-payment-management). If any column is false, apply `20270101000100_payment_management.sql` first. The F1 migration stops without changes when E3.3 is missing.
2. Run [20270102000100_email_outbox.sql](../supabase/migrations/20270102000100_email_outbox.sql) once, in full, in the SQL Editor. Existing bookings receive no notices.
3. Record the version, project reference, date and result in [project status](./project-status.md). Keep `annaguara_notifications` out of the Data API exposed schemas.

## 2. Create the mailer login

Run as the QA database operator:

```sql
begin;
create role annaguara_mailer login noinherit nosuperuser nocreatedb nocreaterole noreplication nobypassrls;
grant connect on database postgres to annaguara_mailer;
grant usage on schema annaguara_notifications to annaguara_mailer;
grant execute on function annaguara_notifications.sweep(text), annaguara_notifications.claim(text),
  annaguara_notifications.begin_send(uuid,uuid,jsonb),
  annaguara_notifications.finish(uuid,uuid,text,text,text,integer) to annaguara_mailer;
commit;
```

Set a new random password with `\password annaguara_mailer` in an interactive `psql` session, as for the [booking logins](./supabase-public-booking-setup.md#1-provision-the-qa-logins). Then check the privileges. Expect `true, true, false, false, false`.

```sql
select has_schema_privilege('annaguara_mailer','annaguara_notifications','usage') as schema_usage,
  has_function_privilege('annaguara_mailer','annaguara_notifications.claim(text)','execute') as worker,
  has_table_privilege('annaguara_mailer','public.email_notifications','select') as reads_outbox,
  has_table_privilege('annaguara_mailer','public.reservations','select') as reads_reservations,
  has_function_privilege('authenticated','annaguara_notifications.claim(text)','execute') as browser_worker;
```

## 3. Name the environment

The name is permanent, so check the project first. Dispatch can stay off until the variables below are deployed.

```sql
update public.notification_settings set environment='qa' where singleton;
update public.notification_settings set dispatch_enabled=true, paused_code=null where singleton;
select environment, dispatch_enabled, staff_locale, message_retention, status_retention from public.notification_settings;
```

## 4. Configure Vercel Preview, branch `qa`

Changing these values requires authorization. Redeploy the F1 build afterwards.

| Variable | QA value |
|---|---|
| `NOTIFICATIONS_DATABASE_URL` (new, sensitive) | `postgresql://annaguara_mailer.<PROJECT_REF>:<ENCODED_PASSWORD>@<POOLER_HOST>:6543/postgres` |
| `CRON_SECRET` (new, sensitive) | A random value of at least 32 characters, used only for QA |
| `EMAIL_MODE` | Keep `capture` |
| `RESEND_API_KEY`, `EMAIL_FROM`, `ADMIN_EMAIL` | Keep unset |

Use the same pooler host, port and URL rules as `BOOKING_DATABASE_URL`. F1 adds no mode switch. Notices follow `RESERVATIONS_DATA_MODE=supabase`.

## 5. Verify with a fictional booking

1. Book a future QA appointment with fictional details. Then run this query as the operator. Expect two `captured` rows, the customer row in the booking language and the staff row in Slovenian. All three addresses are the capture sink.

   ```sql
   select n.audience, n.locale, n.state, n.attempts, n.error_code, n.message->'to' as sent_to,
          n.message->>'subject' as subject, n.message->>'text' as body
   from public.email_notifications n join public.reservations r on r.id=n.reservation_id
   where r.reference='<AG-REFERENCE>' order by n.audience;
   ```

2. Call the worker directly. Expect `{"status":"ok","states":{}}` when nothing is due. A Preview with Deployment Protection also needs its [automation bypass header](https://vercel.com/docs/deployment-protection/methods-to-bypass-deployment-protection/protection-bypass-automation).

   ```bash
   curl -X POST -H "Authorization: Bearer $CRON_SECRET" https://annaguara-git-qa-kjc8.vercel.app/api/notifications/dispatch
   ```

| Response | Meaning |
|---|---|
| 200 `ok` or `paused` | Worker ran, or `dispatch_enabled` is false |
| 401 `unauthorized` | Wrong bearer value |
| 503 `disabled` | Reservations run in demo mode |
| 503 `unavailable` | Secret missing or short, or a configuration or database error. Search the logs for `notification.dispatch.failed`. Code `42501` means a missing grant or a different database environment |

## Pause and roll back

Pausing keeps bookings and the queue. Queued rows still expire.

```sql
update public.notification_settings set dispatch_enabled=false, paused_code='operator' where singleton;
```

To stop the worker entirely, also revoke the four function grants. To stop creating notices, disable the trigger with `alter table public.reservation_status_history disable trigger reservation_event_notifications`. Bookings made while it is disabled never get a notice. An earlier application build works with the F1 schema. Before any QA fixture reset, delete the outbox rows that refer to the reservations being removed.

## Personal data and retention

- A queued row refers to the reservation and copies no contact details. The stored message is the only copy. It is cleared on acceptance or cancellation.
- Captured, failed and uncertain messages are kept for 7 days and outcomes for 90 days. **These are provisional QA values. Production retention requires separate owner approval.**
- The worker applies retention on each run. Until F3 adds a schedule, cleanup waits for the next booking or manual call.
- Active staff can read outcomes through RLS. Message content, lease tokens and provider IDs are not granted to any application role.
- Customer emails omit the name the visitor typed, so nobody can use the studio's sender to deliver their own text to another person. Staff notices include the name and leave the email and telephone in the administration.

**Contact form decision.** Contact messages may contain health details, so they are sent immediately and never stored. The live path logs a random contact ID, the outcome and the provider message ID. It adds the same ID as a provider tag, so F3 can match delivery events without the content. A visitor whose message was refused sees an error and can try again. There is no automatic retry. This replaces the earlier roadmap plan for durable contact delivery.

## Extension points and open decisions

**F2** adds confirmed, rejected, cancelled, payment received and refunded notices. Each kind needs the `email_notifications_kind` constraint, the enqueue trigger and a template in `lib/email/templates/`. Payment events also need a payment source column, which relaxes `email_notifications_source`. F2 also adds branded HTML and a limit on emails per recipient.

**F3** adds the scheduler, signed delivery webhooks, a staff view with retry, and alerts for failed, uncertain and overdue rows. `provider_message_id` and the `notification_id` tag link events to rows.

Owner decisions still open: sender, reply-to address, public email addresses, verified production domain, production retention and the scheduler. Live customer email also waits for the recipient limit, corrected privacy copy and hosted acceptance.
