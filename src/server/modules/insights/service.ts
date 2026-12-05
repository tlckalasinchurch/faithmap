import ExcelJS from 'exceljs';
import { and, desc, eq, inArray, lte } from 'drizzle-orm';
import type { FaithMapDb } from '@/server/db/client';
import {
  attendanceRecords,
  bodies,
  followUpItems,
  houseMissionGroups,
  meetingBriefs,
  members,
  periodGroupSnapshots,
  reportingPeriods,
  visitors,
  weeklyReports,
} from '@/server/db/schema';
import { AppError, isUniqueViolation } from '../errors';
import { recordSecurityAudit } from '../audit/service';
import {
  canAccessGroup,
  canViewUnmaskedGroupPii,
  isAdmin,
  isBodyLeaderForBody,
  isGlobalMetricsReader,
  maskDisplayPiiName,
  maskPhoneNumber,
} from '../authz/policy';
import { deliverQueuedLineDispatches, dispatchNotification } from '../notifications/service';
import type { ActorContext } from '../identity/service';
import { ensureActiveReportingPeriod } from '../reporting/service';
import { getBangkokParts, isBriefDue } from '../time/bangkok';
import { thaiLabel } from '@/lib/thai-labels';
import {
  BRIEF_SCHEMA_VERSION,
  actionDecisionLines,
  buildMeetingBriefView,
  openFollowUpCountLine,
  prayerCountLine,
  resolveBriefScope,
  type BriefBodySlice,
} from './brief-view';

export interface CanonicalMetrics {
  activeBodies: number;
  activeGroups: number;
  expectedReports: number;
  submittedReports: number;
  missingReports: number;
  heldMeetings: number;
  confirmedNotHeld: number;
  lateReports: number;
  blockedReports: number;
  periodAttendance: number;
  newVisitors: number;
  returningVisitors: number;
  openFollowUps: number;
}

export async function getDashboardOverview(
  db: FaithMapDb,
  actor: ActorContext,
  requestedPeriodId?: string,
  filterBodyId?: string,
  now: Date = new Date()
) {
  await ensureActiveReportingPeriod(db);

  const periods = await db
    .select()
    .from(reportingPeriods)
    .orderBy(desc(reportingPeriods.startDate));
  const selectedPeriod =
    (requestedPeriodId && periods.find((p) => p.id === requestedPeriodId)) ||
    periods.find((p) => p.status === 'open') ||
    periods[0];

  if (!selectedPeriod) {
    throw new AppError(404, 'PERIOD_NOT_FOUND', 'ไม่พบรอบรายงานในระบบ');
  }

  const allBodies = await db.select().from(bodies);
  const allGroups = await db.select().from(houseMissionGroups);
  const snapshots = await db
    .select()
    .from(periodGroupSnapshots)
    .where(eq(periodGroupSnapshots.periodId, selectedPeriod.id));
  const reports = await db
    .select()
    .from(weeklyReports)
    .where(eq(weeklyReports.periodId, selectedPeriod.id));
  const allFollowUps = await db.select().from(followUpItems);

  const visibleBodies = allBodies.filter((b) => {
    if (filterBodyId && b.id !== filterBodyId) return false;
    if (isGlobalMetricsReader(actor)) return true;
    if (isBodyLeaderForBody(actor, b.id)) return true;
    return allGroups.some((g) => g.bodyId === b.id && actor.assignedGroupIds.has(g.id));
  });
  const visibleBodyIds = new Set(visibleBodies.map((b) => b.id));

  const visibleGroups = allGroups.filter(
    (g) =>
      (g.bodyId ? visibleBodyIds.has(g.bodyId) : !filterBodyId) &&
      canAccessGroup(actor, g.id, g.bodyId)
  );
  const visibleGroupIds = new Set(visibleGroups.map((g) => g.id));

  const scopedSnapshots = snapshots.filter(
    (s) =>
      (s.bodyId ? visibleBodyIds.has(s.bodyId) : !filterBodyId) &&
      canAccessGroup(actor, s.groupId, s.bodyId)
  );
  const scopedReports = reports.filter(
    (r) =>
      (r.bodyId ? visibleBodyIds.has(r.bodyId) : !filterBodyId) &&
      canAccessGroup(actor, r.groupId, r.bodyId)
  );
  const nonDraftReports = scopedReports.filter((r) => r.status !== 'draft');
  const openScopedFollowUps = allFollowUps.filter(
    (f) => visibleGroupIds.has(f.groupId) && (f.status === 'open' || f.status === 'in_progress')
  );

  const expectedCount =
    scopedSnapshots.length > 0
      ? scopedSnapshots.filter((s) => s.expectedReport).length
      : visibleGroups.filter((g) => g.status === 'active').length;

  const submittedCount = nonDraftReports.length;
  const metrics: CanonicalMetrics = {
    activeBodies: visibleBodies.filter((b) => b.status === 'active').length,
    activeGroups: visibleGroups.filter((g) => g.status === 'active').length,
    expectedReports: expectedCount,
    submittedReports: submittedCount,
    missingReports: Math.max(0, expectedCount - submittedCount),
    heldMeetings: nonDraftReports.filter((r) => r.meetingHeld === true).length,
    confirmedNotHeld: nonDraftReports.filter((r) => r.meetingHeld === false).length,
    lateReports: nonDraftReports.filter((r) => r.isLate).length,
    blockedReports: nonDraftReports.filter((r) => r.isBlocked && r.status !== 'approved').length,
    periodAttendance: nonDraftReports
      .filter((r) => r.meetingHeld === true)
      .reduce((sum, r) => sum + r.totalAttendees, 0),
    newVisitors: nonDraftReports
      .filter((r) => r.meetingHeld === true)
      .reduce((sum, r) => sum + r.newVisitorsCount, 0),
    returningVisitors: nonDraftReports
      .filter((r) => r.meetingHeld === true)
      .reduce((sum, r) => sum + r.returningVisitorsCount, 0),
    openFollowUps: openScopedFollowUps.length,
  };

  const bodyBreakdown = visibleBodies.map((b) => {
    const bSnaps = scopedSnapshots.filter((s) => s.bodyId === b.id && s.expectedReport);
    const bReports = nonDraftReports.filter((r) => r.bodyId === b.id);
    return {
      bodyId: b.id,
      bodyCode: b.code,
      bodyName: b.nameTh,
      expectedReports: bSnaps.length,
      submittedReports: bReports.length,
      approvedReports: bReports.filter((r) => r.status === 'approved').length,
      blockedReports: bReports.filter((r) => r.isBlocked).length,
      attendance: bReports
        .filter((r) => r.meetingHeld === true)
        .reduce((sum, r) => sum + r.totalAttendees, 0),
    };
  });

  return {
    selectedPeriod,
    briefDue: isBriefDue(now, selectedPeriod.briefScheduledAt),
    periods,
    metrics,
    bodyBreakdown,
  };
}

