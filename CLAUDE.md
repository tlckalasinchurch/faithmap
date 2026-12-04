# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

# FaithMap — Project Development & AI Engineering Standard

**Product:** FaithMap (`ระบบบริหารพันธกิจคริสตจักรและรายงานพันธกิจบ้าน`)  
**Strategic Direction:** Option C — Clean Slate / 100% Full Replacement (`CD-09`, `DEC-14`)  
**Pilot Target:** Kalasin Province, Thailand (จังหวัดกาฬสินธุ์)  
**Timezone:** `Asia/Bangkok` (UTC+7) (`CD-05`)  
**Primary Stack:** Next.js (App Router, TypeScript) + Neon PostgreSQL 16+ + Drizzle ORM (`DEC-11`)

---

## 0. Commands & Code Architecture

### Repository layout caveat
The repo root is the working app; CI (`.github/workflows/ci.yml`) runs here. `faithmap/` is a nested git repo recorded as a gitlink with no `.gitmodules`, and the files under `faithmap-v3-wt/` are tracked by this repo (not untracked). Do not edit them by mistake when working on the root app. Branch-specific observation (2026-12-04, `redesign/faithmap-v4` vs `origin/main`): `redesign/faithmap-v4` has no root `vercel.json` (the copy with the cron schedule is in `faithmap/`), while `origin/main` has one at the root. That schedule calls `send_reminders`, which `origin/main`'s job route handles and this branch's does not.

`AGENTS.md` warns that this Next.js version (16.x) has breaking changes. Before writing Next.js code, read the guides in `node_modules/next/dist/docs/`. `next dev` re-adds that block to `AGENTS.md`.

### Commands (Node 22)
```bash
npm run dev            # next dev; with DATABASE_URL unset it uses local PGlite in .data/faithmap-pg
npm run typecheck      # tsc --noEmit (`npm run lint` is the same command; there is no ESLint)
npm test               # vitest run; the committed config uses the node environment and collects tests/**/*.test.ts and *.test.tsx
npx vitest run tests/time-bangkok.test.ts       # one file
npx vitest run tests/gate2-passkeys.test.ts -t "<test name>"   # one test
npm run build
npm run db:migrate     # apply ./drizzle to DATABASE_URL (the only way a real Postgres is migrated)
npm run db:seed | db:bootstrap-admin | check:line-config
npx drizzle-kit generate   # new migration from src/server/db/schema.ts → ./drizzle
```
On this Windows checkout the `&` in the folder path breaks the `npx`/npm `.cmd` shims. Run tools through node directly: `node node_modules/vitest/vitest.mjs run [file]` and `node node_modules/typescript/bin/tsc --noEmit`.
Testing against real PostgreSQL 16 (mirrors CI):
- `FAITHMAP_TEST_DATABASE_URL=postgresql://…/faithmap_test…` is required. The database name must contain `faithmap_test`, because the helper drops and recreates the `public` schema.
- With that variable set, `npm test` also runs `tests/real-postgres.test.ts`.
- With `FAITHMAP_TEST_ALL_POSTGRES=1` added, every route suite runs on Postgres instead of PGlite: `npx vitest run --fileParallelism=false --exclude tests/real-postgres.test.ts`. The run fails loudly if the URL is missing or invalid; it never falls back to PGlite.

