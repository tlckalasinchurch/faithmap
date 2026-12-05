import { and, asc, eq, ilike, inArray, isNull, or } from 'drizzle-orm';
import type { FaithMapDb } from '@/server/db/client';
import { assignments, bodies, cares, houseMissionGroups, teamFieldPoints, users } from '@/server/db/schema';
import { KALASIN_TEAM_G_POINTS } from '@/lib/kalasin-field-points';
import { recordSecurityAudit } from '../audit/service';
import { HIDDEN_BY_ROLE, isAdmin, isMissionLeader, maskPhoneNumber } from '../authz/policy';
import { AppError } from '../errors';
import { isUsableAccount, type ActorContext } from '../identity/service';

export interface TeamFieldPointView {
  id: string;
  teamCode: string;
  pointNo: number;
  pointName: string;
  coordinatorName: string | null;
  phone: string | null;
  /** True when the stored number is withheld from this reader. */
  phoneMasked: boolean;
  latitude: number;
  longitude: number;
  mapsUrl: string | null;
  sourceSheet: string;
  /** Mapping fields. Only admins read the ids. Other roles get null. */
  bodyId: string | null;
  coordinatorUserId: string | null;
  /** Admin only. Names for the assignment screen. */
  bodyName: string | null;
  coordinatorAccountName: string | null;
  coordinatorAccountStatus: string | null;
  /** Admin only. True when the linked account can still read the point (a usable account: active with a login method). Q-10 (owner decided 2026-12-05, relaxed): no assignment in the Body is required. */
  coordinatorEligible: boolean | null;
}

/**
 * Body ids in which the user holds an active leadership assignment (direct, through a care, or through a group).
 * NOTE (Q-10, owner decided 2026-12-05): a coordinator account no longer needs an active assignment in the
 * point's Body to read it — access now depends only on the account being usable (active).
 */
export async function bodiesWithActiveAssignment(db: FaithMapDb, userId: string): Promise<Set<string>> {
  const rows = await db
    .select()
    .from(assignments)
    .where(and(eq(assignments.userId, userId), isNull(assignments.effectiveTo)));
  const result = new Set<string>();
  const careIds: string[] = [];
  const groupIds: string[] = [];
  for (const a of rows) {
    if (a.bodyId) result.add(a.bodyId);
    if (a.careId) careIds.push(a.careId);
    if (a.groupId) groupIds.push(a.groupId);
  }
  if (careIds.length > 0) {
    for (const c of await db.select({ bodyId: cares.bodyId }).from(cares).where(inArray(cares.id, careIds))) {
      if (c.bodyId) result.add(c.bodyId);
    }
  }
  if (groupIds.length > 0) {
    for (const g of await db
      .select({ bodyId: houseMissionGroups.bodyId })
      .from(houseMissionGroups)
      .where(inArray(houseMissionGroups.id, groupIds))) {
      if (g.bodyId) result.add(g.bodyId);
    }
  }
  return result;
}

/**
 * DEC-17 (owner decision Q-3 and Q-8). Who reads a field point:
 * - Admin: every point, the raw phone, and the mapping.
 * - Body Leader: only points whose `body_id` is a Body that the person leads. The phone is masked.
 * - Assigned coordinator: only points whose `coordinator_user_id` is the person. The phone is not masked.
 * - Everyone else, a pastor too: nothing.
 *
 * A point with `body_id` NULL or `coordinator_user_id` NULL matches nobody. Old rows start with both NULL,
 * so after migration 0004 only admins read them until an admin maps them.
 * The data mapping gate: no non-admin reads any point while one point still has `body_id` NULL.
 * The system never guesses a link from a name or a phone number.
 */
export async function getFieldPointMappingStatus(db: FaithMapDb) {
  const rows = await db.select({ id: teamFieldPoints.id, bodyId: teamFieldPoints.bodyId }).from(teamFieldPoints);
  const unmapped = rows.filter((r) => !r.bodyId).length;
  return { total: rows.length, unmapped, complete: rows.length > 0 && unmapped === 0 };
}

