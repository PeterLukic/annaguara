# AnnaGuara migration status

## Handover · 2 January 2027 · Claude Code

| Item | State |
|---|---|
| Phase | F1.1 email reliability and configuration corrections, implemented and locally verified. Ready for independent Codex re-review |
| Git | F1 is committed as `a730765` and pushed to `origin/qa`. F1.1 is uncommitted on top of it. No F1.1 change is pushed or deployed |
| Review | Codex reviewed `a730765` and required changes for seven findings. All seven are corrected. [Resolution](./qa-test-results.md#f11-corrections-and-verification) |
| Migrations created | `20270102000100_email_outbox.sql` (committed), then `20270102000200_email_outbox_corrections.sql` (uncommitted). Both follow `20270101000100_payment_management.sql` |
| Migrations applied to hosted QA | `20270101000100`: unverified. `20270102000100`: no evidence. `20270102000200`: no |
| Hosted acceptance | F1 and F1.1: not started. Earlier phases: open, see below |
| Configuration needed for hosted F1 | Mailer login, database environment name, `NOTIFICATIONS_DATABASE_URL`, `CRON_SECRET`. No evidence that any is set. QA needs no Resend settings. [Steps](./transactional-email-setup.md) |
| Completed checks | TypeScript, ESLint, production build, disposable PostgreSQL 18, simulated provider and the documented SQL. [Evidence](./qa-test-results.md#f11-corrections-and-verification) |
| Next step | Codex re-reviews F1.1. After commit and authorization, run the [E3.3 check](./supabase-reservations-setup.md#e33-payment-management) on hosted QA, then apply F1 and F1.1 together and deploy the F1.1 build. Start F2 after the re-review |
| Housekeeping | The tracked file `ds` is an accidental diff output. The owner asked to keep it for now |

## Phases

| Phase | Current evidence | Outstanding |
|---|---|---|
| D2 · Appointments | The QA schedule and fixtures are installed. | Complete the original [D2 acceptance checks](./production-roadmap.md#d-persist-studio-availability), including overlaps, competing writes, timezone boundaries and the Harmony pair. |
| E1 · Reservation ledger | QA has the E1 schema and four fictional reservation fixtures. | Preserve these fixtures and their histories. |
| E2 · Public booking | The operator verified the TLS fix in `03294a0` and a €59 Individual session on hosted QA. The reservation was pending, its on-site payment was unpaid and its individual slot disappeared from public availability. | Hosted simulated card, free, group quantity, interrupted response, changed quote/policy, concurrent last seat and other [E2 checks](./supabase-public-booking-setup.md#3-verify-with-fictional-qa-bookings) remain open. |
| E3.1 · Admin reads | Deployed to QA in `7f6fee5`. The owner verified persistent individual reservation and payment details (€59, pending reservation, unpaid payment), dashboard reservations and statistics, and Group meditation calendar occupancy (10 of 12 across two pending reservations, two remaining). | Full dashboard reconciliation, remaining capacity boundaries, hosted authorization and other [acceptance checks](./qa-test-results.md#hosted-e31-checklist) remain open. |
| E3.2 · Staff transitions | Dashboard confirmation and reservation closure shipped in `2c640bf` on the QA branch. The E3.3 migration adds the reviewed shared/last-party check. | [Hosted transition acceptance](./qa-test-results.md#pending-e32-hosted-acceptance) remains open. |
| E3.3 · Payment management | Implemented and pushed to `origin/qa` in `2daa059`. Staff can collect on site, record full refunds and edit versioned bilingual booking settings. Dashboard and Payments show lifetime gross receipts, refunds, net receipts and outstanding amounts. | Hosted application of the [incremental migration](./supabase-reservations-setup.md#e33-payment-management) is unverified. The pushed build needs it for the dashboard and staff transitions. [Local evidence and pending acceptance](./qa-test-results.md#e33-local-engineering-verification) |
| F1 · Email infrastructure | Committed in `a730765`. New persistent bookings queue separate customer and administrator notices in the booking transaction. QA captures them. F1.1 corrections are implemented locally, uncommitted. | Codex re-review, commit, both migrations, configuration and [hosted acceptance](./qa-test-results.md#pending-f1-hosted-acceptance). |

E3.1 uses the existing `RESERVATIONS_DATA_MODE` switch and requires no new database or deployment configuration. Public booking continues to use its existing TLS-verified connection. Only protected admin pages receive the staff read model. Admin views reload current records on a fresh request. The ledger reads pages by reservation UUID and assembles the staff list on the server. Open pages have no live subscription.

E3.3 uses the existing E2/E3.1 environment. Migration `20270101000100` replaces the E1 staff command signature, supplies default policies for blank settings and adds staff dashboard totals. Pre-upgrade clients must reload the matching application build before making staff transitions. The migration preserves all historical bookings and fixtures. Staff record on-site exchanges and QA simulated refunds in the ledger. The application does not move funds.

F1 limitations: no scheduler, so retries and retention cleanup wait for the next booking or a manual worker call. No delivery events, staff view or HTML templates yet. Live email is not configured.

Next is F2, the remaining business notices and templates. F3 covers the scheduler, delivery monitoring and retries by staff. Hosted acceptance remains open and detailed regression and external Playwright BDD automation are deferred until QA implementation is complete.
