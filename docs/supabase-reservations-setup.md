# E1 · Reservation and payment database

E1 adds database operations. Public booking defaults to tab-local reservations and payments. See [Phase E2 public booking setup](./supabase-public-booking-setup.md) to enable persistent intake. D2 hosted acceptance checks remain open. Install E1 only in the intended QA project until its integration checks are complete.

## Apply in order

1. Confirm **annaguara-qa**, the existing D2 migration through `20261230000100`, the five published services, and the original six appointment fixtures.
2. Run [20261230000200_reservation_ledger.sql](../supabase/migrations/20261230000200_reservation_ledger.sql) in full.
3. Run [20261230000300_reservation_commands.sql](../supabase/migrations/20261230000300_reservation_commands.sql) in full. Record both versions and keep `annaguara_booking` outside the Data API exposed schemas.
4. Optionally run [seed_reservations.sql](../supabase/qa/seed_reservations.sql) as the QA database operator. Its four dedicated UUIDs start with `ae100000`. They use Ljubljana days +61 through +64 on first import. Both payment methods must be enabled and the group meditation free. Overlapping manual intervals or inconsistent fixture identities abort the transaction. Reruns preserve the original dates and subsequent staff edits. Existing D1 slots, including the Harmony pair, are outside this seed.

## Data and commands

A slot has many reservations. Each reservation preserves its interval, service UUID and bilingual names, price, pricing rule, party size and terminology, method, customer contact, locale, localized policy text, policy version and consent time. A priced reservation owns one EUR payment whose method and due amount match its snapshot. A free reservation has zero payments. Each reservation and payment has ordered history. A successful refund references its payment and its full received amount. Calculate net revenue as gross receipts less successful refunds.

| Command | Behavior |
|---|---|
| `public.read_booking_settings()` | Public projection of enabled methods, bilingual policy and version. E2 must intersect card availability with deployment approval. |
| `public.update_booking_settings(version, card, appointment, en, sl)` | Active staff only. Requires the current version. Both methods may be disabled. |
| `annaguara_booking.create_guest_reservation(key, q)` | Server-mediated on-site or free booking. Creates pending status. An on-site payment starts unpaid. |
| `annaguara_booking.create_qa_card_reservation(key, q)` | Trusted QA simulator only. Creates confirmed status and one fully paid simulated card payment. |
| `public.manage_reservation(id, action, amount, disposition, reimbursed)` | E3.3 active staff command. Returns the new state or closure disposition. Amounts are integer cents. E1 through E3.2 used the four-argument signature. |

Pass one random UUID per intent and the following JSON object as `q`. All values must come from the visitor's reviewed selection or validated input. An omitted method or JSON null represents a free service.

```json
{
  "slot_id": "<slot UUID>", "slug": "children",
  "starts_at": "<ISO instant with offset>", "ends_at": "<ISO instant with offset>",
  "count": 2, "unit_cents": 2000, "total_cents": 4000,
  "pricing_mode": "perParticipant", "participant_term": "children",
  "method": "appointment", "policy_version": 1, "locale": "en",
  "name": "QA Example", "email": "visitor@example.invalid", "phone": "+12025550144", "consent": true
}
```

The booking command acquires the D1 transaction lock and locks the slot before summing pending and confirmed places. It checks publication, future start, quote, party size, settings and consent. The stored amount comes from the current service. An identical retry returns the original reference even after sellout. Reusing the key with a changed payload fails. Preserve the exact submitted values, including timestamp spelling, for retries. A stale quote or policy needs a freshly reviewed intent. The only guest result is a reference.

## Staff transitions

- `confirm` moves pending to confirmed. `reject` closes pending. `cancel` closes confirmed. All three require an interval whose end is still in the future.
- `collect` takes the exact outstanding amount on a confirmed on-site reservation. It moves unpaid to paid and also works after the visit. `refund` takes the exact collected amount and moves paid to refunded while preserving the reservation and seats.
- A rejection or cancellation takes the exact full amount when a refund is due, otherwise zero. It cancels an uncollected obligation, refunds a paid one, and preserves earlier refunds. Duplicates and invalid transitions fail atomically.
- After E3.3, `shared` retains a slot only when another pending or confirmed reservation remains. Both last-party options require zero other active reservations. Removal withdraws the slot. Release recalculates the interval using today's catalog duration. A started or conflicting interval becomes unavailable.
- A booked individual slot is locked. A booked group slot allows capacity-only changes down to occupancy. Changing the service duration preserves booked intervals. Public availability subtracts occupied places and hides full slots.

## Read-only QA verification