### Architecture
- **Two front-ends, one API.** `src/app/page.tsx` mounts `components/FaithMapApp.tsx`, the role-gated tabbed web app. `src/app/mini/page.tsx` mounts `components/mini/MiniApp.tsx`, the LINE MINI App/LIFF mobile client. Both are client components that call `/api/v1/*` through `src/lib/api-client.ts`.
- **LIFF adapters.** `src/lib/liff/select.ts` picks a `real`, `mock` or `unavailable` adapter from env, so the MINI app runs outside LINE. `offline-drafts.ts` keeps local draft resilience.
- **Route handlers stay thin.** Each `src/app/api/v1/<area>/route.ts` follows the same steps: `requireAuth(req)` (session cookie plus same-origin/CSRF, in `server/http/session.ts`), then `readJsonBody` with per-area byte limits, then zod `schema.ts` with an action-discriminated union (e.g. `auth` and `reports` dispatch on `action`), then a `server/modules/<area>/service.ts` call, and finally `handleRouteError`. Mutations may be wrapped in `runWithIdempotency` (from the `Idempotency-Key` header). Throw `AppError(status, CODE, thaiMessage)` so users see Thai text, never raw errors.
- **Business rules live in services.** The report state machine (draft → submitted → supervisor review → Body Leader approval, plus admin unblock) is in `modules/reporting/service.ts`. Authorization and PII masking (`DEC-06`) are in `modules/authz/policy.ts`. Period and week math must go through `modules/time/bangkok.ts`, never local `Date` arithmetic.
- **DB runtime.** `server/db/client.ts` chooses node-postgres for `postgres(ql)://` URLs (TLS verified for non-local hosts) and PGlite otherwise, both typed as one Drizzle DB. The schema is in `server/db/schema.ts`; SQL history is in `./drizzle`, which includes immutability triggers. The app never migrates a real database on request: `assertMigrated` returns 503 instead. Only local PGlite outside production migrates itself on start-up.
- **LINE outbox.** `dispatchNotification` only writes the in-app row and a `line_dispatches` row with status `queued`; it never calls LINE, because it often runs inside a DB transaction. After the transaction commits, the service calls `deliverQueuedLineDispatches(db)`, which claims each row, sends it, and retries up to `MAX_LINE_DELIVERY_ATTEMPTS`. A new caller that dispatches must call it after commit.
- **Scheduled jobs.** `POST /api/internal/jobs/[jobName]` is guarded by `CRON_SECRET` (`server/http/cron-auth.ts`) and handles `cutoff_check`, `generate_meeting_brief` and `cleanup_auth_data`.
- **Tests.** Tests are named by gate or phase (`gateN-*`, `phaseN-*`) to match the docs' acceptance gates. Route-level tests use `tests/helpers/route-test-db.ts`, which gives each suite an isolated temp PGlite or the scratch Postgres. Passkey tests use `helpers/software-authenticator.ts`.
- **Env names** are listed in `.env.example`. `FAITHMAP_DEMO_MODE` enables the demo account switcher and seed. `LINE_OA_CHANNEL_ACCESS_TOKEN` unset means LINE messages are simulated in a delivery log.

### Browser checks
`scripts/e2e-mini.mjs` and `scripts/e2e-mini-report.mjs` need a dev server started with
`NEXT_PUBLIC_FAITHMAP_MOCK_LIFF=true FAITHMAP_DEMO_MODE=true npx next dev -p 3100`
(on this Windows checkout, set the variables in the shell and run Next through `node`),
then `node scripts/e2e-mini.mjs <outDir>`. They load `playwright`, which is neither listed in `package.json` nor installed in `node_modules`.

### Rules that span files
- **Field-point personal data:** `src/lib/kalasin-field-points.ts` holds real names and phone numbers. Within `src/`, only `src/server/**` may import it; the UI uses `/api/v1/team-field-points` (guarded by `tests/client-no-field-point-data.test.ts`).
- **Navigation:** `components/shell/nav.ts` builds menus from role and assignments. It only controls what is shown; the API enforces permissions. When removing a screen from a role, check in-app links to it.
- **Design system:** `DESIGN.md` documents the UI system; its tokens are copied from `src/app/globals.css` and `tailwind.config.ts`. `tests/ui-design-tokens.test.ts` keeps the colours in those two files identical; it does not check `DESIGN.md`. Where `DESIGN.md` and `.claude/rules/03-ui-ux-design-standards.md` differ, report it.

---

## 1. Core FaithMap Business Rules & Principles

