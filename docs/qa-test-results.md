# QA verification record

## Hosted evidence supplied by the operator

The E1 migrations and four fictional fixture reservations were verified in **annaguara-qa**. After commit `03294a0`, a €59 Individual session booked with **Pay at appointment** produced a pending reservation and an unpaid on-site payment. The occupied individual appointment disappeared from the public booking calendar. The operator observed seeded records in Admin Reservations on the pre-E3 deployment.

## E3.1 local verification

| Check | Result and boundary |
|---|---|
| Typecheck, lint, production build | Passed with isolated build inputs. |
| Staff authorization | Disposable PostgreSQL with the project migrations admitted active owners/admins, denied anonymous table reads and returned zero private rows to disabled and non-staff accounts. Protected pages also denied disabled and ordinary sessions using loopback Auth fixtures. |
| Relationships | Local E1 fixtures verified that free reservations have no payment, priced payments link to the reservation, successful refunds link to the payment and reservation history is readable by staff. |
| Persistent UI | The built app with a paginated, loopback Supabase API fixture rendered English and Slovenian reservations, contact details, history, payment details, a completed refund, real dashboard references and partial/pending occupancy. Both locales passed checks of the history tab, payment status filter and selected calendar day. Read-only reservation and payment controls and the hidden payment-settings editor were checked. |
| Occupancy calculations | Focused checks covered all five slot statuses, pending/confirmed group counts, released places for closed reservations, ongoing visits and exclusion after the end time. |
| Appointment management | The authenticated editor created, edited and withdrew a fictional empty slot through the mocked schedule RPC. |
| Failure and demo behavior | A failed ledger read produced a localized error. An empty ledger showed the empty state. A separate demo run showed the original controls and made zero ledger requests. |

The corrective checks also verified the following.

- Appointments queried only the loaded slot IDs. An empty schedule made zero reservation queries. A paginated fixture with 112 distinct slots verified that batching returned each matching reservation once. The browser payload excluded customer contact details, payments and histories on this page.
- In disposable PostgreSQL, an occupied group slot reached its start time before staff successfully increased its capacity. The existing write RPC rejected capacity below occupancy, stale versions, changes to the service or start, and a disabled staff session. Mocked server-action checks also covered ended and withdrawn slots and past creation.
- English and Slovenian staff views distinguished paid and refunded QA simulations from unpaid on-site payments and free reservations. Payment totals kept their ledger values and identified the inclusion of simulations.

The local browser checks used a simulated Data API. PostgreSQL policy checks used a separate disposable database.

## Hosted E3.1 checklist

On QA deployment `7f6fee5`, the owner reported these observations:

- The individual reservation and linked payment details displayed correctly. The €59 reservation was pending and its payment was unpaid.
- Dashboard displayed persistent reservations and statistics.
- Calendar showed Group meditation with two pending reservations occupying 10 of 12 places, leaving two places available.

The following checklist retains the full acceptance criteria. The observations above cover parts of items 1–3. Full dashboard reconciliation, remaining capacity boundaries, hosted access checks, cross-browser freshness and other unreported cases remain pending. Record results against the QA build used. Detailed regression and external Playwright BDD runs are deferred until QA implementation is complete.

1. Sign in as active staff. Open **Reservations** and locate the manually verified Individual session by its `AG-` reference. Verify the fictional customer details, service, Ljubljana interval, duration, party size, €59 total, pending status, unpaid on-site payment and history. Test the active/history tabs and status filter. Repeat in Slovenian.
2. Open **Payments**. Filter by method, status and appointment date. Compare the €59 entry's reference, due amount, received amount and outstanding balance with the [E2 verification query](./supabase-public-booking-setup.md#3-verify-with-fictional-qa-bookings). Verify the free meditation reservation has no payment and the Growth fixture shows its successful refund. Use the actual ledger when later fixture edits affect an expected value.
3. On **Dashboard**, compare active, pending and confirmed counters and occupied/available participant totals with current data. In **Calendar** and **Appointments**, inspect the individual booking and a partially occupied group. Pending and confirmed participants occupy places, including a confirmed reservation whose payment has been refunded. Closed reservations release places. Ended visits belong in reservation history. Withdrawn slots stay off the active schedule.
4. Confirm the reservation, payment and settings screens offer read access only. On a dedicated empty QA slot, use the existing appointment editor to create, edit and withdraw it. Verify a booked individual slot is locked and an occupied group offers capacity-only editing.
5. Refresh, then open a second signed-in staff browser. Compare references, amounts and remaining places. Sign out and revisit a protected URL. Also check a disabled account and an authenticated non-staff account. Private records should only appear to active staff. The public booking page should expose availability alone.
6. Keep the remaining [D2 schedule checks](./supabase-appointments-setup.md), [E2 booking checks](./supabase-public-booking-setup.md) and [roadmap acceptance cases](./production-roadmap.md) open until individually exercised on QA. Record pass/fail by case and build, using fictional references only.
