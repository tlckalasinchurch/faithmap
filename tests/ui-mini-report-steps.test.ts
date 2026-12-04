import { describe, expect, it } from 'vitest';
import { buildReportPayload, validateReportForm, type ReportForm } from '@/lib/mini-report';
import {
  afterSubmitText,
  nextStep,
  prevStep,
  reviewSummary,
  stepErrors,
  submitErrors,
  visibleSteps,
} from '@/lib/mini-report-steps';

const base: ReportForm = {
  meetingHeld: true,
  notHeldReason: '',
  meetingDate: '2026-11-16',
  newVisitorsCount: '0',
  returningVisitorsCount: '0',
  childrenCount: '0',
  offeringAmountThb: '0',
  summaryNotes: '',
  prayerRequests: '',
  careNeedsNotes: '',
  teachingTopic: '',
  scriptureRef: '',
  actPrayer: false,
  actFellowship: false,
  actOther: '',
  locationText: '',
  atmosphereNotes: '',
  followupNeedsText: '',
  nextWeekPlan: '',
  supportNeededText: '',
  attendance: {},
};
const members = ['m1', 'm2', 'm3'];

function form(over: Partial<ReportForm> = {}): ReportForm {
  return { ...base, ...over };
}

describe('step order', () => {
  it('shows all three steps when the meeting was held', () => {
    expect(visibleSteps(form())).toEqual([1, 2, 3]);
  });

  it('skips the numbers step when there was no meeting', () => {
    const f = form({ meetingHeld: false, notHeldReason: 'ฝนตก' });
    expect(visibleSteps(f)).toEqual([1, 3]);
    expect(nextStep(1, f)).toBe(3);
    expect(prevStep(3, f)).toBe(1);
  });

  it('moves one step at a time when held, and stops at the ends', () => {
    expect(nextStep(1, form())).toBe(2);
    expect(nextStep(2, form())).toBe(3);
    expect(nextStep(3, form())).toBe(3);
    expect(prevStep(3, form())).toBe(2);
    expect(prevStep(2, form())).toBe(1);
    expect(prevStep(1, form())).toBe(1);
  });
});

describe('step 1 checks', () => {
  it('asks for a reason when there was no meeting', () => {
    expect(stepErrors(1, form({ meetingHeld: false }), members)).toEqual(['กรุณาบอกเหตุผลที่ไม่ได้จัดการประชุม']);
    expect(stepErrors(1, form({ meetingHeld: false, notHeldReason: '  ' }), members)).toHaveLength(1);
    expect(stepErrors(1, form({ meetingHeld: false, notHeldReason: 'ฝนตก' }), members)).toEqual([]);
  });

  it('asks the leader to mark every member when the meeting was held', () => {
    expect(stepErrors(1, form({ attendance: { m1: 'present' } }), members)).toEqual(['ยังไม่ได้เช็คชื่อสมาชิก 2 คน']);
    expect(stepErrors(1, form({ attendance: { m1: 'present', m2: 'absent', m3: 'leave' } }), members)).toEqual([]);
  });

  it('does not ask for the roll call when there was no meeting', () => {
    expect(stepErrors(1, form({ meetingHeld: false, notHeldReason: 'งด' }), members)).toEqual([]);
  });

  it('ignores marks for people who are not in the group list', () => {
    expect(stepErrors(1, form({ attendance: { m1: 'present', ghost: 'present' } }), members)).toEqual([
      'ยังไม่ได้เช็คชื่อสมาชิก 2 คน',
    ]);
  });
});

