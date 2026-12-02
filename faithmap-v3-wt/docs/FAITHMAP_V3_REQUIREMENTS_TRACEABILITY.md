# FaithMap V3 — Requirements Traceability (Phase 0)

**Status:** Draft · **Date:** 2026-11-17 · **Baseline code:** `d528d3d` (`origin/main`) · **Source requirements:** FM-13 Product Specification V3, FM-14 Implementation Blueprint V3, V3 Decision Register, owner prompt of 2026-11-17.

Status taxonomy: **IV** implemented and verified (CI or local tests) · **IU** implemented, unverified · **P** partial · **D** documentation only · **N** not implemented · **B** blocked by external credentials/approval.
"Evidence" is a file or test found by inspection; it is not proof that a live path works. Nothing below was verified against live LINE, Neon, Vercel Preview or Production.

## 1. Confirmed product decisions

| Req | Statement | Current evidence | Status | Notes |
|---|---|---|---|---|
| PD-01 | Measure activity/output and growth/outcome separately | `insights/service.ts` (activity aggregates), `member_growth_records` (raw, member-level) | P | No metric catalog, no dimension field, no denominator/completeness metadata |
| PD-02 | Pastor sets strategy; lower leaders propose | System role `mission_leader` reads aggregates (DEC-19); no goal objects | N | Strategy domain absent |
| PD-03 | Flexible responsibility assignment | `assignments` table with scope body/care/group, 5 role types, effective dates, primary flag; `authz/policy.ts`; gate10 matrix test | P | No delegation; Care semantics open (V3-Q01) |
| PD-04 | Full replacement, controlled migration | Ingestion/staging modules; 6 migrations; no production data per status doc (claim) | D | Scope of "legacy" and of replacement needs owner confirmation (N-5, V3-Q08) |
| PD-05 | LIFF and LINE OA chat photo channels | LIFF login exists; no upload, no webhook | N | |
| PD-06 | One shared media/evidence pipeline | none | N | |

## 2. Product specification acceptance criteria (FM-13 §11)

| # | Criterion | Evidence found | Status |
|---|---|---|---|
| 1 | Pastor creates an organization goal and reviews aggregate progress | Aggregate dashboards exist; no goal entity | N (goal) / P (aggregate) |
| 2 | Delegate goals to Body/Care/group without double counting | none | N |
| 3 | Flexible assignment with effective dates and audit history | `assignments` columns; revocation reason; `security_audit_logs` | P |
| 4 | Report states draft/submitted/review/revision/approved/blocked | `weekly_reports` status, supervisor review, revision, `is_blocked`; reporting tests; CI green at `d528d3d` | IV (GitHub-reported) |
| 5 | Multiple images from LIFF with per-file status | none | N |
| 6 | Images sent to LINE OA chat enter the pipeline | none | N |
| 7 | Invalid webhook signature rejected; duplicates do not duplicate | none for webhooks. (A different replay guard exists for ID tokens.) | N |
| 8 | Ambiguous sender/group/week held, never guessed | none | N |
| 9 | Photos private, authorized access only | none | N |
| 10 | Photo-only message does not mark report submitted | none (vacuous) | N |
| 11 | Distinct metrics with scope, period, completeness | partial denominators via `period_group_snapshots` | P |
| 12 | Core workflows auditable and mobile-accessible | audit tables exist; a11y gaps found and partly fixed in uncommitted work; no WCAG 2.2 AA audit | P |

## 3. Modules M1–M8 (FM-13 §5)

| Module | Requirement highlights | Existing coverage | Status |
|---|---|---|---|
| M1 Organization, People, Responsibility | Bodies, Care groupings, groups, members, visitors; active-dated assignments; historical scope snapshots | Tables for all; `period_group_snapshots`; `group_body_transfers`; no delegation | P |
| M2 Strategy & Goals | goals, targets, delegation, variance, confidence | none | N |
| M3 Plans & Tasks | plans, milestones, tasks, owners | none (`follow_up_items` is care follow-up, not tasks) | N |
| M4 Weekly Reporting | Monday–Sunday, 20:00 deadline, autosave, review chain, no self-approval, photo-only ≠ complete | Implemented per DEC-01/02/05, CD-01/08; offline recovery; tests | IV (local/CI) except photos N |
| M5 Photo & Evidence | dual channel, private storage, dedupe, quarantine, inbox | none | N |
| M6 Follow-up & Support | owner, due, escalation, completion needs outcome | `follow_up_items`; outcome required on completion (`pastoral-care/service.ts`); no escalation chain | P |
| M7 Intelligence | dual dimension, denominators, completeness | `insights`, Meeting Brief | P |
| M8 Notifications | in-app inbox + LINE OA, no Web Push | `notifications`, `line_dispatches`, push call | P; live LINE B |

## 4. Non-functional requirements (FM-13 §9)

| NFR | Evidence | Status |
|---|---|---|
| Thai-first, ≥16px, ≥48px targets | Project rules. The UX audit of the stale root copy found 12px labels and 42px map chips; the nested clone was only sampled (1 target under 48px, a third-party map attribution link). Label/name fixes are uncommitted. Font-size compliance of the nested clone was **not** re-measured | P |
| WCAG 2.2 AA | Probe-level checks only (contrast 0 failures in the audit sample); no formal conformance review | P |
| Draft autosave with explicit state | `offline-drafts.ts`, connectivity badge | IU for all failure modes |
| Idempotent submission/ingestion/webhook | `idempotency_keys` for report actions; none for ingestion/webhooks | P |
| P95 < 300 ms | no measurements | N (not measured) |
| Async processing for webhook/image | no queue/worker; cron only | N |
| Logs exclude secrets/PII | `gate8-pii-and-secrets.test.ts`; `check:safeguards` | IV (local/CI) |
| Backups cover DB and binaries | backup/restore verified on local PG only; no binaries exist | P; Neon NOT VERIFIED |

## 5. Retained decisions that constrain V3 (must be preserved in any replacement)

| Decision | Summary (from `origin/main` register) | Enforcement in current code |
|---|---|---|
| CD-01, CD-08, DEC-05 | Autosave never submits; no auto-approval; no self-approval | workflow tests |
| DEC-01, DEC-02 | Sunday 20:00 deadline, 20:30 immutable brief; Monday–Sunday week, Asia/Bangkok | `time/bangkok.ts`, cron, `time-bangkok.test.ts` |
| DEC-06, DEC-10 | PII restricted to stewards/Body Leader/admin; visitor contact needs consent | DTO masking, DB CHECK, tests |
| DEC-15, DEC-18 | Restricted free-text fields not visible to Pastor | server projection, gate15/gate13 tests |
| DEC-16, DEC-19 | Brief carries no raw prayer text; brief is body-scoped per caller | `insights/brief-view.ts`, gate16/17 |
| DEC-17 | Field point names/phones: admin, Body Leader of the point's Body (masked), assigned coordinator | `team-field-points/service.ts`, gate20, `check:bundle` |
| DEC-20 | Attendance statuses `present/absent/leave/online` | migration 0005 |

These definitions exist only on `origin/main`. The V3 branch's register no longer contains them (finding D-01).

## 6. Orphaned existing capabilities (no V3 requirement)

Meeting Brief, map and Team G field points, data-ingestion/data-quality center, passkeys, LINE registration approval/linking, district/care mapping. Each needs an explicit keep / re-home / retire decision (N-3).
