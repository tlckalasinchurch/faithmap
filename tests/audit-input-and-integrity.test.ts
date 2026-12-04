// Regression tests for defects found in the 2026-12-04 engineering audit.
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { and, eq, inArray, isNull } from 'drizzle-orm';
import { NextRequest } from 'next/server';
import { setupRouteTestDb, type RouteTestDbHandle } from './helpers/route-test-db';
import { reportActionSchema } from '@/app/api/v1/reports/schema';
import { pastoralActionSchema } from '@/app/api/v1/pastoral/schema';
import { getReadyDb, getReadyRuntime } from '@/server/db/bootstrap';
import { assignments, members, users, visitors, weeklyReports } from '@/server/db/schema';
import { buildActorContext, loginWithPassword, type ActorContext } from '@/server/modules/identity/service';
import { convertVisitorToMember, registerVisitor } from '@/server/modules/pastoral-care/service';
import { approveReportByBodyLeader, submitReport, ensureActiveReportingPeriod } from '@/server/modules/reporting/service';

const U = '00000000-0000-4000-8000-0000000000aa';
let dbHandle: RouteTestDbHandle;
let admin: ActorContext;
let cookie = '';

beforeAll(async () => {
  dbHandle = await setupRouteTestDb('faithmap-audit-', { demoMode: true });
  const login = await loginWithPassword(await getReadyDb(), 'admin_kanok', 'FaithMap2026!');
  admin = login.actor;
  cookie = `faithmap_session=${login.sessionToken}`;
}, 120000);
afterAll(async () => {
  await dbHandle?.cleanup();
});

describe('report and visitor input that the database cannot hold is refused as 400', () => {
  const payload = {
    meetingHeld: true,
    totalAttendees: 1,
    memberAttendees: 1,
    newVisitorsCount: 0,
    returningVisitorsCount: 0,
    childrenCount: 0,
  };
  const parse = (extra: Record<string, unknown>) =>
    reportActionSchema.safeParse({ action: 'save_draft', periodId: U, groupId: U, payload: { ...payload, ...extra } }).success;

  it('offering must be a non-negative amount that fits numeric(12,2)', () => {
    for (const bad of ['abc', 'Infinity', -1, '-5', 1e10]) expect(parse({ offeringAmountThb: bad }), String(bad)).toBe(false);
    for (const ok of ['', '0', '150.50', 200]) expect(parse({ offeringAmountThb: ok }), String(ok)).toBe(true);
  });

  it('meeting date must be a real calendar date, or empty', () => {
    for (const bad of ['yesterday', '2026-13-01', '2026-02-30']) expect(parse({ meetingDate: bad }), bad).toBe(false);
    for (const ok of ['', null, '2026-12-04', '2028-02-29']) expect(parse({ meetingDate: ok }), String(ok)).toBe(true);
  });

  it('attendance counts have an upper limit', () => {
    expect(parse({ totalAttendees: 3_000_000_000 })).toBe(false);
    expect(parse({ totalAttendees: 5000 })).toBe(true);
  });

  it('visitedOn must be a real calendar date', () => {
    const visitor = { action: 'register_visitor', groupId: U, fullName: 'ผู้เยี่ยม ทดสอบ', consentForContact: true };
    expect(pastoralActionSchema.safeParse({ ...visitor, visitedOn: '2026-13-45' }).success).toBe(false);
    expect(pastoralActionSchema.safeParse({ ...visitor, visitedOn: '2026-11-15' }).success).toBe(true);
  });
});

describe('malformed ids in the query string get 400, not 500', () => {
  const get = async (route: string, query: string) => {
    const mod = (await import(`../src/app/api/v1/${route}/route`)) as { GET: (r: NextRequest) => Promise<Response> };
    return mod.GET(new NextRequest(`http://localhost:3000/api/v1/${route}?${query}`, { headers: { cookie } }));
  };

  it.each([
    ['reports', 'periodId=abc'],
    ['reports', `periodId=${U}&groupId=abc`],
    ['cares', 'bodyId=abc'],
    ['insights', 'export=reports&periodId=abc'],
  ])('%s?%s', async (route, query) => {
    const res = await get(route, query);
    expect(res.status).toBe(400);
  });
});

