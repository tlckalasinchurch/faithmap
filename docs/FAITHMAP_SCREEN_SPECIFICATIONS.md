# FaithMap — Screen Specifications ฉบับเต็มทั้งระบบ

**Document ID:** `FM-13` · **Version:** `1.0` · **Date:** `2026-12-03` · **Status:** `Approved for Stage 2–3 Execution (Design-First)`

**เอกสารนี้ไม่ใช่การแทนที่ FM-07** — FM-07 (`FAITHMAP_UX_UI_SPECIFICATION.md`) ยังคงเป็น UX Specification ที่ผูกกับ GATE-2 แต่เอกสารฉบับนี้คือ **Screen Blueprint ที่แปลง Product Blueprint v1.0 เป็นคำสั่งสร้างจริง** สำหรับทีมออกแบบและ AI Developer: ทุกหน้ามีเป้าหมาย ผู้ใช้ ข้อมูล ลำดับวาง ปุ่ม สถานะ API และ Acceptance Criteria ครบ

**เอกสารที่เกี่ยวข้อง:** `FM-01` Product Vision · `FM-02` PRD · `FM-03` Domain Model · `FM-06` Security & Permission Model · `FM-07` UX/UI Spec · `FM-08` API Contracts · `DESIGN.md` (FaithMap Studio Design System) · `docs/FAITHMAP_GAP_LIST.md` (ข้อตัดสินใจค้าง Q-10–Q-16)

---

## 0. วิธีใช้เอกสารนี้

- แต่ละหน้าจอมี ID `SCR-xx` อ้างอิงข้ามเอกสาร/เทสต์ได้
- ชื่อฟิลด์ข้อมูลทั้งหมดอ้างอิง `src/lib/types.ts` (ประเภทจริงที่ API ส่ง) — ไม่ใช่ชื่อสมมติ
- Endpoint ทั้งหมดอ้างอิง `/api/v1/*` ที่ implement อยู่จริงใน `src/app/api/v1/`
- ดีไซน์ทั้งหมดอ้างอิง Design System **FaithMap Studio** ใน `DESIGN.md` (Neo-Brutalist Bento, Acid Lime `#c8ff00`, Carbon Ink `#141413`, Cobalt `#1d4ed8`, Coral `#be123c`, Amber `#ffb703`, Emerald `#047857`; class สำเร็จรูป `.fm-panel`, `.fm-panel-ink`, `.fm-btn-lime/-violet/-coral/-paper`, `.fm-sticker`, `.fm-input`; Kanit = display, Noto Sans Thai = body ≥16px, JetBrains Mono = ตัวเลข tabular-nums; สัมผัส ≥48px)
- สถานะรายงาน (status) มี 7 ค่าจาก `StatusBadge.tsx`: `draft`, `not_submitted`, `submitted`, `under_review`, `approved`, `needs_revision`, `blocked` + flag `isLate`

---

## 1. Product Information Architecture (IA)

### 1.1 แกนผลิตภัณฑ์

**See → Understand → Act → Follow Through** — ทุกหน้าจอต้องตอบคำถามใดคำถามหนึ่งใน 4 ขั้นนี้ และทุก action ต้องจบที่การติดตามผล (Follow Through) ไม่ใช่แค่บันทึก

### 1.2 โครงสร้าง 6 พื้นที่ + 1 ระบบบริหาร

```
FAITHMAP — Mission Management Platform
│
├── 01 · Home / Mission Briefing          ← หน้าแรก (ใหม่)
├── 02 · People & Groups                  ← Directory + Group Detail + Member Profile (ใหม่)
├── 03 · Mission Reports                  ← ส่งรายงาน · คิวตรวจ/อนุมัติ · ประวัติ (ปรับจากของเดิม)
├── 04 · Pastoral Care                    ← งานดูแล ผู้ขาดประชุม ผู้มาใหม่ (ปรับชื่อ/นำทาง)
├── 05 · Mission Map                      ← แผนที่ 18 อำเภอ (ใช้ต่อ)
├── 06 · Meeting & Insights               ← สรุปประชุม 20:30 + ภาพรวมตามช่วงเวลา (ปรับ)
│
└── System Administration                 ← บัญชี/สิทธิ์ · นำเข้าข้อมูล · จุดลงพื้นที่ · Audit Log
    (แสดงเฉพาะ admin / body leader ตามขอบเขต — ไม่ใช่เมนูหลักของทุก role)
```

### 1.3 ตาราง mapping: พื้นที่ → หน้าจอ → สถานะการ implement

| พื้นที่ (Area) | หน้าจอ (Leaf) | Tab id ในโค้ด | คอมโพเนนต์ | สถานะ |
|---|---|---|---|---|
| 01 Home | Mission Briefing | `home` | `MissionBriefingTab.tsx` | **ใหม่ (Stage 3)** |
| 02 People & Groups | Group Directory + Group Detail + Member Profile | `groups` | `GroupsTab.tsx` | **ใหม่ (Stage 3)** |
| 03 Mission Reports | ส่งรายงาน 3 ขั้น | `report` | `WeeklyReportTab.tsx` | ใช้ต่อ (มีอยู่แล้ว) |
| 03 Mission Reports | Review Workspace (ตรวจ/อนุมัติ) | `approvals` | `ApprovalQueueTab.tsx` | ปรับปรุง (Stage 3: timeline) |
| 04 Pastoral Care | Pastoral Workspace | `pastoral` | `PastoralCareTab.tsx` | ใช้ต่อ → ย้ายเข้าพื้นที่ |
| 05 Mission Map | Kalasin Mission Map | `map` | `KalasinMapTab.tsx` | ใช้ต่อ |
| 06 Meeting & Insights | Meeting Brief 20:30 | `brief` | `MeetingBriefTab.tsx` | ใช้ต่อ → ย้ายเข้าพื้นที่ |
| 06 Meeting & Insights | Mission Overview (ภาพรวมตามรอบ) | `dashboard` | `DashboardTab.tsx` | ใช้ต่อ → ย้ายเข้าพื้นที่ (เดิมคือหน้าแรก) |
| Admin | Organization & Governance | `governance` | `GovernanceTab.tsx` | ใช้ต่อ |
| Admin | Data Ingestion | `ingestion` | `DataIngestionTab.tsx` | ใช้ต่อ |
| Admin | Team Field Points | `field-points` | `TeamFieldPointsTab.tsx` | ใช้ต่อ (admin เท่านั้น) |
| — | Login / Access | (screen) | `LoginView.tsx` | ใช้ต่อ |
| — | LINE Mini App | route `/mini` | `mini/MiniApp.tsx` | ใช้ต่อ (nav คนละชุด — ดู SCR-15) |

### 1.4 Navigation Model

**Desktop (≥768px):** Command Header (brand · period · ผู้ใช้ · กระดิ่งแจ้งเตือน · ออก) + **Area Dock** แสดงพื้นที่ที่ role นี้มองเห็น (สูงสุด 7 ปุ่ม) กดพื้นที่ → ไป leaf เริ่มต้นของพื้นที่; ถ้าพื้นที่มี >1 leaf ให้แสดง **Sub-Nav chips** เหนือเนื้อหา (เช่น Mission Reports → [ส่งรายงาน] [ตรวจ/อนุมัติ])

**Mobile (<768px):** Bottom Nav 4 พื้นที่แรก + ปุ่ม "เพิ่มเติม" (drawer แบบเดิม) — พื้นที่ที่เหลืออยู่ใน drawer; sub-nav chips แสดงแบบเดียวกันในเนื้อหา

**Deep Linking (คงกลไก `?tab=` เดิม + เพิ่มพารามิเตอร์):**

| URL | ความหมาย |
|---|---|
| `/?tab=home` | Mission Briefing (default เมื่อไม่ระบุ `tab`) |
| `/?tab=groups&group=<groupId>` | เปิด Group Detail ของกลุ่มที่ระบุ |
| `/?tab=report` / `?tab=approvals` | leaf ในพื้นที่ Mission Reports |
| `/?tab=pastoral` / `?tab=map` / `?tab=brief` / `?tab=dashboard` | leaf เดิม — **alias ทำงานต่อทุกตัว** (e2e scripts อ้าง `?tab=governance`, `?tab=pastoral`, `?tab=dashboard` อยู่ ต้องไม่พัง) |
| `?tab=<unknown>` | fallback → `home` |

