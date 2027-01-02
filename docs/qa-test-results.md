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
4. On the E3.1 build, confirm the reservation, payment and settings screens offer read access only. For the E3.2 build, use the transition checks below. On a dedicated empty QA slot, use the existing appointment editor to create, edit and withdraw it. Verify a booked individual slot is locked and an occupied group offers capacity-only editing.
5. Refresh, then open a second signed-in staff browser. Compare references, amounts and remaining places. Sign out and revisit a protected URL. Also check a disabled account and an authenticated non-staff account. Private records should only appear to active staff. The public booking page should expose availability alone.
6. Keep the remaining [D2 schedule checks](./supabase-appointments-setup.md), [E2 booking checks](./supabase-public-booking-setup.md) and [roadmap acceptance cases](./production-roadmap.md) open until individually exercised on QA. Record pass/fail by case and build, using fictional references only.

## E3.2 local verification

| Executed check | Result |
|---|---|
| Typecheck, lint and production build | Passed. The build used an isolated copy of the QA source and installed dependencies without project environment files. |
| Authorization and command boundary | Disposable PostgreSQL 18 with the project migrations denied anonymous, disabled and non-staff callers. The server action test rejected malformed input, standalone financial actions, non-staff sessions and demo-mode writes before calling the RPC. |
| Concurrency and history | Two database sessions attempted to confirm the same pending booking. One succeeded, preserving seats and the unpaid amount and adding one status entry. The second confirm and a stale rejection failed. After a successful paid cancellation, a second cancellation produced no additional refund or history. |
| Group and public availability | Two parties filled a group. A removal attempt rolled back the closure and payment cancellation. Closing one party retained the appointment and reopened its two places. Releasing the last restored all four. An individual removal stayed off the public schedule. |
| Payment and interval safeguards | An incorrect refund amount rolled back. A paid closure recorded one full refund with gross receipts preserved and an attributed status entry. A previously refunded booking kept its original refund. Free rejection created no payment. A duration conflict and an already started appointment yielded unavailable. An ended reservation rejected confirmation and rejection. |
| Application integration | The actual server action called local PostgreSQL through a test RPC adapter. Successful writes requested locale-layout invalidation. The action returned failures for stale writes and simulated transport errors. The ledger mapper preserved UUIDs and ordered closure history. English and Slovenian component renders covered controls, shared and last-party choices, simulated refunds, on-site reimbursement acknowledgement, demo refund wording and closure history. |

These are local results. The application checks used test session and transport adapters. Browser navigation and hosted Auth/Data API integration remain acceptance checks. The external Playwright suite was not run.

## Pending E3.2 hosted acceptance

After review and an authorized QA deployment, record results against the build using new fictional bookings. Preserve the four E1 fixture histories.

1. In two staff browsers, open the same pending booking. Confirm it from Dashboard and try the stale rejection in the second browser. Verify one new confirmed history entry, unchanged occupancy and unchanged payment.
2. Fill a group with two parties. Open a removal dialog before the second booking and submit it after the booking. Verify rollback. Reopen the dialog, close one party and check its exact released quantity in Reservations, Dashboard, Calendar, Appointments and fresh public availability.
3. Exercise last-party release and removal, a release blocked by the current duration, an ongoing visit and an ended visit. Reconcile reservation history, slot withdrawal and public availability in each case.
4. Cover free, unpaid, already-refunded and QA simulated paid bookings. Check the reviewed amount, linked payment and refund history, payment totals and duplicate submission. Check error recovery after a lost response. The absence of standalone controls was an E3.2-only expectation. Use the E3.3 checklist for the current build.
5. Recheck signed-out, non-staff and disabled sessions, including a session disabled after opening a dialog. Verify both locales with a fresh request in a second browser.

## E3.3 local engineering verification

The following checks ran against the QA branch changes based on `2c640bf`. SQL checks used a disposable loopback PostgreSQL 18 instance, local Supabase role/Auth/Storage stand-ins and the repository migrations. The four E1 fixture reservations were seeded before the upgrade. Settlement and race checks used separate local bookings.

