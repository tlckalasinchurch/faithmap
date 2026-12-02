# SITE.md — FaithMap (Stitch project constitution)

> Status: DRAFT. **Pending GATE-2 Approval** — owner ruled 2026-12-02 that GATE-2 is NOT
> approved (sign-off box unchecked, FM-07 still "Proposed"). Design work is preparation only;
> it is not an approved Design Baseline. Do not edit document status or close the gate for the owner.
> Direction (ค) "hybrid" chosen 2026-12-02.
>
> **Binding rules (owner, 2026-12-02):**
> 1. Never guess HEX values — Stitch proposes palettes with contrast ratios.
> 2. Primary-CTA colour is distinct from status colours; status never reads as a button.
> 3. Exactly one dominant Primary CTA per screen.
> 4. No change to workflow or business logic.
> 5. Stitch output goes to `.stitch/queue/` only; never overwrite `src/`.
> 6. No automatic commit.
>
> **Goal:** an elderly group leader opens FaithMap and understands how to report with no one teaching them.
> Judge designs by that, not by looks.
> Source of truth for rules: `docs/FAITHMAP_UX_UI_SPECIFICATION.md` (FM-07) and
> `.claude/rules/02-faithmap-business-rules.md`. This file never overrides them.

## 1. Core Identity

- **Project Name:** FaithMap (ระบบบริหารพันธกิจคริสตจักรและรายงานพันธกิจบ้าน)
- **Stitch Project ID:** [Stitch Project ID]
- **Mission:** Lets house-mission group leaders in Kalasin report their weekly
  fellowship in a few guided steps, and lets supervisors and Body Leaders review,
  approve and see the Sunday 20:30 meeting brief.
- **Target Audience:** Primary: elderly and non-technical group leaders on a phone
  (LINE LIFF, 360–420px). Secondary: supervisors, Body Leaders and admins on desktop.
- **Voice:** Warm, plain everyday Thai, calm, respectful, never technical.
  No jargon; errors say what to do next in Thai.

## 2. Visual Language

- **Vibe (adjectives):** primary **calm-pastoral**, secondary **high-legibility**,
  tertiary **one confident accent**.
- **Base (from FM-07):** Warm Paper `#FAF9F6`, Card White `#FFFFFF`, Border `#E4E2DC`,
  Primary Ink `#1C242B`, Muted Ink `#52606D`; accent family Deep Sanctuary Teal / Slate Indigo.
  Exact accent hex is an OPEN DECISION (not specified in FM-07) — Stitch proposes, owner picks.
- **Hybrid rule:** the strong accent is used only for the single primary action per screen
  (e.g. ส่งรายงาน, เข้าสู่ระบบด้วย LINE) and for status. Everything else stays quiet.
- **Type:** IBM Plex Sans Thai / Noto Sans Thai, line-height 1.6, body ≥16px
  (18px on mobile reporting), labels 18–20px. Numerals may use tabular figures.
- **Touch:** every control ≥48×48px, ≥8px apart. Visible focus ring.
- **Status:** icon + Thai text + colour together, never colour alone.
- **Banned:** purple gradients, nested cards without need, glassmorphism, glow,
  decorative animation, icons without Thai labels, technical error text.
- **Do not carry over from current DESIGN.md:** hard offset shadows, 2px ink borders on
  everything, "Gen Z" tone, acid-lime as a surface colour.

## 3. Architecture & File Structure

This is an existing Next.js 16 App Router app, not a static site. The skill's default
`site/public/` flow does NOT apply.

- Stitch output goes to `.stitch/queue/` → reviewed → adapted by hand into
  `src/components/**` (React + Tailwind tokens, `fm-*`). Never pasted over logic.
- Do not touch: `src/app/api/**`, `src/server/**`, schema, report state machine.
- Navigation: single list in `src/components/shell/nav.ts`; top dock on desktop,
  5-slot bottom bar on mobile (`BottomNav`). `?tab=` deep links stay.
- LINE MINI is a separate client (`/mini`) with its own 7 views.

## 4. Live Sitemap

Web app (`/`, role-gated tabs):
- [x] LoginView (login; LINE button primary, password/passkey secondary)
- [x] dashboard — ภาพรวม
- [x] report — ส่งรายงาน 3 ขั้น
- [x] approvals — ตรวจ/อนุมัติ
- [x] brief — สรุปประชุม 20:30
- [x] map — แผนที่กาฬสินธุ์
- [x] pastoral — สมาชิก & ผู้เยี่ยม (PII-restricted, DEC-06)
- [x] governance — องค์กร & สิทธิ์
- [x] ingestion — นำเข้า & ตรวจข้อมูล (admin / Body Leader only)

LINE MINI (`/mini`):
- [x] home, reports, group, growth, notifications, approvals, link-LINE

`[x]` = exists in code today; Stitch designs replace the look, not the existence.

## 5. Roadmap (Backlog)

**High**
- [ ] Mobile weekly report, 3 guided steps (FM-07 §4.1) — Web `report` + Mini `reports`
- [ ] Login / LINE entry screen
- [ ] Mobile home / my tasks (Mini `home`)
- [ ] Approvals incl. blocked, non-self-approval and "waiting for supervisor" states (§4.2)

**Medium**
- [ ] Dashboard, Meeting Brief, Notifications
- [ ] Pastoral care list (PII masking states), Governance, Ingestion
- [ ] Shared shell: header, bottom nav, Notice, status badges

**Low**
- [ ] Kalasin map tab visual polish
- [ ] Empty, loading, offline and error states for every screen
- [ ] Desktop 1280px layouts after mobile is approved

## 6. Creative Freedom

- Free: layout, spacing rhythm, hierarchy, iconography with Thai labels, empty-state
  illustration, how the single accent is applied.
- Fixed: Thai-first copy, the business rules in `.claude/rules/02-*`, role visibility,
  deadline banner "ปิดรับรายงานวันอาทิตย์ 20:00 น.", autosave chip wording,
  PDPA consent checkbox before visitor phone input (DEC-10).
- Stitch must offer at least 2 variants for each High-priority screen; owner chooses.
- Never invent members, phone numbers or real church data in mock screens.

## 7. Open decisions

- Accent hex for teal/indigo family (owner).
- Whether FM-07 is formally approved at GATE-2 (status says "Proposed").
- Fate of current `DESIGN.md` and `.impeccable/design.json` once direction is final.