/** Only admins may create the brief by hand. Other leaders can read it. */
export function canTriggerBrief(actor: ActorContext): boolean {
  return isAdmin(actor);
}

export async function generateMeetingBriefForPeriod(
  db: FaithMapDb,
  periodId: string,
  options: { actorUserId?: string | null; isCronJob: boolean; now?: Date }
) {
  const [existing] = await db
    .select()
    .from(meetingBriefs)
    .where(eq(meetingBriefs.periodId, periodId));
  if (existing && existing.isImmutable) {
    return existing;
  }

  const [period] = await db
    .select()
    .from(reportingPeriods)
    .where(eq(reportingPeriods.id, periodId));
  if (!period) throw new AppError(404, 'PERIOD_NOT_FOUND', 'ไม่พบรอบรายงาน');

  // DEC-01: the brief is made at the scheduled time (Sunday 20:30 ICT). It is immutable,
  // so an early brief would replace the official one with an incomplete one.
  const asOf = options.now ?? new Date();
  if (!isBriefDue(asOf, period.briefScheduledAt)) {
    throw new AppError(
      409,
      'BRIEF_TOO_EARLY',
      'ยังไม่ถึงเวลาสร้างสรุปประชุม (วันอาทิตย์ 20:30 น.) ระบบจะสร้างให้อัตโนมัติเมื่อถึงเวลา'
    );
  }

  const allBodies = await db.select().from(bodies);
  const bodyMap = new Map(allBodies.map((b) => [b.id, b]));
  const snapshots = await db
    .select()
    .from(periodGroupSnapshots)
    .where(eq(periodGroupSnapshots.periodId, periodId));
  const reports = await db
    .select()
    .from(weeklyReports)
    .where(eq(weeklyReports.periodId, periodId));
  const openFollowUps = await db
    .select()
    .from(followUpItems)
    .where(inArray(followUpItems.status, ['open', 'in_progress']));

  const reportByGroup = new Map(reports.map((r) => [r.groupId, r]));
  const nonDraftReports = reports.filter((r) => r.status !== 'draft');
  const expectedSnapshots = snapshots.filter((s) => s.expectedReport);

  const missingGroups = expectedSnapshots
    .filter((s) => {
      const r = reportByGroup.get(s.groupId);
      return !r || r.status === 'draft';
    })
    .map((s) => `${s.groupNameSnapshot} (${s.bodyNameSnapshot})`);

  const lateGroups = nonDraftReports
    .filter((r) => r.isLate)
    .map((r) => {
      const snap = snapshots.find((s) => s.groupId === r.groupId);
      return snap?.groupNameSnapshot ?? r.groupId;
    });

  const blockedItems = nonDraftReports
    .filter((r) => r.isBlocked)
    .map((r) => {
      const snap = snapshots.find((s) => s.groupId === r.groupId);
      return `${snap?.groupNameSnapshot ?? r.groupId}: ${thaiLabel(r.blockedReason ?? '')}`;
    });

  // DEC-06 (owner decision Q-2): the immutable brief never copies raw prayer text. Free text can name a person,
  // and nobody can remove it from a brief later. The brief keeps only the number of groups that sent a request.
  const groupsWithPrayerRequests = nonDraftReports.filter((r) => Boolean(r.prayerRequests?.trim())).length;

  // Q-9: the brief also stores one slice per Body. A Body Leader reads only the slice of the own Body.
  // A slice holds numbers and group names only. It never holds free text.
  const bodyOfGroup = new Map(snapshots.map((x) => [x.groupId, x.bodyId]));
  const groupName = (groupId: string) => snapshots.find((x) => x.groupId === groupId)?.groupNameSnapshot ?? groupId;
  // Groups without a Body get their own slice, so the organization totals stay complete. No Body Leader owns it.
  const UNASSIGNED = 'unassigned';
  const sliceBodies: Array<{ id: string; nameTh: string }> = [
    ...allBodies.map((b) => ({ id: b.id, nameTh: b.nameTh })),
    ...(expectedSnapshots.some((x) => !x.bodyId) || nonDraftReports.some((r) => !r.bodyId)
      ? [{ id: UNASSIGNED, nameTh: 'รอจัดสรรบอดี้' }]
      : []),
  ];
  const keyOf = (id: string) => (id === UNASSIGNED ? null : id);
  const bodySlices: BriefBodySlice[] = sliceBodies.map((b) => {
    const bSnaps = expectedSnapshots.filter((x) => (x.bodyId ?? null) === keyOf(b.id));
    const bReports = nonDraftReports.filter((r) => (r.bodyId ?? null) === keyOf(b.id));
    const held = bReports.filter((r) => r.meetingHeld === true);
    return {
      bodyId: b.id,
      bodyName: b.nameTh,
      activeGroups: bSnaps.length,
      submittedReports: bReports.length,
      approvedReports: bReports.filter((r) => r.status === 'approved').length,
      missingReports: bSnaps.filter((x) => {
        const r = reportByGroup.get(x.groupId);
        return !r || r.status === 'draft';
      }).length,
      heldMeetings: held.length,
      confirmedNotHeld: bReports.filter((r) => r.meetingHeld === false).length,
      lateReports: bReports.filter((r) => r.isLate).length,
      blockedReports: bReports.filter((r) => r.isBlocked).length,
      periodAttendance: held.reduce((a, r) => a + r.totalAttendees, 0),
      newVisitors: held.reduce((a, r) => a + r.newVisitorsCount, 0),
      returningVisitors: held.reduce((a, r) => a + r.returningVisitorsCount, 0),
      openFollowUps: openFollowUps.filter((f) => (bodyOfGroup.get(f.groupId) ?? null) === keyOf(b.id)).length,
      groupsWithPrayerRequests: bReports.filter((r) => Boolean(r.prayerRequests?.trim())).length,
      missingGroupNames: bSnaps
        .filter((x) => {
          const r = reportByGroup.get(x.groupId);
          return !r || r.status === 'draft';
        })
        .map((x) => x.groupNameSnapshot),
      lateGroupNames: bReports.filter((r) => r.isLate).map((r) => groupName(r.groupId)),
      blockedGroupNotes: bReports
        .filter((r) => r.isBlocked)
        .map((r) => `${groupName(r.groupId)}: ${r.blockedReason ?? 'ติดขัด'}`),
    };
  });

  const metrics: CanonicalMetrics = {
    activeBodies: allBodies.filter((b) => b.status === 'active').length,
    activeGroups: expectedSnapshots.length,
    expectedReports: expectedSnapshots.length,
    submittedReports: nonDraftReports.length,
    missingReports: Math.max(0, expectedSnapshots.length - nonDraftReports.length),
    heldMeetings: nonDraftReports.filter((r) => r.meetingHeld === true).length,
    confirmedNotHeld: nonDraftReports.filter((r) => r.meetingHeld === false).length,
    lateReports: lateGroups.length,
    blockedReports: blockedItems.length,
    periodAttendance: nonDraftReports
      .filter((r) => r.meetingHeld === true)
      .reduce((sum, r) => sum + r.totalAttendees, 0),
    newVisitors: nonDraftReports
      .filter((r) => r.meetingHeld === true)
      .reduce((sum, r) => sum + r.newVisitorsCount, 0),
    returningVisitors: nonDraftReports
      .filter((r) => r.meetingHeld === true)
      .reduce((sum, r) => sum + r.returningVisitorsCount, 0),
    openFollowUps: openFollowUps.length,
  };

  const sections = {
    section1Overview: `สรุปประชุมผู้บริหาร FaithMap สัปดาห์ ${period.periodKey} (${period.startDate} – ${period.endDate})`,
    section2SubmissionHealth: {
      expected: metrics.expectedReports,
      submitted: metrics.submittedReports,
      approved: nonDraftReports.filter((r) => r.status === 'approved').length,
      missing: metrics.missingReports,
    },
    section3AttendanceTrend: {
      periodAttendance: metrics.periodAttendance,
      newVisitors: metrics.newVisitors,
      returningVisitors: metrics.returningVisitors,
    },
    section4BodyBreakdown: allBodies.map((b) => {
      const bSnaps = expectedSnapshots.filter((s) => s.bodyId === b.id);
      const bReports = nonDraftReports.filter((r) => r.bodyId === b.id);
      return {
        bodyName: b.nameTh,
        activeGroups: bSnaps.length,
        submitted: bReports.length,
        approved: bReports.filter((r) => r.status === 'approved').length,
        attendance: bReports
          .filter((r) => r.meetingHeld === true)
          .reduce((sum, r) => sum + r.totalAttendees, 0),
      };
    }),
    section5LateAndMissingGroups: [...missingGroups, ...lateGroups.map((g) => `${g} (ส่งล่าช้า)`)],
    section6BlockedAndEscalations: blockedItems,
    section7NewVisitorsSummary: {
      totalNewVisitors: metrics.newVisitors,
      returningVisitors: metrics.returningVisitors,
    },
    section8OpenFollowUps: openFollowUpCountLine(metrics.openFollowUps),
    section8OpenFollowUpsCount: metrics.openFollowUps,
    section9GroupsWithPrayerRequests: groupsWithPrayerRequests,
    section9PrayerAndCareThemes: prayerCountLine(groupsWithPrayerRequests),
    section10ActionDecisions: actionDecisionLines(blockedItems.length, missingGroups.length),
    briefSchemaVersion: BRIEF_SCHEMA_VERSION,
    bodySlices,
  };

  try {
    return await db.transaction(async (tx) => {
    const tdb = tx as unknown as FaithMapDb;
    const [brief] = await tdb
      .insert(meetingBriefs)
      .values({
        periodId,
        generatedByJob: options.isCronJob,
        generatedByUserId: options.actorUserId ?? null,
        isImmutable: true,
        sectionsJson: sections,
        metricsJson: metrics as unknown as Record<string, unknown>,
      })
      .returning();

    await tdb
      .update(reportingPeriods)
      .set({ status: 'brief_published', updatedAt: new Date() })
      .where(eq(reportingPeriods.id, periodId));

    void bodyMap;
    return brief!;
    });
  } catch (err) {
    // Two requests at once: the second one gets the brief that the first one made.
    if (isUniqueViolation(err)) {
      const [raced] = await db.select().from(meetingBriefs).where(eq(meetingBriefs.periodId, periodId));
      if (raced) return raced;
    }
    throw err;
  }
}