| Executed check | Observed result |
|---|---|
| TypeScript, ESLint, production build | `npm run typecheck` and `npm run lint` passed. `npm run build` passed in an isolated source copy with the installed dependencies and without project environment files. |
| Translations | Both JSON catalogs parsed with unique keys. All 790 message paths and their named ICU arguments matched. |
| Incremental upgrade | All four reservations, payments, refunds, both histories and slots compared equal before and after the migration. The old command signature was absent. |
| Locked shared-slot review | Two PostgreSQL sessions closed different parties from the same shared slot. The second session waited for the first, then received SQLSTATE `40001`. Its paid reservation retained its original status, receipt and history. A fresh last-party removal succeeded. A separate complete row comparison showed no changes to reservations, slots, payment/refund rows or histories after stale rejection. Last-party release and rejection of a last-party choice for a shared slot also passed. |
| Collection and refunds | Pending collection, wrong amounts, duplicate settlement and an unacknowledged on-site refund were rejected. Confirmed and ended confirmed visits accepted exact collection. Full on-site and simulated card refunds preserved gross receipts and reservation status. Occupied places, successful refund amounts, staff attribution and dashboard balance deltas were checked. Closing a previously refunded booking succeeded without another refund. |
| Settings and booking | A version-matched save disabled both methods. A stale save failed and retained the newer values. Both paid methods were rejected. A free booking succeeded with the new Slovenian policy and no payment row. Stale booking policy versions failed. Each language's blank fallback and preservation of an earlier policy snapshot were checked. |
| Authorization | Anonymous lacked EXECUTE on management, settings writes and totals. Authenticated disabled and non-staff identities were denied by all three commands and saw zero payment rows. |

## Pending E3.3 hosted acceptance