**กฎการ migrate:** ไม่ rename leaf id เดิมทุกตัว (zero-break); เพิ่มเฉพาะ `home` และ `groups`; การ "ย้ายพื้นที่" ทำที่ชั้น navigation เท่านั้น คอมโพเนนต์เดิมไม่เปลี่ยน props

### 1.5 Area visibility ตาม Role

| พื้นที่ | super_admin / admin | mission_leader (ศิษยาภิบาล) | body_leader | supervisor (care/coordinator) | group_leader | standard_user (รอ Assign) |
|---|---|---|---|---|---|---|
| 01 Home | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ (อ่านอย่างเดียว) |
| 02 People & Groups | ✓ ทุกกลุ่ม | ✓ ทุกกลุ่ม (PII ปิดตาม DEC-06) | ✓ ในบอดี้ | ✓ ในกลุ่มที่รับผิดชอบ | ✓ กลุ่มตัวเอง | – (หน้ารอ Assign) |
| 03 Reports · ส่งรายงาน | ✓ | – | ✓ (ทุกกลุ่มในบอดี้) | ✓ | ✓ (กลุ่มตัวเอง) | – |
| 03 Reports · ตรวจ/อนุมัติ | ✓ (unblock) | – | ✓ (อนุมัติในบอดี้) | ✓ (review ในกลุ่ม) | – | – |
| 04 Pastoral Care | ✓ | ✓ (aggregate + themes) | ✓ ในบอดี้ | ✓ ในแคร์/กลุ่ม | ✓ ในกลุ่ม | – |
| 05 Map | ✓ | ✓ (พิกัดถูกปิดบังตาม DEC-06) | ✓ | ✓ | ✓ | – |
| 06 Meetings · Brief | ✓ (detail) | ✓ (aggregate) | ✓ (body) | – | – | – |
| 06 Meetings · Overview | ✓ | ✓ | ✓ | ✓ | ✓ | – |
| Admin (ทุกหน้าย่อย) | ✓ | – | ✓ เฉพาะ governance/ingestion ในบอดี้ | – | – | – |

> หลักฐานในโค้ด: `FaithMapApp.tsx` บรรทัด ~220–252 (`canOpenReport/canOpenApprovals/canOpenBrief`), `src/server/modules/authz/policy.ts` (`canAccessGroup`, `canManageBodyScope`, `canViewUnmaskedGroupPii`)

---

## 2. Role Model (อ้าง `policy.ts` จริง)

- **SystemRole:** `super_admin` · `admin` · `mission_leader` · `standard_user`
- **AssignmentRole:** `body_leader` · `care_leader` · `coordinator` · `group_leader` · `other_authorized` (scope = body หรือ group)
- **สิทธิ์ที่ UI ใช้:** `isAdmin`, `isPastor (mission_leader)`, `isBodyLeader (bodyLeaderBodyIds.length>0)`, `isSupervisor (supervisorGroupIds.length>0)`, `isGroupLeader (groupLeaderGroupIds.length>0)`
- **DEC-06 PII:** ศิษยาภิบาล/คนนอก scope เห็นชื่อปิด (`maskDisplayPiiName` → "ชื่อ (ปกปิด PII ตาม DEC-06)"), เบอร์ปิด (`***-***-1234`), email/lineUserId = `null`; เห็นข้อมูลเต็มเฉพาะ admin, body leader ในบอดี้เดียวกัน, คนที่มี assignment ในกลุ่มนั้น
- **DEC-04 ลำดับตรวจ:** กลุ่มที่มี `requiresSupervisorReview` → reviewer (care/coordinator) ตรวจก่อน body leader อนุมัติ; ผู้ส่งอนุมัติรายงานตนเองไม่ได้
- **FR-07.5:** draft ของผู้เขียนซ่อนเนื้อหาจากทุกคน ยกเว้นเจ้าของ draft เอง (`isDraftHidden`)

---

## 3. Common Patterns (ใช้ร่วมทุกหน้าจอ)

### 3.1 สถานะ Loading / Empty / Error / Success

| สถานะ | รูปแบบ | ตัวอย่างจริงในโค้ด |
|---|---|---|
| **Loading (ทั้งแอป)** | `.fm-panel`lime กึ่งกลางจอ "กำลังเปิดระบบ FaithMap…" | `FaithMapApp.tsx` |
| **Loading (action)** | ปุ่ม `disabled` + `busyId` + ข้อความ "กำลัง…" | `ApprovalQueueTab.runAction` |
| **Empty** | กล่องข้อความกลาง + อธิบายว่าเหตุใดว่าง + ปุ่มกลับไปยัง view ที่มีข้อมูล | `ApprovalQueueTab` empty state |
| **Error (ทั้งหน้า)** | banner `role="alert"` `.fm-panel` coral-soft (`#FFE4E6`/`#881337`) | `FaithMapApp.errorMsg` |
| **Error (action)** | banner แบบเดียวกัน + เหตุผลจาก server (`ApiClientError.message`) | ทุก tab |
| **Success** | banner lime (`#C8FF00`) + `onRefresh()` โหลดข้อมูลใหม่ | `runAction` success path |

### 3.2 Status Sticker (รายงาน)

ใช้ `StatusBadge` ตัวเดียวทุกหน้า — ห้าม hard-code สีซ้ำ: `approved`lime · `submitted`cobalt-wash · `under_review`cobalt·ขาว · `needs_revision`amber · `draft`slate · `not_submitted`ขาว · `blocked`coral·ขาว + sticker แยก "ส่งหลัง 20:00 น." เมื่อ `isLate`

### 3.3 ตัวเลขและเวลา

- ตัวเลข KPI/สัดส่วน/เวลาทั้งหมด: `font-mono tabular-nums` (JetBrains Mono)
- เวลา: `new Date(x).toLocaleString('th-TH')`
- วันที่ในข้อความไทย:รูปแบบเดิมของระบบ (`จันทร์ startDate ถึงอาทิตย์ endDate` จาก period row)

### 3.4 หลัก Interaction

- ทุกปุ่ม/การสัมผัส ≥48px (`min-h-[48px]`), ปุ่มหลักใช้ `.fm-btn` + variant
- ส่งกลับขอแก้ไข **ต้องใส่เหตุผล** (client validate + server zod) — ห้ามปุ่มส่งกลับทำงานเมื่อช่องเหตุผลว่าง
- Action ที่เขียนข้อมูลใช้ `apiRequest` + `Idempotency-Key` (มีใน `api-client.ts` แล้ว)
- ไม่มี Web Push (DEC-07) — แจ้งเตือนในแอป (inbox drawer) + LINE OA เท่านั้น

---

## 4. Screen Specifications

> รูปแบบแต่ละหน้า: **คำถามที่หน้าตอบ → ผู้ใช้ → ข้อมูล → ลำดับวาง → ปุ่ม/การทำงาน → สถานะ → API → Acceptance Criteria**

---

### SCR-01 · Mission Briefing (Home) — ใหม่ (Stage 3)

**คำถาม:** ตอนนี้พันธกิจเป็นอย่างไร และ *ผม* ต้องทำอะไรสัปดาห์นี้?

**ผู้ใช้:** ทุก role (เนื้อหา scoped ตามสิทธิ์ — server กรองให้แล้วใน `GET /api/v1/workspace`)

