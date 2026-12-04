/**
 * The Shepherd's Briefing: turns the workspace the API already returned into an ordered list of
 * things a church leader should look at, each with one next screen to open.
 *
 * Pure and read-only. It reads only the fields named in BriefingInput (no phone, address, email,
 * notes, prayer requests or draft content: DEC-06, FR-07.5), it invents no count or name, and it
 * never changes a report: every target is a screen to open (CD-01, CD-08, DEC-05 stay with the
 * services that enforce them). See DESIGN.md section 5.
 */

export interface BriefingInput {
  overview: {
    selectedPeriod: { id: string; deadlineAt: string; briefScheduledAt: string };
    metrics: {
      activeGroups: number;
      expectedReports: number;
      submittedReports: number;
      missingReports: number;
      lateReports: number;
      blockedReports: number;
      openFollowUps: number;
    };
  };
  groups: Array<{
    id: string;
    nameTh: string;
    status: string;
    assignments: Array<{ displayName: string; roleType: string; isPrimary: boolean; accountStatus: string }>;
    currentReport: { status: string; isBlocked: boolean; isLate: boolean };
  }>;
  reports: Array<{
    id: string;
    periodId: string;
    groupId: string;
    groupName: string;
    status: string;
    isLate: boolean;
    isBlocked: boolean;
  }>;
  followUps: Array<{
    id: string;
    groupId: string;
    groupName: string;
    title: string;
    status: string;
    dueDate: string | null;
  }>;
}

export type BriefingKind =
  | 'blocked'
  | 'awaiting_review'
  | 'needs_revision'
  | 'not_submitted'
  | 'late'
  | 'follow_up'
  | 'all_clear';

export interface BriefingTarget {
  tab: 'approvals' | 'report' | 'pastoral' | 'brief';
  /** Which list the approval queue opens on, so the screen shows what the item counted. */
  filter?: 'pending' | 'blocked' | 'late';
}

export interface BriefingEntry {
  groupId: string | null;
  label: string;
  sub: string | null;
}

export interface BriefingItem {
  kind: BriefingKind;
  tone: 'danger' | 'warn' | 'info' | 'ok';
  headline: string;
  entries: BriefingEntry[];
  /** Names that exist but are not listed, because only the first few are shown. */
  moreCount: number;
  actionLabel: string;
  target: BriefingTarget;
}

export interface Briefing {
  timeLine: string;
  progress: string;
  items: BriefingItem[];
}

const MAX_ENTRIES = 5;
const DEADLINE_TEXT = 'ปิดรับรายงานวันอาทิตย์ 20:00 น.';

function limited(entries: BriefingEntry[]): { entries: BriefingEntry[]; moreCount: number } {
  return { entries: entries.slice(0, MAX_ENTRIES), moreCount: Math.max(0, entries.length - MAX_ENTRIES) };
}

function groupLeaderName(group: BriefingInput['groups'][number]): string | null {
  const leaders = group.assignments.filter((a) => a.roleType === 'group_leader');
  const chosen = leaders.find((a) => a.isPrimary) ?? leaders[0];
  return chosen ? chosen.displayName : null;
}

/** "3 ชั่วโมง", "2 วัน 5 ชั่วโมง", "45 นาที". Whole units, rounded down; never negative. */
function formatRemaining(ms: number): string {
  const totalMinutes = Math.max(0, Math.floor(ms / 60000));
  const days = Math.floor(totalMinutes / (60 * 24));
  const hours = Math.floor((totalMinutes % (60 * 24)) / 60);
  const minutes = totalMinutes % 60;
  if (days > 0) return hours > 0 ? `${days} วัน ${hours} ชั่วโมง` : `${days} วัน`;
  if (hours > 0) return minutes > 0 ? `${hours} ชั่วโมง ${minutes} นาที` : `${hours} ชั่วโมง`;
  return `${minutes} นาที`;
}

/** "ปิดรับรายงานวันอาทิตย์ 20:00 น. · เหลืออีก …" or the closed line. Shared by the briefing and the report screen. */
export function deadlineLine(deadlineAt: string, now: Date): string {
  const deadline = Date.parse(deadlineAt);
  if (Number.isNaN(deadline)) return DEADLINE_TEXT;
  const remaining = deadline - now.getTime();
  if (remaining <= 0) return 'ปิดรับรายงานแล้ว · สรุปประชุมสร้างเวลา 20:30 น.';
  return `${DEADLINE_TEXT} · เหลืออีก ${formatRemaining(remaining)}`;
}

function byDueDate(
  a: BriefingInput['followUps'][number],
  b: BriefingInput['followUps'][number]
): number {
  if (a.dueDate === b.dueDate) return 0;
  if (a.dueDate === null) return 1;
  if (b.dueDate === null) return -1;
  return a.dueDate < b.dueDate ? -1 : 1;
}

