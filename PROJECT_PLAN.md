# AnnaGuara Project Plan

This document tracks the incremental delivery of the AnnaGuara bilingual wellness,
creative workshop, and booking platform. Each phase must leave the application in a
working state and pass the relevant TypeScript, lint, and automated checks.

## Delivery principles

- Slovenian (`/sl`) is the default locale; English is available at `/en`.
- Public content is accessible, responsive, and grounded in supplied facts only.
- Personal data and privileged Supabase operations remain server-side.
- Timestamps are stored in UTC and presented in `Europe/Ljubljana`.
- Production integrations use real providers; missing credentials are surfaced clearly.
- Database migrations are additive and must not be run against production without approval.

## Phase 1 — Project initialization and dependencies

- [ ] Initialize the latest stable Next.js App Router project with strict TypeScript.
- [ ] Configure Tailwind CSS, ESLint, import aliases, and production scripts.
- [ ] Install the required UI, forms, validation, Supabase, email, and i18n dependencies.
- [ ] Add `.env.example` and harden `.gitignore` without adding credentials.
- [ ] Establish the scalable application directory structure.
- [ ] Run TypeScript and ESLint checks.

## Phase 2 — Branding, design system, internationalization, and public website

- [ ] Implement the AnnaGuara color, type, spacing, focus, motion, and component system.
- [ ] Add original, locally stored hero and supporting visual assets.
- [ ] Configure `next-intl` locale routing for exactly `sl` and `en`.
- [ ] Add translated navigation, language switching, validation copy, and public content.
- [ ] Build the Home, About, Services, Gallery, Contact, Privacy, and Terms pages.
- [ ] Add a responsive navigation, mobile menu, professional footer, and social placeholders.
- [ ] Build reusable service, workshop, gallery, testimonial, and contact components.
- [ ] Add metadata, canonical/hreflang links, structured data, sitemap, robots, 404, loading, and error states.
- [ ] Verify keyboard use, responsive behavior, reduced motion, and WCAG 2.2 AA fundamentals.
- [ ] Run TypeScript, ESLint, build, and relevant smoke checks.

## Phase 3 — Supabase database schema, authentication, and security policies

- [ ] Add SQL migrations for the complete PostgreSQL schema, constraints, indexes, triggers, and audit fields.
- [ ] Add overlap exclusion and atomic workshop-capacity safeguards.
- [ ] Add Row Level Security policies with private customer data and server-only privileged operations.
- [ ] Add Supabase browser/server clients and server-side administrator authorization.
- [ ] Add local seed data and administrator bootstrap documentation.
- [ ] Run database and application checks.

## Phase 4 — Administration dashboard and availability management

- [ ] Implement protected locale-aware login, password reset, logout, and session handling.
- [ ] Build the dashboard overview, responsive sidebar, activity summary, and calendar views.
- [ ] Implement recurring availability, generated slots, breaks, holidays, and vacation blocks.
- [ ] Enforce authorization in server actions and route handlers.
- [ ] Run TypeScript, ESLint, and admin authorization tests.

## Phase 5 — Customer appointment booking system

- [ ] Build the service/date/time/details/review/confirmation booking flow.
- [ ] Implement UTC persistence and Europe/Ljubljana display semantics.
- [ ] Implement server validation, rate limiting, transactional booking, and secure cancellation tokens.
- [ ] Implement booking administration, rescheduling, status changes, notes, manual entry, and CSV export.
- [ ] Run booking, overlap, validation, concurrency, and cancellation tests.

## Phase 6 — Workshops and registrations

- [ ] Implement public workshop discovery and registration.
- [ ] Implement workshop CRUD, schedule, capacity, price, deadline, and registration management.
- [ ] Enforce capacity atomically during concurrent registration attempts.
- [ ] Run workshop capacity and registration tests.

## Phase 7 — Gallery, website settings, and email notifications

- [ ] Implement Supabase Storage uploads, validation, ordering, descriptions, categories, and deletion.
- [ ] Implement editable bilingual content, contact details, social links, policies, and booking settings.
- [ ] Integrate Resend with branded bilingual templates and auditable delivery results.
- [ ] Add a documented Vercel Cron reminder endpoint protected by `CRON_SECRET`.
- [ ] Run storage, settings, and email-adapter tests.

## Phase 8 — Security, GDPR, accessibility, and SEO

- [ ] Complete rate limits, secure headers, retention settings, data export/deletion, and cookie consent review.
- [ ] Complete structured data, metadata, performance, image, and crawlability checks.
- [ ] Complete accessibility audit and keyboard/screen-reader repairs.
- [ ] Run security, accessibility, and SEO checks.

## Phase 9 — Regression verification

- [ ] Verify public pages, language switching, navigation, form validation, and mobile layouts.
- [ ] Verify booking concurrency, unavailable slots, duplicate prevention, admin access, and CRUD workflows.
- [ ] Verify workshop registration and capacity protection.
- [ ] Use an isolated test database for checks involving persisted data.

## Phase 10 — Documentation and deployment preparation

- [ ] Complete README setup, architecture, Supabase, admin, email, testing, security, and Vercel guidance.
- [ ] Verify clean install, migration, seed, build, and test commands.
- [ ] Document remaining credentials, operational setup, and known limitations.
- [ ] Perform final production-readiness review without deploying or mutating production data.

## Current status

- Active scope: Phase 1 and Phase 2.
- Production deployment: not authorized or attempted.
- Production database operations: not authorized or attempted.