**ข้อมูลที่ต้องแสดง** (ทั้งหมดมาจาก `WorkspacePayload`):
- `overview.selectedPeriod` (periodKey, startDate, endDate, deadlineAt, status), `overview.periods`
- `overview.metrics` (CanonicalMetrics 13 ตัว)
- `groups[]` → เรื่องที่ต้องสนใจ: กลุ่มไม่มีหัวหน้ากลุ่ม (`status==='active'` และไม่มี assignment `group_leader` ที่ `accountStatus==='active'`  — FR-02.4), `assignmentStatus==='pending_assignment'`
- `reports[]` → `isBlocked`, `status==='needs_revision'`, `isLate`
- `followUps[]` → `priority==='high'` + `status==='open'` + `dueDate` เลยกำหนด
- `visitors[]` → `followupStatus==='awaiting_followup'`
- `actor` → action ที่ต้องทำต่อของ role นี้

**ลำดับการจัดวาง (Mobile = 1 คอลัมน์; Desktop = grid 12 คอลัมน์):**
1. **Hero `.fm-panel-ink`** — หัวข้อ "Mission Briefing" + `periodKey` + ช่วงวันที่ + "ปิดรับ 20:00 · ประชุมสรุป 20:30" + **Live Mission Rhythm Bar** (signature component ตาม DESIGN.md: progress `submitted/expected` + stat strip 3 ช่อง: บอดี้ใช้งาน / จัดประชุม / งานเยี่ยมเปิด) + ตัวเลือกรอบสัปดาห์ + ปุ่ม action หลักของ role
2. **ข้อความสรุปสถานการณ์ประจำสัปดาห์** — ย่อหน้าภาษาไทย 2–4 ประโยค ประกอบจาก metrics ตามกฎ:
   - อัตราส่ง ≥90% = "ส่งครบเกือบทุกกลุ่ม" · 70–89% = "เริ่มยังไม่มีข้อมูลจากบางกลุ่ม" · <70% = "ยังขาดข้อมูลจำนวนมาก ต้องเร่งก่อนปิดรอบ"
   - ต่อด้วย: งดประชุม/ติดขัด/ส่งกลับแก้ไข/ผู้เยี่ยมใหม่/งานดูแลเปิด (แสดงเฉพาะตัวเลขที่ >0)
3. **เรื่องที่ต้องให้ความสนใจ** — list เรียงตามความสำคัญ (ตัดรายการที่ count=0):
   | ลำดับ | รายการ | เงื่อนไข | CTA |
   |---|---|---|---|
   | P1 | รายงานติดขัดรอปลดล็อก (CD-07) | `metrics.blockedReports > 0` | เปิด Review Workspace (ถ้า `canOpenApprovals`) |
   | P2 | รายงานถูกส่งกลับขอแก้ไข | มี report `needs_revision` | ไปส่งรายงาน (กลุ่มนั้น) |
   | P3 | กลุ่มยังไม่มีหัวหน้ากลุ่ม (FR-02.4) | leaderless count > 0 | ไป Organization (admin) หรือ Group Directory |
   | P4 | กลุ่มรอมอบหมายผู้รับผิดชอบ | `assignmentStatus==='pending_assignment'` | ไป Group Directory (filter pending) |
   | P5 | งานเยี่ยมติดตามเร่งด่วน/เกินกำหนด | high-priority open follow-up | ไป Pastoral Care |
   | P6 | ผู้มาใหม่รอติดตาม | `awaiting_followup` > 0 | ไป Pastoral Care |
4. **กลุ่มที่ต้องติดตาม** — ≤8 แถว: ชื่อกลุ่ม · StatusBadge · เหตุผลสั้น ๆ (ติดขัด/ส่งกลับ/ล่าช้า) · แตะ → `?tab=groups&group=<id>`
5. **การดำเนินงานที่ควรทำต่อ (ตาม role)** — group_leader: "รายงานกลุ่ม X สถานะ …" + ปุ่มส่ง; supervisor: "รอคุณตรวจ N รายงาน"; body_leader: "รออนุมัติ N รายงาน"; admin: "ปลดล็อก N / บัญชีรออนุมัติ N"; pastor: "เปิดสรุปประชุม 20:30"
6. **ลิงก์ไปดูข้อมูลรายละเอียด** — ปุ่มพื้นที่: Groups · Reports · Pastoral Care · Map · Meetings

**ปุ่มและการทำงาน:** เลือกรอบ (`onSelectPeriod` → reload workspace) · CTA ทุกชิ้น → `navigateTab(leaf, params)` · ไม่มีการเขียนข้อมูลบนหน้านี้ (read-only)

**สถานะ:** Loading = app-level loading เดิม · Empty = รอบนี้ยังไม่มีข้อมูลเลย → ข้อความ + CTA "ส่งรายงาน" (ถ้าทำได้) · Error = banner coral เดิม · Success = ไม่มีการกระทำ (read-only)

**API:** ไม่มี endpoint ใหม่ — ใช้ `GET /api/v1/workspace?periodId=` ที่โหลดระดับ App อยู่แล้ว

**Acceptance Criteria:**
- [ ] ข้อความสรุปตรงกับตัวเลข metrics จริงทุกกรณีขอบ (0 กลุ่ม, ครบ 100%, blocked>0)
- [ ] รายการความสนใจเรียง P1→P6 และซ่อนรายการที่ 0 เสมอ
- [ ] ทุก CTA นำทางถูกต้องตาม role และไม่มี CTA ที่ role นั้นกดไม่ได้
- [ ] ไม่แสดงชื่อสมาชิก/PII ไม่ปิดบังบนหน้านี้ (ใช้เฉพาะชื่อกลุ่ม)
- [ ] Readable ที่ 390px: ตัวอักษรไทย ≥16px, สัมผัส ≥48px, ไม่ overflow แนวนอน
- [ ] Rhythm Bar ทำงานตาม DESIGN.md (lime fill, mono tabular-nums, ink panel + cobalt shadow)

---

### SCR-02 · Group Directory (People & Groups — ระดับ directory) — ใหม่ (Stage 3)

**คำถาม:** มีกลุ่มอะไรบ้าง ในพื้นที่/บอดี้ไหน และสัปดาห์นี้เป็นอย่างไร?

**ผู้ใช้:** ทุก role ที่มี scope — `workspace.groups` ถูก scope จาก server แล้ว (`listGroupsWithContext` + `canAccessGroup`)

**ข้อมูลที่ต้องแสดง:** `groups[]`: `nameTh`, `groupCode`, `bodyName`, `district`, `subdistrict`, `meetingDayOfWeek`, `meetingTimeLocal`, `status`, `assignments` (หาชื่อหัวหน้ากลุ่ม), `currentReport.{status,isBlocked,isLate}`, `assignmentStatus`, `locationStatus`

**ลำดับการจัดวาง:**
1. หัวหน้า: "กลุ่มพันธกิจ" + จำนวนกลุ่มใน scope
2. ช่องค้นหา `.fm-input` (ชื่อกลุ่ม · รหัส · อำเภอ · บอดี้) — client-side filter
3. แถวตัวกรอง: dropdown บอดี้ (จาก `bodies[]`) · dropdown สถานะรายงาน (`currentReport.status` + "ยังไม่ส่ง") · toggle "มีหัวหน้ากลุ่ม / ยังไม่มี"
4. ผลลัพธ์: การ์ดกลุ่มเรียงตามชื่อ — Mobile = การ์ดซ้อน, Desktop = แถวตาราง (min-w 580px + overflow-x-auto ตาม DESIGN.md)
   - ในการ์ด: ชื่อกลุ่ม · sticker รหัส `groupCode` · บอดี้ · อ.{district} · วัน/เวลาประชุม · ชื่อหัวหน้ากลุ่ม (primary) · StatusBadge รายงานสัปดาห์นี้ · sticker `pending_assignment` ถ้ามี
   - แตะทั้งการ์ด → Group Detail (SCR-03) ผ่าน `navigateTab('groups', { group: id })`

**สถานะ:** Loading = app-level · Empty (ไม่มีผลตามตัวกรอง) = ข้อความ + ปุ่ม "ล้างตัวกรอง" · Empty (scope ว่างเลย) = "ยังไม่มีกลุ่มในขอบเขตของคุณ — ผู้ดูแลต้องมอบหมายกลุ่มก่อน" · Error = banner

