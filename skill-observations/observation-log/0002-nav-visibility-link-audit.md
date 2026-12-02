---
id: 2
title: "Restricting which screens a role sees must audit every in-app link that targets a removed screen"
status: open
type: open-source
skill: [frontend-ui-engineering]
proposes_skill: []
target_file: []
siblings_checked: "no family registry exists (skill-observations/skill-families.md absent); impeccable also covers navigation work but was not added — assumed, its IA guidance not read this session"
area: "navigation / information-architecture changes"
date: 2026-12-03
session_context: "FaithMap role-based navigation: filtering one shared tab list per role"
parked_until:
resolved:
resolution:
reference:
commands_verified: "run - vitest tests/ui-shell-nav.test.ts 11 passed; full suite 338 passed; Playwright 5 roles x 2 widths showed no dead briefing buttons after the fix"
next_actor:
---

**Issue:** The first version of a role-based menu removed the report screen from supervisors, body leaders and mission leadership. The nav tests passed, but the home briefing still had action buttons targeting that screen; the router's unknown-tab fallback would have sent those users silently back to the overview, and the read-only report view they relied on would have disappeared. It was caught only by grepping for every place that names a tab id before finishing.

**Suggested improvement:** In frontend-ui-engineering (Component Architecture or Verification), add a check: when a change hides or removes a route/tab/screen for some users, list every in-app link, button and notification target that names it, and for each decide: keep the screen (read-only), hide the link, or redirect with an explanation. Prefer one predicate (e.g. "is this screen offered to this user") shared by the menu and every link renderer.

**Principle:** Navigation visibility and link targets are two views of one permission fact; changing one without the other creates silent dead ends, which a fallback route hides rather than reveals.
