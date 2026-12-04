/**
 * Decisions for the web weekly report draft kept on the device. Pure, no network, no storage.
 * Nothing here saves to the server or submits a report (CD-01).
 */
import { ApiClientError } from './api-client';
import type { AttendanceStatusValue, OfflineDraftContentState } from './offline-drafts';

export type AttendanceMark = AttendanceStatusValue;

export interface WebReportForm {
  meetingHeld: boolean;
  notHeldReason: string;
  meetingDate: string;
  totalAttendees: number;
  memberAttendees: number;
  newVisitorsCount: number;
  returningVisitorsCount: number;
  childrenCount: number;
  offeringAmountThb: string;
  summaryNotes: string;
  prayerRequests: string;
  careNeedsNotes: string;
  content?: OfflineDraftContentState;
  attendance: Record<string, AttendanceMark>;
}

const COUNT_KEYS = [
  'totalAttendees',
  'memberAttendees',
  'newVisitorsCount',
  'returningVisitorsCount',
  'childrenCount',
] as const;
const TEXT_KEYS = ['meetingDate', 'offeringAmountThb', 'summaryNotes', 'prayerRequests', 'careNeedsNotes'] as const;

/** The stored shape keeps the same keys as the API payload, so drafts written earlier still load. */
export function toDraftPayload(f: WebReportForm, baseVersion?: number): Record<string, unknown> {
  const { attendance, content, ...fields } = f;
  return {
    ...fields,
    ...(content
      ? {
          teachingTopic: content.teachingTopic,
          scriptureRef: content.scriptureRef,
          activities: {
            prayer: content.actPrayer,
            fellowship: content.actFellowship,
            other: content.actOther,
          },
          locationText: content.locationText,
          atmosphereNotes: content.atmosphereNotes,
          followupNeedsText: content.followupNeedsText,
          nextWeekPlan: content.nextWeekPlan,
          supportNeededText: content.supportNeededText,
        }
      : {}),
    attendance: Object.entries(attendance).map(([memberId, attendanceStatus]) => ({ memberId, attendanceStatus })),
    ...(baseVersion !== undefined ? { expectedVersion: baseVersion } : {}),
  };
}

/** A key that is absent keeps the fallback value; zero and '' are real values. */
export function fromDraftPayload(
  p: Record<string, unknown>,
  fallback: WebReportForm,
  memberIds: readonly string[]
): { form: WebReportForm; baseVersion?: number } {
  const form: WebReportForm = { ...fallback, attendance: {} };
  if (typeof p.meetingHeld === 'boolean') form.meetingHeld = p.meetingHeld;
  if (typeof p.notHeldReason === 'string') form.notHeldReason = p.notHeldReason;
  else if (p.notHeldReason === null) form.notHeldReason = '';
  for (const k of TEXT_KEYS) {
    const v = p[k];
    if (typeof v === 'string') form[k] = v;
  }
  for (const k of COUNT_KEYS) {
    const v = p[k];
    if (typeof v === 'number' && Number.isFinite(v)) form[k] = v;
  }
  const members = new Set(memberIds);
  for (const [id, mark] of Object.entries(fallback.attendance)) if (members.has(id)) form.attendance[id] = mark;
  if (Array.isArray(p.attendance)) {
    for (const row of p.attendance as Array<{ memberId?: unknown; attendanceStatus?: unknown }>) {
      const mark = row?.attendanceStatus;
      if (typeof row?.memberId !== 'string' || !members.has(row.memberId)) continue;
      if (mark === 'present' || mark === 'absent' || mark === 'leave' || mark === 'online') {
        form.attendance[row.memberId] = mark;
      } else if (mark === 'excused') {
        form.attendance[row.memberId] = 'leave';
      }
    }
  }
  if (fallback.content) {
    const acts =
      p.activities && typeof p.activities === 'object'
        ? (p.activities as Record<string, unknown>)
        : {};
    form.content = {
      teachingTopic: typeof p.teachingTopic === 'string' ? p.teachingTopic : fallback.content.teachingTopic,
      scriptureRef: typeof p.scriptureRef === 'string' ? p.scriptureRef : fallback.content.scriptureRef,
      actPrayer: typeof acts.prayer === 'boolean' ? acts.prayer : fallback.content.actPrayer,
      actFellowship: typeof acts.fellowship === 'boolean' ? acts.fellowship : fallback.content.actFellowship,
      actOther: typeof acts.other === 'string' ? acts.other : fallback.content.actOther,
      locationText: typeof p.locationText === 'string' ? p.locationText : fallback.content.locationText,
      atmosphereNotes: typeof p.atmosphereNotes === 'string' ? p.atmosphereNotes : fallback.content.atmosphereNotes,
      followupNeedsText: typeof p.followupNeedsText === 'string' ? p.followupNeedsText : fallback.content.followupNeedsText,
      nextWeekPlan: typeof p.nextWeekPlan === 'string' ? p.nextWeekPlan : fallback.content.nextWeekPlan,
      supportNeededText: typeof p.supportNeededText === 'string' ? p.supportNeededText : fallback.content.supportNeededText,
    };
  }
  return {
    form,
    ...(typeof p.expectedVersion === 'number' ? { baseVersion: p.expectedVersion } : {}),
  };
}