**API:** ไม่เพิ่ม endpoint — filter ทั้งหมด client-side จาก payload ที่มีอยู่แล้ว

**Acceptance Criteria:**
- [ ] ค้นหา/กรองทำงานร่วมกันได้ และแสดงจำนวนผล
- [ ] ผู้ใช้เห็นเฉพาะกลุ่มใน scope ของตน (ตรวจกับ `workspace.groups` — server กรองให้แล้ว)
- [ ] Deep link `?tab=groups` เปิด directory และ `?tab=groups&group=<id>` เปิด detail ตรง
- [ ] สถานะรายงานบนการ์ดตรงกับ `StatusBadge` เดียวกับหน้าอื่น

---

### SCR-03 · Group Detail — ใหม่ (Stage 3)

**คำถาม:** กลุ่มนี้ดำเนินงานอย่างไร — ใครรับผิดชอบ สมาชิกเป็นใคร รายงานสัปดาห์นี้ไปถึงไหนแล้ว?

**ผู้ใช้:** คนที่เห็นกลุ่มนั้นใน directory (server enforce `canAccessGroup`)

**ข้อมูลที่ต้องแสดง:** `GroupWithContext` ครบ + `members.filter(m => m.groupId === id)` + `reports.filter(r => r.groupId === id)`

**ลำดับการจัดวาง:**
1. ปุ่ม "← กลับรายชื่อกลุ่ม" (ล้างพารามิเตอร์ `group`)
2. **Header panel:** ชื่อกลุ่ม · sticker `groupCode` · บอดี้ · อำเภอ/ตำบล · sticker สถานะกลุ่ม (`status`) · `assignmentStatus` · `locationStatus`
3. **ข้อมูลพื้นฐาน grid:** วัน+เวลาประชุม · เป้าหมายผู้เข้าร่วม (`targetAttendance`) · ที่อยู่สรุป (`addressSummary`) · บันทึกกลุ่ม (`notes`)
4. **Quick actions:** [ส่งรายงานกลุ่มนี้] (ถ้า `canOpenReport` และ user มี scope กลุ่ม → ไป `report` + preselect) · [ดูบนแผนที่] (→ `map`) · [เปิดงานดูแล] (→ `pastoral`)
5. **ผู้รับผิดชอบ (`assignments`):** แถวละคน — ชื่อ · ป้ายบทบาท: `group_leader`=หัวหน้ากลุ่ม, `care_leader`=ผู้ดูแลแคร์, `coordinator`=ผู้ประสานงาน, `other_authorized`=ผู้รับผิดชอบอื่น · sticker "หลัก" เมื่อ `isPrimary` · `accountStatus` ถ้าไม่ active
6. **สมาชิก (`members` ของกลุ่ม):** แถวละคน — ชื่อแสดง (payload ปิดบังแล้วถ้า `piiMasked`) · `memberCode` · `membershipRole` · `membershipStatus` · แตะ → Member Profile (SCR-04)
7. **รายงานรอบที่เลือก (`reports` ของกลุ่ม):** StatusBadge · สรุปประชุม/ผู้เข้าร่วม/ผู้เยี่ยมใหม่ · ผู้ส่ง+เวลา (`submittedAt`, `submittedByName`) · สายตรวจ (supervisor → approve) · `version` · `revisionReason` (amber) · `blockedReason` (coral) · CTA "เปิดรายงานฉบับเต็ม" (SCR-06) และ/หรือ "ส่ง/แก้ไขรายงาน"
8. **หมายเหตุประวัติ:** ประวัติข้ามรอบดูได้ด้วยการเปลี่ยนรอบจากหัวแอป (payload โหลดใหม่ทั้งชุด) — ประวัติรายงานข้ามรอบแบบเฉพาะทางเป็น API ในอนาคต (ดู §5)

**สถานะ:** Loading = app-level · Empty: ไม่มีสมาชิก ("ยังไม่มีรายชื่อสมาชิกในนี้ — เพิ่มผ่านหน้า Organization หรือ Data Import"), ไม่มีรายงานในรอบนี้ ("ยังไม่มีการรายงานรอบนี้") · Error: group id จาก URL ไม่พบ → กลับ directory + banner · No scope → server ไม่ส่งกลุ่มนั้นมา → same as Error

**API:** ไม่มี endpoint ใหม่ (ข้อมูลอยู่ใน workspace payload) · การส่งรายงานใช้ `POST /api/v1/reports` เหมือน SCR-05

**Acceptance Criteria:**
- [ ] เปิดจาก deep link `?tab=groups&group=<id>` แล้วแสดงกลุ่มถูกต้อง และปุ่มกลับล้างพารามิเตอร์
- [ ] สมาชิกที่ `piiMasked=true` แสดงชื่อปิดบัง + ไม่มีเบอร์/อีเมล/LINE (DEC-06)
- [ ] สายการตรวจรายงานแสดงตามข้อมูลจริง (submitted/reviewed/approved + เวลา)
- [ ] ปุ่ม quick actionsโผล่เฉพาะ role ที่ทำได้
- [ ]group id ที่ไม่มีใน scope → ไม่ leak ข้อมูล (แสดงหน้าไม่พบ ไม่แสดงชื่อกลุ่ม)

---

### SCR-04 · Member Profile (drawer ใน People & Groups) — ใหม่ (Stage 3)

**คำถาม:** สมาชิกคนนี้คือใคร อยู่กลุ่มไหน สถานะเป็นอะไร และต้องได้รับการดูแลอะไร?

**ผู้ใช้:** คนที่เห็นกลุ่มนั้น; ระดับ PII ตาม DEC-06 (`piiMasked` ใน payload)

**ข้อมูลที่ต้องแสดง:** `MemberView`: `displayName`/`fullName` (ปิดบังตามสิทธิ์), `memberCode`, `membershipRole`, `membershipStatus`, `groupName`, `bodyId`, `phone`/`email`/`lineUserId` (null เมื่อ masked), `piiMasked`

**ลำดับการจัดวาง (right drawer บน mobile / panel บน desktop — แบบเดียวกับ notification inbox):**
1. หัว drawer: ชื่อที่แสดงได้ + sticker สถานะ membership
2. ข้อมูล: รหัสสมาชิก · บทบาทในกลุ่ม · กลุ่ม · บอดี้
3. ช่องทางติดต่อ: เฉพาะเมื่อ `piiMasked === false` — เบอร์/อีเมล/LINE; ถ้า masked → กล่องข้อความ "ข้อมูลส่วนตัวปิดบังตามนโยบาย DEC-06 (เฉพาะผู้รับผิดชอบโดยตรงเท่านั้นที่เห็น)"
4. การดูแล: ลิงก์ "ดูงานเยี่ยมติดตามของกลุ่มนี้" (→ `pastoral`) + "รายงานสัปดาห์นี้ของกลุ่ม" (→ SCR-06 detail สำหรับ role ที่อ่านได้)

**สถานะ:** Empty = ไม่พบ (membership สิ้นสุด/ลบ) · Error = โหลดไม่สำเร็จ

**API:** ไม่มี endpoint ใหม่ (payload) — ประวัติการเข้าร่วมรายคนอ่านได้จาก `attendanceRecords` ใน SCR-06 สำหรับ role ที่มีสิทธิ์

**Acceptance Criteria:**
- [ ] ศิษยาภิบาล (mission_leader) เห็นชื่อปิดบัง + ไม่มีช่องทางติดต่อ ( DEC-06)
- [ ] ผู้รับผิดชอบกลุ่ม/หัวหน้าบอดี้ในบอดี้เดียวกัน/admin เห็นข้อมูลเต็ม
- [ ] drawer ปิดด้วย Esc/คลิกพื้นหลัง (พฤติกรรมเดียวกับ inbox เดิม)

---

### SCR-05 · Weekly Report (ฟอร์ม 3 ขั้น) — ใช้ต่อ (ปรับ navigation เท่านั้นใน Stage 3)

**คำถาม:** จะส่งรายงานประจำสัปดาห์ของกลุ่มให้เสร็จภายใน 3 นาทีอย่างไร?