No hosted E3.3 migration, deployment or E2E run has been performed for this implementation. When authorized, apply the [QA setup](./supabase-reservations-setup.md#e33-payment-management) and use separate fictional records for acceptance.

1. Reconcile Dashboard, Reservations, Payments, payment details and histories across both locales and screen sizes. Verify confirmed past-visit collection, reimbursement acknowledgement, refund-only seat retention and cancellation with refund. Compare database amounts, audit actors and gross/refunded/net/outstanding balances.
2. Use two staff browsers for shared-to-last and last-to-shared closure changes, concurrent settlement, settings conflicts and interrupted responses. Verify the newest ledger before retrying and refresh a separate open tab. Exercise signed-out, disabled and unauthorized sessions against hosted Auth and the Data API.
3. Check both method switches individually and together, free booking, QA simulator gating, both policy languages, blank fallback, historic snapshots and an open public review after a settings change.
4. Preserve all four E1 fixtures and the existing D2/E2/E3 acceptance backlog. Full manual regression and external Playwright BDD are deferred until the remaining implementation phases finish.

## F1 local engineering verification

Run on 2 January 2027 against the F1 changes on `2daa059`, before they were committed as `a730765`. An independent review of that commit later found seven defects that these checks had missed. See [F1.1](#f11-corrections-and-verification). SQL checks used a disposable loopback PostgreSQL 18.1 cluster with local Supabase role, Auth and Storage stand-ins, every repository migration in order and the QA seeds. The suites called the real worker, transport, templates and route code. The provider was simulated. No email or external provider request was sent.

| Executed check | Observed result |
|---|---|
| TypeScript, ESLint, production build | Passed. The build ran in an isolated source copy without environment files. The booking page and worker route traces include the database CA certificate. No worker or email code appears in the browser bundles. |
| Migration | Stopped without changes when E3.3 was missing, then applied after it. Slots, reservations, payments, refunds and both histories were identical before and after, including the four E1 fixtures. They received no notices. |
| Atomic creation | One booking created one customer and one Slovenian staff notice. A rollback, a stale quote and an oversized party left neither booking nor notice. A forced outbox failure rolled the booking back. |
| Duplicates | A replay and five concurrent submissions of one intent gave one reservation and two notices. The last-seat loser created none. A repeated event key was refused. |
| Booking without a worker | Bookings succeeded with no environment name, no mailer configuration, paused dispatch and a missing settings row. Staff confirmation and cancellation still worked. |
| Concurrent workers and leases | Six workers captured the 25 due notices once each. An expired lease was reclaimed and the late worker could neither obtain send authorization nor finish. The reclaimed message stayed unchanged. |
| Interruption and retries (simulated provider) | A crash after acceptance resent an identical request under the same key and produced one provider message. Lost responses, 429, 422, 503, key conflicts, rejected credentials and the 23-hour limit gave the documented states. |
| Environment isolation | Mismatched workers were refused. Captures could not be requeued, relabelled or accepted. The named environment could not change. QA refused external addresses and production refused captured ones. QA and local configuration stayed offline with provider credentials present. |
| Permissions | The mailer could execute exactly four functions and read no table. The booking login, anonymous, authenticated and service roles could execute none. Active staff read outcomes without content. Disabled and non-staff accounts read zero rows. |
| Expiry and retention | Expired rows were cancelled and ten attempts ended in failure. Messages were cleared after 7 days and rows deleted after 90. |
| Templates | Both languages have the same 23 messages and placeholders. All status, price, unit and quantity variants rendered completely and repeatably. Ljubljana time was correct across the March clock change. |
| Worker route | The built app returned 405 for GET, 401 without the secret and 503 in demo mode. Configuration errors logged codes without credentials. |
| Contact form | The capture receipt and the 200, 502 and 500 responses were unchanged. The live path, with a simulated provider, logged metadata only. |
| Setup guide | Its SQL ran in order on a fresh copy of the local database and returned the documented values. |

The start of the worker after a booking response was not exercised end to end locally, because the application only accepts the hosted Supabase pooler.

## F1.1 corrections and verification

Run on 2 January 2027 against the F1.1 changes on `a730765`, before they were committed as `578b25f`. A later review found four further defects. See [F1.2](#f12-corrections-and-verification). Each defect was first reproduced with the unmodified F1 code and schema. The checks used disposable loopback PostgreSQL 18.1 databases and simulated provider responses. No email was sent and no hosted system was contacted.

| Finding | Original problem | Correction | Verification and actual result | Remaining limitation |
|---|---|---|---|---|
| F1-01 High | A refused sender stayed in the stored message and paused the queue again after it was corrected | A certain refusal discards the message and adds a `recovery_history` entry. The next attempt composes a new version with a new key. An unknown outcome keeps its message and key. A replaced sender affects only its own row | Passed. Three queued notices recovered after one correction. A still-wrong sender paused again and stayed recoverable. A notice with an unknown outcome repeated its exact request while two others were accepted. A message stored before a sender change was rebuilt without a pause | The operator resumes dispatch. An unresolved notice with a replaced sender ends as `uncertain` and needs review |
| F1-02 High | Booking configuration failed when email settings were missing | `getDeployment` validates the deployment for bookings. `getServerEnvironment` adds the email checks for the worker and contact form | Passed for local, QA and synthetic production with six missing or invalid email configurations. Branch, project, role, pooler, simulator and demo-mode refusals still hold. Worker and contact returned 503 without a request | Notices wait in the outbox for at most three days |
| F1-03 Medium | `begin_send` authorized sending after the expiry or the 23-hour window | It checks the lease and both deadlines after acquiring the row lock and ends the row. Deadlines cannot be extended | Passed for each deadline separately, just inside the window and for a lease that ended during a lock wait. Results were `cancelled` without a message and `uncertain` with its message | A request authorized just before a deadline can reach the provider up to ten seconds later. The window leaves an hour of margin |
| F1-04 Medium | A malformed 200 response was recorded as accepted and the message erased | Acceptance needs a valid message ID in the transport and in the database. Anything else is unknown | Passed for ten malformed, empty or invalid responses. Each kept its message and deadline and was then accepted with the identical request and key | F1 rows accepted without an ID keep that state. The contact form still reports any 2xx as sent and logs it as unknown |
| F1-05 Medium | The E3.3 check raised 42883 before the migration | The guide uses `to_regprocedure` and returns one named result with its action. The email guide has an equivalent F1 and F1.1 check | Passed. The old query reproduced 42883. The new one returned each of its six results in a database prepared for that state. The grant repair restored `installed` without running the migration | Not run on hosted QA |
| F1-06 Medium | The roadmap asked for Resend credentials in QA | The roadmap, setup guides and environment example state capture-only QA without provider settings | Passed. QA captured without credentials, ignored present ones and refused `live` | Historical baseline text in roadmap section 1 is unchanged |
| F1-07 Low | HTTP dates were ignored and long delays cut to one day | Seconds and all three HTTP-date forms are supported and never shortened. A delay past the deadline ends the notice | Passed for 172800 seconds, the three date forms and eleven missing, malformed or past values. Longer delays ended as `cancelled` or `uncertain` according to the earlier outcome | The delay applies to the refused notice. Others continue on their own schedule |

| Further check | Actual result |
|---|---|
| TypeScript, ESLint, production build | Passed. The build used an isolated copy without environment files |
| F1 regression | The 31 original F1 checks passed on the corrected schema, including rollback, replay, six concurrent workers, lease recovery, permissions and QA capture |
| Stalled worker | An authorized worker and its replacement sent the same key and body. The provider simulation produced one message and the late acknowledgement was refused |
| Upgrade of an existing F1 database | Seven notices in different states, all reservations, payments, refunds, histories and slots, and every function grant and owner were unchanged |
| Fresh database | All migrations in order produced the same schema as the upgrade. F1.1 stopped without changes when F1 was missing |
| E1 fixtures | Slots, reservations, payments, refunds and histories were identical before F1, after F1 and after F1.1 |
| Setup guide SQL | The role, environment, check and pause statements ran on a local copy. Role creation itself was verified with F1 |

Not exercised: the automatic worker start after a real booking, hosted Supabase and Vercel, and a real provider. Full manual regression and Playwright BDD remain deferred.

## F1.2 corrections and verification

The local checks ran on 2 January 2027 against the F1.2 changes subsequently committed as `e8bb807` on top of `578b25f`. Findings 2 to 4 were first reproduced with the unmodified code and the published checks. The checks used disposable loopback PostgreSQL 18.1 databases and simulated provider responses. F1.2 received READY TO COMMIT. The four follow-up findings and all seven original F1 findings are resolved locally.

| Finding | Original problem | Correction | Verification and actual result | Remaining limitation |
|---|---|---|---|---|
| F1.2-01 High · Unsafe rollout order | The guide enabled dispatch before the compatible build was deployed. Older deployments kept a working mailer login at their direct URLs and in the callback after a booking | One [rollout](./transactional-email-setup.md#roll-out-in-qa) for fresh and existing installations: pause, drain, close the old login, migrate, deploy, verify, resume. F1.2 uses the new login `annaguara_mailer_v2`. The rollback keeps dispatch paused and the queue intact | Passed. The SQL printed in the guides ran in order on two empty clusters, one per path. The real F1 and F1.1 workers could no longer read or change a notice, with an open session, a new session or the new variable. Bookings still queued two notices each | Not run on hosted QA. The Vercel steps were reviewed against its documentation only |
| F1.2-02 Medium · Credential failure did not pause | With an older stored sender, every 401 or 403 counted as a refused sender. Dispatch continued against an invalid key. Resend's 400 `API key is invalid` ended notices as `failed` or `uncertain` | Only `invalid_from_address` and a 403 that names the stored sender's domain as unverified stay limited to one notice. An invalid key pauses in every documented form | Passed for six credential refusals, each with an old sender and unknown outcome, an old sender and settled outcome, and a valid sender. Twelve repeated pauses left message, key, deadline and attempt count unchanged. All recovered after the key was corrected. Both sender refusals affected one notice and did not pause | Resend separates these cases only by message text. If it changes the wording of an unverified domain, dispatch pauses and waits for the operator |
| F1.2-03 Medium · Readiness checks | Both checks accepted replica-only triggers. The F1 check also accepted a trigger that calls another function and a mailer without schema USAGE. A missing E3.3 staff function was reported as `E1 incomplete` | Both compare complete trigger definitions and firing state. The [F1 check](../supabase/qa/check_email_outbox.sql) also covers all functions, owner rights, schema USAGE, each grant and unexpected access. Missing migrations, incomplete installations and permissions have separate results | Passed for 54 prepared states. For F1, each state also had a real booking and worker run. In 20 states notices were not created or not captured, and none of them was reported as `installed` | The check reads the catalog, not function bodies in full. Step 8 of the rollout adds a booking |
| F1.2-04 Low · `Retry-After` weekday | `Foo, 01 Jan 2099 00:00:00 GMT` was accepted and cancelled a valid notice | The three HTTP-date forms accept only their own weekday names | Passed. Every weekday works in all three forms. Eight invalid names were ignored, and the notice was retried after one minute. Seconds, long delays and deadlines are unchanged | A valid weekday name that does not match its date is accepted |

Documentation corrections: F1.1 is recorded as committed at `578b25f`. The guide now states that an expired lease token can still record a result until another worker takes over, and is rejected afterwards. Both cases were verified.

| Further check | Actual result |
|---|---|
| TypeScript, ESLint, production build | Passed. The build and type check used an isolated copy without environment files. No worker or email code appears in the browser bundles |
| F1 and F1.1 regression | The 31 F1 checks and 20 F1.1 checks passed with the new login. They cover all seven original findings, QA capture without credentials, offline QA with credentials present and the upgrade of existing rows |
| Drain | A worker authorized before the pause recorded its result. It could not claim or authorize anything new |
| E1 fixtures | Reservations, payments, refunds and histories were unchanged on both rollout paths and received no notices |

Not exercised: hosted Supabase, the pooler, Vercel, the automatic worker start after a hosted booking and a real provider.

## Pending F1 hosted acceptance

All hosted checks below remain pending. Follow the [email setup](./transactional-email-setup.md) once the QA rollout is authorized, and use fictional bookings. Full manual regression and the external Playwright suite remain deferred until QA implementation is complete.

1. Complete the nine [rollout steps](./transactional-email-setup.md#roll-out-in-qa) in order and record every result with project, date and evidence. Confirm that the E1 fixtures have no notices and that QA has no Resend settings.
2. Call the worker on the direct URL of an older deployment. Confirm 503 or 404. Make a booking there and confirm that the F1.2 worker captures its notices.
3. Book in English and in Slovenian. Confirm two captured rows each, the language, the wording and that the worker started without a manual call.
4. Call the worker with a correct and a wrong secret. Pause with `dispatch_enabled`, make a booking and confirm that its notices stay queued. Check the logs for personal data.
5. Ask the owner to approve the English and Slovenian wording.
