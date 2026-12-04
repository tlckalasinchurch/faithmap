---
id: 3
title: "A render-only UX probe sweep and service-level tests both miss screens whose writes are always refused"
status: open
type: open-source
skill: [ux-ui-audit]
proposes_skill: []
target_file: []
siblings_checked: "no family registry exists (skill-observations/skill-families.md absent)"
area: "audit method / write paths and failed requests"
date: 2026-12-04
session_context: "FaithMap audit; tests/client-uses-api-client.test.ts"
parked_until:
resolved:
resolution:
reference:
commands_verified: "headless Chromium over CDP: ingestion rollback POST returned 403 CSRF_MISMATCH before the fix, status rolled_back after; request interception showed silent logout failures"
next_actor:
---

**Issue:** Probes over every tab reported clean layout and contrast while one screen's every write returned 403, and logout failures showed the signed-out screen with the session still open.

**Suggested improvement:** Add a pass that presses one state-changing control per screen on a scratch database and reads the response, and that forces each key request to fail.

**Principle:** An audit of a UI has to run its writes and its failures, not only render it.