```sql
select s.slug, a.capacity, r.status, r.count, r.total_cents,
       p.method, p.status as payment_status, p.received_cents, f.amount_cents as refunded
from public.appointment_slots a join public.services s on s.id=a.service_id
join public.reservations r on r.slot_id=a.id
left join public.payments p on p.reservation_id=r.id
left join public.refunds f on f.payment_id=p.id and f.state='succeeded'
where a.id::text like 'ae100000-0000-4000-8000-%' order by a.id;

begin;
set local role anon;
select service_slug,available_places from public.read_public_availability(now(),'infinity')
where slot_id::text like 'ae100000-0000-4000-8000-%' order by slot_id;
select has_table_privilege(current_user,'public.reservations','SELECT') as guest_list,
       has_function_privilege(current_user,'annaguara_booking.create_qa_card_reservation(uuid,jsonb)','EXECUTE') as guest_settlement;
rollback;
```

Immediately after a clean seed, expect Children pending/unpaid (2 of 4 occupied), Individual confirmed/paid (full), Growth confirmed/refunded (1 of 3 occupied), and Group meditation pending/free (1 of 5 occupied). The public query returns 2, 2 and 4 places respectively for the three non-full fixtures. Both privilege flags must be false. Inspect histories as active staff. A non-staff or disabled authenticated session must read zero private rows. SQL Editor normally runs with elevated privileges.

## Security, integration and rollback

All six tables use RLS. Only active staff may read private rows through application roles. Staff writes use the authorized RPCs. App roles cannot edit history directly. No booking execution grant is assigned to browser roles, service_role or an external server by the migrations. Operator access remains privileged.

**E2 guest integration.** Provision a narrowly privileged server-only PostgreSQL login for the target environment. Grant database CONNECT, schema USAGE on `annaguara_booking` and EXECUTE on **only** `create_guest_reservation(uuid,jsonb)`. Use a separate QA-only principal with EXECUTE on **only** `create_qa_card_reservation(uuid,jsonb)` for the gated simulator. Keep both login secrets in their authorized server environments. Do not grant the internal `book` or financial helper. Production must lack the simulator grant. No configuration change is needed for E1 itself. E2 must perform full shared name/email/country-aware phone validation, normalize E.164, rate-limit intake, validate consent and the displayed policy, bind the key to one intent, handle sellout/requote and keep customer details out of logs. No actual card charge is produced. After the F1 migration each new booking also queues two notices, which QA captures. [Email setup](./transactional-email-setup.md)

**E3.1 staff reads.** With `RESERVATIONS_DATA_MODE=supabase`, protected admin pages read E1 reservations, linked payments, histories and refunds using the active staff session. Pending and confirmed quantities determine occupancy in the staff schedule. Staff can manage appointments. [Current status](./project-status.md) · [Hosted verification](./qa-test-results.md)

