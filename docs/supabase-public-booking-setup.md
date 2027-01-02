# Phase E2 · Public booking in QA

E1 is already installed in **annaguara-qa**, with four verified fictional reservations. E2 uses the existing E1 commands. The public booking mode defaults to `demo`. E3.1 connects staff reservation and payment screens to the same ledger in persistent mode. The read-only queries below remain available to verify QA intake independently.

## 1. Provision the QA logins

Open a trusted operator session in **annaguara-qa**. Confirm the project reference in the dashboard and the presence of both wrappers from [the E1 migration](../supabase/migrations/20261230000300_reservation_commands.sql). Keep `annaguara_booking` outside the Data API exposed schemas. Start with new role names. If a role already exists, inspect its memberships, ownership and effective privileges before reusing it.

```sql
begin;
create role annaguara_booking_guest login noinherit nosuperuser nocreatedb nocreaterole noreplication nobypassrls;
create role annaguara_qa_card login noinherit nosuperuser nocreatedb nocreaterole noreplication nobypassrls;
grant connect on database postgres to annaguara_booking_guest, annaguara_qa_card;
grant usage on schema annaguara_booking to annaguara_booking_guest, annaguara_qa_card;
grant execute on function annaguara_booking.create_guest_reservation(uuid,jsonb) to annaguara_booking_guest;
grant execute on function annaguara_booking.create_qa_card_reservation(uuid,jsonb) to annaguara_qa_card;
commit;
```

Connect as the QA database operator with interactive `psql` using the project's direct connection or session pooler. Verify the destination with `\conninfo`. Use these psql commands to set two **different**, randomly generated passwords at the hidden prompts. Save them in your secret manager.

```text
\password annaguara_booking_guest
\password annaguara_qa_card
```

The two runtime accounts need no table grants, staff membership, schema creation, internal helper access or administrative credentials. Review the effective privileges before enabling traffic.

```sql
select role_name,
  has_schema_privilege(role_name, 'annaguara_booking', 'USAGE') as schema_usage,
  has_function_privilege(role_name, 'annaguara_booking.create_guest_reservation(uuid,jsonb)', 'EXECUTE') as guest,
  has_function_privilege(role_name, 'annaguara_booking.create_qa_card_reservation(uuid,jsonb)', 'EXECUTE') as qa_card,
  has_function_privilege(role_name, 'annaguara_booking.book(uuid,jsonb,boolean)', 'EXECUTE') as internal,
  has_table_privilege(role_name, 'public.reservations', 'SELECT') as read_guests,
  has_table_privilege(role_name, 'public.payments', 'INSERT') as insert_payment
from (values ('annaguara_booking_guest'), ('annaguara_qa_card'), ('anon'), ('authenticated')) r(role_name);
```

Expect schema usage and exactly the matching wrapper for each booking login. Both booking logins must show false for the internal helper and both table privileges. Both browser roles must show false for both wrappers. The authenticated role has separate staff RLS policies.

## 2. Configure Vercel Preview for branch `qa`

