# AnnaGuara Project Plan

The current milestone is an interactive website prototype for the business owner.
The owner reviews the booking and administration experience before any backend
requirements are finalized. See [the manual testing checklist](MANUAL_TESTING.md).

## Delivery principles

- Slovenian (`/sl`) is the default locale; English is available at `/en`.
- Public content is accessible, responsive, and grounded in supplied facts only.
- Booking examples and administrative edits use only in-memory React state.
- The prototype has no data submission, email delivery, database requirement, or authentication.
- Appointment dates and times follow `Europe/Ljubljana`.
- Use only fictional details during the owner review.

## Phase 1 — Project initialization and dependencies

- [x] Set up Next.js App Router, strict TypeScript, Tailwind CSS, and ESLint.
- [x] Keep the existing dependencies and environment placeholders. The prototype runs without credentials.
- [x] Run TypeScript and ESLint checks.

## Phase 2 — Branding, design system, internationalization, and public website

- [x] Preserve the AnnaGuara palette, typography, lotus mark, and local imagery.
- [x] Keep the Slovenian and English routes and existing public pages.
- [x] Refine mobile navigation, service-card spacing, and keyboard access to the gallery.
- [x] Label the website as a prototype and disable the contact form and its submission endpoint.
- [x] Retain the contact handler and email adapter as dormant source code.

## Current milestone — Owner-review prototype

- [x] Add a bilingual booking preview with service preselection, calendar, example times,
  fictional details, payment selection, review, and a demonstration confirmation.
- [x] Link all appointment calls to action to the booking page and add a discreet
  administration link in the footer.
- [x] Add dashboard, calendar, availability, reservations, services, workshops, gallery,
  and settings views with fictional content.
- [x] Add bilingual service creation, editing, confirmed deletion, activation, and ordering.
  Preview JPEG, PNG, and WebP service photos locally in memory.
- [x] Share the service catalog across the public cards, booking, and administration during
  client-side navigation. Only active services appear in the public catalog and new bookings.
- [x] Block deletion when an active reservation or upcoming appointment references the service.
  Use the current service price for new bookings and keep the original price on existing payment records.
- [x] Reset the example catalog, photos, and administrative changes on a full page load.
- [x] Let the owner add, edit, and delete example slots. Changes appear in the admin
  calendar and dashboard during the current session.
- [x] Demonstrate exactly two payment methods for priced services: card payment for the full
  service price at booking and payment of the full service price at the appointment.
- [x] Accept zero-price services and label them Free or Brezplačno. Skip payment selection for
  these services and create them as pending demo reservations for manual confirmation. Show them
  in the administration overview and Reservations. Only priced bookings create payment records.
- [x] Support pending, confirmed, rejected, and cancelled reservation states with guarded transitions,
  localized actions and feedback, confirmation dialogs for rejection and cancellation, and an
  append-only status history in the shared in-memory demo state.
- [x] Use the administrator slot inventory as the booking source of truth. Pending and confirmed
  reservations block a slot; rejected and cancelled reservations release an existing, unexpired
  slot without recreating a removed slot. Keep booking, dashboard, availability, and calendar views synchronized.
- [x] Automatically confirm only the successful simulated card-payment path. Keep pay-at-appointment
  and free reservations pending until an administrator confirms them, without coupling reservation
  confirmation to payment settlement.
- [x] Add pending counts and quick confirmation to the dashboard. Distinguish pending, confirmed,
  and available appointments in the admin calendar and retain closed reservations in history.
- [x] Add a fictional payments ledger with metrics, filters, status changes, payment/refund history,
  terminal refunds, and a simulated full-refund path when a paid reservation is cancelled. Exclude
  unpaid rejected or cancelled reservations from outstanding-payment totals.
- [x] Rename admin availability to Appointments (Termini) while retaining the existing route.
  Derive available, pending and booked rows and counters from the shared schedule, with date filtering,
  start/end times, duration and status-specific actions.
- [x] Split reservation management into active (upcoming or ongoing) and historical (past, rejected
  or cancelled) records. Preserve original service name, duration, price, payment reference and histories.
