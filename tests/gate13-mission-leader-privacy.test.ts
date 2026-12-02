/**
 * DEC-06 regression: Mission Leadership (mission_leader) reads aggregates only.
 * Follow-up titles and notes, report free-text notes, absence notes and Meeting Brief free text can name
 * people and carry medical details, so the API must not send them to anyone outside the group's
 * direct stewards, that group's Body Leader, and admins.
 *
 * Every assertion reads the serialized JSON body of a REAL route handler with a REAL session,
 * on a scratch database seeded with the demo data (or real PostgreSQL when FAITHMAP_TEST_ALL_POSTGRES=1).
 */
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { NextRequest } from 'next/server';
import { resetRateLimitsForTests } from '@/server/http/rate-limit';
import { SEED_IDS } from '@/server/db/seed';
import { setupRouteTestDb, type RouteTestDbHandle } from './helpers/route-test-db';

const G = SEED_IDS.groups;

const PASTOR = 'pastor_suda';
const ADMIN = 'admin_kanok';
const BODY_NORTH = 'somchai_body_n';
const CARE_NONTHAN = 'prapasri_care';
const LEADER_NONTHAN = 'wichai_nonthan';
const LEADER_NONGKUNG = 'arunee_nongkung';
const NOROLE = 'kanya_standby';

// Seeded restricted data (src/server/db/seed.ts) about one member of the Nonthan group.
const FU_TITLE_NONTHAN = 'เยี่ยมให้กำลังใจป้าสายใจก่อนผ่าตัดตา';
const FU_NOTE_NONTHAN = 'ประสานหัวหน้าแคร์นำของเยี่ยมวันอังคาร';
const FU_TITLE_NONGKUNG = 'นัดเยี่ยมน้องมิ้นท์และแนะนำบทเรียนแรก';
const PRAYER_NONTHAN = 'อธิษฐานเผื่อสุขภาพป้าสายใจที่จะผ่าตัดตาเดือนหน้า';
const CARE_NOTE_NONTHAN = 'ขอทีมเยี่ยมเยียนแวะเยี่ยมป้าสายใจวันอังคารหน้า';
const ABSENCE_NOTE = 'เตรียมผ่าตัดตา';
const MEDICAL_WORD = 'ผ่าตัด';
const FULL_NAME = 'นางสายใจ มั่นคง';
const PHONE = '+66819010008';
// Created by this test in the South Body, to check Body scope.
const FU_TITLE_SOUTH = 'SOUTH-SECRET ติดตามสมาชิกบ้านยางตลาด';
const FU_NOTE_SOUTH = 'SOUTH-NOTE โทรถามอาการป่วย';

const RESTRICTED = [
  FU_TITLE_NONTHAN,
  FU_NOTE_NONTHAN,
  FU_TITLE_NONGKUNG,
  PRAYER_NONTHAN,
  CARE_NOTE_NONTHAN,
  ABSENCE_NOTE,
  MEDICAL_WORD,
  FULL_NAME,
  PHONE,
  FU_TITLE_SOUTH,
  FU_NOTE_SOUTH,
];

let dbHandle: RouteTestDbHandle;
let periodId = '';
const sessions = new Map<string, { cookie: string; csrf: string }>();

async function loginAs(username: string) {
  if (sessions.has(username)) return sessions.get(username)!;
  const { getReadyDb } = await import('@/server/db/bootstrap');
  const { loginWithPassword } = await import('@/server/modules/identity/service');
  const r = await loginWithPassword(await getReadyDb(), username, 'FaithMap2026!');
  const s = { cookie: `faithmap_session=${r.sessionToken}; faithmap_csrf=${r.csrfToken}`, csrf: r.csrfToken };
  sessions.set(username, s);
  return s;
}

async function call(route: string, method: 'GET' | 'POST', o: { user?: string; query?: string; body?: unknown } = {}) {
  const mod = (await import(`../src/app/api/v1/${route}/route`)) as Record<string, (r: NextRequest) => Promise<Response>>;
  const headers: Record<string, string> = { 'content-type': 'application/json' };
  if (o.user) {
    const s = await loginAs(o.user);
    headers.cookie = s.cookie;
    if (method === 'POST') headers['x-faithmap-csrf'] = s.csrf;
  }
  const req = new NextRequest(`http://localhost:3000/api/v1/${route}${o.query ?? ''}`, {
    method,
    headers,
    ...(method === 'POST' ? { body: JSON.stringify(o.body ?? {}) } : {}),
  });
  const res = await mod[method]!(req);
  const text = await res.text();
  let json: any = null;
  try {
    json = JSON.parse(text);
  } catch {
    /* not JSON */
  }
  return { status: res.status, json, text };
}
const get = (route: string, user?: string, query?: string) => call(route, 'GET', { user, query });