export async function listMeetingBriefs(db: FaithMapDb, actor: ActorContext) {
  if (!resolveBriefScope(actor)) {
    throw new AppError(403, 'FORBIDDEN', 'เฉพาะผู้นำบอดี้ ศิษยาภิบาล หรือผู้ดูแลระบบที่เข้าดูสรุปประชุมได้');
  }
  const rows = await db
    .select()
    .from(meetingBriefs)
    .orderBy(desc(meetingBriefs.generatedAt));
  const periods = await db.select().from(reportingPeriods);
  const periodMap = new Map(periods.map((p) => [p.id, p]));
  // Q-9: every response is built for the caller's role and scope. The stored row stays as it is.
  return rows.map((b) => ({
    ...buildMeetingBriefView(b, actor),
    periodKey: periodMap.get(b.periodId)?.periodKey ?? '',
    startDate: periodMap.get(b.periodId)?.startDate ?? '',
    endDate: periodMap.get(b.periodId)?.endDate ?? '',
  }));
}

/**
 * Escapes one CSV cell. A cell that a spreadsheet could read as a formula gets a leading apostrophe,
 * so names typed by users cannot run as formulas (OWASP CSV injection).
 * A phone number or a plain number that starts with + or - stays as it is.
 */
export function csvEscape(val: unknown): string {
  let s = val === null || val === undefined ? '' : String(val);
  const startsLikeFormula = /^[=@\t\r]/.test(s) || (/^[+-]/.test(s) && !/^[+-]\d[\d\s().-]*$/.test(s));
  if (startsLikeFormula) s = `'${s}`;
  if (s.includes(',') || s.includes('"') || s.includes('\n') || s.includes('\r')) {
    return `"${s.replaceAll('"', '""')}"`;
  }
  return s;
}