- [x] Offer release or removal of the source appointment when rejecting or cancelling a reservation.
  Apply the reservation transition, slot disposition and any simulated full refund together.
  Release requires an existing, future, conflict-free appointment. A failed release keeps it unavailable.
- [x] Validate single-practitioner appointment intervals across all services in the provider for
  creation, editing, service duration changes and final booking. Allow adjacent intervals, reject
  overlapping intervals, and distinguish an available duplicate from an occupied appointment.
- [x] Resolve start times in Europe/Ljubljana, refresh the shared clock, exclude expired slots, and
  recheck availability and time at submission. Use actual elapsed service duration, including
  overnight appointments. Invalid spring-forward times are rejected and ambiguous fall-back times
  use the earlier occurrence in this prototype.
- [x] Show multiple calendar status indicators per day with a legend, chronological appointment
  details and date-preserving navigation to the appointment editor. Count available upcoming
  appointments, active pending reservations, upcoming confirmed reservations and active services
  on the dashboard.
- [x] Add shared in-memory settings to enable or disable each payment method and edit the
  bilingual cancellation and refund policy. Refreshing restores the defaults.
- [x] Provide a manual walkthrough for the owner.
- [x] Validate the production build and smoke-check both locales, booking links,
  service preselection, administration routes, and the disabled contact endpoint.
- [ ] Complete the manual interaction and viewport checks on desktop, tablet, and phone.
- [ ] Collect owner feedback and approve the requirements for a live system.

The prototype does not send reservation confirmations or status notifications. Branded Slovenian
and English email delivery, retry handling, and an auditable delivery log remain a future production
integration using the existing dormant email adapter or its approved replacement.

## Meditation module roadmap

- [x] **Meditation Phase 1 — Public catalog.** Add `/sl/meditations` and `/en/meditations`,
  desktop and mobile navigation, a footer link, and a responsive catalog with free and paid filters.
  Use fictional bilingual entries, illustrative local covers, and demo-only preview, download,
  and purchase buttons. Publish only active entries, sorted by display order.
- [x] **Meditation Phase 2 — Demo catalog administration.** Add `/sl/admin/meditations`
  and `/en/admin/meditations` for creation, editing, confirmed deletion, activation, ordering,
  pricing, and local cover previews. Validate the bilingual fields and reuse the shared catalog
  state across public and administration routes in the same locale. A full reload restores the examples.
- [x] **Meditation Phase 3 — Local MP3 playback and free downloads.** Validate separate full
  recordings and previews up to 100 MB. Keep files in the locale's demo state and use temporary
  object URLs for playback and free downloads. Public paid cards use only their separate preview.
  A full reload clears attachments. Use fictional or non-confidential audio for prototype testing.
- [x] **Meditation Phase 4 — Demo purchases and downloads.** Add simulated full card checkout
  using fictional details. Unlock full paid audio and downloads for the current locale session.
  Record digital sales separately from appointment payments and keep the original price on each
  sale. Simulated refunds end the demo entitlement. Previously downloaded files stay on the device.
- [ ] **Production paid access (deferred).** Client-side demo state is accessible to the browser,
  so use only fictional or non-confidential recordings. Genuine paid protection requires private
  server-side storage, verified Stripe payments, and server-side authorization before issuing
  playback or download links. Protect live editing, review the owner's final media, and test
  refund, purchase, and playback flows before enabling live sales.

## Phase 3 — Supabase database schema, authentication, and security policies (deferred)

- [ ] Add SQL migrations for the complete PostgreSQL schema, constraints, indexes, triggers, and audit fields.
- [ ] Add overlap exclusion and atomic workshop-capacity safeguards.
- [ ] Add Row Level Security policies with private customer data and server-only privileged operations.
- [ ] Add Supabase browser/server clients and server-side administrator authorization.
- [ ] Add local seed data and administrator bootstrap documentation.
- [ ] Run database and application checks.

## Phase 4 — Live administration and availability management (deferred)

- [ ] Implement protected locale-aware login, password reset, logout, and session handling.
- [ ] Build the dashboard overview, responsive sidebar, activity summary, and calendar views.
- [ ] Implement recurring availability, generated slots, breaks, holidays, and vacation blocks.
- [ ] Enforce authorization in server actions and route handlers.
- [ ] Run TypeScript, ESLint, and admin authorization tests.