function expectNoRestricted(text: string, markers: readonly string[] = RESTRICTED) {
  for (const m of markers) expect(text, `response leaks: ${m}`).not.toContain(m);
}

type Fu = { groupId: string; title: string; notes: string | null };
const followUpsOf = async (user: string) => (await get('workspace', user)).json.followUps as Fu[];

beforeAll(async () => {
  dbHandle = await setupRouteTestDb('faithmap-dec06-', { demoMode: true });
  const ws = await get('workspace', ADMIN);
  periodId = ws.json.overview.selectedPeriod.id;

  // One open follow-up in the South Body, so Body scope can be checked.
  const { getReadyDb } = await import('@/server/db/bootstrap');
  const schema = await import('@/server/db/schema');
  const db = await getReadyDb();
  await db.insert(schema.followUpItems).values({
    groupId: G.yangtalat,
    title: FU_TITLE_SOUTH,
    notes: FU_NOTE_SOUTH,
    status: 'open',
    createdByUserId: SEED_IDS.users.admin,
  });

  // This week's Meeting Brief, generated after the South follow-up exists. The route refuses before
  // Sunday 20:30 (DEC-01), so the scheduled job's own service call runs with a time after that.
  const { generateMeetingBriefForPeriod } = await import('@/server/modules/insights/service');
  const period = ws.json.overview.selectedPeriod as { briefScheduledAt: string };
  await generateMeetingBriefForPeriod(db, periodId, {
    isCronJob: true,
    now: new Date(new Date(period.briefScheduledAt).getTime() + 60_000),
  });
}, 180000);

afterAll(async () => {
  await dbHandle?.cleanup();
});

beforeEach(() => resetRateLimitsForTests());

describe('DEC-06: Mission Leadership gets aggregates, never restricted follow-up or care details', () => {
  it('workspace.followUps carries no follow-up rows for mission_leader', async () => {
    expect(await followUpsOf(PASTOR)).toEqual([]);
  });

  it('the whole serialized workspace response has no follow-up titles, notes, names, phone or medical details', async () => {
    const ws = await get('workspace', PASTOR);
    expect(ws.status).toBe(200);
    expectNoRestricted(ws.text);
  });

  it('mission_leader still receives the permitted aggregate count of open follow-ups', async () => {
    const ws = await get('workspace', PASTOR);
    // 2 seeded open follow-ups + 1 created by this test.
    expect(ws.json.overview.metrics.openFollowUps).toBe(3);
  });

  it('report list: numbers stay, free-text notes are masked and marked as masked', async () => {
    for (const res of [await get('workspace', PASTOR), await get('reports', PASTOR, `?periodId=${periodId}`)]) {
      const reports = res.json.reports as Array<Record<string, unknown>>;
      const nonthan = reports.find((r) => r.groupId === G.nonthan)!;
      expect(nonthan).toBeDefined(); // read-only access is preserved
      expect(nonthan.totalAttendees).toBe(11);
      expect(nonthan.meetingHeld).toBe(true);
      for (const f of ['notHeldReason', 'summaryNotes', 'prayerRequests', 'careNeedsNotes', 'supervisorNotes', 'revisionReason']) {
        expect(nonthan[f], f).toBeNull();
      }
      expect(nonthan.privateNotesMasked).toBe(true);
      expectNoRestricted(res.text);
    }
  });

  it('report detail: no absence notes, no free-text notes, no audit reasons', async () => {
    const res = await get('reports', PASTOR, `?periodId=${periodId}&groupId=${G.nonthan}`);
    expect(res.status).toBe(200);
    const detail = res.json.detail;
    expect(detail.report.totalAttendees).toBe(11);
    expect(detail.report.privateNotesMasked).toBe(true);
    expect(detail.attendanceRecords.length).toBeGreaterThan(0); // per-status counts still possible
    for (const a of detail.attendanceRecords) expect(a.notes).toBeNull();
    for (const e of detail.auditEvents) {
      expect(e.reason).toBeNull();
      expect(e.metadata).not.toHaveProperty('supervisorNotes');
    }
    expectNoRestricted(res.text);
  });

  it('Meeting Briefs in the workspace give counts instead of follow-up titles and prayer text', async () => {
    const ws = await get('workspace', PASTOR);
    const briefs = ws.json.briefs as Array<{ periodId: string; sectionsJson: Record<string, unknown> }>;
    expect(briefs.length).toBeGreaterThanOrEqual(2); // this week + the seeded previous week
    const current = briefs.find((b) => b.periodId === periodId)!;
    expect(current.sectionsJson.section8OpenFollowUps).toEqual(['งานติดตามที่ยังไม่เสร็จ 3 เรื่อง']);
    expect(String(current.sectionsJson.section9PrayerAndCareThemes)).toMatch(/^มีคำอธิษฐานจาก \d+ รายงาน/);
    expectNoRestricted(JSON.stringify(briefs));
  });

  it('generate_brief is admin-only: mission_leader and Body Leaders are refused with nothing restricted in the body', async () => {
    for (const user of [PASTOR, BODY_NORTH]) {
      const res = await call('insights', 'POST', { user, body: { action: 'generate_brief', periodId } });
      expect(res.status, user).toBe(403);
      expectNoRestricted(res.text);
    }
  });
});