In Supabase **Connect → Transaction pooler**, copy the shared pooler host and project reference. Use the displayed host verbatim. Each server-only URL uses port 6543, database `postgres`, the matching custom login and a percent-encoded password. Leave off query parameters. The driver uses verified TLS, one connection per principal per warm instance, disabled prepared statements and a pipeline depth of one. [Supabase connection guide](https://supabase.com/docs/guides/database/connecting-to-postgres)

In Vercel Project Settings → Environment Variables, select **Preview** and branch **qa** for these values. Store the database URLs as sensitive values.

| Variable | QA value |
|---|---|
| `APP_ENV` | `qa` |
| `DATA_MODE` | `demo` |
| `SERVICES_DATA_MODE`, `APPOINTMENTS_DATA_MODE`, `RESERVATIONS_DATA_MODE` | `supabase` for each |
| `EMAIL_MODE` | Keep the existing isolated `capture` or configured `test-sink` |
| `NOTIFICATIONS_DATABASE_URL`, `CRON_SECRET` | Phase F1 only. Bookings do not require them, nor any email setting. Set them in the order of the [email rollout](./transactional-email-setup.md#roll-out-in-qa) |
| `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Existing URL and publishable key for annaguara-qa |
| `BOOKING_DATABASE_URL` | `postgresql://annaguara_booking_guest.<PROJECT_REF>:<ENCODED_GUEST_PASSWORD>@<POOLER_HOST>:6543/postgres` |
| `QA_CARD_DATABASE_URL` | `postgresql://annaguara_qa_card.<PROJECT_REF>:<ENCODED_SIMULATOR_PASSWORD>@<POOLER_HOST>:6543/postgres` |

Keep the simulator role, grants and URL exclusive to QA. Omitting its URL hides card payment. Card also requires the database card switch and Vercel's system variables identifying the `qa` branch Preview. An unexpected simulator secret on another deployment closes persistent intake. On-site and free bookings use the guest login. Local demo booking requires neither URL.

Redeploy the **qa Preview** with these settings. Confirm both languages at `/en/booking` and `/sl/booking` display the shared QA reservation notice. Settings and public availability are read through the publishable Data API client. A failed configuration or settings read blocks intake.

## 3. Verify with fictional QA bookings

1. Run the first two queries below to inspect settings and record starting availability. Use dedicated future QA appointments. Select a priced group appointment, choose two participants and pay at the appointment. Record its returned `AG-` reference. Expect pending, unpaid, and two fewer places in a fresh browser.
2. On another priced appointment, select simulated card. Expect confirmed and paid with the QA simulator provider. On a free appointment, expect a pending reservation, a skipped payment step and zero payment rows. Compare the receipt to the query results for each reference.
3. Review the last seat in two independent browsers. Confirm both. Exactly one distinct intent should succeed and the full slot should disappear. Change an empty slot's time or a service price after review. Confirmation must request a new review. A changed policy version or disabled method must also block the old quote.
4. To rehearse an interrupted response, retry **Confirm reservation** in the same open review. E1 replays an accepted intent even after sellout. Keep that tab open until the outcome is known. Closing or reloading it clears the in-memory intent. If the outcome is uncertain after closing the tab, reconcile in QA before trying a new reservation.
5. The rate limit allows 12 submissions per minute per hashed visitor IP per warm server instance. It resets on cold start and is independent of database concurrency protection. The application returns localized errors and excludes contact details, statements and credentials from its logs. Keep request-body and database parameter logging disabled when adding observability.

```sql
select card_enabled, appointment_enabled, policy_en, policy_sl, version from public.read_booking_settings();
select slot_id, service_slug, starts_at, available_places
from public.read_public_availability(now(), 'infinity') order by starts_at;

-- Replace the placeholder with the reference from the receipt, as the QA operator.
select r.reference, r.status, r.name_en, r.starts_at, r.count, r.total_cents,
       r.policy_version, r.method, p.status as payment_status, p.provider, p.received_cents
from public.reservations r left join public.payments p on p.reservation_id = r.id
where r.reference = '<AG-REFERENCE>';
```

The confirmation shows the initial state created by the command. Successful intake refreshes the database availability projection. Stored slot capacity stays at its configured maximum. E3.3 adds staff collection, refunds and versioned settings with one incremental migration. New bookings use the effective policy in the visitor's language, including the default for a blank policy. Both paid methods can be switched off while free bookings stay available. An open review using an older version must be reviewed again. [Staff setup and migration order](./supabase-reservations-setup.md#e33-payment-management)

## Diagnose a failed QA confirmation

Open the newly deployed QA Preview in a fresh tab. Confirm one fictional €59 Individual session using **Pay at appointment**. An HTTP 200 on the booking POST only establishes that the action returned a response.

- **Success:** Use the returned `AG-` reference in the verification query above. Expect one pending reservation for 5900 cents, one unpaid on-site payment with zero received, and the individual slot absent from fresh public availability.
- **Retry with a diagnostic ID:** Keep the review tab open. In Vercel → project → Logs, select the exact Preview deployment and search for the displayed UUID or `booking.submit.failed`. Open the matching invocation and read its error-level JSON line. Each failed attempt gets a separate ID. Share only the ID, stage, category and code.
- **Retry without an ID:** Inspect the invocation at the reproduction time (UTC), including the function outcome and any timeout. A transport interruption can prevent the browser from receiving an action result. Check the QA ledger before starting another booking. Retrying from the same open review retains its E1 request key.

| Diagnostic | What to verify |
|---|---|
| `configuration` or `pool` stage | Compare the effective branch-scoped settings with section 2, including project reference and role for each URL. |
| `execute` with `dns`, `network` or `tls` | Connection happens on first query. Check the pooler hostname, port, reachability or certificate chain and hostname indicated by the code. Keep TLS verification enabled. |
| `authentication` or SQLSTATE `28P01` / `28000` | Verify the deployed guest login, project suffix and password URL encoding against the working pooler login. |
| SQLSTATE `42501` or `42883` | Verify the selected QA database, the existing wrapper signature and its effective grants using section 1. |
| Another PostgreSQL code | Match the code and UTC time to the QA database and pooler logs. |
| `receipt` or a missing client response | The write may have committed. Keep the same review open while reconciling the ledger. |

Expected validation, rate-limit and stale-selection responses keep their own messages. The unexpected-failure event goes to function stderr. [Vercel Runtime Logs](https://vercel.com/docs/logs/runtime)

## Roll back QA intake

1. To stop writes from currently running previews immediately, revoke both wrapper grants in QA using the operator account. Reconcile any already accepted requests using their references.
2. Set `RESERVATIONS_DATA_MODE=demo`, remove the two server-only URL variables from the QA Preview scope and redeploy. Keep the existing catalog and appointment modes. Verify that the booking page displays the tab-local preview notice.
3. Preserve the E1 ledger, occupancy rules and histories. Restore the two specific wrapper grants and redeploy with the reviewed configuration to resume persistent intake.

```sql
begin;
revoke execute on function annaguara_booking.create_guest_reservation(uuid,jsonb) from annaguara_booking_guest;
revoke execute on function annaguara_booking.create_qa_card_reservation(uuid,jsonb) from annaguara_qa_card;
commit;
```
