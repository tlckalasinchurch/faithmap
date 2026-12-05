import { describe, expect, it } from 'vitest';
import { eq } from 'drizzle-orm';
import { createInMemoryTestRuntime } from '@/server/db/client';
import { ensureSchema } from '@/server/db/migrate';
import { ensureSeeded, SEED_IDS } from '@/server/db/seed';
import {
  assignments,
  reportAuditEvents,
  reportingPeriods,
  users,
  weeklyReports,
} from '@/server/db/schema';
import { buildActorContext } from '@/server/modules/identity/service';
import {
  autoUnblockReportsForBody,
  getReportDetailForGroup,
  saveDraftReport,
  submitReport,
  unblockReportByAdmin,
} from '@/server/modules/reporting/service';
import { assignLeadershipRole } from '@/server/modules/organization/service';

async function loadActor(db: Awaited<ReturnType<typeof createInMemoryTestRuntime>>['db'], userId: string) {
  const [u] = await db.select().from(users).where(eq(users.id, userId));
  return buildActorContext(db, u!);
}

async function submitBuengwichaiAsBodyLeader(
  runtime: Awaited<ReturnType<typeof createInMemoryTestRuntime>>
) {
  const [openPeriod] = await runtime.db
    .select()
    .from(reportingPeriods)
    .where(eq(reportingPeriods.status, 'open'));
  const bodyLeaderN = await loadActor(runtime.db, SEED_IDS.users.bodyLeaderNorth);
  const ownerView = await getReportDetailForGroup(
    runtime.db,
    bodyLeaderN,
    openPeriod!.id,
    SEED_IDS.groups.buengwichai
  );
  const bwDraft = await saveDraftReport(
    runtime.db,
    bodyLeaderN,
    openPeriod!.id,
    SEED_IDS.groups.buengwichai,
    {
      meetingHeld: true,
      totalAttendees: 9,
      memberAttendees: 9,
      newVisitorsCount: 0,
      returningVisitorsCount: 0,
      childrenCount: 0,
      summaryNotes: 'พร้อมส่งอนุมัติ',
      expectedVersion: ownerView!.report.version,
    }
  );
  return submitReport(runtime.db, bodyLeaderN, openPeriod!.id, SEED_IDS.groups.buengwichai, {
    meetingHeld: true,
    totalAttendees: 9,
    memberAttendees: 9,
    newVisitorsCount: 0,
    returningVisitorsCount: 0,
    childrenCount: 0,
    summaryNotes: 'ส่งรายงานจริง',
    attendance: [{ memberId: '00000005-0000-4000-8000-000000000001', attendanceStatus: 'present' }],
    expectedVersion: bwDraft.version,
  });
}

describe('Q-13 / DEC-24: auto-unblock of a Blocked report on Body Leader assignment', () => {
  it('assigning a Body Leader auto-unblocks a blocked report in that Body when ready, without approving it', async () => {
    const runtime = await createInMemoryTestRuntime();
    try {
      await ensureSchema(runtime);
      await ensureSeeded(runtime.db);
      const admin = await loadActor(runtime.db, SEED_IDS.users.admin);

      const [before] = await runtime.db
        .select()
        .from(weeklyReports)
        .where(eq(weeklyReports.groupId, SEED_IDS.groups.yangtalat));
      expect(before!.isBlocked).toBe(true);
      expect(before!.blockedReason).toBe('NO_ELIGIBLE_BODY_LEADER');
      expect(before!.status).toBe('submitted');

      await assignLeadershipRole(runtime.db, admin, {
        userId: SEED_IDS.users.standbyLeaderSouth,
        scopeType: 'body',
        bodyId: SEED_IDS.bodies.south,
        roleType: 'body_leader',
        isPrimary: true,
      });

      const [after] = await runtime.db
        .select()
        .from(weeklyReports)
        .where(eq(weeklyReports.id, before!.id));
      expect(after!.isBlocked).toBe(false);
      expect(after!.blockedReason).toBeNull();
      // Unblocked only — the report is still waiting for approval, never auto-approved (CD-08).
      expect(after!.status).toBe('submitted');
      expect(after!.version).toBe(before!.version + 1);

      const events = await runtime.db
        .select()
        .from(reportAuditEvents)
        .where(eq(reportAuditEvents.weeklyReportId, before!.id));
      const unblocked = events.filter((e) => e.eventType === 'workflow_unblocked');
      expect(unblocked).toHaveLength(1);
      expect(unblocked[0]!.reason).toContain('อัตโนมัติ');
    } finally {
      await runtime.close();
    }
  });

  it('a report whose only usable Body Leader is the submitter stays blocked', async () => {
    const runtime = await createInMemoryTestRuntime();
    try {
      await ensureSchema(runtime);
      await ensureSeeded(runtime.db);
      const admin = await loadActor(runtime.db, SEED_IDS.users.admin);

      const bwSubmitted = await submitBuengwichaiAsBodyLeader(runtime);
      expect(bwSubmitted.isBlocked).toBe(true);
      expect(bwSubmitted.blockedReason).toBe('ONLY_SUBMITTER_IS_BODY_LEADER');

      // Direct call: nothing is ready, so nothing is unblocked.
      const out = await autoUnblockReportsForBody(runtime.db, SEED_IDS.bodies.north, admin);
      expect(out.unblockedReportIds).toEqual([]);

      // Re-assigning the same Body Leader (a reactivation) runs the hook but must not unblock either.
      await assignLeadershipRole(runtime.db, admin, {
        userId: SEED_IDS.users.bodyLeaderNorth,
        scopeType: 'body',
        bodyId: SEED_IDS.bodies.north,
        roleType: 'body_leader',
        isPrimary: true,
      });
      const [still] = await runtime.db
        .select()
        .from(weeklyReports)
        .where(eq(weeklyReports.id, bwSubmitted.id));
      expect(still!.isBlocked).toBe(true);
      expect(still!.status).toBe('submitted');
    } finally {
      await runtime.close();
    }
  });

  it('manual unblock still works after the refactor', async () => {
    const runtime = await createInMemoryTestRuntime();
    try {
      await ensureSchema(runtime);
      await ensureSeeded(runtime.db);
      const admin = await loadActor(runtime.db, SEED_IDS.users.admin);

      const bwSubmitted = await submitBuengwichaiAsBodyLeader(runtime);
      expect(bwSubmitted.isBlocked).toBe(true);

      // Make a usable approver available WITHOUT going through assignLeadershipRole,
      // so the auto-unblock hook does not run for this report.
      await runtime.db.insert(assignments).values({
        userId: SEED_IDS.users.standbyLeaderSouth,
        scopeType: 'body',
        bodyId: SEED_IDS.bodies.north,
        groupId: null,
        roleType: 'body_leader',
        isPrimary: false,
        assignedByUserId: SEED_IDS.users.admin,
      });

      const unblocked = await unblockReportByAdmin(runtime.db, admin, bwSubmitted.id, 'ตรวจแล้ว');
      expect(unblocked.isBlocked).toBe(false);
      expect(unblocked.status).toBe('submitted');
    } finally {
      await runtime.close();
    }
  });
});
