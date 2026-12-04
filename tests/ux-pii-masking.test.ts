/** DEC-06, tightened: masked views carry no first name, nickname or phone digits. */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { eq } from 'drizzle-orm';
import { setupRouteTestDb, type RouteTestDbHandle } from './helpers/route-test-db';

let handle: RouteTestDbHandle;

beforeAll(async () => {
  handle = await setupRouteTestDb('faithmap-ux-pii-', { demoMode: true });
}, 180000);
afterAll(async () => {
  await handle?.cleanup();
});

async function ctx() {
  const { getReadyDb } = await import('@/server/db/bootstrap');
  const schema = await import('@/server/db/schema');
  const { buildActorContext } = await import('@/server/modules/identity/service');
  const db = await getReadyDb();
  const actor = async (username: string) => {
    const [u] = await db.select().from(schema.users).where(eq(schema.users.username, username));
    return buildActorContext(db, u!);
  };
  return { db, schema, actor };
}

/** Every fragment that would identify a person: name parts, nickname, last four phone digits. */
function secrets(
  rows: Array<{ fullName: string | null; nickname?: string | null; displayName?: string | null; phoneE164: string | null }>
) {
  return rows
    .flatMap((r) => [...(r.fullName?.split(/\s+/) ?? []), r.nickname, r.displayName, r.phoneE164?.slice(-4)])
    .filter((s): s is string => typeof s === 'string' && s.length > 1);
}

/** Ids are random hex and can contain any four digits, so only readable fields are searched. */
function readable(rows: object[]) {
  const keys = ['fullName', 'displayName', 'nickname', 'phone', 'email', 'lineUserId'];
  return JSON.stringify(rows.map((r) => Object.fromEntries(Object.entries(r).filter(([k]) => keys.includes(k)))));
}

describe('member and visitor projections', () => {
  it('mission_leader gets no name part, nickname or phone digit (API rows and CSV)', async () => {
    const { db, schema, actor } = await ctx();
    const pastoral = await import('@/server/modules/pastoral-care/service');
    const { exportScopedCsvData } = await import('@/server/modules/insights/service');
    const pastor = await actor('pastor_suda');
    const members = await pastoral.listScopedMembers(db, pastor);
    const visitors = await pastoral.listScopedVisitors(db, pastor);
    expect(members.length).toBeGreaterThan(0);
    expect(visitors.length).toBeGreaterThan(0);
    const out = readable(members) + readable(visitors);
    // Name and Phone columns only; group names may share words with surnames.
    const csv = (await exportScopedCsvData(db, pastor, 'visitors')).csv
      .split('\r\n')
      .slice(1)
      .map((line) => line.split(',').slice(1, 3).join(','))
      .join('\n');
    const hidden = [
      ...secrets(await db.select().from(schema.members)),
      ...secrets(await db.select().from(schema.visitors)),
    ];
    for (const s of hidden) {
      expect(out.includes(s), `API leaks ${s}`).toBe(false);
      expect(csv.includes(s), `CSV leaks ${s}`).toBe(false);
    }
    expect(visitors.every((v) => v.nickname === null)).toBe(true);
  });

  it('direct steward, supervisor, Body Leader and admin keep the real values', async () => {
    const { db, actor } = await ctx();
    const { listScopedMembers } = await import('@/server/modules/pastoral-care/service');
    for (const user of ['wichai_nonthan', 'prapasri_care', 'somchai_body_n', 'admin_kanok']) {
      const members = await listScopedMembers(db, await actor(user));
      expect(members.length, user).toBeGreaterThan(0);
      expect(members.every((m) => !m.piiMasked), user).toBe(true);
      expect(members.some((m) => m.phone?.startsWith('+66')), user).toBe(true);
    }
  });
});

describe('team field points', () => {
  it('non-admins get no phone digits; mission_leader gets no coordinator name and cannot search by it', async () => {
    const { db, actor } = await ctx();
    const points = await import('@/server/modules/team-field-points/service');
    const admin = await actor('admin_kanok');
    await points.syncTeamGFieldPoints(db, admin);
    const raw = await points.listTeamFieldPoints(db, admin);
    const named = raw.find((p) => p.coordinatorName && !p.pointName.includes(p.coordinatorName))!;
    expect(raw.every((p) => !p.phoneMasked)).toBe(true);

    for (const user of ['somchai_body_n', 'prapasri_care', 'wichai_nonthan', 'pastor_suda']) {
      const seen = await points.listTeamFieldPoints(db, await actor(user));
      expect(seen.every((p) => !p.phone || !/\d/.test(p.phone)), user).toBe(true);
      expect(seen.some((p) => p.phoneMasked), user).toBe(true);
    }

    const pastor = await actor('pastor_suda');
    const seen = await points.listTeamFieldPoints(db, pastor);
    const shown = seen.map((p) => p.coordinatorName ?? '').join('|');
    // Booleans only: a failure must not print real names.
    const leaked = raw.some((r) => (r.coordinatorName?.split(/\s+/) ?? []).some((t) => t.length > 1 && shown.includes(t)));
    expect(leaked).toBe(false);
    expect((await points.listTeamFieldPoints(db, pastor, { q: named.coordinatorName })).length).toBe(0);
  });
});
