import { describe, expect, it } from 'vitest';
import { buildBriefing, type BriefingInput } from '@/lib/briefing';

// The briefing is built only from fields the API already returns. These fixtures set exactly the
// fields it reads; everything else in the real payload is irrelevant to it.
const DEADLINE = '2026-11-22T13:00:00.000Z'; // Sunday 20:00 ICT
const BRIEF_AT = '2026-11-22T13:30:00.000Z'; // Sunday 20:30 ICT

function group(
  id: string,
  nameTh: string,
  reportStatus: string,
  extra: Partial<BriefingInput['groups'][number]['currentReport']> = {},
  leader: string | null = null
): BriefingInput['groups'][number] {
  return {
    id,
    nameTh,
    status: 'active',
    assignments: leader
      ? [{ displayName: leader, roleType: 'group_leader', isPrimary: true, accountStatus: 'active' }]
      : [],
    currentReport: {
      status: reportStatus,
      isBlocked: false,
      isLate: false,
      ...extra,
    },
  };
}

function input(overrides: Partial<BriefingInput> = {}): BriefingInput {
  return {
    overview: {
      selectedPeriod: { id: 'p1', deadlineAt: DEADLINE, briefScheduledAt: BRIEF_AT },
      metrics: {
        activeGroups: 3,
        expectedReports: 3,
        submittedReports: 3,
        missingReports: 0,
        lateReports: 0,
        blockedReports: 0,
        openFollowUps: 0,
      },
    },
    groups: [],
    reports: [],
    followUps: [],
    ...overrides,
  };
}

const before = new Date('2026-11-22T10:00:00.000Z'); // Sunday 17:00 ICT, 3 hours before the deadline
const after = new Date('2026-11-22T14:00:00.000Z'); // Sunday 21:00 ICT