export type ExportDataset = 'reports' | 'visitors' | 'attendance' | 'brief';
export type ExportFormat = 'csv' | 'xlsx' | 'pdf';

/**
 * One scoped export dataset: the same rows, scope and audit for CSV, XLSX and PDF-printable
 * (DEC-25, Q-14). Draft reports are excluded and PII is masked exactly as in the CSV export,
 * whichever format the caller renders.
 */
interface ScopedExportData {
  dataset: ExportDataset;
  headers: string[];
  rows: unknown[][];
  filenameBase: string;
  targetType: string;
  targetId: string | null;
  metadata: Record<string, unknown>;
}

async function buildScopedExportData(
  db: FaithMapDb,
  actor: ActorContext,
  dataset: ExportDataset,
  periodId?: string
): Promise<ScopedExportData> {
  const allGroups = await db.select().from(houseMissionGroups);
  const groupMap = new Map(allGroups.map((g) => [g.id, g]));
  const allBodies = await db.select().from(bodies);
  const bodyMap = new Map(allBodies.map((b) => [b.id, b]));

  if (dataset === 'reports') {
    let targetPeriodId = periodId;
    if (!targetPeriodId) {
      const [p] = await db
        .select()
        .from(reportingPeriods)
        .where(eq(reportingPeriods.status, 'open'))
        .limit(1);
      targetPeriodId = p?.id;
    }
    const rows = targetPeriodId
      ? await db.select().from(weeklyReports).where(eq(weeklyReports.periodId, targetPeriodId))
      : [];

    // Exclude draft reports completely from reports export (FR-07.5)
    const scoped = rows.filter(
      (r) => r.status !== 'draft' && canAccessGroup(actor, r.groupId, r.bodyId)
    );

    return {
      dataset,
      headers: [
        'GroupCode',
        'GroupName',
        'BodyName',
        'Status',
        'MeetingHeld',
        'TotalAttendees',
        'MemberAttendees',
        'NewVisitors',
        'ReturningVisitors',
        'Late',
        'Blocked',
        'BlockedReason',
      ],
      rows: scoped.map((r) => {
        const grp = groupMap.get(r.groupId);
        const body = r.bodyId ? bodyMap.get(r.bodyId) : undefined;
        return [
          grp?.groupCode ?? '',
          grp?.nameTh ?? '',
          body?.nameTh ?? 'รอจัดสรรบอดี้',
          r.status,
          r.meetingHeld,
          r.totalAttendees,
          r.memberAttendees,
          r.newVisitorsCount,
          r.returningVisitorsCount,
          r.isLate,
          r.isBlocked,
          r.blockedReason ?? '',
        ];
      }),
      filenameBase: `faithmap-reports-${new Date().toISOString().slice(0, 10)}`,
      targetType: 'weekly_report',
      targetId: targetPeriodId ?? null,
      metadata: { rowCount: scoped.length },
    };
  }

  if (dataset === 'attendance') {
    let targetPeriodId = periodId;
    if (!targetPeriodId) {
      const [p] = await db
        .select()
        .from(reportingPeriods)
        .where(eq(reportingPeriods.status, 'open'))
        .limit(1);
      targetPeriodId = p?.id;
    }
    const reports = targetPeriodId
      ? await db.select().from(weeklyReports).where(eq(weeklyReports.periodId, targetPeriodId))
      : await db.select().from(weeklyReports);

    const scopedReports = reports.filter(
      (r) => r.status !== 'draft' && canAccessGroup(actor, r.groupId, r.bodyId)
    );
    const reportIds = scopedReports.map((r) => r.id);
    const reportMap = new Map(scopedReports.map((r) => [r.id, r]));

    const allMembers = await db.select().from(members);
    const memberMap = new Map(allMembers.map((m) => [m.id, m]));

    const records =
      reportIds.length > 0
        ? await db
            .select()
            .from(attendanceRecords)
            .where(inArray(attendanceRecords.weeklyReportId, reportIds))
        : [];

    return {
      dataset,
      headers: [
        'GroupCode',
        'GroupName',
        'MemberCode',
        'MemberName',
        'AttendanceStatus',
        'Notes',
        'RecordedAt',
      ],
      rows: records.map((att) => {
        const rep = reportMap.get(att.weeklyReportId);
        const grp = rep ? groupMap.get(rep.groupId) : undefined;
        const mem = memberMap.get(att.memberId);
        const unmasked = canViewUnmaskedGroupPii(actor, grp?.id, grp?.bodyId);
        return [
          grp?.groupCode ?? '',
          grp?.nameTh ?? '',
          mem?.memberCode ?? '',
          mem ? maskDisplayPiiName(mem.fullName, mem.displayName, unmasked) : '',
          att.attendanceStatus,
          unmasked ? att.notes ?? '' : '',
          att.createdAt.toISOString(),
        ];
      }),
      filenameBase: `faithmap-attendance-${new Date().toISOString().slice(0, 10)}`,
      targetType: 'attendance_record',
      targetId: targetPeriodId ?? null,
      metadata: { rowCount: records.length },
    };
  }

  if (dataset === 'brief') {
    let targetBrief = periodId
      ? (await db.select().from(meetingBriefs).where(eq(meetingBriefs.periodId, periodId)).limit(1))[0]
      : (await db.select().from(meetingBriefs).orderBy(desc(meetingBriefs.generatedAt)).limit(1))[0];

    if (!targetBrief) {
      throw new AppError(404, 'BRIEF_NOT_FOUND', 'ไม่พบรายงานสรุปการประชุม (Meeting Brief) สำหรับรอบที่ระบุ');
    }

    const scope = resolveBriefScope(actor);
    const view = buildMeetingBriefView(targetBrief, actor);
    const m = (view.metricsJson ?? {}) as Record<string, unknown>;

    return {
      dataset,
      headers: ['Section', 'Item', 'Value'],
      rows: [
        ['Metadata', 'BriefId', view.id],
        ['Metadata', 'GeneratedAt', view.generatedAt instanceof Date ? view.generatedAt.toISOString() : String(view.generatedAt)],
        ['Metadata', 'Scope', view.viewScope],
        ['Section1', 'ActiveBodies', m.activeBodies ?? ''],
        ['Section2', 'ActiveGroups', m.activeGroups ?? ''],
        ['Section3', 'ExpectedReports', m.expectedReports ?? ''],
        ['Section4', 'SubmittedReports', m.submittedReports ?? ''],
        ['Section4', 'ApprovedReports', m.approvedReports ?? ''],
        ['Section4', 'MissingReports', m.missingReports ?? ''],
        ['Section5', 'HeldMeetings', m.heldMeetings ?? ''],
        ['Section5', 'ConfirmedNotHeld', m.confirmedNotHeld ?? ''],
        ['Section6', 'LateReports', m.lateReports ?? ''],
        ['Section7', 'BlockedReports', m.blockedReports ?? ''],
        ['Section8', 'PeriodAttendance', m.periodAttendance ?? ''],
        ['Section8', 'NewVisitors', m.newVisitors ?? ''],
        ['Section8', 'ReturningVisitors', m.returningVisitors ?? ''],
        ['Section8', 'OpenFollowUps', m.openFollowUps ?? ''],
      ],
      filenameBase: `faithmap-brief-${new Date().toISOString().slice(0, 10)}`,
      targetType: 'meeting_brief',
      targetId: targetBrief.id,
      metadata: { scope },
    };
  }

  const allVisitors = await db.select().from(visitors);
  const scopedVisitors = allVisitors.filter((v) => {
    const grp = v.firstOriginGroupId ? groupMap.get(v.firstOriginGroupId) : undefined;
    return grp ? canAccessGroup(actor, grp.id, grp.bodyId) : isGlobalMetricsReader(actor);
  });

  return {
    dataset,
    headers: ['OriginGroup', 'Name', 'Phone', 'ConsentForContact', 'VisitCount'],
    rows: scopedVisitors.map((v) => {
      const grp = v.firstOriginGroupId ? groupMap.get(v.firstOriginGroupId) : undefined;
      const unmasked = canViewUnmaskedGroupPii(actor, grp?.id, grp?.bodyId);
      return [
        grp?.nameTh ?? '-',
        maskDisplayPiiName(v.fullName, v.nickname || 'ผู้เยี่ยม', unmasked, 'ผู้เยี่ยม'),
        unmasked ? v.phoneE164 ?? '' : maskPhoneNumber(v.phoneE164) ?? '',
        v.consentForContact,
        v.visitCount,
      ];
    }),
    filenameBase: `faithmap-visitors-${new Date().toISOString().slice(0, 10)}`,
    targetType: 'visitor',
    targetId: null,
    metadata: { rowCount: scopedVisitors.length, piiMaskedApplied: isGlobalMetricsReader(actor) },
  };
}

