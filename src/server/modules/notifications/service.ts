import { and, asc, desc, eq, isNull } from 'drizzle-orm';
import type { FaithMapDb } from '@/server/db/client';
import { lineDispatches, notifications, users } from '@/server/db/schema';

export interface NotificationInput {
  userId: string;
  category: string;
  title: string;
  body: string;
  relatedEntityType?: string;
  relatedEntityId?: string;
  dedupeKey: string;
  sendLine?: boolean;
}

export async function dispatchNotification(
  db: FaithMapDb,
  input: NotificationInput
): Promise<void> {
  await db
    .insert(notifications)
    .values({
      userId: input.userId,
      channel: 'in_app',
      category: input.category,
      title: input.title,
      body: input.body,
      relatedEntityType: input.relatedEntityType ?? null,
      relatedEntityId: input.relatedEntityId ?? null,
      dedupeKey: input.dedupeKey,
    })
    .onConflictDoNothing();

  if (!input.sendLine) return;

  const [userRow] = await db
    .select({ id: users.id, lineUserId: users.lineUserId, status: users.status })
    .from(users)
    .where(eq(users.id, input.userId));

  if (!userRow || userRow.status !== 'active') return;

  const lineDedupeKey = `line:${input.dedupeKey}`;
  if (!userRow.lineUserId) {
    await db
      .insert(lineDispatches)
      .values({
        userId: userRow.id,
        lineUserId: 'UNLINKED',
        category: input.category,
        messageText: `${input.title}\n${input.body}`,
        dedupeKey: lineDedupeKey,
        status: 'skipped_unlinked',
      })
      .onConflictDoNothing();
    return;
  }

  // Outbox: only queue here. This function is often called inside a DB transaction,
  // so it must never call LINE. deliverQueuedLineDispatches() sends after commit.
  // The unique dedupe key means a second dispatch of the same message queues nothing.
  await db
    .insert(lineDispatches)
    .values({
      userId: userRow.id,
      lineUserId: userRow.lineUserId,
      category: input.category,
      messageText: `[FaithMap] ${input.title}\n${input.body}`,
      dedupeKey: lineDedupeKey,
      status: 'queued',
      attemptCount: 0,
    })
    .onConflictDoNothing();
}

/** A queued push that fails this many times is marked `failed` and not tried again. */
export const MAX_LINE_DELIVERY_ATTEMPTS = 3;
const LINE_PUSH_URL = 'https://api.line.me/v2/bot/message/push';
const DELIVERY_BATCH_LIMIT = 20;

export interface LineDeliveryResult {
  sent: number;
  simulated: number;
  failed: number;
}

/**
 * Sends queued LINE pushes. Call it AFTER the transaction that queued them has committed.
 * Never throws: a failure is recorded on the row and retried on a later call, up to
 * MAX_LINE_DELIVERY_ATTEMPTS. Each row is claimed first, so two callers cannot send it twice.
 */
export async function deliverQueuedLineDispatches(
  db: FaithMapDb,
  limit = DELIVERY_BATCH_LIMIT
): Promise<LineDeliveryResult> {
  const result: LineDeliveryResult = { sent: 0, simulated: 0, failed: 0 };
  let queued: Array<typeof lineDispatches.$inferSelect>;
  try {
    queued = await db
      .select()
      .from(lineDispatches)
      .where(eq(lineDispatches.status, 'queued'))
      .orderBy(asc(lineDispatches.createdAt))
      .limit(limit);
  } catch {
    return result;
  }

  const channelToken = process.env.LINE_OA_CHANNEL_ACCESS_TOKEN;

  for (const row of queued) {
    try {
      const attempt = row.attemptCount + 1;
      const claimed = await db
        .update(lineDispatches)
        .set({ attemptCount: attempt })
        .where(
          and(
            eq(lineDispatches.id, row.id),
            eq(lineDispatches.status, 'queued'),
            eq(lineDispatches.attemptCount, row.attemptCount)
          )
        )
        .returning({ id: lineDispatches.id });
      if (claimed.length === 0) continue; // another caller has it

      if (!channelToken) {
        await db
          .update(lineDispatches)
          .set({
            status: 'simulated_sent',
            providerResponse: { mode: 'simulated_no_token' },
            dispatchedAt: new Date(),
          })
          .where(eq(lineDispatches.id, row.id));
        result.simulated += 1;
        continue;
      }

      let providerResponse: Record<string, unknown>;
      let ok = false;
      try {
        const resp = await fetch(LINE_PUSH_URL, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${channelToken}`,
          },
          body: JSON.stringify({
            to: row.lineUserId,
            messages: [{ type: 'text', text: row.messageText }],
          }),
          signal: AbortSignal.timeout(5000),
        });
        ok = resp.ok;
        providerResponse = ok
          ? { status: resp.status }
          : { status: resp.status, body: (await resp.text()).slice(0, 500), isQuotaExceeded: resp.status === 429 };
      } catch (err) {
        providerResponse = { error: (err instanceof Error ? err.message : String(err)).slice(0, 500) };
      }

      if (ok) {
        await db
          .update(lineDispatches)
          .set({ status: 'sent', providerResponse, dispatchedAt: new Date() })
          .where(eq(lineDispatches.id, row.id));
        result.sent += 1;
      } else {
        await db
          .update(lineDispatches)
          .set({
            status: attempt >= MAX_LINE_DELIVERY_ATTEMPTS ? 'failed' : 'queued',
            providerResponse,
          })
          .where(eq(lineDispatches.id, row.id));
        result.failed += 1;
      }
    } catch {
      // A database error on one row must not stop the rest or reach the caller.
      result.failed += 1;
    }
  }

  return result;
}

export async function listUserNotifications(db: FaithMapDb, userId: string, limit = 50) {
  return db
    .select()
    .from(notifications)
    .where(eq(notifications.userId, userId))
    .orderBy(desc(notifications.createdAt))
    .limit(limit);
}

export async function markNotificationRead(
  db: FaithMapDb,
  userId: string,
  notificationId: string
): Promise<boolean> {
  const updated = await db
    .update(notifications)
    .set({ readAt: new Date() })
    .where(
      and(
        eq(notifications.id, notificationId),
        eq(notifications.userId, userId),
        isNull(notifications.readAt)
      )
    )
    .returning({ id: notifications.id });
  return updated.length > 0;
}

export async function markAllNotificationsRead(db: FaithMapDb, userId: string): Promise<number> {
  const updated = await db
    .update(notifications)
    .set({ readAt: new Date() })
    .where(and(eq(notifications.userId, userId), isNull(notifications.readAt)))
    .returning({ id: notifications.id });
  return updated.length;
}
