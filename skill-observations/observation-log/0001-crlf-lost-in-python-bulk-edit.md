---
id: 1
title: Bulk edits via Python read_text and write silently convert CRLF files to LF
status: open
parked_until:
type: open-source
skill: []
proposes_skill: []
target_file: ["CLAUDE.md"]
siblings_checked: none
area: bulk file editing on Windows checkouts with mixed line endings
date: 2026-12-02
session_context: FaithMap structural UI refactor (token migration across 17 component files)
resolved:
resolution:
reference:
commands_verified: run - the CRLF restore script compared each backup file with its edited copy and rewrote 7 files back to CRLF, after which the component diff showed only real changes
next_actor:
---

## What happened

During a token migration across 17 React files, edits were applied with
Python `pathlib.Path.read_text()` followed by `write_bytes(s.encode())`.
`read_text()` uses universal newlines, so every CRLF file came back as LF.
Seven files (globals.css, LoginView.tsx and five MINI App files) then showed
as whole-file diffs. That hid the real one-line changes from the
business-logic review the user had asked for. It was caught only when a diff
filtered for non-style lines printed entire files.

## Lesson

- Before any bulk edit, record each target's line-ending style (count of
  `\r\n` versus `\n` in the raw bytes).
- Edit in bytes (`read_bytes` / `write_bytes`), or open with `newline=''`
  so the original endings round-trip.
- After the edit, run `git diff --stat` and inspect any file whose changed
  line count is far above the intended edit size.
- Keep a pre-edit backup, so endings can be restored per file by comparing
  against it.

## Why it generalises

Mixed CRLF/LF repositories are common on Windows checkouts. Any agent doing
scripted multi-file edits hits this, and the symptom (a whole-file diff)
undermines exactly the review step that is meant to prove the change is
narrow.