/** One audit record per export, whatever the format. The action names the format (`csv_export_*`). */
async function auditExport(db: FaithMapDb, actor: ActorContext, format: ExportFormat, data: ScopedExportData) {
  await recordSecurityAudit(db, {
    actorUserId: actor.user.id,
    action: `${format}_export_${data.dataset}`,
    targetType: data.targetType,
    targetId: data.targetId,
    metadata: data.metadata,
  });
}

export async function exportScopedCsvData(
  db: FaithMapDb,
  actor: ActorContext,
  dataset: ExportDataset,
  periodId?: string
): Promise<{ filename: string; csv: string }> {
  const data = await buildScopedExportData(db, actor, dataset, periodId);
  await auditExport(db, actor, 'csv', data);
  const header = data.headers.join(',');
  const lines = data.rows.map((row) => row.map(csvEscape).join(','));
  return {
    filename: `${data.filenameBase}.csv`,
    csv: `\uFEFF${[header, ...lines].join('\r\n')}`,
  };
}

/** DEC-25 (Q-14, owner decided 2026-12-05): the same scoped rows as CSV, as an XLSX workbook. */
export async function exportScopedXlsxData(
  db: FaithMapDb,
  actor: ActorContext,
  dataset: ExportDataset,
  periodId?: string
): Promise<{ filename: string; xlsx: Buffer }> {
  const data = await buildScopedExportData(db, actor, dataset, periodId);
  await auditExport(db, actor, 'xlsx', data);
  const workbook = new ExcelJS.Workbook();
  const sheet = workbook.addWorksheet('Export');
  sheet.addRow(data.headers);
  for (const row of data.rows) {
    sheet.addRow(row.map((v) => (v === null || v === undefined ? '' : v)));
  }
  const buffer = await workbook.xlsx.writeBuffer();
  return { filename: `${data.filenameBase}.xlsx`, xlsx: Buffer.from(buffer) };
}

