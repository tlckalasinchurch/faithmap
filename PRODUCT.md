<!-- impeccable:product-schema 1 -->

# FaithMap — Kalasin House Mission Network

FaithMap is a Mission Management Platform for church leaders. It helps them see what is happening in the mission field, where leadership should pay attention, and what to do next. It covers mobile-first house mission group management, 3-step weekly reporting, pastoral care tracking, and Sunday 20:30 meeting intelligence, built for the Kalasin church pilot network. It enables Group Leaders, Care Leaders/Coordinators, Body Leaders, Pastors, and System Administrators to submit weekly mission reports in under 3 minutes, verify and unlock reports, monitor 18-district Kalasin geographic progress, track member baptism/discipleship journeys and confidential pastoral alerts, and govern multi-role group responsibilities.

## Platform

web and LINE (LINE MINI App / LIFF), one API for both

## Users & Context

- **Primary Users:** Church leaders only: house group leaders, care leaders and coordinators, body leaders, pastors, and system administrators across Kalasin province (`กาฬสินธุ์`). The Pastor (`mission_leader`) is the primary strategic reader and sees aggregate, non-PII information only (`DEC-06`). Many leaders are older or not technical, so nothing may need training.
- **Context of Use:** Used primarily on smartphones right after weekly house group fellowships and during the Sunday 20:30 provincial leadership huddle, as well as on desktop/tablet for regional oversight and administration.
- **Core Jobs to Be Done:**
  1. Submit 3-step weekly house group mission reports (Attendance, Discipleship & Giving, Prayer & Pastoral Care Signals) in under 3 minutes with offline draft resilience.
  2. Review, approve, or unlock submitted reports with clear status visibility while keeping draft content private to the author (`FR-07.5`).
  3. Generate an instant Sunday 20:30 Meeting Brief with KPI deltas, missing-report callouts, and one-tap copy for team chat.
  4. Explore the 18-district Kalasin mission map with coordinate privacy protection (`DEC-06` masked coordinates for non-privileged roles).
  5. Track member spiritual milestones (`A1`–`A3`), newcomer retention, and confidential pastoral care alerts with PDPA consent enforcement (`DEC-10`).
  6. Manage flexible group responsibility assignments (`LEADER`, `CARE_HOLDER`, `DELEGATE_REPORTER`, `CO_LEADER`) and historical period reassignments (`CD-01`–`CD-10`).

## Voice, Tone & Aesthetic Direction

- **Visual World:** **Direction C — Shepherd's Briefing.** The home screen is a short written briefing in plain Thai (what is happening, where to look, what to do next), not a metrics dashboard. Authoritative reference: `DESIGN.md`.
- **Personality:** Calm, warm, trustworthy, pastoral, and clear. It rejects generic SaaS dashboards, card grids, gamified streaks, and technical jargon.
- **Material & Surface Language:** Warm paper ground, 1px borders and no shadows, one deep-teal accent used only for the primary action and focus, soft status fills that always carry an icon and a Thai word, and a single Thai-first family (IBM Plex Sans Thai). Tokens are defined in `src/app/globals.css` and `DESIGN.md`.
- **Non-Negotiable Ergonomics:** Minimum `48px` touch targets, `>= 16px` Thai body typography with generous line-height for effortless Thai vowel/tone-mark legibility, WCAG AA contrast across every badge and button, and zero Web Push dependencies (`DEC-07`).
