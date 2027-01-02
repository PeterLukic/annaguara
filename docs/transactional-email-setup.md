# Transactional email setup

Phase F1 queues a customer and an administrator notice with every new persistent booking and lets a protected worker capture them in QA. QA and local environments never contact an email provider.

**Status.** F1 is committed on `qa` as `a730765` (2 January 2027). F1.1 corrects the findings of its independent review. It is implemented and verified locally, uncommitted on top of `a730765`.

| Migration | Created | Applied to hosted QA | Hosted acceptance |
|---|---|---|---|
| `20270101000100` (E3.3) | Yes, committed | Unverified | Pending |
| `20270102000100` (F1) | Yes, committed | No evidence | Pending |
| `20270102000200` (F1.1) | Yes, uncommitted | No | Pending |

[F1.1 evidence](./qa-test-results.md#f11-corrections-and-verification) · [F1 evidence](./qa-test-results.md#f1-local-engineering-verification) · [Roadmap](./production-roadmap.md#f-add-reliable-transactional-email)

## How it works

1. A booking inserts one `reservation_status_history` row. A trigger adds two `email_notifications` rows in the same transaction, so a booking and its notices commit or roll back together. Retrying a booking adds nothing.
2. The booking action starts the worker after its response. This start is best-effort. Anything it misses stays queued for the next booking or a call to `POST /api/notifications/dispatch`.
3. The worker leases one row at a time for two minutes, stores the exact message, delivers it and records the outcome. Before each send the database checks the lease, the expiry and the retry window again under the row lock.

Bookings need only the migrations. Their configuration is checked separately from email. With missing or invalid email settings, a missing login, secret or environment name, or with dispatch paused, bookings still succeed and their rows wait or expire.

| State | Meaning |
|---|---|
| `queued`, `processing` | Waiting for its next attempt, or leased |
| `captured` | Rendered and stored outside production. Final |
| `accepted` | Production only. The provider returned a valid message ID. This does not prove delivery. F3 adds delivery events |
| `failed` | Refused, or ten attempts without a possible acceptance |
| `uncertain` | Production only. The provider may have accepted it. Check the provider before any replay |
| `cancelled` | Expired unsent, after three days or at the appointment start, whichever is earlier, or the provider asked for a longer wait than that allows |

**Retries.** Waits grow from one minute to six hours, or follow the provider's `Retry-After` (seconds or HTTP date) when longer. That delay is never shortened. If it passes the deadline, the notice ends as `cancelled`, or as `uncertain` when an earlier attempt may have been accepted.

A timeout, a server error or a success response without a valid message ID may hide an acceptance. Such retries repeat the stored message under the same idempotency key. They stop 23 hours after the first unknown attempt because [Resend keeps keys for 24 hours](https://resend.com/docs/dashboard/emails/idempotency-keys). Retries never move either deadline.

**Refused credentials or sender.** Dispatch pauses and `paused_code` names the reason. If no attempt of that notice can have been accepted, its message is discarded and `recovery_history` records the code, attempt and time. After the operator corrects the configuration and resumes, the worker composes the message again with a new key (`notification-<id>-<version>`). A notice with an unknown earlier attempt keeps its message and key. If that message names a sender that is no longer configured, its refusal affects only that notice and the queue continues.

**Leases and duplicates.** A lease stops a late worker from obtaining send authorization or recording a result in the database. It cannot recall an HTTP request. A worker that was authorized and then stalled may still contact the provider after its lease ends, while a second worker retries. Both requests carry the same message and key, so the provider's idempotency prevents a second email within its 24 hours. A lease alone does not guarantee exactly-once delivery.

**Environment isolation.** These layers are independent:

- Each row keeps the environment of its database when it was created. Neither that value nor a named database environment can be changed, including by the operator.
- A worker whose `APP_ENV` differs from the database is refused before it reads a row.
- Outside production the database accepts only `.invalid` addresses and refuses the `accepted` state. Production refuses `.invalid` addresses and the `captured` state.
- Only `APP_ENV=production` on Vercel Production from `main` yields a live transport. That transport also refuses captured addresses.
- Rows created before an environment is named are never sent.

## 1. Apply the migrations in QA

Requires authorization. Work only in **annaguara-qa**.

1. Run the [E3.3 check](./supabase-reservations-setup.md#e33-payment-management) and continue only when it returns `installed`. The F1 migration stops without changes when the E3.3 staff function is missing.
2. Run [20270102000100_email_outbox.sql](../supabase/migrations/20270102000100_email_outbox.sql) once, in full, in the SQL Editor. Existing bookings receive no notices. Then run [20270102000200_email_outbox_corrections.sql](../supabase/migrations/20270102000200_email_outbox_corrections.sql) once, in full. It keeps existing rows, messages and grants.
3. Check the result. Expect `F1 and F1.1 installed`. `mailer_access` is empty until section 2 and then true. If only `mailer_access` is false, repeat the grants in section 2. Do not run a migration again.

   ```sql
   with found as (
     select to_regprocedure('annaguara_notifications.claim(text)') as claim,
       to_regprocedure('annaguara_notifications.sweep(text)') as sweep,
       to_regprocedure('annaguara_notifications.begin_send(uuid,uuid,jsonb)') as begin_send,
       to_regprocedure('annaguara_notifications.finish(uuid,uuid,text,text,text,integer)') as finish,
       exists(select 1 from pg_trigger where tgrelid=to_regclass('public.reservation_status_history')
              and tgname='reservation_event_notifications' and tgenabled <> 'D') as booking_trigger,
       (select count(*) from pg_attribute where attrelid=to_regclass('public.email_notifications')
        and attname in ('payload_version','recovery_history') and not attisdropped) as f11_columns
   )
   select case
       when to_regnamespace('annaguara_notifications') is null and to_regclass('public.email_notifications') is null then 'F1 missing'
       when claim is null or sweep is null or begin_send is null or finish is null or not booking_trigger then 'F1 incomplete'
       when f11_columns=0 then 'F1.1 missing'
       when f11_columns<2 then 'F1.1 incomplete'
       else 'F1 and F1.1 installed' end as result,
     has_function_privilege(to_regrole('annaguara_mailer'),claim,'execute')
       and has_function_privilege(to_regrole('annaguara_mailer'),sweep,'execute')
       and has_function_privilege(to_regrole('annaguara_mailer'),begin_send,'execute')
       and has_function_privilege(to_regrole('annaguara_mailer'),finish,'execute') as mailer_access
   from found;
   ```

4. Record both versions, project reference, date and result in [project status](./project-status.md). Keep `annaguara_notifications` out of the Data API exposed schemas.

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

Changing these values requires authorization. Redeploy the F1.1 build afterwards. It requires both migrations. The older F1 build must not run against the corrected schema.

| Variable | QA value |
|---|---|
| `NOTIFICATIONS_DATABASE_URL` (new, sensitive) | `postgresql://annaguara_mailer.<PROJECT_REF>:<ENCODED_PASSWORD>@<POOLER_HOST>:6543/postgres` |
| `CRON_SECRET` (new, sensitive) | A random value of at least 32 characters, used only for QA |
| `EMAIL_MODE` | Keep `capture` |
| `RESEND_API_KEY`, `EMAIL_FROM`, `ADMIN_EMAIL` | Keep unset. QA is capture-only and never needs them |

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

`dispatch_enabled` is the operational pause. It stops every new claim and send authorization, whichever way the worker starts. A request already authorized may still complete. Pausing keeps bookings and the queue. Queued rows still expire.

```sql
update public.notification_settings set dispatch_enabled=false, paused_code='operator' where singleton;
```

Removing `CRON_SECRET` does not pause dispatch. It only closes the HTTP route, while the trusted callback after each booking calls the worker directly.

After correcting a refused sender or credential, check `paused_code` and resume:

```sql
update public.notification_settings set dispatch_enabled=true, paused_code=null where singleton;
```

To stop the worker entirely, also revoke the four function grants. To stop creating notices, disable the trigger with `alter table public.reservation_status_history disable trigger reservation_event_notifications`. Bookings made while it is disabled never get a notice. Application builds from before F1 work with both migrations. To run the older F1 build, pause dispatch first. Before any QA fixture reset, delete the outbox rows that refer to the reservations being removed.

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