/**
 * DEC-25 (Q-14, owner decided 2026-12-05). PDF format (owner default, NOT confirmed):
 * a printable HTML document with print CSS — open it and print it, or choose Save as PDF in the
 * print dialog. A real PDF file (for example pdfkit) can replace this during review.
 */
export async function exportScopedPrintableHtmlData(
  db: FaithMapDb,
  actor: ActorContext,
  dataset: ExportDataset,
  periodId?: string
): Promise<{ filename: string; html: string }> {
  const data = await buildScopedExportData(db, actor, dataset, periodId);
  await auditExport(db, actor, 'pdf', data);
  return { filename: `${data.filenameBase}.html`, html: renderPrintableHtml(data) };
}

function renderPrintableHtml(data: ScopedExportData): string {
  const esc = (v: unknown): string =>
    String(v ?? '')
      .replaceAll('&', '&amp;')
      .replaceAll('<', '&lt;')
      .replaceAll('>', '&gt;')
      .replaceAll('"', '&quot;');
  const head = data.headers.map((h) => `<th>${esc(h)}</th>`).join('');
  const body = data.rows
    .map((row) => `<tr>${row.map((cell) => `<td>${esc(cell)}</td>`).join('')}</tr>`)
    .join('\n');
  return `<!doctype html>
<html lang="th">
<head>
<meta charset="utf-8">
<title>${esc(data.filenameBase)}</title>
<style>
  body { font-family: sans-serif; color: #111; margin: 24px; }
  h1 { font-size: 20px; margin: 0 0 4px; }
  p { font-size: 13px; color: #555; margin: 0 0 16px; }
  table { border-collapse: collapse; width: 100%; font-size: 13px; }
  th, td { border: 1px solid #999; padding: 6px 8px; text-align: left; }
  th { background: #eee; }
  @media print { body { margin: 0; } }
</style>
</head>
<body>
<h1>${esc(data.filenameBase)}</h1>
<p>FaithMap export — open this file and print it, or choose Save as PDF in the print dialog.</p>
<table>
<thead><tr>${head}</tr></thead>
<tbody>
${body}
</tbody>
</table>
</body>
</html>`;
}