**ผู้ใช้:** `canOpenReport` = admin · group_leader · body_leader · supervisor (server ตรวจ scope ต่อกลุ่มจริงใน `submitReport`)

**ข้อมูลที่ต้องแสดง:** รายงานปัจจุบันของกลุ่ม+รอบ (draft restore + offline draft จาก IndexedDB `src/lib/offline-drafts.ts`) · roster สมาชิกสำหรับขั้นเช็คชื่อ · สถานะรอบ (`open`/`cutoff_reached`) · `revisionReason` เมื่อ `needs_revision`

**ลำดับการจัดวาง (ของเดิม — ยืนยันตามสเปก):**
1. ตัวเลือกลุ่ม (เมื่อมีหลายกลุ่มใน scope) + สถานะรอบ + คำเตือน "ปิดรับ 20:00 น."
2. **Step switcher 3 ขั้น** (pills): ขั้นที่ 1 การประชุม · ขั้นที่ 2 เช็คชื่อ & ยอด · ขั้นที่ 3 คำอธิษฐาน & ส่ง
3. **ขั้น 1:** ประชุมหรือไม่ — `meetingHeld`; งดประชุม → `notHeldReason` (บังคับ) + `meetingDate`
4. **ขั้น 2:** เช็คชื่อสมาชิกทีละคน (`present`/`absent`/`leave`/`online` — DEC-20) · ขาด → บันทึกเหตุผล (ถูกจำกัดการอ่านตาม DEC-06) · ตัวนับผู้เยี่ยมใหม่/กลับมา/เด็ก · `totalAttendees`/`memberAttendees` (ค่าสมาชิก derive จาก marks — G-06) · ยอดเงินถวาย (`offeringAmountThb`)
5. **ขั้น 3:** `summaryNotes`, `prayerRequests`, `careNeedsNotes` + เนื้อหาตาม FR-07.2/DEC-23: `teachingTopic`, `scriptureRef`, `activities` (อธิษฐาน/ fellowship/อื่น), `locationText`, `atmosphereNotes`, `followupNeedsText`, `nextWeekPlan`, `supportNeededText` (ข้อความเป็นอิสระถูกจำกัดจาก pastor — Q-15)
6. แถบล่าง: [บันทึกฉบับร่าง] (ตลอด) · [ยืนยันและส่งรายงาน] — ต้องผ่านการตรวจทานก่อนกดยืนยันตาม flow เดิม

**ปุ่มและการทำงาน:** `POST /api/v1/reports` action `save_draft` / `submit` + `Idempotency-Key` + `expectedVersion` (optimistic lock — version ขัดแย้ง → banner ให้โหลดใหม่) · draft ส่วนตัวซ่อนจากทุกคนยกเว้นผู้เขียนเอง (FR-07.5, `isDraftHidden`) · ส่งหลัง 20:00 → `isLate` (flag คงเดิมเมื่อ resubmit — G-03)

**สถานะ:** Loading = ส่งข้อมูล · Empty = ไม่มีกลุ่มใน scope → "รอผู้ดูแลกำหนดกลุ่ม" · Error = validation issues จาก server (`safeValidationIssues`) แสดงเป็นรายการ · Success = banner + สถานะใหม่ + กลับ home/brief

**Acceptance Criteria:**
- [ ] ส่งเสร็จ ≤3 นาทีบนมือถือ (นับจากเปิดฟอร์มถึงกดยืนยัน)
- [ ] draft ไม่รั่วถึง reviewer (FR-07.5) และ offline draft ทำงานเมื่อเน็ตหลุด
- [ ] `needs_revision` แสดงเหตุผลส่งกลับชัด ๆ และแก้แล้วส่งใหม่ได้โดยไม่ reset `first_submitted_at`/`isLate`
- [ ] attendance ที่ส่งตรงกับที่เช็คในขั้น 2 (derive — G-06)

---

### SCR-06 · Report Detail & ประวัติรายงาน — ใช้ API เดิม (UI เต็มอยู่ในขั้นถัดไป)

**คำถาม:** รายงานฉบับนี้มีอะไรเกิดขึ้น? ใครตรวจ/อนุมัติเมื่อไหร่? ทำไมถูกส่งกลับ/ติดขัด?

**ผู้ใช้:** คนที่เห็นกลุ่มนั้น; เนื้อหาถูก mask จาก server แล้ว (`getReportDetailForGroup`)

**ข้อมูล/API:** `GET /api/v1/reports?periodId=<id>&groupId=<id>` → `{ detail: { report, attendanceRecords, auditEvents } }` (null เมื่อไม่มีรายงานรอบนั้น)
- `report`: ฟิลด์ครบตาม payload SCR-05 + สถานะ + version + สายเวลา
- `attendanceRecords`: รายคน `attendanceStatus` + เหตุผลขาด (notes — null สำหรับ Pastor/คนนอก scope ตาม DEC-06)
- `auditEvents`: เหตุการณ์ workflow (รวม `workflow_blocked` reason — เฉพาะผู้มีสิทธิ์)

**ลำดับการจัดวาง:** หัว (กลุ่ม+รอบ+StatusBadge+version) · grid ตัวเลข · เนื้อหารายงาน (ทุกฟิลด์) · ตารางเช็คชื่อ (min-w 580px, overflow-x) · audit timeline (mono, th-TH)

**สถานะ:** `detail === null` → "ยังไม่มีรายงานของกลุ่มนี้ในรอบที่เลือก" · `isDraftHidden` → panel FR-07.5 (เนื้อหาปิด) · Error → banner

**Acceptance Criteria:**
- [ ] Pastor เห็นตัวเลข+ชื่อกลุ่ม แต่ไม่เห็น notes/เนื้อหาที่จำกัด (Q-15, DEC-06)
- [ ] draft ของผู้เขียน invisible (ไม่มีเนื้อหา ไม่มีการเช็คชื่อ ไม่มีการ audit)
- [ ] audit trail แสดงครบสำหรับผู้มีสิทธิ์ และตัด reason/metadata ที่จำกัดออกสำหรับคนนอก scope

---

### SCR-07 · Review Workspace (คิวตรวจ/อนุมัติ) — ปรับปรุง (Stage 3: timeline)

**คำถาม:** ต้องตรวจอะไรสัปดาห์นี้? ตรวจใครไปเมื่อไหร่? ค้างที่ใคร?

**ผู้ใช้:** supervisor (review ในกลุ่มตัวเอง) · body_leader (อนุมัติในบอดี้) · admin (unblock)

**ข้อมูลที่ต้องแสดง:** `reports[]` (scoped) + สายเวลาต่อรายการ: `version`, `submittedAt/ByName`, `supervisorReviewedAt/ByName`, `approvedAt/ByName`, `revisionReason`, `blockedReason`, `requiresSupervisorReview`, `isDraftHidden`, `submittedByUserId`

