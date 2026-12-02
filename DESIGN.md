---
name: FaithMap — Shepherd's Briefing
description: Calm, plain-Thai design system for church leaders; the product leads with a written briefing, not a dashboard.
status: Direction C approved by the owner; supersedes the earlier "Kinetic Pop / Neo-Brutalist" system.
source-of-truth: >
  Tokens are copied from src/app/globals.css and tailwind.config.ts (kept identical by
  tests/ui-design-tokens.test.ts). This file documents them; it does not add new ones.
colors:
  canvas: "#faf9f6"
  paper: "#ffffff"
  paper-tint: "#f1efe9"
  border: "#e4e2dc"
  edge: "#68757f"
  ink: "#1c242b"
  ink-secondary: "#33414c"
  ink-muted: "#52606d"
  accent: "#0f5b63"
  accent-hover: "#0b4a51"
  accent-soft: "#d9ecee"
  info: "#1e40af"
  info-soft: "#dbeafe"
  danger: "#9f1239"
  danger-soft: "#ffe4e6"
  danger-ink: "#881337"
  warn: "#ffb703"
  warn-soft: "#fef3c7"
  warn-ink: "#7a4100"
  ok: "#166534"
  ok-soft: "#dcfce7"
  line: "#007530"
typography:
  family: "IBM Plex Sans Thai (single family, weights 400/500/600/700)"
  body: "16px minimum; 18px on mobile leader screens (FM-07)"
  line-height: "1.65 body, 1.4 headings"
touch-target: "48px minimum (min-h-touch); buttons are 52px, primary 56px"
radius: "0.5rem sticker, 0.75rem control, 0.875rem panel"
elevation: "none: a 1px border, never a shadow"
---

# FaithMap Design System

## 1. Design philosophy: the Shepherd's Briefing

FaithMap is a mission management platform for **church leaders**. The Pastor
(`mission_leader`, "ศิษยาภิบาล") is the primary strategic reader. Every screen helps a leader move from
*information* to *understanding* to *action*, in this order:

1. **What is happening?** One or two plain sentences about this week.
2. **Where should we look?** The few groups or people that need attention, by name.
3. **What do we do next?** One obvious next action beside each item.

The home screen is therefore a **written briefing**, not a wall of metrics. Numbers support a
sentence; they never replace it. Charts appear only when a leader asks for detail.

What this is not: a generic SaaS dashboard, a card grid, a gamified streak counter. Anything on
screen must either say something, or lead to something.

### Voice
- Plain, everyday Thai, as one leader would speak to another. No system words ("sync", "queue", "payload").
- Say who and what: "บ้านสุขใจ ยังไม่ส่งรายงาน" not "1 รายการค้างอยู่".
- Say the next step: end a problem with a verb the leader can do ("เปิดดู", "ส่งต่อ", "โทรถาม").
- Domain terms stay as the church uses them: บอดี้, กลุ่มพันธกิจบ้าน, หัวหน้าแคร์.

## 2. Visual foundations

### Color
One accent (deep teal `accent`) carries the primary action and focus only. Status colours are soft
fills with ink text, always paired with an icon and a Thai word, so a status never looks like a button
and never relies on colour alone.

| Role | Tokens | Use |
|---|---|---|
| Ground | `canvas`, `paper`, `paper-tint`, `border` | Page, panels, quiet fills, 1px dividers |
| Text | `ink`, `ink-secondary`, `ink-muted` | Primary, supporting, captions |
| Action | `accent`, `accent-hover`, `accent-soft` | The one dominant action; selected state |
| Needs attention | `danger`, `danger-soft`, `danger-ink` | Blocked, late, cannot proceed |
| Awaiting / time | `warn`, `warn-soft`, `warn-ink` | Waiting for someone, near a deadline, returned for revision |
| Information | `info`, `info-soft` | Neutral facts, in-review |
| Done | `ok`, `ok-soft` | Approved, complete |
| LINE | `line` | The LINE sign-in plate only |

Measured contrast (from `globals.css`): white on accent 7.79:1, ink on canvas 14.92:1, muted ink on
canvas 6.13:1, control edge on canvas 4.49:1, every status ink on its soft fill at least 6.49:1.
Any new colour pair must be measured, not assumed.

### Typography
One family. Weight, not typeface, separates levels. Tailwind sizes in use: body `text-base`
(16px), leader-facing mobile text `text-lg` (18px), section title `text-xl`/`text-2xl`, page lead
`text-3xl`. No text below 16px. Numerals use `tabular-nums` where figures align.

### Spacing, layout, shape
Tailwind's 4px scale. Mobile first: design at 360–420px (LINE LIFF), then 768px and 1280px. One
column on mobile; on wide screens the briefing stays a single readable column (max about 44rem)
with a supporting side column, never a multi-card grid. Panels use a 1px `border`; no shadows, no
glass, no gradients.

### Iconography
`lucide-react` through `@/components/icons`. An icon never stands alone: it always has a Thai word.

### Motion
Functional only: a 120ms colour change on hover and a 1px press. Respect `prefers-reduced-motion`.
No looping or decorative animation.

## 3. Component system

Existing classes in `globals.css` are the component language; this file does not replace them.

