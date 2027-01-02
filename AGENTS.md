<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->

## AnnaGuara development

- Verify the branch and working tree first. Work exclusively on `qa` unless explicitly instructed otherwise. Preserve unrelated user changes.
- Start every development session with `docs/project-status.md`. Use the repository as the handoff, without relying on chat history. Read only the relevant roadmap section and phase setup instructions, then inspect the affected source and SQL migrations before implementation.
- Limit changes to the requested phase. Preserve the existing architecture, English and Slovenian support, and approved visual design.
- Preserve Supabase RLS, authenticated staff sessions, TLS certificate verification and existing security boundaries. Never expose credentials or customer information. Persistent mode must never silently fall back to demo data.
- Changing environment variables, hosted databases, production or `main` requires explicit authorization. Committing, pushing or deploying also requires explicit authorization. Leave the separate Playwright automation repository untouched unless explicitly requested.
- After each completed implementation phase, update the relevant sections of `docs/project-status.md`, `docs/production-roadmap.md`, `docs/qa-test-results.md` and the phase setup guide. Record implementation status, required configuration and migrations (including when none are needed), known limitations, verification, outstanding checks and next steps. Separate local results, hosted QA evidence and pending acceptance. Mark a test passed only after execution.

### Shared agent workflow

- These rules apply equally to Claude Code and OpenAI Codex. Change shared rules in this file only.
- One agent modifies the working tree at a time. Before starting, check `git status` and the handover in `docs/project-status.md`. Leave another session's unfinished changes intact.
- Every completed implementation phase requires documentation updates. Every handover in `docs/project-status.md` records the implementation status, Git revision (and whether changes are uncommitted), migration status, required configuration, completed checks, pending checks and the next step.
- Record migration creation and hosted application separately. A SQL file in the repository, a commit or a deployment is no evidence that a hosted database has the migration. State the project, date and evidence when it is applied, otherwise write "hosted application unverified".
- Never claim hosted verification without evidence from the owner or an executed hosted check.
- QA and local environments capture email. Never configure them to send external email.
