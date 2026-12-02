# FaithMap V3 — Gap Analysis and Unresolved Owner Decisions (Phase 0)

**Status:** Draft · **Date:** 2026-11-17 · Inputs: `FAITHMAP_V3_REPOSITORY_AUDIT.md`, `FAITHMAP_V3_REQUIREMENTS_TRACEABILITY.md`. Evidence labels as in the audit.

## 1. Summary

V3 describes roughly four new domains (Strategy & Goals, Plans & Tasks, Media & Evidence, a governed metric model) on top of a working weekly-reporting product. Of the 12 V3 acceptance criteria, **1 is implemented and verified** (4, report states, GitHub CI green), **4 are partial** (1, 3, 11, 12), and **7 are not implemented** (2, 5, 6, 7, 8, 9, 10: goal cascade and all photo criteria). Nothing in the repository starts LINE chat ingestion, stores a binary, or models a goal.

The largest risks are not missing code. They are (a) five product decisions that block the domain model (V3-Q01, Q02, Q03, N-3, N-5), (b) the loss of decision definitions on the V3 branch, (c) no queue/worker infrastructure and an unproven LINE connection, and (d) the "full replacement" of code that already enforces owner-approved privacy rules.

## 2. Gap table

| # | Gap | V3 source | Current state | Severity | Recommended action |
|---|---|---|---|---|---|
| G-01 | Strategy & Goals domain | M2, PD-02 | none | High (scope) | Phase 3. Needs V3-Q02 first |
| G-02 | Plans & Tasks domain | M3 | none; `follow_up_items` is a different concept | High (scope) | Phase 3. Needs V3-Q03 first |
| G-03 | Media & Evidence domain, private storage | M5, PD-05/06 | none; no storage vendor | High | ADR for storage (V3-Q05), consent policy (V3-Q04) before design lock |
| G-04 | LINE OA webhook, signature check, dedupe, retrieval | M5 B | outbound push only | High | Phase 5; first confirm a LINE Messaging API channel exists and its secrets are held outside chat |
| G-05 | Queue / worker / outbox | Blueprint §3, §5.3 | Vercel crons only; scheduler decision B-2 open | High | ADR: queue option compatible with the hosting plan; spike before Phase 5 |
| G-06 | Metric catalog and dual-dimension model | PD-01, M7 | raw growth records; aggregates without catalog | High | Define catalog with owner (V3-Q02); add dimension/denominator/completeness |
| G-07 | Assignment delegation, secondary designation, structured history | M1 | dates, primary flag, revoke reason; no delegation | Medium | Extend model in Phase 2 after V3-Q01 and V3-Q03 |
| G-08 | Care structure | M1, Blueprint §4.1 | docs say flat; code has optional-looking Care | **Blocker for schema** | Owner decision V3-Q01 (see §4) |
| G-09 | Unified audit and outbox | §4.5 | two audit tables, no outbox | Medium | Phase 1 design; do not merge tables blindly (immutability triggers exist) |
| G-10 | Orphaned features | D-03 | no V3 home | High (product) | Owner decision N-3 |
| G-11 | Decision traceability | D-01 | V3 register lacks definitions | High (governance) | Restore the definitions into the V3 register by a documented change (N-2) |
| G-12 | Stale agent/instruction rules | D-04 | cite DEC-01–DEC-14 | Medium | Update after N-2; changing skill/rule files needs owner approval per project rules |
| G-13 | Repository structure | A-01…A-03 | duplicate clones, staged gitlink | Medium | Owner decision N-1 |
| G-14 | CI does not run on `product/**` pushes | A-07 | `main`, `claude/**`, PRs only | Low | Open a PR early, or extend triggers (config change needs approval) |
| G-15 | Accessibility conformance | NFR | probe-level only | Medium | Include a WCAG 2.2 AA review in Phase 1 UX specification |
| G-16 | Live-LINE verification | many | never exercised on a device | High | Real-device plan exists (`REAL_DEVICE_TEST_PLAN.md`); blocked on owner items E-1…E-4 |

## 3. Domain ambiguities (Phase 0 review)

1. **Care** (V3-Q01): required node, optional grouping, or assignment scope only. The assignments CHECK constraint, `care_body_mappings`, and `groups.care_id` already encode a choice, so the answer decides whether existing rows are migrated or removed.
2. **Bounded-context list:** the prompt has 11 contexts (People & Membership separate); Blueprint §3.1 has 10. Proposal only: keep People & Membership separate because visitor consent (DEC-10) and member PII (DEC-06) have a distinct policy owner.
3. **Photo visibility:** the Spec says photo access follows the linked report's scope and field policy. It does not say whether a Care Leader, a Pastor (aggregate only), or an Admin may view a group's photos. This is the permission-matrix core for Phase 1.
4. **Meeting Brief vs photos:** DEC-16 forbids raw prayer text in the immutable brief. The V3 docs do not say whether the brief may reference photo counts (proposal: counts only).
5. **"Missing data is not zero"** (Spec §7) needs a concrete rule for goals whose reports are late.