describe('visitor conversion', () => {
  it('two requests at once make one member, with a random member code', async () => {
    const db = await getReadyDb();
    const [assignment] = await db
      .select()
      .from(assignments)
      .where(and(eq(assignments.scopeType, 'group'), isNull(assignments.effectiveTo)));
    await ensureActiveReportingPeriod(db);
    const { visitor } = await registerVisitor(db, admin, {
      groupId: assignment!.groupId!,
      fullName: 'ผู้เยี่ยม แข่งกัน',
      consentForContact: false,
    });
    const before = (await db.select().from(members)).length;

    const results = await Promise.allSettled([
      convertVisitorToMember(db, admin, visitor.id),
      convertVisitorToMember(db, admin, visitor.id),
    ]);

    expect(results.filter((r) => r.status === 'fulfilled')).toHaveLength(1);
    const rejected = results.find((r) => r.status === 'rejected') as PromiseRejectedResult;
    expect(rejected.reason).toMatchObject({ status: 409, code: 'ALREADY_CONVERTED' });
    expect((await db.select().from(members)).length).toBe(before + 1);

    const [row] = await db.select().from(visitors).where(eq(visitors.id, visitor.id));
    const [member] = await db.select().from(members).where(eq(members.id, row!.convertedMemberId!));
    expect(member!.memberCode).toMatch(/^MEM-KSN-[0-9A-F]{10}$/);
  });
});

describe('a report decision and its audit record are saved together', () => {
  it('keeps the report unchanged when the audit record cannot be written', async () => {
    const db = await getReadyDb();
    // An earlier week with no reports yet (seeded audit rows are immutable, so none can be deleted).
    const period = await ensureActiveReportingPeriod(db, new Date('2026-01-07T05:00:00Z'));
    const actorFor = async (userId: string) => {
      const [u] = await db.select().from(users).where(eq(users.id, userId));
      return buildActorContext(db, u!);
    };

    // A group whose Body has a leader who is not the group's leader.
    const active = await db.select().from(assignments).where(isNull(assignments.effectiveTo));
    const groups = await db.query.houseMissionGroups.findMany();
    const pick = groups
      .map((g) => ({
        g,
        leader: active.find((a) => a.groupId === g.id && a.roleType === 'group_leader' && a.userId),
        bodyLeader: active.find((a) => a.scopeType === 'body' && a.bodyId === g.bodyId && a.userId),
      }))
      .find((x) => x.leader && x.bodyLeader && x.leader.userId !== x.bodyLeader.userId)!;
    expect(pick, 'seed has a group with leader and body leader').toBeTruthy();

    const submitted = await submitReport(db, await actorFor(pick.leader!.userId!), period.id, pick.g.id, {
      meetingHeld: true,
      totalAttendees: 3,
      memberAttendees: 3,
      newVisitorsCount: 0,
      returningVisitorsCount: 0,
      childrenCount: 0,
    });

    const runtime = await getReadyRuntime();
    await runtime.execRaw(`
      CREATE OR REPLACE FUNCTION audit_fail() RETURNS trigger AS $$ BEGIN RAISE EXCEPTION 'audit unavailable'; END $$ LANGUAGE plpgsql;
      CREATE TRIGGER audit_fail_trg BEFORE INSERT ON report_audit_events FOR EACH ROW EXECUTE FUNCTION audit_fail();
    `);
    try {
      await expect(
        approveReportByBodyLeader(db, await actorFor(pick.bodyLeader!.userId!), submitted.id, 'request_revision', 'แก้ตัวเลข')
      ).rejects.toThrow();
    } finally {
      await runtime.execRaw('DROP TRIGGER audit_fail_trg ON report_audit_events; DROP FUNCTION audit_fail();');
    }

    const [after] = await db.select().from(weeklyReports).where(inArray(weeklyReports.id, [submitted.id]));
    expect(after!.status).toBe('submitted');
    expect(after!.version).toBe(submitted.version);
  });
});