describe('buildBriefing', () => {
  it('says all is well when nothing needs attention', () => {
    const b = buildBriefing(input(), before);
    expect(b.items.map((i) => i.kind)).toEqual(['all_clear']);
    expect(b.items[0]?.target).toEqual({ tab: 'brief' });
  });

  it('puts blocked reports first, then review, revision, missing, late, follow-up', () => {
    const b = buildBriefing(
      input({
        overview: {
          selectedPeriod: { id: 'p1', deadlineAt: DEADLINE, briefScheduledAt: BRIEF_AT },
          metrics: {
            activeGroups: 6,
            expectedReports: 6,
            submittedReports: 4,
            missingReports: 2,
            lateReports: 1,
            blockedReports: 1,
            openFollowUps: 1,
          },
        },
        groups: [
          group('g1', 'บ้านสุขใจ', 'submitted', { isBlocked: true }),
          group('g2', 'บ้านเมตตา', 'not_submitted'),
          group('g3', 'บ้านศรัทธา', 'draft'),
        ],
        reports: [
          { id: 'r1', periodId: 'p1', groupId: 'g1', groupName: 'บ้านสุขใจ', status: 'submitted', isLate: false, isBlocked: true },
          { id: 'r2', periodId: 'p1', groupId: 'g4', groupName: 'บ้านรักษ์', status: 'under_review', isLate: true, isBlocked: false },
          { id: 'r3', periodId: 'p1', groupId: 'g5', groupName: 'บ้านปัญญา', status: 'needs_revision', isLate: false, isBlocked: false },
        ],
        followUps: [{ id: 'f1', groupId: 'g1', groupName: 'บ้านสุขใจ', title: 'เยี่ยมสมาชิกใหม่', status: 'open', dueDate: null }],
      }),
      before
    );
    expect(b.items.map((i) => i.kind)).toEqual([
      'blocked',
      'awaiting_review',
      'needs_revision',
      'not_submitted',
      'late',
      'follow_up',
    ]);
  });

  it('names the groups that have not submitted, with their group leader, and treats a draft as not submitted', () => {
    const b = buildBriefing(
      input({
        overview: {
          selectedPeriod: { id: 'p1', deadlineAt: DEADLINE, briefScheduledAt: BRIEF_AT },
          metrics: { activeGroups: 3, expectedReports: 3, submittedReports: 1, missingReports: 2, lateReports: 0, blockedReports: 0, openFollowUps: 0 },
        },
        groups: [
          group('g1', 'บ้านสุขใจ', 'approved'),
          group('g2', 'บ้านเมตตา', 'not_submitted', {}, 'สมศรี'),
          group('g3', 'บ้านศรัทธา', 'draft'),
        ],
      }),
      before
    );
    const item = b.items.find((i) => i.kind === 'not_submitted');
    expect(item?.headline).toBe('2 กลุ่มยังไม่ส่งรายงานสัปดาห์นี้');
    expect(item?.entries).toEqual([
      { groupId: 'g2', label: 'บ้านเมตตา', sub: 'หัวหน้ากลุ่ม: สมศรี' },
      { groupId: 'g3', label: 'บ้านศรัทธา', sub: null },
    ]);
    expect(item?.target).toEqual({ tab: 'report' });
  });

  it('ignores inactive groups when naming who has not submitted', () => {
    const inactive = { ...group('g9', 'บ้านพัก', 'not_submitted'), status: 'inactive' };
    const b = buildBriefing(
      input({
        overview: {
          selectedPeriod: { id: 'p1', deadlineAt: DEADLINE, briefScheduledAt: BRIEF_AT },
          metrics: { activeGroups: 1, expectedReports: 1, submittedReports: 0, missingReports: 1, lateReports: 0, blockedReports: 0, openFollowUps: 0 },
        },
        groups: [inactive, group('g2', 'บ้านเมตตา', 'not_submitted')],
      }),
      before
    );
    expect(b.items.find((i) => i.kind === 'not_submitted')?.entries.map((e) => e.label)).toEqual(['บ้านเมตตา']);
  });

  it('keeps the headline count from the canonical metric even if fewer names are available', () => {
    const b = buildBriefing(
      input({
        overview: {
          selectedPeriod: { id: 'p1', deadlineAt: DEADLINE, briefScheduledAt: BRIEF_AT },
          metrics: { activeGroups: 5, expectedReports: 5, submittedReports: 2, missingReports: 3, lateReports: 0, blockedReports: 0, openFollowUps: 0 },
        },
        groups: [group('g2', 'บ้านเมตตา', 'not_submitted')],
      }),
      before
    );
    expect(b.items.find((i) => i.kind === 'not_submitted')?.headline).toBe('3 กลุ่มยังไม่ส่งรายงานสัปดาห์นี้');
  });

  it('shows at most five names and counts the rest', () => {
    const groups = Array.from({ length: 8 }, (_, i) => group(`g${i}`, `บ้าน${i}`, 'not_submitted'));
    const b = buildBriefing(
      input({
        overview: {
          selectedPeriod: { id: 'p1', deadlineAt: DEADLINE, briefScheduledAt: BRIEF_AT },
          metrics: { activeGroups: 8, expectedReports: 8, submittedReports: 0, missingReports: 8, lateReports: 0, blockedReports: 0, openFollowUps: 0 },
        },
        groups,
      }),
      before
    );
    const item = b.items.find((i) => i.kind === 'not_submitted');
    expect(item?.entries).toHaveLength(5);
    expect(item?.moreCount).toBe(3);
  });

  it('only counts reports of the selected period', () => {
    const b = buildBriefing(
      input({
        reports: [
          { id: 'r1', periodId: 'OTHER', groupId: 'g1', groupName: 'บ้านเก่า', status: 'submitted', isLate: false, isBlocked: false },
        ],
      }),
      before
    );
    expect(b.items.map((i) => i.kind)).toEqual(['all_clear']);
  });

  it('counts only open or in-progress follow-ups and lists overdue ones first', () => {
    const b = buildBriefing(
      input({
        overview: {
          selectedPeriod: { id: 'p1', deadlineAt: DEADLINE, briefScheduledAt: BRIEF_AT },
          metrics: { activeGroups: 3, expectedReports: 3, submittedReports: 3, missingReports: 0, lateReports: 0, blockedReports: 0, openFollowUps: 2 },
        },
        followUps: [
          { id: 'f1', groupId: 'g1', groupName: 'บ้านสุขใจ', title: 'a', status: 'open', dueDate: '2026-12-30' },
          { id: 'f2', groupId: 'g2', groupName: 'บ้านเมตตา', title: 'b', status: 'in_progress', dueDate: '2026-11-01' },
          { id: 'f3', groupId: 'g3', groupName: 'บ้านศรัทธา', title: 'c', status: 'completed', dueDate: '2026-10-01' },
        ],
      }),
      before
    );
    const item = b.items.find((i) => i.kind === 'follow_up');
    expect(item?.headline).toBe('มีงานติดตาม 2 เรื่องที่ยังไม่เสร็จ');
    expect(item?.entries.map((e) => e.label)).toEqual(['บ้านเมตตา', 'บ้านสุขใจ']);
    expect(item?.target).toEqual({ tab: 'pastoral' });
  });

  it('shows only the open follow-up count when the API sends no follow-up rows (Mission Leadership, DEC-06)', () => {
    const b = buildBriefing(
      input({
        overview: {
          selectedPeriod: { id: 'p1', deadlineAt: DEADLINE, briefScheduledAt: BRIEF_AT },
          metrics: { activeGroups: 3, expectedReports: 3, submittedReports: 3, missingReports: 0, lateReports: 0, blockedReports: 0, openFollowUps: 4 },
        },
        followUps: [],
      }),
      before
    );
    const item = b.items.find((i) => i.kind === 'follow_up');
    expect(item?.headline).toBe('มีงานติดตาม 4 เรื่องที่ยังไม่เสร็จ');
    expect(item?.entries).toEqual([]);
    expect(item?.moreCount).toBe(0);
  });

  it('sends blocked and review items to the approval queue, and a revision to that report’s group', () => {
    const b = buildBriefing(
      input({
        overview: {
          selectedPeriod: { id: 'p1', deadlineAt: DEADLINE, briefScheduledAt: BRIEF_AT },
          metrics: { activeGroups: 3, expectedReports: 3, submittedReports: 3, missingReports: 0, lateReports: 0, blockedReports: 1, openFollowUps: 0 },
        },
        reports: [
          { id: 'r1', periodId: 'p1', groupId: 'g1', groupName: 'บ้านสุขใจ', status: 'submitted', isLate: false, isBlocked: true },
          { id: 'r2', periodId: 'p1', groupId: 'g2', groupName: 'บ้านเมตตา', status: 'under_review', isLate: false, isBlocked: false },
          { id: 'r3', periodId: 'p1', groupId: 'g3', groupName: 'บ้านศรัทธา', status: 'needs_revision', isLate: false, isBlocked: false },
        ],
      }),
      before
    );
    expect(b.items.find((i) => i.kind === 'blocked')?.target).toEqual({ tab: 'approvals', filter: 'blocked' });
    expect(b.items.find((i) => i.kind === 'awaiting_review')?.target).toEqual({ tab: 'approvals', filter: 'pending' });
    // a blocked report is reported once, as blocked, and not again as waiting for review
    expect(b.items.find((i) => i.kind === 'awaiting_review')?.entries.map((e) => e.label)).toEqual(['บ้านเมตตา']);
    expect(b.items.find((i) => i.kind === 'needs_revision')?.target).toEqual({ tab: 'report' });
    expect(b.items.find((i) => i.kind === 'needs_revision')?.entries[0]).toEqual({
      groupId: 'g3',
      label: 'บ้านศรัทธา',
      sub: null,
    });
  });

  it('never creates a state-changing action: every target is a screen to open', () => {
    const b = buildBriefing(input(), before);
    for (const item of b.items) {
      expect(['approvals', 'report', 'pastoral', 'brief']).toContain(item.target.tab);
    }
  });

  describe('time line', () => {
    it('counts down to the Sunday 20:00 deadline', () => {
      expect(buildBriefing(input(), before).timeLine).toBe('ปิดรับรายงานวันอาทิตย์ 20:00 น. · เหลืออีก 3 ชั่วโมง');
    });

    it('uses days and hours when more than a day remains', () => {
      const early = new Date('2026-11-20T08:00:00.000Z'); // 53 hours before
      expect(buildBriefing(input(), early).timeLine).toBe('ปิดรับรายงานวันอาทิตย์ 20:00 น. · เหลืออีก 2 วัน 5 ชั่วโมง');
    });

    it('uses minutes inside the last hour', () => {
      const late = new Date('2026-11-22T12:15:00.000Z');
      expect(buildBriefing(input(), late).timeLine).toBe('ปิดรับรายงานวันอาทิตย์ 20:00 น. · เหลืออีก 45 นาที');
    });

    it('says the deadline has passed and when the meeting brief is made', () => {
      expect(buildBriefing(input(), after).timeLine).toBe('ปิดรับรายงานแล้ว · สรุปประชุมสร้างเวลา 20:30 น.');
    });

    it('falls back to a plain line when the dates cannot be read', () => {
      const bad = input({
        overview: {
          selectedPeriod: { id: 'p1', deadlineAt: 'not-a-date', briefScheduledAt: 'x' },
          metrics: input().overview.metrics,
        },
      });
      expect(buildBriefing(bad, before).timeLine).toBe('ปิดรับรายงานวันอาทิตย์ 20:00 น.');
    });
  });

  it('writes the progress line from the canonical metrics', () => {
    const b = buildBriefing(
      input({
        overview: {
          selectedPeriod: { id: 'p1', deadlineAt: DEADLINE, briefScheduledAt: BRIEF_AT },
          metrics: { activeGroups: 18, expectedReports: 18, submittedReports: 12, missingReports: 6, lateReports: 0, blockedReports: 0, openFollowUps: 0 },
        },
      }),
      before
    );
    expect(b.progress).toBe('ส่งแล้ว 12 จาก 18 กลุ่ม');
  });

  it('never puts private member fields into the briefing', () => {
    const b = buildBriefing(
      input({
        overview: {
          selectedPeriod: { id: 'p1', deadlineAt: DEADLINE, briefScheduledAt: BRIEF_AT },
          metrics: { activeGroups: 1, expectedReports: 1, submittedReports: 0, missingReports: 1, lateReports: 0, blockedReports: 0, openFollowUps: 0 },
        },
        groups: [group('g2', 'บ้านเมตตา', 'not_submitted', {}, 'สมศรี')],
      }),
      before
    );
    const text = JSON.stringify(b);
    expect(text).not.toMatch(/phone|address|email|lineUserId|careNeedsNotes|prayerRequests/i);
  });
});
