/**
 * The 3-step weekly report for a Group Leader in the MINI App. Pure rules, no network.
 *
 * Step 1: the meeting (held or not, reason, date, roll call).
 * Step 2: numbers and notes (visitors, children, offering, three notes). Skipped when there was no meeting.
 * Step 3: review and submit.
 *
 * Nothing here adds a field or a rule: it re-groups the checks that already exist in mini-report.ts and
 * the server (NOT_HELD_REASON_REQUIRED, attendance only for group members, 4000-character notes).
 * The server still decides every outcome (CD-01, CD-08, DEC-04, DEC-05).
 */
import { formatThaiDate } from '@/lib/period-label';
import {
  validateCountsAndNotes,
  validateMeetingStatus,
  validateReportForm,
  type ReportForm,
} from '@/lib/mini-report';

export type ReportStep = 1 | 2 | 3;

export function visibleSteps(f: ReportForm): ReportStep[] {
  return f.meetingHeld ? [1, 2, 3] : [1, 3];
}

export function nextStep(step: ReportStep, f: ReportForm): ReportStep {
  const steps = visibleSteps(f);
  const i = steps.indexOf(step);
  return steps[Math.min(i + 1, steps.length - 1)] ?? 3;
}

export function prevStep(step: ReportStep, f: ReportForm): ReportStep {
  const steps = visibleSteps(f);
  const i = steps.indexOf(step);
  return steps[Math.max(i - 1, 0)] ?? 1;
}

function unmarkedCount(f: ReportForm, memberIds: readonly string[]): number {
  return memberIds.filter((id) => !f.attendance[id]).length;
}

/** Thai messages for one step. An empty list means the leader can move on. */
export function stepErrors(step: 1 | 2, f: ReportForm, memberIds: readonly string[]): string[] {
  if (step === 1) {
    const errors = validateMeetingStatus(f);
    const unmarked = f.meetingHeld ? unmarkedCount(f, memberIds) : 0;
    if (unmarked > 0) errors.push(`ยังไม่ได้เช็คชื่อสมาชิก ${unmarked} คน`);
    return errors;
  }
  return f.meetingHeld ? validateCountsAndNotes(f) : [];
}

/** Everything the leader must fix before submitting: the old single-form checks, plus the roll call. */
export function submitErrors(f: ReportForm, memberIds: readonly string[]): string[] {
  const errors = validateReportForm(f);
  const unmarked = f.meetingHeld ? unmarkedCount(f, memberIds) : 0;
  if (unmarked > 0) errors.push(`ยังไม่ได้เช็คชื่อสมาชิก ${unmarked} คน`);
  return errors;
}

export interface ReviewRow {
  step: 1 | 2;
  label: string;
  value: string;
}

function noteValue(v: string): string {
  return v.trim() === '' ? 'ไม่ได้เขียน' : v.trim();
}

/** The report in plain Thai, one row per thing the leader entered, each tied to the step that edits it. */
export function reviewSummary(f: ReportForm, memberIds: readonly string[]): ReviewRow[] {
  if (!f.meetingHeld) {
    return [{ step: 1, label: 'การประชุม', value: `ไม่มีประชุม เหตุผล: ${f.notHeldReason.trim()}` }];
  }
  const marks = memberIds.map((id) => f.attendance[id]);
  const present = marks.filter((m) => m === 'present' || m === 'online').length;
  const absent = marks.filter((m) => m === 'absent').length;
  const excused = marks.filter((m) => m === 'leave').length;
  return [
    { step: 1, label: 'การประชุม', value: `มีประชุม วันที่ ${formatThaiDate(f.meetingDate)}` },
    {
      step: 1,
      label: 'เช็คชื่อ',
      value: `มา ${present} · ไม่มา ${absent} · ลา ${excused} (จากสมาชิก ${memberIds.length} คน)`,
    },
    {
      step: 2,
      label: 'ผู้เยี่ยมและเด็ก',
      value: `ผู้เยี่ยมใหม่ ${f.newVisitorsCount.trim() || '0'} · มาซ้ำ ${f.returningVisitorsCount.trim() || '0'} · เด็ก ${f.childrenCount.trim() || '0'}`,
    },
    { step: 2, label: 'ยอดถวาย', value: `${f.offeringAmountThb.trim() || '0'} บาท` },
    { step: 2, label: 'สรุปการประชุม', value: noteValue(f.summaryNotes) },
    { step: 2, label: 'เรื่องขอบคุณและอธิษฐาน', value: noteValue(f.prayerRequests) },
    { step: 2, label: 'เรื่องที่ต้องดูแล', value: noteValue(f.careNeedsNotes) },
  ];
}

/** What happens to a submitted report next (DEC-04 supervisor first, CD-03 otherwise the Body Leader). */
export function afterSubmitText(requiresSupervisorReview: boolean): string {
  return requiresSupervisorReview
    ? 'ต่อไป: ผู้ดูแลแคร์หรือผู้ประสานงานจะตรวจก่อน แล้วหัวหน้าบอดี้อนุมัติ'
    : 'ต่อไป: หัวหน้าบอดี้จะตรวจและอนุมัติ';
}
