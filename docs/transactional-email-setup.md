# Transactional email setup

Phase F1 queues a customer and an administrator notice with every new persistent booking and lets a protected worker capture them in QA. QA and local environments never contact an email provider.

**Status.** The F1.2 implementation is on `qa` at `e8bb807`, following F1 at `a730765` and F1.1 at `578b25f`. Local verification is complete. F1.2 uses the existing migrations and introduces the restricted login `annaguara_mailer_v2`. Hosted migration application, configuration and acceptance await verification.

| Migration | Created | Applied to hosted QA | Hosted acceptance |
|---|---|---|---|
| `20270101000100` (E3.3) | Yes, committed | Unverified | Pending |
| `20270102000100` (F1) | Yes, committed | Unverified, no evidence | Pending |
| `20270102000200` (F1.1) | Yes, committed | Unverified, no evidence | Pending |

[F1.2 evidence](./qa-test-results.md#f12-corrections-and-verification) · [F1.1 evidence](./qa-test-results.md#f11-corrections-and-verification) · [Roadmap](./production-roadmap.md#f-add-reliable-transactional-email)

## How it works

1. A booking inserts one `reservation_status_history` row. A trigger adds two `email_notifications` rows in the same transaction, so a booking and its notices commit or roll back together. Retrying a booking adds nothing.
2. The booking action starts the worker after its response. This start is best-effort. Anything it misses stays queued for the next booking or a call to `POST /api/notifications/dispatch`.
3. The worker leases one row at a time for two minutes, stores the exact message, delivers it and records the outcome. Before each send the database checks the lease, the expiry and the retry window again under the row lock.

Booking configuration is checked separately from email. Once F1 is installed, bookings enqueue notices even when the mailer is unavailable or dispatch is paused. The database environment must be named before booking for those notices to be eligible for dispatch. `CRON_SECRET` protects the HTTP route. The trusted post-booking callback can start a configured worker without it.

| State | Meaning |
|---|---|
| `queued`, `processing` | Waiting for its next attempt, or leased |
| `captured` | Rendered and stored outside production. Final |
| `accepted` | Production only. The provider returned a valid message ID. This does not prove delivery. F3 adds delivery events |
| `failed` | Refused, or ten attempts without a possible acceptance |
| `uncertain` | Production only. The provider may have accepted it. Check the provider before any replay |
| `cancelled` | Expired unsent, after three days or at the appointment start, whichever is earlier, or the provider asked for a longer wait than that allows |

**Retries.** Waits grow from one minute to six hours, or follow the provider's `Retry-After` (seconds or HTTP date) when longer. That delay is never shortened. If it passes the deadline, the notice ends as `cancelled`, or as `uncertain` when an earlier attempt may have been accepted. A malformed value, including an unknown weekday name, is ignored.

A timeout, a server error or a success response without a valid message ID may hide an acceptance. Such retries repeat the stored message under the same idempotency key. They stop 23 hours after the first unknown attempt because [Resend keeps keys for 24 hours](https://resend.com/docs/dashboard/emails/idempotency-keys). Retries never move either deadline.

**Refused credentials or sender.** A refused API key or the currently configured sender pauses dispatch and `paused_code` names the reason. The attempt is not counted.

- If no attempt of that notice can have been accepted, its message is discarded and `recovery_history` records the code, attempt and time. After the operator corrects the configuration and resumes, the worker composes the message again with a new key (`notification-<id>-<version>`).
- A notice with an unknown earlier attempt keeps its message, key and original 23-hour limit, however often dispatch pauses.
- A stored message can name a sender that is no longer configured. Only an explicit refusal of that sender is limited to the one notice while the queue continues: `invalid_from_address`, or a 403 stating that the sender's own domain is not verified (recorded as `sender_domain_unverified`). Every other 401 or 403 pauses dispatch. [Resend errors](https://resend.com/docs/api-reference/errors)

**Leases and provider idempotency** have separate jobs.

- The database lease decides which worker owns a notice. An expired lease never authorizes a send. Its token can still record the result of a request that was already sent, until another worker reclaims the notice or the cleanup ends it. From then on the old token is rejected.
- A lease cannot recall an HTTP request. A worker that was authorized and then stalled may still contact the provider while a second worker retries. Both requests carry the same message and key, so the provider's idempotency prevents a second email within its 24 hours. A lease alone does not guarantee exactly-once delivery.

**Environment isolation.** These layers are independent:

- Each row keeps the environment of its database when it was created. Neither that value nor a named database environment can be changed, including by the operator.
- A worker whose `APP_ENV` differs from the database is refused before it reads a row.
- Outside production the database accepts only `.invalid` addresses and refuses the `accepted` state. Production refuses `.invalid` addresses and the `captured` state.
- Only `APP_ENV=production` on Vercel Production from `main` yields a live transport. That transport also refuses captured addresses.
- Rows created before an environment is named are never sent.

## Roll out in QA

The hosted rollout requires separate authorization. Work only in **annaguara-qa**. Keep dispatch off from step 2 until step 9. Bookings remain available throughout. Bookings made before F1 have no notices. After the database is named in step 5, queued notices remain eligible until the earlier of the appointment start and three days after creation.

Start with the read-only [installation check](../supabase/qa/check_email_outbox.sql). `F1 missing` means a fresh installation. Any other result means an existing F1 installation.

| Step | Fresh installation | Existing F1 installation |
|---|---|---|
| 1. Check E3.3 | Yes | Yes |
| 2. Pause dispatch | Already off. F1 installs it that way | Yes |
| 3. Drain workers and close the old login | No worker exists | Yes |
| 4. Apply missing migrations | F1, then F1.1 | Only F1.1, if missing |
| 5. Name the environment | Yes | Only if still `unset` |
| 6. Create the mailer login | Yes | Yes. The new name is required |
| 7. Configure and deploy F1.2 | Yes | Yes |
| 8. Verify while paused | Yes | Yes |
| 9. Resume | Yes | Yes |

### Why older deployments cannot reach the queue

Every earlier build stays reachable at its direct deployment URL and [keeps the variables it was deployed with](https://vercel.com/docs/environment-variables). A booking made there also starts that build's worker after the response. Changing a Vercel variable, rotating `CRON_SECRET` or moving the branch URL does not stop it. The F1 worker must not run on the F1.1 schema, and the F1.1 worker has the defects corrected in F1.2. The fence is therefore in the database:

- F1.2 uses a new login, `annaguara_mailer_v2`. Earlier builds only accept the name `annaguara_mailer`.
- Step 3 removes every right of `annaguara_mailer`. PostgreSQL checks rights on each call, so this also stops connections that are already open. It does not depend on when the pooler notices a password change.
- An older build that is redeployed receives the new variable, rejects the login name and sends nothing.

On an older deployment bookings still succeed and queue their notices. Its worker ends with `unavailable`, and the F1.2 worker processes the notices later. Use another new login name for any later release that must exclude its predecessors.

### 1. Check E3.3

Run the [E3.3 check](./supabase-reservations-setup.md#e33-payment-management). If it returns `migration missing`, apply that migration first. Continue only with `installed`.

### 2. Pause dispatch

```sql
update public.notification_settings set dispatch_enabled=false, paused_code='deployment' where singleton;
```

This stops new claims and send authorizations in every build. Nobody may resume before step 9. Record the queue for the comparison in step 8:

```sql
select state, count(*) from public.email_notifications group by state order by state;
```

### 3. Drain workers and close the old login

A worker authorized before the pause may still be sending and must be able to record its result. Wait at least two minutes after step 2, then repeat this query until it returns 0:

```sql
select count(*) from public.email_notifications where state='processing' and lease_until > clock_timestamp();
```

Rows that stay `processing` with an expired lease are reclaimed after step 9. Then check whether the old login exists with `select to_regrole('annaguara_mailer')`. If it does, close it permanently:

```sql
begin;
revoke usage on schema annaguara_notifications from annaguara_mailer;
revoke execute on all functions in schema annaguara_notifications from annaguara_mailer;
alter role annaguara_mailer nologin;
commit;
```

### 4. Apply the missing migrations

Run each file once, in full, in the SQL Editor, and only if the installation check reports it missing.

| Order | Migration | Apply when |
|---|---|---|
| 1 | [20270102000100_email_outbox.sql](../supabase/migrations/20270102000100_email_outbox.sql) | `F1 missing` |
| 2 | [20270102000200_email_outbox_corrections.sql](../supabase/migrations/20270102000200_email_outbox_corrections.sql) | `F1.1 missing` |

Each stops without changes when its predecessor is missing. Existing bookings receive no notices. F1.1 keeps existing rows, messages and grants. F1.2 has no migration. Keep `annaguara_notifications` out of the Data API exposed schemas.

### 5. Name the environment

The name is permanent, so check the project first. Notices created before this step are never sent. This does not enable dispatch.

```sql
update public.notification_settings set environment='qa' where singleton;
```

### 6. Create the mailer login

Run as the QA database operator:

```sql
begin;
create role annaguara_mailer_v2 login noinherit nosuperuser nocreatedb nocreaterole noreplication nobypassrls;
grant connect on database postgres to annaguara_mailer_v2;
grant usage on schema annaguara_notifications to annaguara_mailer_v2;
grant execute on function annaguara_notifications.sweep(text), annaguara_notifications.claim(text),
  annaguara_notifications.begin_send(uuid,uuid,jsonb),
  annaguara_notifications.finish(uuid,uuid,text,text,text,integer) to annaguara_mailer_v2;
commit;
```

Set a new random password with `\password annaguara_mailer_v2` in an interactive `psql` session, as for the [booking logins](./supabase-public-booking-setup.md#1-provision-the-qa-logins). Then run the [installation check](../supabase/qa/check_email_outbox.sql) again and continue only with `installed` and `qa, dispatch paused` in `settings`.

### 7. Configure Vercel Preview, branch `qa`, and deploy F1.2

| Variable | QA value |
|---|---|
| `NOTIFICATIONS_DATABASE_URL` (sensitive) | `postgresql://annaguara_mailer_v2.<PROJECT_REF>:<ENCODED_PASSWORD>@<POOLER_HOST>:6543/postgres` |
| `CRON_SECRET` (sensitive) | A random value of at least 32 characters, used only for QA |
| `EMAIL_MODE` | Keep `capture` |
| `RESEND_API_KEY`, `EMAIL_FROM`, `ADMIN_EMAIL` | Keep unset. QA is capture-only and never needs them |

Use the same pooler host, port and URL rules as `BOOKING_DATABASE_URL`. Notices follow `RESERVATIONS_DATA_MODE=supabase`. Set the variables first, then deploy the F1.2 commit. If a push already deployed it, redeploy it so that it receives the variables. Confirm in Vercel that the branch URL serves the F1.2 commit.

### 8. Verify while dispatch is paused

Resume only when all five checks pass. A Preview with Deployment Protection also needs its [automation bypass header](https://vercel.com/docs/deployment-protection/methods-to-bypass-deployment-protection/protection-bypass-automation).

1. The [E3.3 check](./supabase-reservations-setup.md#e33-payment-management) and the [installation check](../supabase/qa/check_email_outbox.sql) both return `installed`.
2. The new worker connects but is paused. Expect `{"status":"paused","states":{}}`. This proves its password, rights and environment name.

   ```bash
   curl -X POST -H "Authorization: Bearer $CRON_SECRET" https://annaguara-git-qa-kjc8.vercel.app/api/notifications/dispatch
   ```

3. Call the same path on the direct URL of the newest older deployment, with the secret that deployment was given. Expect 503 `unavailable`, or 404 from a build before F1. **A 200 means that it still reaches the queue. Do not resume.** Repeat step 3.
4. Book a future appointment with fictional details on the branch URL. Expect exactly two `queued` rows in environment `qa`:

   ```sql
   select n.environment, n.audience, n.locale, n.state, n.attempts, n.error_code, n.message->'to' as sent_to,
          n.message->>'subject' as subject, n.message->>'text' as body
   from public.email_notifications n join public.reservations r on r.id=n.reservation_id
   where r.reference='<AG-REFERENCE>' order by n.audience;
   ```

5. On an existing installation, repeat the count from step 2. Except for notices created since then, the total is unchanged. Only expired notices may have become `cancelled`.

### 9. Resume and confirm

```sql
update public.notification_settings set dispatch_enabled=true, paused_code=null where singleton;
```

Call the worker as in step 8. Expect `ok`. The two notices are now `captured`, the customer row in the booking language and the staff row in Slovenian. All addresses are the capture sink. Then make a second fictional booking without calling the worker. Two more `captured` rows prove that the callback after a booking works.

Record the migration versions, project reference, deployed commit, date and results in [project status](./project-status.md).

## Installation check results

The [check](../supabase/qa/check_email_outbox.sql) compares objects, complete trigger definitions, trigger state and rights. It reports the first problem in this order. The other columns name the objects concerned.

| Result | Kind | Action |
|---|---|---|
| `F1 missing`, `F1.1 missing` | Missing migration | Apply it as in step 4 |
| `F1 incomplete`, `F1.1 incomplete` | Incomplete installation | Stop. Compare the `missing` objects with the migration. Do not run it again |
| `trigger inactive` | Incomplete installation | The trigger exists but does not fire for ordinary writes. `D` is disabled and `R` fires only on a replica. Find out who changed it, then run `alter table <table> enable trigger <name>` |
| `outbox not writable` | Permissions | The owner of the trigger function cannot write notices. Bookings may fail. Stop and compare owners and table rights with the migration |
| `environment not named` | Configuration | Step 5 |
| `unexpected access` | Permissions | Review and revoke the listed rights. For `annaguara_mailer` run the statements in step 3 |
| `mailer login missing`, `mailer access missing` | Permissions | Create the login or repeat the grants in step 6 |
| `installed` | Ready | Do not run a migration again |

It reads the catalog and one settings row. It cannot prove that Vercel uses the right password, or that a booking creates notices. Step 8 does that.

| Worker response | Meaning |
|---|---|
| 200 `ok` or `paused` | Worker ran, or `dispatch_enabled` is false |
| 401 `unauthorized` | Wrong bearer value |
| 503 `disabled` | Reservations run in demo mode |
| 503 `unavailable` | Secret missing or short, or a configuration or database error. Search the logs for `notification.dispatch.failed`. Category `configuration` includes a login name that the build does not accept. Code `42501` means a missing grant or a different database environment |

## Pause and roll back

`dispatch_enabled` is the operational pause. It stops every new claim and send authorization, whichever way the worker starts. A request already authorized may still complete. Pausing keeps bookings and the queue.

```sql
update public.notification_settings set dispatch_enabled=false, paused_code='operator' where singleton;
```

Removing `CRON_SECRET` does not pause dispatch. It only closes the HTTP route, while the trusted callback after each booking calls the worker directly.

After correcting a refused sender or credential, check `paused_code` and resume with the statement in step 9.

**Roll back the application.**

1. Pause dispatch and wait for the query in step 3 to return 0.
2. Deploy the earlier commit. Leave both migrations, every queued row and `annaguara_mailer_v2` in place. The schema is additive, and bookings from builds before and after F1 work with it.
3. Keep dispatch paused. Never give `annaguara_mailer` its rights back. No earlier build can process the queue, so its notices wait.
4. To roll forward, deploy F1.2 or later and repeat steps 8 and 9.

Notices keep their original deadline during a rollback. Those that pass it, after three days or at the appointment start, are cancelled by the next worker run and must be handled manually. A build before E3.3 also cannot perform staff transitions.

To stop creating notices, disable the trigger with `alter table public.reservation_status_history disable trigger reservation_event_notifications`. Bookings made meanwhile never get a notice and the check reports `trigger inactive`. Before any QA fixture reset, delete the outbox rows that refer to the reservations being removed.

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