export function buildBriefing(input: BriefingInput, now: Date): Briefing {
  const { selectedPeriod, metrics } = input.overview;
  const periodReports = input.reports.filter((r) => r.periodId === selectedPeriod.id);
  const items: BriefingItem[] = [];

  // 1. Blocked: the report was sent but the body has no usable Body Leader (CD-07).
  const blocked = periodReports.filter((r) => r.isBlocked && r.status !== 'approved');
  if (metrics.blockedReports > 0) {
    items.push({
      kind: 'blocked',
      tone: 'danger',
      headline: `${metrics.blockedReports} กลุ่มส่งรายงานแล้ว แต่ยังไม่มีหัวหน้าบอดี้ที่อนุมัติได้`,
      ...limited(blocked.map((r) => ({ groupId: r.groupId, label: r.groupName, sub: null }))),
      actionLabel: 'ดูรายงานที่ติดปัญหา',
      target: { tab: 'approvals', filter: 'blocked' },
    });
  }

  // 2. Waiting for someone to review or approve. A blocked report is already item 1.
  const awaiting = periodReports.filter(
    (r) => !r.isBlocked && (r.status === 'submitted' || r.status === 'under_review')
  );
  if (awaiting.length > 0) {
    items.push({
      kind: 'awaiting_review',
      tone: 'warn',
      headline: `${awaiting.length} รายงานรอตรวจหรือรออนุมัติ`,
      ...limited(awaiting.map((r) => ({ groupId: r.groupId, label: r.groupName, sub: null }))),
      actionLabel: 'เปิดรายการรอตรวจ',
      target: { tab: 'approvals', filter: 'pending' },
    });
  }

  // 3. Sent back for the group to correct.
  const revision = periodReports.filter((r) => r.status === 'needs_revision');
  if (revision.length > 0) {
    items.push({
      kind: 'needs_revision',
      tone: 'warn',
      headline: `${revision.length} รายงานถูกส่งกลับให้แก้ไข`,
      ...limited(revision.map((r) => ({ groupId: r.groupId, label: r.groupName, sub: null }))),
      actionLabel: 'ดูรายงานที่ส่งกลับ',
      target: { tab: 'report' },
    });
  }

  // 4. Not submitted. The headline count is the canonical metric (the same one the Meeting Brief
  //    uses); the names come from active groups whose report is missing or still a private draft.
  if (metrics.missingReports > 0) {
    const missing = input.groups
      .filter(
        (g) =>
          g.status === 'active' &&
          (g.currentReport.status === 'not_submitted' || g.currentReport.status === 'draft')
      )
      .map((g) => {
        const leader = groupLeaderName(g);
        return { groupId: g.id, label: g.nameTh, sub: leader ? `หัวหน้ากลุ่ม: ${leader}` : null };
      });
    items.push({
      kind: 'not_submitted',
      tone: 'warn',
      headline: `${metrics.missingReports} กลุ่มยังไม่ส่งรายงานสัปดาห์นี้`,
      ...limited(missing),
      actionLabel: 'ดูกลุ่มที่ยังไม่ส่ง',
      target: { tab: 'report' },
    });
  }

  // 5. Submitted after the Sunday 20:00 deadline.
  if (metrics.lateReports > 0) {
    const late = periodReports.filter((r) => r.isLate);
    items.push({
      kind: 'late',
      tone: 'info',
      headline: `${metrics.lateReports} กลุ่มส่งรายงานหลัง 20:00 น.`,
      ...limited(late.map((r) => ({ groupId: r.groupId, label: r.groupName, sub: null }))),
      actionLabel: 'ดูรายงานที่ส่งช้า',
      target: { tab: 'approvals', filter: 'late' },
    });
  }

  // 6. Follow-ups still open. Earliest due date first, so an overdue one leads.
  const followUps = input.followUps
    .filter((f) => f.status === 'open' || f.status === 'in_progress')
    .sort(byDueDate);
  if (followUps.length > 0) {
    items.push({
      kind: 'follow_up',
      tone: 'info',
      headline: `มีงานติดตาม ${followUps.length} เรื่องที่ยังไม่เสร็จ`,
      ...limited(followUps.map((f) => ({ groupId: f.groupId, label: f.groupName, sub: f.title }))),
      actionLabel: 'เปิดงานติดตาม',
      target: { tab: 'pastoral' },
    });
  } else if (metrics.openFollowUps > 0) {
    // Readers who may not see follow-up details (Mission Leadership, DEC-06) get no rows from the
    // API, only the canonical count, so the item says how many and names no one.
    items.push({
      kind: 'follow_up',
      tone: 'info',
      headline: `มีงานติดตาม ${metrics.openFollowUps} เรื่องที่ยังไม่เสร็จ`,
      entries: [],
      moreCount: 0,
      actionLabel: 'เปิดงานติดตาม',
      target: { tab: 'pastoral' },
    });
  }

  // 7. Nothing needs attention.
  if (items.length === 0) {
    items.push({
      kind: 'all_clear',
      tone: 'ok',
      headline: 'รายงานสัปดาห์นี้ครบแล้ว ไม่มีเรื่องที่ต้องตามต่อ',
      entries: [],
      moreCount: 0,
      actionLabel: 'เปิดสรุปประชุม',
      target: { tab: 'brief' },
    });
  }

  return {
    timeLine: deadlineLine(selectedPeriod.deadlineAt, now),
    progress: `ส่งแล้ว ${metrics.submittedReports} จาก ${metrics.expectedReports} กลุ่ม`,
    items,
  };
}
