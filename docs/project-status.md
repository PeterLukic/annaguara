# AnnaGuara migration status

| Phase | Current evidence | Outstanding |
|---|---|---|
| D2 · Appointments | The QA schedule and fixtures are installed. | Complete the original [D2 acceptance checks](./production-roadmap.md#d-persist-studio-availability), including overlaps, competing writes, timezone boundaries and the Harmony pair. |
| E1 · Reservation ledger | QA has the E1 schema and four fictional reservation fixtures. | Preserve these fixtures and their histories. |
| E2 · Public booking | The operator verified the TLS fix in `03294a0` and a €59 Individual session on hosted QA. The reservation was pending, its on-site payment was unpaid and its individual slot disappeared from public availability. | Hosted simulated card, free, group quantity, interrupted response, changed quote/policy, concurrent last seat and other [E2 checks](./supabase-public-booking-setup.md#3-verify-with-fictional-qa-bookings) remain open. |
| E3.1 · Admin reads | Deployed to QA in `7f6fee5`. The owner verified persistent individual reservation and payment details (€59, pending reservation, unpaid payment), dashboard reservations and statistics, and Group meditation calendar occupancy (10 of 12 across two pending reservations, two remaining). | Full dashboard reconciliation, remaining capacity boundaries, hosted authorization and other [acceptance checks](./qa-test-results.md#hosted-e31-checklist) remain open. |
| E3.2 · Staff transitions | Implemented locally on `qa`. Dashboard supports quick confirmation. Reservations supports confirmation, rejection and cancellation through E1, shows closure outcomes in history and refreshes the affected views. | Awaiting review and [hosted acceptance](./qa-test-results.md#pending-e32-hosted-acceptance). |

E3.1 uses the existing `RESERVATIONS_DATA_MODE` switch and requires no new database or deployment configuration. Public booking continues to use its existing TLS-verified connection. Only protected admin pages receive the staff read model. Admin views reload current records on a fresh request. The ledger reads pages by reservation UUID and assembles the staff list on the server. Open pages have no live subscription.

E3.2 requires the existing E1 commands and E3.1 configuration. No new migration, grant or environment setting is required. Review the [transition setup and behavior](./supabase-reservations-setup.md#e32-staff-interface) and [local verification](./qa-test-results.md#e32-local-verification). Standalone collection, standalone refunds and payment settings belong to E3.3 and await separate authorization.

Continue focused local verification during implementation. Detailed regression testing and external Playwright BDD automation are deferred until QA implementation is complete. All outstanding acceptance and release requirements remain open.