export async function listTeamFieldPoints(
  db: FaithMapDb,
  actor: ActorContext,
  filters: { teamCode?: string | null; q?: string | null } = {}
): Promise<TeamFieldPointView[]> {
  const admin = isAdmin(actor);
  if (!admin) {
    const status = await getFieldPointMappingStatus(db);
    if (!status.complete) {
      throw new AppError(
        403,
        'SCOPE_FORBIDDEN',
        'ข้อมูลจุดลงพื้นที่ดูได้เฉพาะผู้ดูแลระบบ จนกว่าจะกำหนดบอดี้ของทุกจุดเสร็จ'
      );
    }
  }
  const conditions = [];
  if (filters.teamCode?.trim()) {
    conditions.push(eq(teamFieldPoints.teamCode, filters.teamCode.trim()));
  }
  const q = filters.q?.trim();
  if (q) {
    const pattern = `%${q}%`;
    // A search must not confirm a name the reader is not shown.
    conditions.push(
      isMissionLeader(actor)
        ? ilike(teamFieldPoints.pointName, pattern)
        : or(ilike(teamFieldPoints.pointName, pattern), ilike(teamFieldPoints.coordinatorName, pattern))
    );
  }

  const all = await db
    .select()
    .from(teamFieldPoints)
    .where(conditions.length > 0 ? and(...conditions) : undefined)
    .orderBy(asc(teamFieldPoints.teamCode), asc(teamFieldPoints.pointNo));

  // Read-time checks. A Body Leader reads only the points of an active Body. A coordinator reads a point while the
  // linked account is usable (active). A suspended account loses access; a revoked assignment does not (Q-10,
  // owner decided 2026-12-05, relaxed).
  const activeBodies = new Map(
    (await db.select({ id: bodies.id, nameTh: bodies.nameTh, status: bodies.status }).from(bodies)).map((b) => [b.id, b])
  );
  const isOwnBody = (bodyId: string | null) =>
    Boolean(bodyId && actor.bodyLeaderBodyIds.has(bodyId) && activeBodies.get(bodyId)?.status === 'active');
  const isAssigned = (userId: string | null, bodyId: string | null) =>
    Boolean(
      userId &&
        userId === actor.user.id &&
        actor.user.status === 'active' &&
        bodyId &&
        activeBodies.get(bodyId)?.status === 'active'
    );
  const rows = admin ? all : all.filter((r) => isOwnBody(r.bodyId) || isAssigned(r.coordinatorUserId, r.bodyId));

  if (!admin && rows.length === 0 && actor.bodyLeaderBodyIds.size === 0) {
    throw new AppError(403, 'SCOPE_FORBIDDEN', 'คุณไม่มีสิทธิ์ดูข้อมูลจุดลงพื้นที่');
  }

  const accountIds = admin ? [...new Set(all.map((r) => r.coordinatorUserId).filter((x): x is string => Boolean(x)))] : [];
  const accounts = new Map(
    accountIds.length > 0
      ? (await db.select().from(users).where(inArray(users.id, accountIds))).map((u) => [u.id, u])
      : []
  );
  // Eligibility (admin only): the coordinator account is usable (active, has a login method). No assignment in the
  // Body is required (Q-10, owner decided 2026-12-05, relaxed).
  const eligibility = new Map<string, boolean>();
  for (const id of accountIds) {
    const acc = accounts.get(id);
    eligibility.set(id, acc ? await isUsableAccount(db, acc) : false);
  }

  const hideNames = isMissionLeader(actor);
  return rows.map((r) => {
    const account = r.coordinatorUserId ? accounts.get(r.coordinatorUserId) : undefined;
    const includeRawPhone = admin || isAssigned(r.coordinatorUserId, r.bodyId);
    return {
      id: r.id,
      teamCode: r.teamCode,
      pointNo: r.pointNo,
      pointName: r.pointName,
      coordinatorName: r.coordinatorName ? (hideNames ? HIDDEN_BY_ROLE : r.coordinatorName) : null,
      phone: includeRawPhone ? r.phoneRaw ?? null : maskPhoneNumber(r.phoneRaw),
      phoneMasked: !includeRawPhone && Boolean(r.phoneRaw),
      latitude: r.latitude,
      longitude: r.longitude,
      mapsUrl: r.mapsUrl ?? null,
      sourceSheet: r.sourceSheet,
      bodyId: admin ? r.bodyId ?? null : null,
      coordinatorUserId: admin ? r.coordinatorUserId ?? null : null,
      bodyName: admin && r.bodyId ? activeBodies.get(r.bodyId)?.nameTh ?? null : null,
      coordinatorAccountName: admin ? account?.displayName ?? null : null,
      coordinatorAccountStatus: admin ? account?.status ?? null : null,
      coordinatorEligible: admin && r.coordinatorUserId ? Boolean(account && eligibility.get(account.id)) : null,
    };
  });
}

/**
 * Admin Assignment Workflow (Q-8). An admin links one point to one Body and, if known, to one coordinator account.
 * Pass `null` to clear a link. The function checks that the Body is active and the user is active.
 * It writes a security audit record with ids only (no names, no phone numbers).
 */