describe('DEC-06: legitimate stewards keep their access, inside their own scope', () => {
  it('Group Leaders see the full follow-ups of their own group only', async () => {
    const nonthan = await followUpsOf(LEADER_NONTHAN);
    expect(nonthan.map((f) => f.title)).toEqual([FU_TITLE_NONTHAN]);
    expect(nonthan[0]!.notes).toBe(FU_NOTE_NONTHAN);
    expect((await followUpsOf(LEADER_NONGKUNG)).map((f) => f.title)).toEqual([FU_TITLE_NONGKUNG]);
  });

  it('a Supervisor sees the follow-ups of the assigned group only', async () => {
    const titles = (await followUpsOf(CARE_NONTHAN)).map((f) => f.title);
    expect(titles).toContain(FU_TITLE_NONTHAN);
    expect(titles).not.toContain(FU_TITLE_NONGKUNG);
    expect(titles).not.toContain(FU_TITLE_SOUTH);
  });

  it('a Body Leader sees the follow-ups of their own Body only', async () => {
    const titles = (await followUpsOf(BODY_NORTH)).map((f) => f.title);
    expect(titles).toEqual(expect.arrayContaining([FU_TITLE_NONTHAN, FU_TITLE_NONGKUNG]));
    expect(titles).not.toContain(FU_TITLE_SOUTH);
  });

  it('admins see every follow-up with its details', async () => {
    const titles = (await followUpsOf(ADMIN)).map((f) => f.title);
    expect(titles).toEqual(expect.arrayContaining([FU_TITLE_NONTHAN, FU_TITLE_NONGKUNG, FU_TITLE_SOUTH]));
  });

  it('stewards of the group still read its report notes and absence notes', async () => {
    for (const user of [LEADER_NONTHAN, CARE_NONTHAN, BODY_NORTH, ADMIN]) {
      const res = await get('reports', user, `?periodId=${periodId}&groupId=${G.nonthan}`);
      expect(res.status, user).toBe(200);
      expect(res.json.detail.report.prayerRequests, user).toBe(PRAYER_NONTHAN);
      expect(res.json.detail.report.careNeedsNotes, user).toBe(CARE_NOTE_NONTHAN);
      expect(res.json.detail.report.privateNotesMasked, user).toBe(false);
      expect(res.json.detail.attendanceRecords.map((a: { notes: string | null }) => a.notes), user).toContain(ABSENCE_NOTE);
    }
  });

  it('a Body Leader reads the brief without free text from other Bodies', async () => {
    const ws = await get('workspace', BODY_NORTH);
    const text = JSON.stringify(ws.json.briefs);
    expect(text).not.toContain(FU_TITLE_SOUTH);
    expect(text).not.toContain(MEDICAL_WORD);
  });

  it('admins read the full brief', async () => {
    const ws = await get('workspace', ADMIN);
    const current = (ws.json.briefs as Array<{ periodId: string; sectionsJson: Record<string, unknown> }>).find(
      (b) => b.periodId === periodId
    )!;
    expect(current.sectionsJson.section8OpenFollowUps).toEqual(expect.arrayContaining([FU_TITLE_SOUTH]));
    expect(current.sectionsJson.section9PrayerAndCareThemes).toEqual(expect.arrayContaining([PRAYER_NONTHAN]));
  });
});

describe('DEC-06: callers without a session or without a role get nothing', () => {
  it('unauthenticated requests are rejected', async () => {
    expect((await get('workspace')).status).toBe(401);
    expect((await get('reports', undefined, `?periodId=${periodId}`)).status).toBe(401);
    expect((await get('reports', undefined, `?periodId=${periodId}&groupId=${G.nonthan}`)).status).toBe(401);
  });

  it('a signed-in user with no assignment receives no follow-ups and no reports', async () => {
    const ws = await get('workspace', NOROLE);
    expect(ws.status).toBe(200);
    expect(ws.json.followUps).toEqual([]);
    expect(ws.json.reports).toEqual([]);
    expectNoRestricted(ws.text);
  });
});
