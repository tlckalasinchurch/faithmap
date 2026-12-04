/**
 * The approval queue must offer only what the server accepts (DEC-04, DEC-05, CD-03, CD-07),
 * and the brief button only after Sunday 20:30 ICT (DEC-01).
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { eq } from 'drizzle-orm';
import { setupRouteTestDb, type RouteTestDbHandle } from './helpers/route-test-db';
import { SEED_IDS } from '@/server/db/seed';
import { evaluateReportActions } from '@/server/modules/reporting/actions';
import { isBriefDue } from '@/server/modules/time/bangkok';
import { matchesQueueFilter } from '@/lib/approval-queue';

let handle: RouteTestDbHandle;

beforeAll(async () => {
  handle = await setupRouteTestDb('faithmap-ux-actions-', { demoMode: true });
}, 180000);
afterAll(async () => {
  await handle?.cleanup();
});

async function ctx() {
  const { getReadyDb } = await import('@/server/db/bootstrap');
  const schema = await import('@/server/db/schema');
  const { buildActorContext } = await import('@/server/modules/identity/service');
  const reporting = await import('@/server/modules/reporting/service');
  const insights = await import('@/server/modules/insights/service');
  const db = await getReadyDb();
  const actor = async (username: string) => {
    const [u] = await db.select().from(schema.users).where(eq(schema.users.username, username));
    return buildActorContext(db, u!);
  };
  const period = await reporting.ensureActiveReportingPeriod(db);
  return { db, schema, actor, reporting, insights, period };
}

const payload = {
  meetingHeld: true,
  totalAttendees: 3,
  memberAttendees: 3,
  newVisitorsCount: 0,
  returningVisitorsCount: 0,
  childrenCount: 0,
};

const base = {
  status: 'submitted',
  isBlocked: false,
  requiresSupervisorReview: true,
  supervisorReviewedAt: null,
  submittedByUserId: 'leader',
  groupId: 'g',
  bodyId: 'b',
};
const who = (id: string, o: { sup?: boolean; body?: boolean } = {}) =>
  ({
    user: { id, systemRole: 'standard_user' },
    supervisorGroupIds: new Set(o.sup ? ['g'] : []),
    bodyLeaderBodyIds: new Set(o.body ? ['b'] : []),
  }) as never;

describe('evaluateReportActions mirrors the server guards', () => {
  it('holds approval until supervisor review, but lets the Body Leader return it', () => {
    const a = evaluateReportActions(who('bl', { body: true }), base);
    expect(a).toMatchObject({ canApprove: false, canReturn: true });
    const reviewed = { ...base, supervisorReviewedAt: new Date() };
    expect(evaluateReportActions(who('bl', { body: true }), reviewed).canApprove).toBe(true);
  });
  it('CD-03: with no supervisor the Body Leader approves directly', () => {
    const direct = { ...base, requiresSupervisorReview: false };
    expect(evaluateReportActions(who('bl', { body: true }), direct).canApprove).toBe(true);
  });
  it('DEC-05 and CD-07: nothing for the submitter or on a blocked report', () => {
    const open = { ...base, requiresSupervisorReview: false };
    for (const a of [
      evaluateReportActions(who('leader', { body: true, sup: true }), open),
      evaluateReportActions(who('bl', { body: true, sup: true }), { ...open, isBlocked: true }),
    ]) {
      expect(a).toMatchObject({ canApprove: false, canReturn: false, canReview: false });
    }
  });
});

describe('server-provided workflow flags', () => {
  it('names the step and who it waits for, and agrees with what approve accepts', async () => {
    const { db, actor, reporting, period, schema } = await ctx();
    const groupId = SEED_IDS.groups.nonthan;
    const leader = await actor('wichai_nonthan');
    const bodyLeader = await actor('somchai_body_n');
    const supervisor = await actor('prapasri_care');
    const find = async (a: Awaited<ReturnType<typeof actor>>) =>
      (await reporting.listReportsForPeriod(db, a, period.id)).find((r) => r.groupId === groupId)!;

    let current = await find(bodyLeader);
    if (!current || current.status === 'not_submitted' || current.status === 'draft') {
      await reporting.submitReport(db, leader, period.id, groupId, payload);
      current = await find(bodyLeader);
    }
    // The seed may already have moved it on: start from submitted and unreviewed.
    await db
      .update(schema.weeklyReports)
      .set({ status: 'submitted', supervisorReviewedAt: null, requiresSupervisorReview: true, isBlocked: false })
      .where(eq(schema.weeklyReports.id, current.id));

    current = await find(bodyLeader);
    expect(current.workflow).toMatchObject({ step: 'supervisor_review', canApprove: false, actionRequired: false });
    expect(current.workflow.waitingFor.length).toBeGreaterThan(0);
    await expect(
      reporting.approveReportByBodyLeader(db, bodyLeader, current.id, 'approve', null)
    ).rejects.toMatchObject({ code: 'WORKFLOW_SUPERVISOR_REVIEW_REQUIRED' });
    expect((await find(supervisor)).workflow.actionRequired).toBe(true);

    await reporting.reviewReportBySupervisor(db, supervisor, current.id, 'forward', null);
    current = await find(bodyLeader);
    expect(current.workflow).toMatchObject({ step: 'body_approval', canApprove: true, actionRequired: true });
    expect((await find(supervisor)).workflow.actionRequired).toBe(false);
    await reporting.approveReportByBodyLeader(db, bodyLeader, current.id, 'approve', null);
    expect((await find(bodyLeader)).workflow.step).toBe('done');
  });

  it('admin unblock is offered as ready only when the server accepts it', async () => {
    const { db, actor, reporting, period, schema } = await ctx();
    const admin = await actor('admin_kanok');
    const any = (await reporting.listReportsForPeriod(db, admin, period.id)).find(
      (r) => r.status !== 'draft' && r.status !== 'not_submitted'
    )!;
    const reread = async () =>
      (await reporting.listReportsForPeriod(db, admin, period.id)).find((r) => r.id === any.id)!;
    const original = { bodyId: any.bodyId };

    await db
      .update(schema.weeklyReports)
      .set({ isBlocked: true, status: 'submitted', bodyId: null })
      .where(eq(schema.weeklyReports.id, any.id));
    let target = await reread();
    expect(target.workflow).toMatchObject({ step: 'admin_unblock', actionRequired: true });
    expect(target.workflow.unblock).toMatchObject({ ready: false, reason: 'PENDING_BODY_ASSIGNMENT' });
    await expect(reporting.unblockReportByAdmin(db, admin, any.id)).rejects.toMatchObject({
      code: 'REPORT_WORKFLOW_BLOCKED',
    });

    await db.update(schema.weeklyReports).set(original).where(eq(schema.weeklyReports.id, any.id));
    target = await reread();
    expect(target.workflow.unblock?.ready).toBe(true);
    await expect(reporting.unblockReportByAdmin(db, admin, any.id)).resolves.toBeTruthy();
  });
});

describe('queue filters', () => {
  const row = (o: Record<string, unknown>) =>
    ({ status: 'submitted', isBlocked: false, isLate: false, isDraftHidden: false, workflow: { actionRequired: false }, ...o }) as never;
  it('blocked shows only blocked reports; returned ones have their own filter', () => {
    expect(matchesQueueFilter(row({ status: 'needs_revision' }), 'blocked')).toBe(false);
    expect(matchesQueueFilter(row({ isBlocked: true }), 'blocked')).toBe(true);
    expect(matchesQueueFilter(row({ status: 'needs_revision' }), 'revision')).toBe(true);
  });
  it('"mine" holds only what the actor can act on', () => {
    expect(matchesQueueFilter(row({ status: 'approved' }), 'mine')).toBe(false);
    expect(matchesQueueFilter(row({ status: 'not_submitted', isDraftHidden: true }), 'mine')).toBe(false);
    expect(matchesQueueFilter(row({ workflow: { actionRequired: true } }), 'mine')).toBe(true);
  });
});

describe('DEC-01: meeting brief time condition', () => {
  it('server rejects before 20:30 and accepts from 20:30, and the UI flag agrees', async () => {
    const { db, actor, insights, schema } = await ctx();
    const admin = await actor('admin_kanok');
    const [period] = await db
      .insert(schema.reportingPeriods)
      .values({
        periodKey: '2099-W01',
        startDate: '2098-12-29',
        endDate: '2099-01-04',
        deadlineAt: new Date('2099-01-04T20:00:00+07:00'),
        briefScheduledAt: new Date('2099-01-04T20:30:00+07:00'),
        status: 'open',
      })
      .returning();
    const before = new Date('2099-01-04T20:29:59+07:00');
    const after = new Date('2099-01-04T20:30:00+07:00');
    const flag = async (now: Date) =>
      (await insights.getDashboardOverview(db, admin, period!.id, undefined, now)).briefDue;

    expect(isBriefDue(before, period!.briefScheduledAt)).toBe(false);
    expect(await flag(before)).toBe(false);
    await expect(
      insights.generateMeetingBriefForPeriod(db, period!.id, { isCronJob: false, now: before })
    ).rejects.toMatchObject({ status: 409, code: 'BRIEF_TOO_EARLY' });

    expect(await flag(after)).toBe(true);
    await expect(
      insights.generateMeetingBriefForPeriod(db, period!.id, { isCronJob: false, now: after })
    ).resolves.toMatchObject({ periodId: period!.id });
  });
});
