# QA appointment database and application setup

D1 provides the PostgreSQL schedule. D2 connects the public booking calendar and staff tools to it. The owner has verified all six D1 fixtures in **annaguara-qa**. Continue at the D2 section for that project.

## Execution order

1. Confirm the QA project reference and the existing Phase B/C migration history through `20261229000300`. Confirm the five [service seed](../supabase/qa/seed_services.sql) slugs are published and `group-meditation` is free. Preserve any manual QA service edits.
2. Run the entire [appointment migration](../supabase/migrations/20261229000400_appointment_slots.sql) once as the QA database operator. Record version `20261229000400`. Keep the helper schema `annaguara_schedule` outside the Data API's exposed schemas.
3. Run the separate [appointment seed](../supabase/qa/seed_appointments.sql). Record the Ljubljana anchor date printed by the script. On a clean schedule it inserts six future slots. Running it again on the same day preserves their UUIDs and timestamps. Running it on another day adds that day's fixtures. An edited or withdrawn fixture, an unpublished source service, or an occupied interval aborts the entire batch. Use the reported slug, time or slot UUID to review the conflict with staff before retrying.

## Verify the fixtures

Run as the QA operator. The query defaults to today's Ljubljana anchor. Substitute the recorded date to inspect an earlier run.

```sql
with anchor as (select (now() at time zone 'Europe/Ljubljana')::date as d)
select s.slug, (a.starts_at at time zone 'Europe/Ljubljana')::date - anchor.d as day_offset,
       to_char(a.starts_at at time zone 'Europe/Ljubljana','HH24:MI') as local_start,
       a.ends_at - a.starts_at as elapsed, a.capacity, a.withdrawn_at
from public.appointment_slots a join public.services s on s.id = a.service_id cross join anchor
where a.id::text like 'ad100000-0000-4000-8000-' || to_char(anchor.d,'YYYYMMDD') || '%'
order by a.starts_at;
```

| Day | Service | Ljubljana start | Minutes / places with original defaults |
|---|---|---|---|
| D+2 | individual | 08:00 | 60 / 1 |
| D+3 | children | 14:00 | 75 / 10 |
| D+5 | group-meditation | 18:00 | 45 / 12 |
| D+7 | growth | 16:00 | 90 / 15 |
| D+10 | harmony | 10:30 and 12:30 | 45 / 1 each |

Each fixture should have a null withdrawal timestamp. Durations and initial capacities come from the current service. Prices belong to the catalog.

Run this transaction to exercise the published projection with the anonymous role. Expect both D+10 Harmony starts after a clean seed, and three false privilege flags. The default SQL Editor role can bypass RLS.

```sql
begin;
set local role anon;
with anchor as (select (now() at time zone 'Europe/Ljubljana')::date as d)
select a.* from anchor cross join lateral public.read_public_availability(
  (d + 10)::timestamp at time zone 'Europe/Ljubljana',
  (d + 11)::timestamp at time zone 'Europe/Ljubljana', 'harmony') a
order by a.starts_at;

select has_table_privilege(current_user,'public.appointment_slots','INSERT') as direct_insert,
       has_column_privilege(current_user,'public.appointment_slots','withdrawn_at','SELECT') as private_read,
       has_function_privilege(current_user,'public.create_appointment(uuid,timestamp,integer)','EXECUTE') as staff_command;
rollback;
```

## Staff operations and scheduling rules

Use an active QA owner/admin session for the staff RPCs. Confirm that a disabled profile and an ordinary authenticated user receive a permission error. Both may read published availability. Test writes using a separate future interval outside the seed.

| RPC | Inputs and result |
|---|---|
| `create_appointment` | `p_service_id`, `p_local_start`, optional `p_capacity`. Returns the slot UUID. Omit capacity to use the service default. |
| `read_staff_schedule` | `p_from`, `p_until` are instants. Returns slots intersecting the window, including withdrawals and their timestamps. |
| `update_appointment` | `p_id`, `p_expected_version`, `p_service_id`, `p_local_start`, `p_capacity`. Pass the exact `updated_at` string from the staff read to preserve microseconds. |
| `withdraw_appointment` | `p_id`, `p_expected_version`. Retains the row and frees the interval. |
| `read_public_availability` | `p_from`, `p_until`, optional `p_service_slug`. Returns future published slots starting in the half-open window, with a slot ID, slug, endpoints and available places. |

