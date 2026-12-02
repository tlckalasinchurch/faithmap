import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { eq } from 'drizzle-orm';
import { createInMemoryTestRuntime, type DbRuntime, type FaithMapDb } from '@/server/db/client';
import { ensureSchema } from '@/server/db/migrate';
import { ensureSeeded, SEED_IDS } from '@/server/db/seed';
import { lineDispatches, notifications, users } from '@/server/db/schema';
import {
  deliverQueuedLineDispatches,
  dispatchNotification,
  MAX_LINE_DELIVERY_ATTEMPTS,
} from '@/server/modules/notifications/service';

/**
 * Phase 0: LINE pushes leave the database transaction.
 * dispatchNotification only queues. deliverQueuedLineDispatches sends after commit.
 */
describe('Phase 0: LINE outbox (no network call inside a DB transaction)', () => {
  let runtime: DbRuntime;
  const userId = SEED_IDS.users.leaderNonthan;
  const prevToken = process.env.LINE_OA_CHANNEL_ACCESS_TOKEN;
  let fetchMock: ReturnType<typeof vi.fn>;

  beforeEach(async () => {
    runtime = await createInMemoryTestRuntime();
    await ensureSchema(runtime);
    await ensureSeeded(runtime.db);
    await runtime.db.update(users).set({ lineUserId: 'U_outbox_test_user' }).where(eq(users.id, userId));
    await runtime.db.delete(lineDispatches);
    process.env.LINE_OA_CHANNEL_ACCESS_TOKEN = 'test-token-not-real';
    fetchMock = vi.fn(async () => new Response('{}', { status: 200 }));
    vi.stubGlobal('fetch', fetchMock);
  });

  afterEach(async () => {
    vi.unstubAllGlobals();
    if (prevToken === undefined) delete process.env.LINE_OA_CHANNEL_ACCESS_TOKEN;
    else process.env.LINE_OA_CHANNEL_ACCESS_TOKEN = prevToken;
    await runtime.close();
  });

  const input = (dedupeKey: string) => ({
    userId,
    category: 'review_pending',
    title: 'รายงานรอตรวจทาน',
    body: 'ทดสอบ',
    dedupeKey,
    sendLine: true,
  });

  it('only queues: dispatchNotification makes no network call', async () => {
    await dispatchNotification(runtime.db, input('outbox:queue-only'));
    expect(fetchMock).not.toHaveBeenCalled();
    const rows = await runtime.db.select().from(lineDispatches);
    expect(rows).toHaveLength(1);
    expect(rows[0]!.status).toBe('queued');
  });

  it('sends nothing when the surrounding transaction rolls back', async () => {
    await expect(
      runtime.db.transaction(async (tx) => {
        await dispatchNotification(tx as unknown as FaithMapDb, input('outbox:rollback'));
        throw new Error('rollback on purpose');
      })
    ).rejects.toThrow('rollback on purpose');

    await deliverQueuedLineDispatches(runtime.db);
    expect(fetchMock).not.toHaveBeenCalled();
    expect(await runtime.db.select().from(lineDispatches)).toHaveLength(0);
    const inApp = await runtime.db
      .select()
      .from(notifications)
      .where(eq(notifications.dedupeKey, 'outbox:rollback'));
    expect(inApp).toHaveLength(0);
  });

  it('delivers once after commit, even when the same notification is dispatched twice', async () => {
    await dispatchNotification(runtime.db, input('outbox:dup'));
    await dispatchNotification(runtime.db, input('outbox:dup'));
    const first = await deliverQueuedLineDispatches(runtime.db);
    const second = await deliverQueuedLineDispatches(runtime.db);

    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(first.sent).toBe(1);
    expect(second.sent).toBe(0);
    const [row] = await runtime.db.select().from(lineDispatches);
    expect(row!.status).toBe('sent');
    expect(row!.dispatchedAt).not.toBeNull();
  });

  it('records simulated_sent without calling LINE when no token is set', async () => {
    delete process.env.LINE_OA_CHANNEL_ACCESS_TOKEN;
    await dispatchNotification(runtime.db, input('outbox:simulated'));
    await deliverQueuedLineDispatches(runtime.db);
    expect(fetchMock).not.toHaveBeenCalled();
    const [row] = await runtime.db.select().from(lineDispatches);
    expect(row!.status).toBe('simulated_sent');
  });

  it('keeps a failed push queued for retry, then stops after the attempt limit', async () => {
    fetchMock.mockImplementation(async () => {
      throw new Error('network down');
    });
    await dispatchNotification(runtime.db, input('outbox:retry'));

    for (let i = 0; i < MAX_LINE_DELIVERY_ATTEMPTS + 2; i += 1) {
      await deliverQueuedLineDispatches(runtime.db);
    }

    expect(fetchMock).toHaveBeenCalledTimes(MAX_LINE_DELIVERY_ATTEMPTS);
    const [row] = await runtime.db.select().from(lineDispatches);
    expect(row!.status).toBe('failed');
    expect(row!.attemptCount).toBe(MAX_LINE_DELIVERY_ATTEMPTS);
  });

  it('never throws to the caller when delivery fails', async () => {
    fetchMock.mockImplementation(async () => new Response('bad', { status: 500 }));
    await dispatchNotification(runtime.db, input('outbox:no-throw'));
    await expect(deliverQueuedLineDispatches(runtime.db)).resolves.toMatchObject({ failed: 1 });
  });
});
