# FaithMap V3 — Repository Audit (Phase 0)

**Status:** Draft, read-only audit · **Date:** 2026-11-17 · **Auditor:** Claude Code session
**Scope of changes made by this audit:** documents only. No source, schema, migration, configuration or deployment file was changed by Phase 0. (The working tree also holds earlier, unrelated, uncommitted UX/accessibility edits; see A-04.)

Evidence labels: **VERIFIED** (command run this session, command shown), **ASSUMPTION** (believed, not checked), **NOT VERIFIED**, **BLOCKER**.

---

## 1. Git and repository state

| ID | Finding | Evidence |
|---|---|---|
| A-01 | **Two working copies of the same remote exist on this machine.** Root `Desktop\Faithmap` (branch `claude/vigilant-noether-4fn1g1`, HEAD `def4e2f`) and a nested clone `Desktop\Faithmap\faithmap` (branch `main`, HEAD `d528d3d`). Both have `origin = github.com/tlckalasinchurch/faithmap`. | VERIFIED: `git branch --show-current`, `git rev-parse --short HEAD`, `git remote -v` in both. |
| A-02 | **The root copy is stale, not a different lineage.** `git merge-base HEAD origin/main` = `def4e2f3` = root HEAD, so root is an ancestor of `origin/main` (33 vs 46 commits). The nested clone is at `origin/main` (`d528d3d`). The authoritative code baseline for V3 is therefore `d528d3d` (the V3 Blueprint names the same SHA). | VERIFIED: `git merge-base`, `git log origin/main \| wc -l` (46). |
| A-03 | **The root index tracks the nested clone as a gitlink** (`160000 d528d3d… faithmap`, shown as `Am faithmap`). A commit from the root copy would record a submodule pointer to a repo that has no `.gitmodules`. | VERIFIED: `git ls-files -s faithmap`, `git status --short`. |
| A-04 | **Nested working tree is dirty.** Staged: `M CLAUDE.md`. Unstaged: 8 modified files and 2 untracked files from an earlier remediation task (dashboard scope labels, aria-labels, a test). Not part of V3. | VERIFIED: `git status --short` in `faithmap/`. |
| A-05 | **V3 branch** `origin/product/ministry-management-v3-spec` = 3 documentation-only commits on top of `d528d3d` (`930756c` spec, `f1df248` blueprint, `8afd31a` decisions; 3 files, +522/−73). Not checked out locally; read with `git show`. Remote refs reflect the last fetch; **no fetch was run**. | VERIFIED: `git log`, `git merge-base`, `git diff --stat origin/main...origin/product/…`. |
| A-06 | **Pull requests:** one PR exists (#1, merged 2026-11-15). No PR for the V3 branch. | VERIFIED: `gh pr list --state all`. |
| A-07 | **CI** (`.github/workflows/ci.yml`): typecheck, `npm test` (PGlite + real PostgreSQL 16), all suites on PG16, build, `check:bundle`, `check:safeguards`. Triggers: push to `main` and `claude/**`, and `pull_request`. **A push to `product/**` alone does not run CI.** Latest runs for `d528d3d` on `main` and the claude branch: `success`. | VERIFIED: file read; `gh run list`. Results are GitHub-reported, not re-run here. |

## 2. Documentation audit

Documents read in full: `FAITHMAP_PRODUCT_SPECIFICATION_V3.md` (FM-13), `FAITHMAP_IMPLEMENTATION_BLUEPRINT_V3.md` (FM-14), `FAITHMAP_DECISION_REGISTER.md` (V3 branch, 60 lines, and `origin/main`, 82 lines). Consulted: Domain Model, PRD (FR-02.2, FR-07.2), Master Execution Status, CI, `docs/` listing. **Not re-read line by line in this audit:** System Architecture, Database Design, Security and Permission Model, API Contracts, UX/UI Specification, Phased Implementation Plan (listed in the prompt; they are the Phase 1 inputs).

| ID | Finding | Evidence |
|---|---|---|
| D-01 | **The V3 Decision Register dropped the definitions it says remain in force.** It states CD-01–CD-10 and DEC-01–DEC-20 "remain in force", but the V3 file contains no row that defines any of them (0 defining rows for CD-01, CD-09, DEC-06, DEC-15…DEC-20, Q-16). `origin/main` defines them (82 lines vs 60). | VERIFIED: `grep -c` per ID on both versions. |
| D-02 | **Care is a docs/code conflict.** Domain Model: depth is `Organization → Body → Group`; Care Leaders are "Group Assignments, not organizational levels"; `Assignment.scope_type ('body' \| 'group')`. Code: table `cares`; `house_mission_groups.care_id` (nullable, `ON DELETE SET NULL`); `assignments.scope_type` CHECK allows `body`, `care`, `group`; table `care_body_mappings`. The nullable FK is evidence that code treats Care as optional, but it is **not** an owner decision. | VERIFIED: `DOMAIN_MODEL.md` lines 11 and 42; `schema.ts` lines 193–194, 256, 383, 410–418. |
| D-03 | **Existing features have no home in V3 docs:** Meeting Brief (immutable, Sunday 20:30), Kalasin map and Team G field points (DEC-17), data ingestion / data-quality center, passkeys, LINE registration approval and linking. Spec and Blueprint mention "Meeting Brief" 0 times, "field point/Team G" 0, "passkey" 0. | VERIFIED: `grep -ciE` on both V3 files. |
| D-04 | **Instruction files are stale.** `.claude/rules/02-faithmap-business-rules.md` and `CLAUDE.md` cite `DEC-01`–`DEC-14`; the register holds DEC-01–DEC-20. DEC-15–DEC-20 (restricted report text, count-only brief, body-scoped brief, attendance statuses) are absent from those rule files. | VERIFIED: file reads; `grep` on register. |
| D-05 | **Prompt §2 and §17 name the same documents differently** (`FAITHMAP_PRODUCT_SPECIFICATION_V3.md` vs `FAITHMAP_V3_PRODUCT_SPECIFICATION.md`; same for Decision Register). The prompt also lists 11 bounded contexts (People & Membership separate); Blueprint §3.1 lists 10 (People folded into Organization). | VERIFIED: prompt text vs Blueprint §3.1. |
| D-06 | **PD-04 "full replacement" extends beyond the existing CD-09 / DEC-14 ("clean slate" from Puntakit).** The code at `d528d3d` was itself built under Option C and encodes owner-approved privacy and approval rules with tests. V3 says do not reuse old code/schema "by default". | VERIFIED: Spec §1 PD-04; `CLAUDE.md` CD-09. Interpretation is for the owner. |
| D-07 | **Blueprint §2 baseline claims checked and found accurate:** Q-16 photos not implemented; `cares` table exists; no media/evidence storage; LINE Login present, no Messaging webhook; group photo URL column exists. | VERIFIED: see §3. |

## 3. Source inventory at `d528d3d` (nested clone)

Method: `grep`/`ls` over `src/`, `drizzle/`, `vercel.json`; code excerpts read. Status uses the prompt's taxonomy.

| Area | Finding | Status |
|---|---|---|
| Database | 38 tables found by grep in `schema.ts` (users, auth_sessions, external_identities, user_passkeys, bodies, cares, team_field_points, house_mission_groups, reporting_periods, assignments, member_growth_records, group_memberships, visitors, period_group_snapshots, weekly_reports, attendance_records, visitor_visits, follow_up_items, report_audit_events, notifications, line_dispatches, security_audit_logs, idempotency_keys, import/staging/data-quality tables, auth_challenges, line_registration_requests, used_id_tokens, organization_settings, meeting_briefs, district_canonical_mappings, care_body_mappings, members, group_body_transfers). 6 migrations (0000–0005). | Implemented; CI-verified (PG16) per GitHub |
| Identity | LINE Login via LIFF ID token, replay guard (`used_id_tokens`), passkeys, password fallback, sessions, CSRF/origin checks, LINE registration approval. | Implemented; real LINE **NOT VERIFIED** (Developing channel only, real-device tests blocked per `MASTER_EXECUTION_STATUS`) |
| Assignments | `assignments`: scope body/care/group, role types `body_leader`, `care_leader`, `coordinator`, `group_leader`, `other_authorized`, `is_primary`, `effective_from/to`, `assigned_by`, `revoked_by`, `revoked_reason`. No delegation field. | Partial vs V3 §M1 |
| Weekly reporting | `weekly_reports` has meeting, attendance, visitors, activities, `next_week_plan`, `support_needed_text`, `followup_needs_text`, supervisor review, approval, revision, blocked fields; period snapshots; idempotency keys. No photo fields. | Implemented; tested locally |
| Follow-up | `follow_up_items` with owner, due date, status, `outcome_note`. **Completion requires a non-empty outcome** (`pastoral-care/service.ts`, FR-09.2). | Implemented |
| Authorization | Central `authz/policy.ts`; route authorization matrix test (gate10). | Implemented; tested locally |
| Audit | Two audit tables (`security_audit_logs`, `report_audit_events`). No unified AuditEvent, no outbox. | Partial |
| LINE messaging | Outbound push only (`notifications/service.ts:65`, `api.line.me/v2/bot/message/push`) plus a dispatch log. **No webhook route, no `X-Line-Signature` check, no message-content retrieval.** | Not implemented (webhook); push **NOT VERIFIED** live |
| Media / evidence | 0 source files for object storage, image processing, `media_asset`, `report_evidence`. Only a `photo_url` text column on groups and in the import payload. | Not implemented |
| Strategy / plans / tasks | 0 source files for goals, targets, milestones, action plans, tasks. | Not implemented |
| Analytics | Insights service (scoped aggregates, immutable Meeting Brief), `member_growth_records`. No metric catalog or dimension separation. | Partial |
| Async work | Vercel cron routes (`cutoff_check`, `generate_meeting_brief`, `send_reminders`, `cleanup_auth_data`). No queue or worker. | Partial; scheduler approval B-2 open |
| Map / field points | MapLibre map, `team_field_points`, server-only list (DEC-17); coordinator data in source is **synthetic** (G-19). Real values were once committed: see R-03. | Implemented; tested |

## 4. Verification performed in this audit

| Check | Command / source | Result |
|---|---|---|
| Typecheck | `tsc --noEmit` (nested, root `node_modules`) | exit 0 |
| Test suite | `vitest run` on nested working tree (= `d528d3d` + uncommitted UX edits), Windows, PGlite | 41 files: 39 passed, 1 failed, 1 skipped; 370 tests: 353 passed, 1 failed, 16 skipped. The failure (`gate16 … structure guard`) is a Windows path-separator assertion, not a policy failure. |
| Production build + bundle PII scan | `next build --webpack`; `check:bundle`; `check:safeguards` | build ok; 0 hits in 42 browser files; safeguards PASSED |
| CI on `d528d3d` | `gh run list` | success (GitHub-reported) |
| Real PostgreSQL 16 suite locally | — | **not run** (CI runs it) |
| Preview / Production | — | **NOT VERIFIED**; no Production deployment exists per `MASTER_EXECUTION_STATUS` lines 9–14 (doc claim, not re-checked) |

## 5. Correction to an earlier report

An earlier remediation report in this session listed "real coordinator names and phones remain in `src/lib/kalasin-field-points.ts`" as a remaining risk. **That was wrong for `faithmap/` at `d528d3d`**: the file now holds synthetic placeholders (`'ผู้ประสานงาน จุดที่ 1'`, `'080-000-0001'`; G-19 resolved). It was true only for the stale root copy. The real risk is in git history (R-03).