Supply staff start times as an offset-free Ljubljana date and whole minute. The resolver rejects spring-gap minutes and selects the earlier autumn occurrence. The database adds the service's elapsed minutes to the resolved instant. Adjacent intervals fit. Duplicates and overlaps across any services, including overnight, fail with `23P01`. A stale staff version yields `40001`; reload before reapplying an edit.

Deactivation hides availability. A future appointment may retain its existing inactive service. New assignments require an active, unarchived service. Changing service duration recalculates future, unwithdrawn intervals in the catalog transaction. A conflict rolls back the service change and all adjusted intervals. Outstanding slots prevent archiving or changing service type. Started and withdrawn intervals retain their original durations.

Schedule writers use PostgreSQL's default READ COMMITTED isolation. Staff commands lock the caller's profile, acquire the service-table lock in the Phase C order, then take the studio transaction advisory lock `(74011, 1)` before mutating rows. A global GiST exclusion constraint independently enforces the half-open interval rule.

## Rollback and remaining work

To suspend QA staff schedule writes while preserving rows, run the following as the operator. Restore the same three EXECUTE grants to `authenticated` after verification. To return the application to demo appointments, also switch the D2 flag below and redeploy. Catalog duration/type/archive changes still enforce the installed schedule rules. For a full schema reversal, freeze catalog edits, export the schedule, and remove the two schedule triggers on `public.services` together with the dependent D1 objects in a reviewed rollback transaction.

```sql
revoke execute on function public.create_appointment(uuid,timestamp,integer),
  public.update_appointment(uuid,timestamptz,uuid,timestamp,integer),
  public.withdraw_appointment(uuid,timestamptz) from authenticated;
```

## D2 · Enable on the QA Preview

1. In **annaguara-qa**, apply [the staff catalog UUID migration](../supabase/migrations/20261230000100_staff_catalog_service_ids.sql) once, after D1. It adds `databaseId` to the authorized catalog read. This identifies the service behind a staff schedule row even after the service is deactivated. The public catalog and five D1 RPC signatures stay the same. Keep the existing six fixtures.
2. On Vercel **Preview → branch qa**, set `APPOINTMENTS_DATA_MODE=supabase`, `SERVICES_DATA_MODE=supabase`, `DATA_MODE=demo`, `APP_ENV=qa` and `EMAIL_MODE=capture`. Keep the existing QA `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`. Deploy the reviewed revision with these settings. Appointment mode defaults to `demo` and rejects a persistent schedule paired with a demo catalog.
3. In separate signed-out browsers open `/en/booking?service=harmony` and `/sl/booking?service=harmony`. Navigate to **the recorded seed anchor +10 days**, including the following month if needed. Expect both 10:30 and 12:30 with CET/CEST appropriate for that date. Check a group quantity, its price and the free meditation flow. An empty published schedule should show an empty state. A failed read should show a localized error.
4. Sign in as active staff and create a disposable future slot from **Appointments**. Verify its UUID, local time, duration and capacity on the staff schedule. Refresh **Calendar**, **Overview** and public booking in a second browser. The workshop view lists scheduled children and growth workshops. Check that upcoming slots appear in chronological order.
5. Edit the same slot from two staff windows. After the first saves, the stale window must ask for a fresh edit. Try an exact duplicate and a partial overlap. Check that the existing interval survives. Withdraw the test slot using its confirmation dialog and verify it disappears after refresh. A disabled or ordinary account must be denied a write.
6. For the D2-only check with `RESERVATIONS_DATA_MODE=demo`, in public booking select a disposable slot, then change its time, withdraw it or lower its group capacity in the staff window. The next forward step or confirmation must recheck the selected UUID, interval, quantity and current price. Use fictional visitor details. A successful confirmation creates only a tab-local reservation and simulated payment. Confirm in a fresh browser that the database slot retains its capacity.

In the D2-only configuration, the admin calendar and counts use upcoming, unwithdrawn schedule rows. The reservation and payment panels show demo records. With persistent reservations enabled, follow the [E3.1 occupancy checks](./qa-test-results.md). Simulated reservations use local references and consume zero database places, including within the same tab. Other visitors can select the same place until Phase E introduces transactional occupancy. A public recheck cannot hold a place. Open browsers can refresh to see staff changes.

**Application rollback.** Set `APPOINTMENTS_DATA_MODE=demo` for the QA branch and redeploy. The services flag can stay `supabase`. Database slots and completed staff edits remain available for the next cutover. Use the revoke procedure above if direct RPC writes must also be suspended.

**Phase E** will lock a slot before checking occupancy, preserve booked intervals, constrain edits and withdrawals on occupied slots, and subtract pending/confirmed places from public availability.