/** The form as the server would store it, as a comparable string. */
function asStored(f: WebReportForm): string {
  const count = (n: number) => (f.meetingHeld ? Math.max(0, n) : 0);
  return JSON.stringify([
    f.meetingHeld,
    f.meetingHeld ? '' : f.notHeldReason.trim(),
    f.meetingDate,
    ...COUNT_KEYS.map((k) => count(f[k])),
    Number(f.offeringAmountThb || 0).toFixed(2),
    f.summaryNotes,
    f.prayerRequests,
    f.careNeedsNotes,
    f.content ?? null,
    Object.entries(f.attendance).sort(([a], [b]) => a.localeCompare(b)),
  ]);
}

export function sameAsServer(local: WebReportForm, server: WebReportForm): boolean {
  return asStored(local) === asStored(server);
}

export type DraftDecision = 'use_server' | 'restore' | 'conflict' | 'locked' | 'discard_same';

export function decideDraft(i: {
  hasDraft: boolean;
  same: boolean;
  locked: boolean;
  baseVersion?: number;
  serverVersion?: number;
}): DraftDecision {
  if (!i.hasDraft) return 'use_server';
  if (i.same) return 'discard_same';
  if (i.locked) return 'locked';
  return i.baseVersion === i.serverVersion ? 'restore' : 'conflict';
}

export type SaveErrorKind = 'network' | 'conflict' | 'rejected';

export function classifySaveError(e: unknown): SaveErrorKind {
  if (e instanceof ApiClientError) return e.status === 409 ? 'conflict' : 'rejected';
  return 'network';
}

export function saveErrorMessage(kind: SaveErrorKind, serverMessage: string | null, storedLocally: boolean): string {
  const head =
    kind === 'network'
      ? 'ยังเชื่อมต่อระบบไม่ได้'
      : kind === 'conflict'
        ? 'ข้อมูลในระบบถูกแก้ไขไปแล้ว'
        : (serverMessage ?? 'ระบบไม่รับข้อมูลนี้');
  // With no reply we cannot know whether the server received it.
  const tail = !storedLocally
    ? 'เก็บในเครื่องไม่สำเร็จ กรุณาอย่าปิดหน้านี้'
    : kind === 'network'
      ? 'ข้อมูลที่กรอกเก็บไว้ในเครื่องแล้ว'
      : 'ข้อมูลที่กรอกเก็บไว้ในเครื่องแล้ว ยังไม่เข้าระบบ';
  return `${head} — ${tail}`;
}