QA deployment `7f6fee5` uses the existing E1 migrations and configuration. E3.1 requires no additional SQL or environment changes. Follow the [hosted checklist](./qa-test-results.md#hosted-e31-checklist) for outstanding acceptance cases.

## E3.2 staff interface

**Setup.** E3.2 reuses the E3.1 persistent mode, the active staff session and the existing authenticated grant on `public.manage_reservation(uuid,text,bigint,text)`. There is no new SQL, credential, environment setting or seed to apply. The existing tab-local workflow remains available in demo mode.

**Use.** Confirm a pending reservation on Dashboard or Reservations. On Reservations, reject a pending reservation or cancel a confirmed one before its end. Review the appointment and payment in the dialog. For a shared appointment, only the closing party’s places are released. For the last party, choose release or removal. Review the full amount for a paid booking. A simulated card refund creates a ledger entry. For a paid on-site booking, acknowledge actual reimbursement before closing.

**Verify the outcome.** Closure feedback and reservation history show whether the slot was retained, released, removed or unavailable. If a stale action fails or its response is interrupted, review the refreshed reservation and payment history before retrying. Successful actions revalidate the admin views and public booking in both locales. A separate open browser needs a fresh request. [Local checks and pending acceptance](./qa-test-results.md#e32-local-verification)

## E3.3 payment management

**Hosted application: unverified.** The migration is in the repository and the E3.3 code is on `origin/qa`. Without the migration, a deployed E3.3 build cannot show the staff dashboard or perform staff transitions. Run the check in step 1 and record the result.

1. In Supabase, select **annaguara-qa** and run this read-only check. It works before and after the migration, because it tests privileges only on functions that exist. It also compares the complete trigger definition and whether the trigger fires for ordinary writes.

   ```sql
   with found as (
     select to_regprocedure('public.manage_reservation(uuid,text,bigint,text,boolean)') as staff_rpc,
       to_regprocedure('public.manage_reservation(uuid,text,bigint,text)') as e1_rpc,
       to_regprocedure('public.staff_payment_totals()') as totals,
       to_regprocedure('annaguara_booking.apply_default_policies()') as defaults,
       (select count(*) from pg_proc where pronamespace=to_regnamespace('public') and proname='manage_reservation') as versions,
       (select oid from pg_trigger where tgrelid=to_regclass('public.payment_settings')
          and tgname='booking_policy_defaults' and not tgisinternal) as policy_trigger
   ), checked as (
     select *, totals is not null or defaults is not null or policy_trigger is not null as e33_started,
       pg_get_triggerdef(policy_trigger) = 'CREATE TRIGGER booking_policy_defaults BEFORE INSERT OR UPDATE OF policy_en, policy_sl'
         || ' ON public.payment_settings FOR EACH ROW EXECUTE FUNCTION annaguara_booking.apply_default_policies()' as trigger_correct,
       -- O and A fire for ordinary writes. R fires only on a replica and D never.
       (select tgenabled in ('O','A') from pg_trigger where oid=policy_trigger) as trigger_active,
       has_function_privilege('authenticated',staff_rpc,'execute')
         and has_function_privilege('authenticated',totals,'execute') as staff_access,
       has_function_privilege('anon',staff_rpc,'execute') or has_function_privilege('anon',totals,'execute') as anonymous_access
     from found
   )
   select case
       when to_regclass('public.reservations') is null or to_regclass('public.payment_settings') is null
         or (versions=0 and not e33_started) then 'E1 incomplete'
       when e1_rpc is not null and versions=1 and not e33_started then 'migration missing'
       when versions > 0 and (staff_rpc is null or versions > 1) then 'wrong RPC signature'
       when staff_rpc is null or totals is null or defaults is null or trigger_correct is not true then 'incomplete schema'
       when trigger_active is not true then 'trigger inactive'
       when staff_access is not true or anonymous_access is not false then 'wrong privileges'
       else 'installed' end as result,
     staff_rpc, e1_rpc, versions, totals, defaults, trigger_correct, trigger_active, staff_access, anonymous_access
   from checked;
   ```

2. Act on `result` and record it with the project and date.

   | Result | Action |
   |---|---|
   | `migration missing` | When authorized, run only [20270101000100_payment_management.sql](../supabase/migrations/20270101000100_payment_management.sql) once, in full, in the SQL Editor. Record the version, then repeat the check. No seed import is needed |
   | `installed` | Do not run the migration again |
   | `wrong privileges` | The migration is applied, so do not run it again. Review who changed the grants, then run the repair below |
   | `wrong RPC signature` | Another or a second `manage_reservation` exists. Stop and compare the listed signatures with the migration. Do not run it again |
   | `incomplete schema` | Part of E3.3 is missing, such as a staff function, or `trigger_correct` is not true. Stop and compare the empty or false columns with the migration. Do not run it again |
   | `trigger inactive` | The policy trigger is disabled or fires only on a replica. Find out who changed it, then run `alter table public.payment_settings enable trigger booking_policy_defaults` and repeat the check |
   | `E1 incomplete` | No E3.3 object exists and E1 is not complete. Check the project, then finish E1 through `20261230000300` |

   ```sql
   begin;
   revoke all on function public.manage_reservation(uuid,text,bigint,text,boolean), public.staff_payment_totals()
     from public, anon, authenticated, service_role;
   grant execute on function public.manage_reservation(uuid,text,bigint,text,boolean), public.staff_payment_totals() to authenticated;
   commit;
   ```

   Keep the existing RLS policies and exposed schemas.

3. Use the matching QA application build and reload open staff pages. The RPC signature change requires a coordinated rollout. Earlier builds cannot issue staff transitions against the new schema. No environment changes are required. Retain the existing Supabase reservation, appointment and service modes, staff Auth configuration, verified booking TLS and branch-scoped simulator configuration. [Existing QA variables and grants](./supabase-public-booking-setup.md#2-configure-vercel-preview-for-branch-qa)

**Payments.** Open a payment's details to collect the displayed outstanding amount or refund the full receipt. Completed confirmed visits remain collectible. A refund leaves the reservation and its places intact. On-site refunds require the operator to reimburse the customer and acknowledge it. The QA card option records a simulated refund. To also close an active confirmed booking, choose the separate cancellation action and review the slot outcome.

**Closure.** The new command accepts an explicit shared disposition or a reviewed last-party release/removal. It locks and verifies the current occupancy before changing the reservation or ledger. If the party arrangement changes, reopen the dialog and review the current choices.

**Settings.** Edit the two method switches and each language's policy. Saving with both methods off leaves free bookings available. Clearing a language saves the default review-before-refund policy in that language. The migration resolves previously blank settings and advances their version once. Earlier reservation snapshots retain their original text, including an empty historical snapshot. A stale settings save requires review of the refreshed values. New bookings snapshot the effective policy text and version. Pay by card still requires the existing authorized QA simulator.

**Verification and limitations.** [E3.3 local results and pending QA checks](./qa-test-results.md#e33-local-engineering-verification) cover settlement, settings and the closure correction. Other open sessions need a fresh request to see changes. QA card receipts are included in totals and identified on screen.

**Pausing writes.** To pause E3.3 staff mutations when authorized, revoke EXECUTE on `public.manage_reservation(uuid,text,bigint,text,boolean)` and `public.update_booking_settings(bigint,boolean,boolean,text,text)` from `authenticated`. Preserve the ledger and reconcile outstanding actions before restoring the grants. To pause guest intake, use the separate E2 wrapper revocation procedure.