1. **Flexible Leadership Structure:**
   - House mission groups can have multiple steward configurations (`group_leader`, `care_leader`, `coordinator`).
   - **Never enforce** every group to use an identical leadership structure.
   - Supervisor fallback: If no active Care Leader or Coordinator exists, submitted reports route directly to the Body Leader (`CD-03`).
2. **Report Lifecycle & Approval Rules:**
   - **Draft Autosave:** Autosave never submits a report and never changes status from `draft` (`CD-01`).
   - **Final Approver:** Only an active Body Leader can approve reports (`CD-02`).
   - **No Auto-Approval:** Never auto-approve any report under any condition (`CD-08`).
   - **No Self-Approval:** A user cannot approve their own submitted report (`DEC-05`).
   - **Weekly Cadence:** Reporting week is Monday 00:00 ICT to Sunday 23:59 ICT (`DEC-02`). Reporting deadline is **Sunday 20:00 ICT**, and immutable Meeting Brief generates **Sunday 20:30 ICT** (`DEC-01`).
3. **Accessibility for Elderly / Non-Technical Users:**
   - Prioritize simple everyday Thai vocabulary over technical jargon.
   - Large touch targets (minimum 48×48px), clear visual hierarchy, minimal steps.
   - LINE Login / LIFF as primary mobile entry point (`DEC-03`) with password/passkey fallback.
4. **Data Integrity & Governance:**
   - Option C Clean Slate: Zero reuse of legacy Puntakit code, database schemas, auth, or endpoints (`CD-09`).
   - PII protection: Member phone, address, and absence notes are strictly restricted to direct stewards and Body Leader (`DEC-06`).
   - Explicit consent required for visitor outreach (`DEC-10`).

---

## 2. AI Engineering Skills Ecosystem Integration

When operating in the `Faithmap` workspace, the agent MUST orchestrate the 5 installed tools across every phase of development:

### A. Superpowers — Engineering Discipline & Workflow
Use the corresponding Superpower skill at each phase of development:
- **Requirements & Clarification:** Invoke `brainstorming` before making architectural assumptions.
- **Planning:** Invoke `writing-plans` for any multi-step task or feature; invoke `executing-plans` for disciplined step-by-step execution.
- **Development:** Enforce `test-driven-development` for business logic and core rules.
- **Bug Fixing:** Enforce `systematic-debugging` (investigate root causes; never guess).
- **Code Review:** Invoke `requesting-code-review` and `receiving-code-review` with verified evidence.
- **Branch Management:** Use `using-git-worktrees` for isolated feature branches and `finishing-a-development-branch` upon completion.
- **Verification:** Always invoke `verification-before-completion` with proof of running tests and typechecks before reporting success.

### B. Claude-Mem — FaithMap Project Memory
- **Session Start:** Query memory (`claude-mem`) for FaithMap architecture decisions, schema definitions, and completed milestones before starting work.
- **Session Wrap:** Record new architectural choices, resolved issues, and pending tasks.
- **Zero Credentials Rule:** Never write passwords, tokens, API keys, or real personal information to memory.
- **Governance:** Approved project documents (`docs/*.md`) always supersede past auto-memory notes if conflicts arise.

### C. Frontend UI/UX Skills Ecosystem
All frontend UI work must use the registered UI/UX skills (installed 2026-11-17):
- **Impeccable:** Primary skill for designing, redesigning, shaping, critiquing, auditing, polishing, simplifying, hardening, or animating frontend interfaces. Handles UX review, hierarchy, layout, typography, color, motion, UX copy, accessibility, responsive behavior, edge cases, and design system documentation.
- **design-taste-frontend:** Anti-slop frontend skill (v2.5.1) for building professional company websites. Enforces strict no-slop house style with real-browser inspection. Use for landing pages, marketing sites, portfolios, product pages, SaaS, AI, developer-tool sites, or when pages look generic/templated/AI-made.
- **frontend-design:** Guidance for distinctive, intentional visual design when building new UI or reshaping existing ones. Helps with aesthetic direction, typography, and avoiding templated defaults.
- **ui-ux-pro-max:** Comprehensive UI/UX design intelligence with searchable data: 80 styles, 192 product palettes, 74 font pairings, 120 UX guidelines, 105 icons, 17 GSAP presets, 25 chart types, and 22 stacks.
- **grill-me:** Extracts what the user actually wants through one-question-at-a-time interview until ~95% confidence about underlying intent. Use for underspecified asks or to stress-test thinking.
- **grilling:** Grill the user relentlessly about a plan, decision, or idea. Use when the user wants to stress-test their thinking.