**ลำดับการจัดวาง:**
1. หัว `.fm-panel-ink`: "คิวตรวจทานและอนุมัติรายงาน · รอบ {periodKey}" + คำอธิบายลำดับ
2. Banner result (ok=lime / err=coral-soft)
3. ตัวกรองสถานะ 4 chip พร้อมจำนวน: ทั้งหมด · รอตรวจ/รออนุมัติ (`submitted`,`under_review` ไม่ blocked) · ติดขัด/ขอแก้ไข (`isBlocked` หรือ `needs_revision`) · อนุมัติแล้ว
4. รายการรายงาน (การ์ด):
   - หัวการ์ด: ชื่อกลุ่ม · sticker บอดี้ · StatusBadge (+late) · sticker เส้นทางตรวจ (ผ่าน reviewer ก่อน หรือไม่ — DEC-04)
   - **Workflow timeline (ใหม่ใน Stage 3):** แถบ mono 1 บรรทัดแสดงเฉพาะปมที่มีข้อมูล: `v3 · ส่ง 1 ธ.ค. 20:14 โดย X · ตรวจ 2 ธ.ค. 09:30 โดย Y · อนุมัติ 2 ธ.ค. 10:05 โดย Z` — ค้างที่ปมไหน ให้ไฮไลต์ปมนั้น (amber เมื่อรอ action ของฉัน, coral เมื่อติดขัด)
   - `isDraftHidden` → กล่อง privacy (FR-07.5)
   - grid 4 ช่อง: สถานะประชุม · ผู้เข้าร่วม · ผู้เยี่ยมใหม่ · ผู้ส่ง
   - สรุป/คำอธิษฐาน ( excerpts ) · `revisionReason` (amber) · `blockedReason` (coral + คำว่า ต้องแก้หัวหน้าบอดี้ก่อน)
   - พื้นที่ action ตาม role:
     - reviewer (`canReview`): [ผ่านการตรวจทาน → ส่งต่อ] (violet) · [ส่งกลับขอแก้ไข] (amber — **เหตุผลบังคับ**)
     - body leader (`canApproveRole`): [อนุมัติ] (lime — บล็อกเมื่อ `isSelfSubmitter` หรือรอ reviewer ตาม DEC-04 พร้อม sticker เหตุผล) · [ส่งกลับแก้ไข] (amber — เหตุผลบังคับ)
     - admin + `isBlocked`: [ปลดล็อกให้ส่งต่อได้] (coral)
     - ทุก role: [เปิดหน้าแบบฟอร์ม] (paper → SCR-05 ของกลุ่มนั้น)

**ปุ่มและการทำงาน:** `POST /api/v1/reports` action `review` (decision `forward`|`request_revision`) / `approve` (decision `approve`|`request_revision`) / `unblock` — ทุกตัวส่ง `expectedVersion: report.version` (optimistic lock; version เปลี่ยนระหว่างเปิด → server ปฏิเสธ → banner ให้ reload) · success → `onRefresh()`

**สถานะ:** Loading action = `busyId` (ปุ่มของรายการนั้น disabled) · Empty = ยังไม่มีรายงานในรอบ / ไม่มีผลตาม filter (+ปุ่มล้าง filter) · Error = banner พร้อมข้อความ server · Success = banner lime + refresh

**Acceptance Criteria:**
- [ ] ผู้ส่งอนุมัติรายงานตนเองไม่ได้ (sticker เหตุผล)
- [ ] กลุ่มที่มี reviewer ต้องผ่าน reviewer ก่อน body leader อนุมัติได้ (DEC-04)
- [ ] ส่งกลับเมื่อช่องเหตุผลว่างทำไม่ได้ (focus+error ชัด)
- [ ] timeline แสดง version และเวลา th-TH ถูกต้อง และตรงกับ `auditEvents` ใน SCR-06
- [ ] เนื้อหา draft ไม่โผล่ในคิว (`isDraftHidden`)
- [ ] version ขัดแย้งแล้วไม่มีการเขียนทับข้อมูล (server 409/error → banner)

---

### SCR-08 · Pastoral Care Workspace — ใช้ต่อ (ย้ายเข้าพื้นที่ 04 ใน Stage 3)

**คำถาม:** ใครต้องได้รับการติดตาม? งานไหนเปิดค้าง ใครเป็นเจ้าของ?

**ผู้ใช้:** ทุก role ตาม scope — server filter ผ่าน `listScopedMembers/Visitors/FollowUps` + `canAccessCare`

**ข้อมูลที่ต้องแสดง:**
- `followUps[]` (`FollowUpView`): `title`, `groupName`, `sourceType` (`manual` · `absent_2_weeks` · `absent_3plus_weeks` · `visitor_not_returned` · `report_support` — 3 ตัวหลังเป็นงานอัตโนมัติตาม G-04/FR-06.4, FR-05.4), `priority` (low/normal/high), `status` (open/in_progress/completed/cancelled), `dueDate`, `notes` + `outcomeNote` (**null เมื่อไม่ใช่ผู้รับผิดชอบโดยตรงตาม DEC-06** — pastor เห็นรายการ เห็นได้แต่ไม่เห็นเนื้อหา)
- `visitors[]` (`VisitorView`): วงจรชีวิต `followupStatus`: `first_visit → awaiting_followup → contacted → returned → ongoing_care → completed` · `visitCount` · `originGroupName` · `consentForContact` (PDPA/DEC-10) · PII ปิดบังตาม `piiMasked`
- `members[]` สำหรับบริบทกลุ่ม

**ลำดับการจัดวาง:**
1. หัวพื้นที่: "งานดูแล" + จำนวนงานเปิด
2. ส่วนงานติดตาม (follow-ups): ตัวกรอง status/priority · รายการ: ชื่อเรื่อง · กลุ่ม · sticker ชนิด (ขาดประชุม 2 สัปดาห์ / 3 สัปดาห์+ / ผู้มาใหม่ยังไม่กลับ / จากรายงาน /บันทึกเอง) · priority · `dueDate` ( เลยกำหนด = coral) · สถานะ · action
3. ส่วนผู้มาใหม่/ผู้เยี่ยม: จัดกลุ่มตาม `followupStatus` · แต่ละคน: ชื่อ (masked ตาม DEC-06) · ครั้งที่มา · กลุ่มต้นทาง · consent sticker
4. ส่วนสมาชิก: roster แบบย่อพร้อมลิงก์ไป SCR-04

**ปุ่มและการทำงาน** (`POST /api/v1/pastoral` — discriminated union ตาม `schema.ts` จริง):
- `update_follow_up`: เปลี่ยน `status` + `notes` + `outcomeNote` (งาน completed ต้องมี outcome — G-05)
- `update_visitor_status`: ค่อย ๆ เลื่อนวงจรชีวิต (awaiting_followup/contacted/returned/ongoing_care/completed)
- `record_visitor_return`: บันทึกการกลับมาของผู้เยี่ยมเดิม (ไม่สร้างแถวใหม่ — G-07)
- `register_visitor` / `convert_visitor` (ผู้เยี่ยม→สมาชิก) / `create_member` / `add_member_to_group` / `end_membership` — ตาม flow เดิมของหน้า

**สถานะ:** Loading = app-level · Empty: ไม่มีงานเปิด ("ยังไม่มีงานดูแลเปิดอยู่ — ระบบจะสร้างอัตโนมัติเมื่อมีการขาดประชุม 2 สัปดาห์ หรือผู้มาใหม่ยังไม่กลับ") · Error = banner · Success = banner + refresh

**Acceptance Criteria:**
- [ ] Pastor เห็นรายการ follow-up แต่ `notes`/`outcomeNote` = null เสมอ (DEC-06)
- [ ] งานอัตโนมัติ (absent_2_weeks ฯลฯ) แสดง sticker ชนิดชัด และ dedup ตาม unique index (G-05)
- [ ] completed ต้องกรอก outcome ก่อน (server reject ถ้าขาด)
- [ ] ผู้มาใหม่ที่มี consent = false ไม่แสดงช่องทางติดต่อ (PDPA/DEC-10)

---

### SCR-09 · Mission Map — ใช้ต่อ (พื้นที่ 05)

**คำถาม:** กลุ่มอยู่ตรงไหน และพื้นที่ใดกำลังต้องการการสนับสนุน?

**ผู้ใช้:** ทุก role ที่มีกลุ่มใน scope; ระดับพิกัดตาม DEC-06 (พิกัดกลุ่มถูก mask จาก server สำหรับ role ที่ไม่มีสิทธิ์ — G-02 ห้าม embed ข้อมูล groups ลง bundle เด็ดขาด)

**ข้อมูลและการจัดวาง:** แผนที่ MapLibre GL + tiles OSM (CSP อนุญาต `tile.openstreetmap.org` แล้วใน `next.config.mjs`) ·หมุดสีตามสถานะรายงาน (`currentReport.status`) · ตัวกรองตามบอดี้/อำเภอ/สถานะ · รายการกลุ่มข้างแผน (desktop) / ล่างแผน (mobile) · แตะหมุด → การ์ดกลุ่ม → ไป SCR-03

