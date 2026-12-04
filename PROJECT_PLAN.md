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
  fictional details, review, and a demonstration confirmation.
- [x] Link all appointment calls to action to the booking page and add a discreet
  administration link in the footer.
- [x] Add dashboard, calendar, availability, reservations, services, workshops, gallery,
  and settings views with fictional content.
- [x] Let the owner add, edit, and delete example slots. Changes appear in the admin
  calendar and dashboard during the current session.
- [x] Provide a manual walkthrough for the owner.
- [x] Validate the production build and smoke-check both locales, booking links,
  service preselection, administration routes, and the disabled contact endpoint.
- [ ] Complete the manual interaction and viewport checks on desktop, tablet, and phone.
- [ ] Collect owner feedback and approve the requirements for a live system.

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
