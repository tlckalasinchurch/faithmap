/**
 * Draft reliability: records the server behaviour the web screen relies on when it retries.
 * Real route handlers on a scratch PGlite database.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { NextRequest } from 'next/server';
import { SEED_IDS } from '@/server/db/seed';
import { setupRouteTestDb, type RouteTestDbHandle } from './helpers/route-test-db';

const GROUP = SEED_IDS.groups.buengwichai; // seeded with a draft
const LEADER = 'somchai_body_n';
let dbHandle: RouteTestDbHandle;
const sessions = new Map<string, { cookie: string; csrf: string }>();
let periodId = '';

async function loginAs(username: string) {
  if (sessions.has(username)) return sessions.get(username)!;
  const { getReadyDb } = await import('@/server/db/bootstrap');
  const { loginWithPassword } = await import('@/server/modules/identity/service');
  const r = await loginWithPassword(await getReadyDb(), username, 'FaithMap2026!');
  const s = { cookie: `faithmap_session=${r.sessionToken}; faithmap_csrf=${r.csrfToken}`, csrf: r.csrfToken };
  sessions.set(username, s);
  return s;
}

async function call(method: 'GET' | 'POST', route: string, o: { query?: string; body?: unknown; key?: string } = {}) {
  const mod = (await import(`../src/app/api/v1/${route}/route`)) as Record<string, (r: NextRequest) => Promise<Response>>;
  const s = await loginAs(LEADER);
  const headers: Record<string, string> = { 'content-type': 'application/json', cookie: s.cookie };
  if (method === 'POST') headers['x-faithmap-csrf'] = s.csrf;
  if (o.key) headers['idempotency-key'] = o.key;
  const req = new NextRequest(`http://localhost:3000/api/v1/${route}${o.query ?? ''}`, {
    method,
    headers,
    ...(method === 'POST' ? { body: JSON.stringify(o.body) } : {}),
  });
  const res = await mod[method]!(req);
  return { status: res.status, json: (await res.json()) as any, replayed: res.headers.get('x-idempotency-replayed') };
}

beforeAll(async () => {
  dbHandle = await setupRouteTestDb('faithmap-resubmit-', { demoMode: true });
  const ws = await call('GET', 'workspace');
  periodId = ws.json.overview.selectedPeriod.id;
}, 180000);
afterAll(async () => {
  await dbHandle?.cleanup();
});

const read = async () =>
  (await call('GET', 'reports', { query: `?periodId=${periodId}&groupId=${GROUP}` })).json.detail.report;
const body = (action: 'save_draft' | 'submit', note: string) => ({
  action,
  periodId,
  groupId: GROUP,
  payload: {
    meetingHeld: true,
    totalAttendees: 3,
    memberAttendees: 3,
    newVisitorsCount: 0,
    returningVisitorsCount: 0,
    childrenCount: 0,
    summaryNotes: note,
  },
});

describe('retrying a report request', () => {
  it('a repeated save with the same key is replayed and does not advance the version', async () => {
    const b = body('save_draft', 'a');
    const first = await call('POST', 'reports', { body: b, key: 'save-key-0001' });
    const again = await call('POST', 'reports', { body: b, key: 'save-key-0001' });
    expect([first.status, again.status]).toEqual([200, 200]);
    expect(again.replayed).toBe('true');
    expect((await read()).version).toBe(first.json.report.version);
    expect((await read()).status).toBe('draft'); // saving never submits (CD-01)
  });

  it('a repeated submit with the same key is replayed; a new key is refused', async () => {
    const b = body('submit', 'b');
    const first = await call('POST', 'reports', { body: b, key: 'submit-key-0001' });
    const again = await call('POST', 'reports', { body: b, key: 'submit-key-0001' });
    const other = await call('POST', 'reports', { body: b, key: 'submit-key-0002' });
    expect([first.status, again.status, other.status]).toEqual([200, 200, 409]);
    expect(again.replayed).toBe('true');
    const after = await read();
    expect(after.status).toBe('submitted');
    expect(after.version).toBe(first.json.report.version);
  });
});