export async function assignTeamFieldPoint(
  db: FaithMapDb,
  actor: ActorContext,
  input: { pointId: string; bodyId: string | null; coordinatorUserId: string | null }
): Promise<{ pointId: string; bodyId: string | null; coordinatorUserId: string | null }> {
  if (!isAdmin(actor)) {
    throw new AppError(403, 'ADMIN_REQUIRED', 'เฉพาะผู้ดูแลระบบเท่านั้นที่กำหนดบอดี้และผู้ประสานงานของจุดลงพื้นที่ได้');
  }
  const [point] = await db.select().from(teamFieldPoints).where(eq(teamFieldPoints.id, input.pointId));
  if (!point) throw new AppError(404, 'POINT_NOT_FOUND', 'ไม่พบจุดลงพื้นที่');

  if (input.bodyId) {
    const [body] = await db.select().from(bodies).where(eq(bodies.id, input.bodyId));
    if (!body || body.status !== 'active') {
      throw new AppError(400, 'BODY_INVALID', 'ไม่พบบอดี้ที่ใช้งานอยู่');
    }
  }
  if (input.coordinatorUserId) {
    // A coordinator link needs a Body, because the point must be mapped to a Body before anyone but an admin
    // can read it (mapping gate). Q-10 (owner decided 2026-12-05): any usable account may be linked — no
    // assignment in the Body is required.
    if (!input.bodyId) {
      throw new AppError(400, 'COORDINATOR_NEEDS_BODY', 'ต้องเลือกบอดี้ก่อนกำหนดผู้ประสานงาน');
    }
    const [user] = await db.select().from(users).where(eq(users.id, input.coordinatorUserId));
    if (!user || !(await isUsableAccount(db, user))) {
      throw new AppError(400, 'COORDINATOR_INVALID', 'ไม่พบบัญชีผู้ประสานงานที่ใช้งานอยู่');
    }
  }

  const now = new Date();
  await db
    .update(teamFieldPoints)
    .set({
      bodyId: input.bodyId,
      coordinatorUserId: input.coordinatorUserId,
      assignedByUserId: actor.user.id,
      assignedAt: now,
      updatedAt: now,
    })
    .where(eq(teamFieldPoints.id, input.pointId));

  await recordSecurityAudit(db, {
    actorUserId: actor.user.id,
    action: 'TEAM_FIELD_POINT_ASSIGNED',
    targetType: 'team_field_point',
    targetId: input.pointId,
    metadata: {
      previousBodyId: point.bodyId ?? null,
      bodyId: input.bodyId,
      previousCoordinatorUserId: point.coordinatorUserId ?? null,
      coordinatorUserId: input.coordinatorUserId,
    },
  });
  return { pointId: input.pointId, bodyId: input.bodyId, coordinatorUserId: input.coordinatorUserId };
}

export async function syncTeamGFieldPoints(
  db: FaithMapDb,
  actor: ActorContext
): Promise<{ syncedCount: number }> {
  if (!isAdmin(actor)) {
    throw new AppError(
      403,
      'ADMIN_REQUIRED',
      'เฉพาะผู้ดูแลระบบเท่านั้นที่สามารถซิงค์พิกัดจุดลงพื้นที่ทีม G ได้'
    );
  }

  const now = new Date();
  for (const pt of KALASIN_TEAM_G_POINTS) {
    await db
      .insert(teamFieldPoints)
      .values({
        teamCode: pt.team,
        pointNo: pt.no,
        pointName: pt.name,
        coordinatorName: pt.coordinator,
        phoneRaw: pt.phone,
        latitude: pt.latitude,
        longitude: pt.longitude,
        mapsUrl: pt.mapsUrl,
        sourceSheet: 'kalasin-field-points',
        updatedAt: now,
      })
      .onConflictDoUpdate({
        target: [teamFieldPoints.teamCode, teamFieldPoints.pointNo],
        set: {
          pointName: pt.name,
          coordinatorName: pt.coordinator,
          phoneRaw: pt.phone,
          latitude: pt.latitude,
          longitude: pt.longitude,
          mapsUrl: pt.mapsUrl,
          updatedAt: now,
        },
      });
  }

  await recordSecurityAudit(db, {
    actorUserId: actor.user.id,
    action: 'TEAM_FIELD_POINTS_SYNCED',
    targetType: 'team_field_points',
    metadata: {
      teamCode: 'G',
      syncedCount: KALASIN_TEAM_G_POINTS.length,
    },
  });

  return { syncedCount: KALASIN_TEAM_G_POINTS.length };
}