/**
 * PRD section 2.2 step 1 and FR-11.2: Saturday and Sunday reminder before the deadline.
 * It runs only on Saturday and Sunday (Asia/Bangkok), only while the period is open and before the deadline,
 * and only for expected groups that have no submitted report. One in-app notification per group and per day
 * (the dedupe key). A scheduler must call it (open decision B-2); the job route is `send_reminders`.
 */
export async function executeReminderJob(db: FaithMapDb, now: Date = new Date()) {
  const parts = getBangkokParts(now);
  if (parts.isoWeekday !== 6 && parts.isoWeekday !== 7) return { checkedAt: now.toISOString(), remindersSent: 0, skipped: 'not_weekend' as const };
  const [period] = await db
    .select()
    .from(reportingPeriods)
    .where(and(eq(reportingPeriods.status, 'open')))
    .limit(1);
  if (!period || now.getTime() >= period.deadlineAt.getTime() || parts.isoDate < period.startDate || parts.isoDate > period.endDate) {
    return { checkedAt: now.toISOString(), remindersSent: 0, skipped: 'no_open_period' as const };
  }
  const snapshots = await db.select().from(periodGroupSnapshots).where(eq(periodGroupSnapshots.periodId, period.id));
  const reports = await db.select().from(weeklyReports).where(eq(weeklyReports.periodId, period.id));
  const submitted = new Set(reports.filter((r) => r.status !== 'draft').map((r) => r.groupId));
  let remindersSent = 0;
  for (const snap of snapshots) {
    if (!snap.expectedReport || submitted.has(snap.groupId) || !snap.primaryGroupLeaderUserId) continue;
    await dispatchNotification(db, {
      userId: snap.primaryGroupLeaderUserId,
      category: 'deadline_reminder',
      title: `ใกล้ครบกำหนดส่งรายงาน: ${snap.groupNameSnapshot}`,
      body: 'กรุณาส่งรายงานก่อนวันอาทิตย์ 20:00 น.',
      relatedEntityType: 'reporting_period',
      relatedEntityId: period.id,
      dedupeKey: `reminder:${period.id}:${snap.groupId}:${parts.isoDate}`,
      sendLine: true,
    });
    remindersSent += 1;
  }
  // Outbox: dispatchNotification only queues, so the job sends what it queued.
  await deliverQueuedLineDispatches(db);
  return { checkedAt: now.toISOString(), remindersSent };
}