| Component | Rule |
|---|---|
| **Navigation** | Mobile: bottom bar of at most five items, each icon plus Thai word. Web: top dock. Both read one list (`shell/nav.ts`). Labels name the *task* in plain Thai, not a time or a file type. |
| **Buttons** (`fm-btn`) | One `fm-btn-primary` per screen section. All other actions are `fm-btn-secondary` (outlined). `fm-btn-danger` only for irreversible or blocking actions. |
| **Forms and inputs** (`fm-input`) | 52px tall, 17px text, visible label above, never placeholder-only. Errors in Thai, next to the field, saying what to do. |
| **Lists and tables** | Prefer a list of named rows with a status sticker and one action. A table only where columns are compared. |
| **Status** (`fm-sticker`, `StatusBadge`) | Icon + Thai word + soft fill. Existing statuses: อนุมัติแล้ว, ส่งแล้ว · รอตรวจ, ผ่านตรวจทาน · รออนุมัติ, ส่งกลับขอแก้ไข, ฉบับร่างส่วนตัว, ยังไม่ส่งรายงาน, ติดปัญหาส่งต่อ. |
| **Alerts** (`Notice`) | Tone info/warn/danger; says what happened and what to do. |
| **Dialogs** | Only for a confirmation that cannot be undone (e.g. submit report). Trap focus; return focus on close. |
| **Empty, loading, error** | Empty: say why it is empty and the next action. Loading: stable layout, short Thai text. Error: plain Thai guidance, never a code. |
| **Data visualization** | The progress count and the Kalasin map are *supporting* views reached from a briefing item. Never lead a screen with a chart. Do not draw coordinates a role is not allowed to see (DEC-06). |
| **Briefing** (new) | See §5. |

## 4. UX principles
1. **One clear next action** per item and one dominant button per section.
2. **Minimal cognitive load**: sentences first; detail opens on request (progressive disclosure).
3. **Large readable text**: 16px minimum, 18px on mobile leader screens.
4. **Touch-friendly**: 48px minimum targets, 8px spacing between them.
5. **Plain Thai** and consistent terms; the same thing has the same name on Web and LINE.
6. **Meaningful feedback**: every action shows saved, sent, or failed, in words.
7. **Accessible colour**: AA minimum; status never by colour alone.
8. **Same experience in LINE and on the Web**: one briefing component, two shells.

## 5. The Briefing (the new core component)

A briefing is an ordered list of **attention items** built only from data the API already returns
(`WorkspacePayload`). It never invents a count, name or status.

Order (first match leads; each item appears only when it is non-empty):

| # | Item | Source | Next action |
|---|---|---|---|
| 1 | Blocked: report sent but the body has no usable Body Leader (CD-07) | `metrics.blockedReports`, groups with `currentReport.isBlocked` | Open the approval queue |
| 2 | Waiting for your review or approval | reports with status `submitted` / `under_review` | Open the approval queue |
| 3 | Returned for revision | reports with status `needs_revision` | Open that report |
| 4 | Not yet submitted | active groups whose report is `not_submitted` or `draft`; headline count from `metrics.missingReports` | Open the group |
| 5 | Submitted late (after Sunday 20:00) | `metrics.lateReports`, reports with `isLate` | Open that report |
| 6 | Open follow-ups | `followUps` open or in progress; overdue first | Open pastoral care |
| 7 | All clear | none of the above | Open the Meeting Brief |

A time line sits above the items: how long until the Sunday 20:00 deadline, or that it has closed,
and when the 20:30 Meeting Brief is made (`selectedPeriod.deadlineAt`, `briefScheduledAt`). The
progress count ("ส่งแล้ว x จาก y กลุ่ม") is a quiet supporting line.

Privacy: items show group names and leader display names only. Member phone, address and absence
notes are never part of the briefing (DEC-06). A draft report's content is never shown to anyone but
its author (FR-07.5); the briefing only says "ยังไม่ส่ง".

Rules the briefing must never break: it never approves, submits or changes status by itself
(CD-01, CD-08); it never offers self-approval (DEC-05).

## 6. Guided workflows

Each workflow maps to a capability that already exists in the app. Entry is always the briefing.

| Workflow | Who | Goal | Entry → next action | Success | Error / recovery |
|---|---|---|---|---|---|
| **Weekly check** | Pastor, Body Leader | Know this week's mission situation and choose what to follow up | Briefing → item → group or report | Leader sees "ครบแล้ว" or has opened each item | Missing data: say it is not yet available, offer refresh |
| **Review and approve** | Care Leader/Coordinator, Body Leader | Move submitted reports forward | Briefing item 2 → approval queue → report | Report approved or returned with a reason | Blocked: explain who must act (admin) |
| **Send the weekly report** | Group Leader | Submit in 3 steps before Sunday 20:00 | Briefing "ยังไม่ส่ง" → step 1→2→3 | Confirmation and a saved copy | Offline: draft kept; retry reuses the idempotency key |
| **Follow up** | Care Leader, Body Leader, Pastor | Close open follow-ups | Briefing item 6 → follow-up | Follow-up completed | Not permitted: show who can |
| **Unblock** | Admin | Restore a usable Body Leader | Briefing item 1 → governance | Report no longer blocked | Account unusable: show which assignment |

## 7. Do and don't
- Do lead with a sentence and a name. Don't lead with a counter, a streak or a chart.
- Do use one accent. Don't add gradients, glow, glass, emoji or looping animation.
- Do put every state in a Thai word. Don't use an icon or colour alone.
- Do reuse `fm-*` classes and tokens. Don't add a token without measuring contrast and updating `tests/ui-design-tokens.test.ts`.
- Do keep Web and LINE the same. Don't build a LINE-only or Web-only version of the briefing.
