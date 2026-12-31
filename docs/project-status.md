# AnnaGuara migration status

| Phase | Current evidence | Outstanding |
|---|---|---|
| D2 · Appointments | The QA schedule and fixtures are installed. | Complete the original [D2 acceptance checks](./production-roadmap.md#d-persist-studio-availability), including overlaps, competing writes, timezone boundaries and the Harmony pair. |
| E1 · Reservation ledger | QA has the E1 schema and four fictional reservation fixtures. | Preserve these fixtures and their histories. |
| E2 · Public booking | The operator verified the TLS fix in `03294a0` and a €59 Individual session on hosted QA. The reservation was pending, its on-site payment was unpaid and its individual slot disappeared from public availability. | Hosted simulated card, free, group quantity, interrupted response, changed quote/policy, concurrent last seat and other [E2 checks](./supabase-public-booking-setup.md#3-verify-with-fictional-qa-bookings) remain open. |
| E3.1 · Admin reads | Implemented on `qa` and verified locally using the existing authenticated SSR client, staff RLS, ledger relationships and schedule RPC. | Review the changes and run the [hosted checklist](./qa-test-results.md#hosted-e31-checklist). |

E3.1 uses the existing `RESERVATIONS_DATA_MODE` switch and requires no new database or deployment configuration. Public booking continues to use its existing TLS-verified connection. Only protected admin pages receive the staff read model. Admin views reload current records on a fresh request. The ledger reads pages by reservation UUID and assembles the staff list on the server. Open pages have no live subscription.

The next proposed phase is E3.2, authorized reservation transitions with concurrency checks, explicit closure disposition and audit history. Collection, refunds and payment settings require separate implementation and acceptance.