export async function executeCutoffCheckJob(db: FaithMapDb, now: Date = new Date()) {
  const duePeriods = await db
    .select()
    .from(reportingPeriods)
    .where(and(eq(reportingPeriods.status, 'open'), lte(reportingPeriods.deadlineAt, now)));

  let transitioned = 0;
  let remindersSent = 0;

  for (const period of duePeriods) {
    await db
      .update(reportingPeriods)
      .set({ status: 'cutoff_reached', updatedAt: now })
      .where(eq(reportingPeriods.id, period.id));
    transitioned += 1;

    const snapshots = await db
      .select()
      .from(periodGroupSnapshots)
      .where(eq(periodGroupSnapshots.periodId, period.id));
    const reports = await db
      .select()
      .from(weeklyReports)
      .where(eq(weeklyReports.periodId, period.id));
    const submittedGroupIds = new Set(
      reports.filter((r) => r.status !== 'draft').map((r) => r.groupId)
    );

    for (const snap of snapshots) {
      if (snap.expectedReport && !submittedGroupIds.has(snap.groupId) && snap.primaryGroupLeaderUserId) {
        await dispatchNotification(db, {
          userId: snap.primaryGroupLeaderUserId,
          category: 'cutoff_missing_report',
          title: `เลยกำหนดส่งรายงานสัปดาห์ ${period.periodKey}: ${snap.groupNameSnapshot}`,
          body: 'ครบกำหนดวันอาทิตย์ 20:00 น. แล้ว กรุณาส่งรายงานกลุ่มของคุณโดยเร็ว',
          relatedEntityType: 'reporting_period',
          relatedEntityId: period.id,
          dedupeKey: `cutoff:${period.id}:${snap.groupId}`,
          sendLine: true,
        });
        remindersSent += 1;
      }
    }
  }

  await deliverQueuedLineDispatches(db);
  return { checkedAt: now.toISOString(), transitionedPeriods: transitioned, remindersSent };
}