**Design Philosophy:** Modern Minimal, Premium Product Quality, Mobile-First, Highly Accessible.
**Anti-AI-Slop:** Strict prohibition against generic purple gradients, gratuitous card nesting, arbitrary glow effects, or unreadable thin typography.
**Typography & Touch:** Legible Thai fonts, minimum 16px body text, minimum 48px tap targets for elderly group leaders.
**Verification:** Invoke `impeccable` or `design-taste-frontend` skill to verify UI compliance before concluding any frontend work.

### D. Task Observer — Continuous Improvement
- **Pinned Observation Root:** `C:\Users\Administrator\Desktop\05 - Church & Ministry\00 - Projects\Faithmap\skill-observations`
  - Observation log: `C:\Users\Administrator\Desktop\05 - Church & Ministry\00 - Projects\Faithmap\skill-observations\observation-log\`
  - Review tracker: `C:\Users\Administrator\Desktop\05 - Church & Ministry\00 - Projects\Faithmap\skill-observations\last-review-date.txt`
- **Session Start Protocol:** Before making the first tool call of any session, invoke the `task-observer` skill and execute its Session Start Protocol anchored to the pinned observation root above.
- **Observation Logging:** Log recurring friction, user corrections, and tool failure patterns into `skill-observations/observation-log/`.
- **Safety:** Do not alter business logic or create/modify skill files without explicit human approval.

### E. Skills.sh — Skill Discovery
- When specialized domain expertise is needed (e.g. Next.js App Router nuances, Drizzle ORM query tuning, PostGIS queries, LINE LIFF SDK), use `npx skills find <query>` to discover verified skills.
- Review source code and obtain explicit user approval before installing any new skill.

---

## 3. Mandatory 6-Phase Development Workflow

Every development task in FaithMap must follow these 6 phases:

```
[Phase 1: Understand] ──> [Phase 2: Analyze] ──> [Phase 3: Plan]
          │
          ▼
[Phase 4: Implement] ──> [Phase 5: Verify]  ──> [Phase 6: Learn]
```

1. **Phase 1 — Understand:** Read approved requirements in `docs/` (`FAITHMAP_PRD.md`, `FAITHMAP_DECISION_REGISTER.md`, `FAITHMAP_DOMAIN_MODEL.md`). Query `claude-mem`.
2. **Phase 2 — Analyze:** Evaluate dependencies, security/permission implications (`FAITHMAP_SECURITY_AND_PERMISSION_MODEL.md`), and identify regression risks.
3. **Phase 3 — Plan:** Formulate a structured implementation plan with clear acceptance criteria and test strategies (`FAITHMAP_TEST_STRATEGY.md`).
4. **Phase 4 — Implement:** Write clean, modular, typed TypeScript code. Enforce TDD for core state machines and business rules. No fabricated mock data.
5. **Phase 5 — Verify:** Run type checking, unit/integration tests, build verification, and Impeccable design audit. Verify with actual command outputs.
6. **Phase 6 — Learn:** Update documentation, record key decisions in `claude-mem`, and summarize observations via Task Observer.

---

## 4. Safety & Security Rules

- **Zero Data Loss:** Never drop, truncate, or overwrite production data or approved baseline specifications.
- **No Unverified Claims:** Never report a test as passed without running it in the current session.
- **No Secret Exposure:** Never commit `.env` secrets, credentials, or LINE channel secrets to Git.
- **Strict Scope Boundaries:** Modify only files within the authorized task scope.
