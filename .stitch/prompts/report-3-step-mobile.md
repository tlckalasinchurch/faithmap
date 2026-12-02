# Prompt: Weekly report, 3 guided steps, mobile (RECONCILED with code)

Status: owner approved the draft 2026-12-02 on condition fields be reconciled with the real code.
This is the reconciled version. NOT yet sent to Stitch (Stitch MCP tools not visible in session).
Pending GATE-2 Approval: design baseline is not official.

Field source: `src/components/WeeklyReportTab.tsx` (web, 3 steps) and
`src/components/mini/MiniReport.tsx` (LINE MINI). Removed from the earlier draft because the
code has no such field (adding them would change the workflow): photo upload, topic, passage,
activity flags, meeting leader/location, next-week plan, "online" attendance option.

---

A calm, plain-spoken mobile flow where an elderly, non-technical house-group leader
files a weekly fellowship report in 3 guided steps, with no one teaching them how.

**DESIGN SYSTEM (REQUIRED):**
- Platform: Mobile web inside LINE LIFF, mobile-first, 360-420px wide
- Theme: Light, calm, pastoral, high legibility; generous whitespace; flat (no gradients, no glow, no glass)
- Background: Warm Paper (#FAF9F6)
- Surface: Card White (#FFFFFF), 1px Subtle Border (#E4E2DC)
- Text Primary: Primary Ink (#1C242B); Text Secondary: Muted Ink (#52606D)
- Primary Accent: PROPOSE a deep teal or slate-indigo family. Do NOT use any hex not given
  here; list your proposed hexes with WCAG contrast ratios on #FAF9F6 and #FFFFFF
  (>= 4.5:1 required, aim for 7:1 for text). Accent is used ONLY for the single Primary CTA per screen.
- Status colours: PROPOSE a separate set for: Not submitted, Draft, Submitted/Approved,
  Needs revision, Blocked. Each status = icon + Thai text + colour. Status must never look
  like a button and must never reuse the Primary CTA colour.
- Typography: IBM Plex Sans Thai (or Noto Sans Thai), line-height 1.6; body 18px; labels 18-20px;
  headings 24px+. No thin weights. Plain everyday Thai, no jargon.
- Controls: every tappable element >= 48x48px, >= 8px apart, visible 3px focus ring
- Exactly ONE dominant Primary CTA per screen, full-width, bottom of screen. Secondary actions are quiet.
- Banned: purple gradients, nested cards, decorative animation, glassmorphism, icons without a Thai label, technical error text

**Page Structure (4 mobile screens, 390px wide):**
1. **Step 1 of 3 - การประชุม**
   - Step indicator "ขั้นที่ 1 จาก 3" + progress bar (not colour alone); group name and week label at top
   - Autosave/draft chip: "บันทึกอัตโนมัติแล้ว 19:42 - ยังไม่ส่ง" (variant: "ออฟไลน์ - เก็บไว้ในเครื่องแล้ว")
   - Deadline banner: "ปิดรับรายงานวันอาทิตย์ 20:00 น."
   - Two large choices: "จัดประชุมกลุ่มตามปกติ" / "งดประชุมสัปดาห์นี้"
   - If "งดประชุม": required text field for the reason (placeholder "เช่น สมาชิกร่วมงานบุญประเพณีชุมชน"); the flow then SKIPS step 2 and goes to step 3
   - Meeting date field (when meeting is held)
   - Primary CTA: "ถัดไป: เช็คชื่อและผู้เยี่ยม" (or "ถัดไป: สรุปและส่งรายงาน" when not held)
2. **Step 2 of 3 - เช็คชื่อ & ยอด**
   - Member roster, one row per member, three large choices each: มา / ขาด / ลา (default มา). Use generic placeholders "สมาชิก 1..", never real names
   - Empty state when the group has no members: "กลุ่มนี้ยังไม่มีรายชื่อสมาชิก"
   - Number steppers with big minus/plus: ผู้เยี่ยมใหม่ (คน), ผู้เยี่ยมที่มาซ้ำ (คน), เด็ก (คน)
   - Number field: ยอดถวายทรัพย์ประจำสัปดาห์ (บาท)
   - Secondary action "+ ลงทะเบียนผู้เยี่ยมใหม่" opens a small form: ชื่อ-นามสกุล (required), ชื่อเล่น (optional),
     เบอร์โทร, consent checkbox "ผู้มาใหม่ยินยอมให้เก็บเบอร์ติดต่อเพื่อการติดตาม" (phone field visibly disabled until ticked),
     a "ต้องการให้ติดตาม" choice, and a save button
   - Secondary "ย้อนกลับ". Primary CTA: "ถัดไป: คำอธิษฐานและส่งรายงาน"
3. **Step 3 of 3 - คำอธิษฐาน & ส่ง**
   - Three text areas with short Thai labels: สรุปบรรยากาศและการแบ่งปันในกลุ่ม; หัวข้ออธิษฐานและการหนุนใจ; ความต้องการการเยี่ยมเยียน / การอภิบาลเร่งด่วน
   - Plain-language summary of steps 1-2 with an "แก้ไข" link per block
   - Secondary action: "บันทึกฉบับร่าง" (never submits)
   - Primary CTA: "ยืนยันส่งรายงานประจำสัปดาห์"
4. **Confirm and result states**
   - Confirm: "ส่งรายงานนี้ใช่ไหม" + note that it cannot be edited after sending unless sent back; primary "ส่งรายงาน", quiet "กลับไปแก้ไข"; button blocks double taps
   - Sent: clear Thai message that the report was sent and what happens next
   - Also show, as small variants of the status area: "ต้องแก้ไข" (with the reviewer's reason) and "ติดขัด" (blocked, with a Thai explanation)

**Constraints:** design only. Do not add fields, steps or statuses not listed. Autosave never submits.
Generic placeholder data only (no real people, phones or amounts).

**Output wanted:** 2 distinct variants of the 4 screens, each with its proposed accent + status
palette and a contrast table, so the owner can choose.

---
Open questions for owner (not for Stitch):
- LINE MINI report screen appears to be one scrolling form with an inline confirm, not 3 steps
  (not fully verified). Keep 3 steps on both clients, or leave MINI as one page?
- FM-07 lists photo upload, topic/passage, activity flags and "online" attendance; the code has none.
  Spec ahead of code, or dropped? This prompt follows the code.