**API:** ข้อมูลจาก workspace payload (server-side masking แล้ว) · จุดลงพื้นที่ของทีม (admin): `/api/v1/team-field-points`

**Acceptance Criteria:**
- [ ] ไม่มี PII/พิกัดละเอียดหลุดลง client bundle ของ role ที่ไม่ควรมี (`npm run check:bundle` = 0 hits)
- [ ] หมุด/ปุ่มซูมเข้า-ออก ≥48px (G-15)
- [ ] ตัวกรอง combine กับสถานะรายงานได้

---

### SCR-10 · Meeting Brief (สรุปประชุม 20:30) — ใช้ต่อ (พื้นที่ 06)

**คำถาม:** สัปดาห์นี้ผู้นำต้องหารืออะไร? (DEC-18/Q-9: brief 1 รายการ immutable ต่อรอบ — API สร้าง view ตามผู้เรียก)

**ผู้ใช้:** admin (`organization_detail` — ชื่อกลุ่ม+ตัวเลข ไม่แสดง free text) · mission_leader (`organization_aggregate` — เฉพาะตัวเลขรวมทั้งองค์กร ไม่มีชื่อกลุ่ม) · body_leader (`body` — ตัวเลข+ชื่อกลุ่มเฉพาะบอดี้ตน) · อื่น ๆ ไม่เห็น

**ข้อมูล:** `briefs[]` (`BriefView`): `periodKey`, `generatedAt`, `isImmutable`, `viewScope`, `metricsJson`, `sectionsJson` 10 ส่วนตาม `brief-view.ts`:
1. `section1Overview` (หัวข้อ) · 2. `section2SubmissionHealth` · 3. `section3AttendanceTrend` · 4. `section4BodyBreakdown` · 5. `section5LateAndMissingGroups` · 6. `section6BlockedAndEscalations` · 7. `section7NewVisitorsSummary` · 8. `section8OpenFollowUps` · 9. `section9GroupsWithPrayerRequests`/themes · 10. `section10ActionDecisions`

**ลำดับการจัดวาง:** หัว (รอบ+เวลาสร้าง+sticker " immutable") → ส่วน 1–10 เรียงตามลำดับประชุมจริง → ปุ่มคัดลอกสรุปทั้งฉบับสำหรับวางในทีมแชท (PRODUCT.md: one-tap copy)

**ปุ่มและการทำงาน:** `POST /api/v1/insights` action `generate_brief` (สร้าง brief รอบใหม่เมื่อรอบยังไม่ถูกสร้าง — เฉพาะสิทธิ์เดิม) · คัดลอก · refresh

**Acceptance Criteria:**
- [ ] scope ถูกต้องตาม 3 ระดับ (ตรวจด้วย test gate 13/15/16 เดิม + manual check)
- [ ] ไม่มี free text ของกลุ่มหลุดลง brief (Q-2/Q-7)
- [ ] ปุ่มคัดลอกได้ข้อความครบ 10 ส่วน

---

### SCR-11 · Mission Overview (ภาพรวมตามรอบ — DashboardTab เดิม) — ใช้ต่อ (พื้นที่ 06)

**คำถาม:** ภาพรวม KPI และตารางเทียบรายบอดี้ในรอบที่เลือกเป็นอย่างไร?

**ผู้ใช้:** ทุก role ที่เห็น overview (server จำกัด `bodyBreakdown`/metrics ตาม scope)

**เนื้อหา:** คงเดิมทั้งหมด — banner กลุ่มไม่มีหัวหน้า (FR-02.4) · banner blocked (CD-07) · hero + Live Mission Rhythm Bar · KPI matrix 2×2 · ตาราง body breakdown (mobile = stacked cards) · group feed · CSV export (`/api/v1/insights?export=reports|visitors&periodId=`)

**สถานะการเปลี่ยนใน Stage 3:** ไม่แก้คอมโพเนนต์ — แค่ย้ายจาก "หน้าแรก" ไปอยู่ในพื้นที่ Meeting & Insights เป็น leaf `dashboard` (alias `?tab=dashboard` ยังเปิดได้ — e2e script อ้างถึง) และเพิ่มลิงก์จาก Mission Briefing

---

### SCR-12 · Organization & Governance — ใช้ต่อ (Admin)

**คำถาม:** โครงสร้างองค์กรเป็นอย่างไร — บอดี้ กลุ่ม ใครรับผิดชอบ บัญชีและสิทธิ์ใครบ้าง?

**ผู้ใช้:** admin (ทั้งหมด + audit log) · body_leader (เฉพาะในบอดี้ตน — DEC-09 `canManageBodyScope`)

**ข้อมูล/การทำงาน:**
- บอดี้ (`bodies[]` + `POST /api/v1/organization`): สร้าง/แก้ไขบอดี้ (G-01), ตัวแทนbอดี้ที่มีสิทธิ์อนุมัติ (`hasEligibleBodyLeader`, `bodyLeaders[].isUsable`)
- กลุ่ม + assignments: มอบหมาย/เปลี่ยนผู้รับผิดชอบ (`LEADER`-type ตาม AssignmentRole จริง: `group_leader`, `care_leader`, `coordinator`, `other_authorized`) · roster: เพิ่มสมาชิกเดิม/ปิด membership (G-10) · duplicate warning (G-11)
- บัญชีผู้ใช้ (`governanceUsers[]` — admin/body leader): `systemRole`, `status` (pending_activation/active/suspended/revoked), `authMethods` (password/lineOidc/passkey), `activeAssignmentCount` · อนุมัติบัญชีรออนุมัติ
- องค์กร/LINE: panel อนุมัติการลงทะเบียนและเชื่อม LINE (commit ล่าสุดบน main)
- Security Audit Log (`securityLogs[]` — admin เท่านั้น, 50 รายการล่าสุด): action/target/outcome/reason/เวลา

**Acceptance Criteria:**
- [ ] body_leader จัดการได้เฉพาะในบอดี้ตน (server 403 + UI ไม่แสดงปุ่มนอก scope)
- [ ] audit log เห็นเฉพาะ admin
- [ ] การมอบหมาย reflection ทันทีที่ refresh workspace

---

### SCR-13 · System Administration (ย่อย) — ใช้ต่อ

**SCR-13a · Data Ingestion (`ingestion` — admin/body leader)** — นำเข้าข้อมูล CSV จากชีตเดิม: ตรวจ payload (`/api/v1/ingestion` + `payload-schema.ts`) · คิวตรวจสอบ · DQ decisions (migrations 0002/0003 — การตัดสินใจข้อมูลไม่ลบย้อนหลัง) · ผลลัพธ์แสดงเป็นรายการ+สถานะรับเข้า

**SCR-13b · Team Field Points (`field-points` — admin เท่านั้น)** — จุดลงพื้นที่ของทีม (`/api/v1/team-field-points`, scope ต่อ body ตาม migration 0004) · กติกา coordinator ตาม Q-10 (บัญชี active + assignment ในบอดี้ของจุดนั้น — strict) · พิกัดไม่หลุด bundle (gate20)

**SCR-13c · Growth/Discipleship** — บันทึกความเติบโต (`GET /api/v1/growth?groupId=`) · milestone A1–A3 ตาม DOMAIN_MODEL · ใช้ในหน้าสมาชิก/กลุ่ม

**Acceptance Criteria (ร่วม):** ทุก action ผ่าน `requireAuth` + policy ฝั่ง server เสมอ — UI ซ่อนปุ่มเป็น UX เท่านั้น ไม่ใช่ security

---

### SCR-14 · Login & Access (LoginView + awaiting-assignment) — ใช้ต่อ

**คำถาม:** ฉันจะเข้าระบบอย่างไร และเมื่อเข้าแล้วแต่ไม่มีสิทธิ์ ฉันจะเห็นอะไร?

**ช่องทาง:** LINE Login OIDC (DEC-03, `line-auth-client.ts` + LIFF adapter + replay-guard) · manual username/password · passkey/WebAuthn (`/api/v1/passkeys`) · demo mode ปิดแล้วใน build ปัจจุบัน (commit ล่าสุดบน main ลบ demo switcher; env `FAITHMAP_DEMO_MODE` ยังคงไว้สำหรับ dev)