describe('step 2 checks', () => {
  it('accepts whole numbers and rejects other values, in plain Thai', () => {
    expect(stepErrors(2, form(), members)).toEqual([]);
    expect(stepErrors(2, form({ newVisitorsCount: '1.5' }), members)).toEqual(['จำนวนผู้เยี่ยมใหม่ต้องเป็นตัวเลข 0 ขึ้นไป']);
    expect(stepErrors(2, form({ childrenCount: '-1' }), members)).toEqual(['จำนวนเด็กต้องเป็นตัวเลข 0 ขึ้นไป']);
    expect(stepErrors(2, form({ offeringAmountThb: 'abc' }), members)).toEqual(['ยอดถวายต้องเป็นตัวเลข 0 ขึ้นไป']);
  });

  it('rejects a note longer than the server limit', () => {
    expect(stepErrors(2, form({ summaryNotes: 'ก'.repeat(4001) }), members)).toEqual(['สรุปการประชุมยาวเกิน 4000 ตัวอักษร']);
  });

  it('never repeats the no-meeting reason error', () => {
    expect(stepErrors(2, form({ meetingHeld: false }), members)).toEqual([]);
  });
});

describe('submit checks', () => {
  it('equal the old single-form checks plus the roll call', () => {
    const f = form({ newVisitorsCount: 'x', attendance: { m1: 'present' } });
    expect(submitErrors(f, members)).toEqual([...validateReportForm(f), 'ยังไม่ได้เช็คชื่อสมาชิก 2 คน']);
  });

  it('is empty for a complete report', () => {
    expect(submitErrors(form({ attendance: { m1: 'present', m2: 'present', m3: 'absent' } }), members)).toEqual([]);
  });
});

describe('review summary', () => {
  const done = form({
    attendance: { m1: 'present', m2: 'absent', m3: 'leave' },
    newVisitorsCount: '2',
    returningVisitorsCount: '1',
    childrenCount: '3',
    offeringAmountThb: '500',
    summaryNotes: 'ศึกษาพระคัมภีร์',
  });

  it('writes the meeting, attendance, counts, offering and notes as plain sentences', () => {
    const rows = reviewSummary(done, members);
    expect(rows.map((r) => r.step)).toEqual([1, 1, 2, 2, 2, 2, 2]);
    expect(rows.map((r) => r.label)).toEqual([
      'การประชุม',
      'เช็คชื่อ',
      'ผู้เยี่ยมและเด็ก',
      'ยอดถวาย',
      'สรุปการประชุม',
      'เรื่องขอบคุณและอธิษฐาน',
      'เรื่องที่ต้องดูแล',
    ]);
    expect(rows[0]?.value).toBe('มีประชุม วันที่ 16 พ.ย. 2569');
    expect(rows[1]?.value).toBe('มา 1 · ไม่มา 1 · ลา 1 (จากสมาชิก 3 คน)');
    expect(rows[2]?.value).toBe('ผู้เยี่ยมใหม่ 2 · มาซ้ำ 1 · เด็ก 3');
    expect(rows[3]?.value).toBe('500 บาท');
    expect(rows[4]?.value).toBe('ศึกษาพระคัมภีร์');
    expect(rows[5]?.value).toBe('ไม่ได้เขียน');
  });

  it('shows only the meeting and its reason when there was no meeting', () => {
    const rows = reviewSummary(form({ meetingHeld: false, notHeldReason: 'ฝนตกหนัก' }), members);
    expect(rows).toEqual([{ step: 1, label: 'การประชุม', value: 'ไม่มีประชุม เหตุผล: ฝนตกหนัก' }]);
  });

  it('counts the same present total that is sent to the server', () => {
    const payload = buildReportPayload(done);
    expect(payload.memberAttendees).toBe(1);
    expect(reviewSummary(done, members)[1]?.value.startsWith('มา 1')).toBe(true);
  });
});

describe('what happens after submitting', () => {
  it('says a supervisor reviews first when the group has one (DEC-04)', () => {
    expect(afterSubmitText(true)).toBe('ต่อไป: ผู้ดูแลแคร์หรือผู้ประสานงานจะตรวจก่อน แล้วหัวหน้าบอดี้อนุมัติ');
  });

  it('goes straight to the Body Leader when there is no supervisor (CD-03)', () => {
    expect(afterSubmitText(false)).toBe('ต่อไป: หัวหน้าบอดี้จะตรวจและอนุมัติ');
  });
});