## Phase 5 — Live appointment booking (deferred)

- [ ] Build the service/date/time/details/review/confirmation booking flow.
- [ ] Implement UTC persistence and Europe/Ljubljana display semantics.
- [ ] Implement server validation, rate limiting, transactional booking, and secure cancellation tokens.
- [ ] Implement booking administration, rescheduling, status changes, notes, manual entry, and CSV export.
- [ ] Run booking, overlap, validation, concurrency, and cancellation tests.

## Phase 6 — Workshops and registrations (deferred)

- [ ] Implement public workshop discovery and registration.
- [ ] Implement workshop CRUD, schedule, capacity, price, deadline, and registration management.
- [ ] Enforce capacity atomically during concurrent registration attempts.
- [ ] Run workshop capacity and registration tests.

## Future production payments (deferred)

- [ ] Record reservations, versioned prices, payment attempts, refunds, and reconciliation
  events in Supabase PostgreSQL with an auditable history.
- [ ] Create Stripe Checkout sessions on the server. Validate the payable amount and currency against
  the reservation, stored price, and selected payment method before creating a session. Use idempotency
  keys for payment creation and refund requests. [Stripe Checkout](https://docs.stripe.com/payments/checkout)
- [ ] Verify webhook signatures against the raw request body. Deduplicate event IDs in the database
  and reconcile status changes with the provider. Treat browser redirects as display-only signals.
  [Stripe webhooks](https://docs.stripe.com/webhooks) · [Checkout fulfillment](https://docs.stripe.com/checkout/fulfillment)
- [ ] Configure Stripe payouts to the owner’s verified Slovenian business TRR in the Stripe Dashboard
  and reconcile payouts against settled card payments. The TRR is the merchant payout destination.
  [Stripe payouts](https://docs.stripe.com/payouts)
- [ ] Gate refunds behind administrator authorization. Validate the refundable amount, retain
  a record of each request, and reconcile its outcome. [Stripe refunds](https://docs.stripe.com/refunds)
- [ ] Agree on invoicing and fiscal verification for the Slovenian sole proprietorship with the owner,
  accountant, and legal adviser before enabling any payment method. Confirm how the rules apply to
  card payments, on-site payments, cancellations, and refunds. [FURS fiscal verification guidance](https://www.fu.gov.si/nadzor/podrocja/davcne_blagajne_in_vezane_knjige_racunov_vkr/)

## Phase 7 — Gallery, website settings, and email notifications (deferred)

- [ ] Implement Supabase Storage uploads, validation, ordering, descriptions, categories, and deletion.
- [ ] Implement editable bilingual content, contact details, social links, policies, and booking settings.
- [ ] Integrate Resend with branded bilingual templates and auditable delivery results.
- [ ] Add a documented Vercel Cron reminder endpoint protected by `CRON_SECRET`.
- [ ] Run storage, settings, and email-adapter tests.

## Phase 8 — Production security, GDPR, accessibility, and SEO (deferred)

- [ ] Complete rate limits, secure headers, retention settings, data export/deletion, and cookie consent review.
- [ ] Complete structured data, metadata, performance, image, and crawlability checks.
- [ ] Complete accessibility audit and keyboard/screen-reader repairs.
- [ ] Run security, accessibility, and SEO checks.

## Phase 9 — Production regression verification (deferred)

- [ ] Verify public pages, language switching, navigation, form validation, and mobile layouts.
- [ ] Verify booking concurrency, unavailable slots, duplicate prevention, admin access, and CRUD workflows.
- [ ] Verify workshop registration and capacity protection.
- [ ] Use an isolated test database for checks involving persisted data.

## Phase 10 — Production documentation and deployment preparation (deferred)

- [ ] Complete README setup, architecture, Supabase, admin, email, testing, security, and Vercel guidance.
- [ ] Verify clean install, migration, seed, build, and test commands.
- [ ] Document remaining credentials, operational setup, and known limitations.
- [ ] Perform final production-readiness review without deploying or mutating production data.

## Current status

- Active milestone is the owner-review prototype. Database work and deployment require a later decision.