**สถานะพิเศษ:**
- **รอ Assign:** บัญชี active แต่ไม่มี assignment → หน้า "รอผู้ดูแลกำหนดกลุ่มบ้านให้ท่าน" + ปุ่มลองอีกครั้ง/ออกจากระบบ (โค้ดเดิมใน `FaithMapApp.tsx` — คงพฤติกรรม)
- **suspended/revoked:** server ปฏิเสธ session → กลับหน้า login พร้อมข้อความ

**API:** `GET /api/v1/auth` (สถานะ + demo accounts) · `POST /api/v1/auth` (login actions/logout) · rate-limit + CSRF (`X-FaithMap-CSRF`) ตามเดิม

**Acceptance Criteria:**
- [ ] CSRF token ถูกส่งทุก write request (มีใน `api-client.ts`)
- [ ] หน้ารอ Assign ไม่เปิดเผยข้อมูลอื่นของระบบ
- [ ] login flow LINE ทำงานบน LIFF และ browser ปกติ (gate3/gate11)

---

### SCR-15 · LINE Mini App (`/mini`) — อ้างอิง (nav คนละชุด ไม่ย้ายเข้า IA ใหม่)

ผู้ใช้ปลายทางบน LINE ใช้ Mini App: nav ของตัวเอง (`mini-nav.ts`: หน้าแรก · รายงาน · กลุ่มของฉัน · การเติบโต · อนุมัติสมาชิก (super_admin) · แจ้งเตือน) · auth ผ่าน LIFF (`line-auth-client`, `replay-guard`) · ส่งรายงานผ่าน `MiniReport` + `/api/v1/reports` เดียวกัน

**หลัก:** Mini App คือ "ช่องทาง" ของ group leader บน LINE ส่วนเว็บหลักคือ "ศูนย์บริหาร" — ข้อมูล/สิทธิ์ใช้ server ชุดเดียวกัน (`requireAuth` + policy) การเปลี่ยน IA ใหม่ไม่กระทบ mini; ถ้าจะเพิ่มฟีเจอร์ต้องทำสองทางหรือดึง `mini/` components ใช้ร่วมในหลัง Stage 3

---

## 5. ข้อตัดสินใจค้าง (จาก `FAITHMAP_GAP_LIST.md`) ที่กระทบหน้าจอ

| ID | เรื่อง | ผลกับหน้าจอ | สถานะในสเปก |
|---|---|---|---|
| Q-10 | ใครเป็น coordinator จุดลงพื้นที่ได้ | SCR-13b | กติกา strict ตามโค้ด — UI อธิบายเกณฑ์ในหน้า |
| Q-13 | รายงาน blocked แก้อัตโนมัติหรือด้วยมือ | SCR-07 | ด้วยมือโดย admin (ปุ่มปลดล็อก) |
| Q-14 | Export XLSX/PDF | SCR-11, SCR-06 | มีเฉพาะ CSV — ห้ามใส่ปุ่ม XLSX/PDF จนกว่าจะตัดสินใจ |
| Q-15 | VisIBILITY ฟิลด์เนื้อหารายงานที่อิสระ | SCR-05/06/07 | ข้อเป็นอิสระ+ตำแหน่งปิดจาก pastor — server redact แล้ว |
| Q-16 | รูปภาพกลุ่ม/รายงาน | ทุกหน้า | ยังไม่มี file storage — ห้ามออกแบบ UI upload ในรอบนี้ |
| G-12 | `organization_settings` ไม่มีอะไรอ่าน | SCR-12 | อย่าสร้างหน้าตั้งค่าที่เขียนลงตารางนี้ |

**P0 (จาก Blueprint §7):** ก่อนเปิดใช้งาน production ต้อง audit DTO ของทุก endpoint เทียบทุก role (follow-up notes, member PII, report content, field points, growth) — มี `scripts/check-pii-safeguards.mjs`, `check-bundle-pii.mjs` และ test gate 8/13/15/20 ครอบคลุมบางส่วนแล้ว แต่ต้องเพิ่มเคส pastor/body-leader/supervisor ให้ครบใน test matrix (ดู §7)

---

## 6. แผน Implementation — Stage 3 (รอบนี้)

> **สถานะ 2026-12-03:** ลำดับ 1–4 implement แล้วในรอบนี้ (branch `arena/75fd564d-faithmap`) — `tsc --noEmit` ผ่าน · vitest 342 tests ผ่าน (16 skipped เดิม) · `check:safeguards` ผ่าน · รัน dev server กับ PGlite + seed ครบและตรวจ login/workspace API แล้ว

| ลำดับ | งาน | ไฟล์ | สถานะ |
|---|---|---|---|
| 1 | Navigation IA ใหม่: areas + sub-nav + deep link `group` + alias `?tab=` เดิมทุกตัว + default = `home` | `src/components/FaithMapApp.tsx` | **ทำในรอบนี้** |
| 2 | SCR-01 Mission Briefing (ใหม่) | `src/components/MissionBriefingTab.tsx` | **ทำในรอบนี้** |
| 3 | SCR-02/03/04 Directory + Group Detail + Member drawer (ใหม่) | `src/components/GroupsTab.tsx` | **ทำในรอบนี้** |
| 4 | SCR-07 workflow timeline strip ในคิวตรวจ | `src/components/ApprovalQueueTab.tsx` | **ทำในรอบนี้** |
| 5 | SCR-05 Weekly Report — ไม่แก้โครงสร้าง (3 ขั้นครบแล้ว) เชื่อม area ใหม่ | — | ยืนยันด้วย typecheck/e2e |
| 6 | SCR-06 Report Detail UI เต็ม (API พร้อมแล้ว: `GET /api/v1/reports?periodId&groupId`) | component ใหม่ | รอบถัดไป |
| 7 | SCR-08/10/11/12 ปรับโครงตามพื้นที่ใหม่ | tabs เดิม | รอบถัดไป |
| 8 | Design System visual QA ทุกหน้า (Stage 2) + E2E (Playwright/Testing Library) | — | รอบถัดไป |

**หลักการ migrate:** ไม่ rename leaf id เดิม · ไม่เปลี่ยน props ของคอมโพเนนต์เดิม (เพิ่มได้) · ทุก action เก่ายังใช้ endpoint/audit/idempotency เดิม · test gate ทั้ง 45 ไฟล์ต้องผ่านเหมือนเดิม

---

## 7. แผนทดสอบและ QA

1. **Automated (มีอยู่):** `npm run typecheck` · `npm test` (vitest — gate1–gate21, workflow, schema, PII) · `npm run check:bundle` + `check:safeguards` · `node prototype/verify_proto.mjs`
2. **E2E browser (มีอยู่ — ต้องไม่พัง):** `scripts/e2e-admin-screens.mjs` เปิด `?tab=governance`, `?tab=pastoral`, `?tab=dashboard` → alias เดิมต้อง render หน้าเดิม
3. **เพิ่มใหม่ (แนะนำใน Stage 3+):** ติดตั้ง `@testing-library/react` + `jsdom` สำหรับ component test (nav alias, briefing sorting, PII drawer) และ Playwright สำหรับ role matrix E2E
4. **Role matrix manual (ต่อรอบ):** 6 role × {home, groups/detail, report, review, pastoral, map, brief, admin} — ตรวจ: สิทธิ์เมนู · PII masking · ปุ่ม action ที่enabled/disabled ถูกต้อง · ภาษาไทย ≥16px · สัมผัส ≥48px · 390px/768px/1280px
5. **Regression security:** ทุกหน้าใหม่ต้องไม่เพิ่มข้อมูลลง client beyond scope — รัน `check:bundle` หลัง build ทุกครั้ง

---

*จบเอกสาร FM-13 — หากเปลี่ยน IA หรือเพิ่มหน้าจอ ให้เพิ่ม `SCR-xx` ใหม่และอัปเดตตาราง §1.3/§6 เสมอ*