## 4. Unresolved owner decisions, prioritized

Already listed in the V3 register (still open) are marked **R**; discovered by this audit **N**. Each decision shows its main options and consequences. I recommend nothing that changes domain structure, privacy or irreversible behavior; where I mention a leaning it is labelled a proposal.

### Priority 1 — block the domain model and schema

**V3-Q01 (R) Is Care a required node under Body?**
- *Required:* every group belongs to a Care. Simple rules; forces a Care onto groups that have none; existing rows with `care_id = NULL` need a decision.
- *Optional grouping:* matches `ON DELETE SET NULL` and PD-03 ("do not require every layer"). Authorization must query assignments, not hierarchy.
- *Assignment scope only (no Care entity):* matches the current Domain Model text; requires removing or re-homing `cares`, `care_body_mappings` and `care` scope.
- Proposal: optional grouping is the only option consistent with both PD-03 and the existing constraint, but this is yours to confirm.

**V3-Q02 (R) Metric catalog, contribution rules, target periods.** Determines `MetricDefinition`, `GoalTarget` (additive vs contributory), and every analytics DTO. Without it the no-double-counting rule cannot be tested.

**V3-Q03 (R) Who may create, delegate, review and complete plans/tasks (role × scope).** Determines the permission matrix.

**N-5 Meaning of "full replacement" for existing code.** (a) Rebuild everything from the V3 docs, or (b) rebuild but keep the current tests and rules as executable specification. The existing code enforces DEC-06 and DEC-15–DEC-20 with tests; a rebuild without those tests risks silently dropping a privacy rule. Proposal: treat the current tests as requirements and port them first, but PD-04 is the owner's.

**N-3 Orphaned features.** For each of Meeting Brief, map/field points, ingestion center, passkeys, LINE registration approval: keep as-is, re-home into a V3 context, or retire. Retiring a feature that implements an owner decision (e.g. DEC-17) needs that decision superseded explicitly.

### Priority 2 — block production photo intake and LINE chat UX

**V3-Q04 (R) Consent/notice, visitor and minor handling, retention, deletion request process.** Faces are personal data. Production photo intake stays blocked until this is approved. Legal advice is outside this audit.

**V3-Q05 (R) Private object storage vendor and limits (count, size, formats).** Candidates named in the Blueprint: Vercel Blob private access, S3-compatible. Needs an ADR and a proof of concept before API/schema lock.

**V3-Q06 (R) Chat context when a sender has several groups, or no open period.** Spec says hold and ask; the UX of asking (LIFF link vs LINE reply) is open.

**V3-Q07 (R) Does chat accept captions/text as report fields?** Spec says images alone never complete a report; text is undecided.

**N-6 Queue/worker technology and scheduler.** Status doc B-1 (Vercel Hobby plan) and B-2 (scheduler) are open. Webhook retries and image processing need a durable queue; the options carry cost and hosting-plan consequences.

### Priority 3 — governance and process

**N-2 Restore decision definitions in the V3 register** (D-01). Proposal: append V3 decisions to the `origin/main` register rather than replacing it. Changing the register is a documented decision, so it needs your approval.

**V3-Q08 (R) Pilot scope and historical data migration.** The status document says the Neon `main` and `development` branches held 0 FaithMap tables when checked and that no Production deployment was made (document claim, not re-checked). If true, "historical data" means the staged Puntakit/Google Sheet imports and local test data, which changes the migration plan from a cutover to an import.

**N-1 Canonical repository layout.** Keep the nested clone as the only working copy, or consolidate; remove the root gitlink. File-system and index changes need approval.

**N-4 Document names.** Keep the existing `FAITHMAP_PRODUCT_SPECIFICATION_V3.md` style or adopt the prompt's `FAITHMAP_V3_*` style for the 12 documents. This audit uses `FAITHMAP_V3_*` for the four Phase 0 files only.

**N-7 Real personal data in git history** (R-03): decide whether history needs remediation. A history rewrite is destructive and must not be done without explicit approval.

## 5. Questions deliberately not asked

Not asked because approved documents already answer them: report cadence and deadlines (DEC-01/02), approval chain and self-approval (CD-02, DEC-05), notification channels (DEC-07), visitor consent (DEC-10), Pastor access to restricted text (DEC-15/18), stack baseline (Next.js, Neon, Drizzle; changing it needs an ADR).

## 6. Proposed Phase 1 entry criteria

Phase 1 (domain, ERD, ADRs, permission matrix, API contracts, threat model, migration plan) can start on the parts that do not depend on Priority 1 decisions: identity, assignment history, report workflow, audit/outbox, storage-adapter interface, threat model for the webhook and upload paths. The ERD for organization and for goals waits for V3-Q01 and V3-Q02.
