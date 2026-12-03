import { describe, expect, it } from 'vitest';
import { ApiClientError } from '@/lib/api-client';
import {
  classifySaveError,
  decideDraft,
  fromDraftPayload,
  sameAsServer,
  saveErrorMessage,
  toDraftPayload,
  type WebReportForm,
} from '@/lib/web-report-draft';

const blank: WebReportForm = {
  meetingHeld: true, notHeldReason: '', meetingDate: '2026-11-30', totalAttendees: 2, memberAttendees: 2,
  newVisitorsCount: 0, returningVisitorsCount: 0, childrenCount: 0, offeringAmountThb: '0',
  summaryNotes: '', prayerRequests: '', careNeedsNotes: '', attendance: { a: 'present', b: 'present' },
};
const filled: WebReportForm = {
  meetingHeld: false, notHeldReason: 'ฝนตก', meetingDate: '2026-12-02', totalAttendees: 9, memberAttendees: 6,
  newVisitorsCount: 2, returningVisitorsCount: 1, childrenCount: 3, offeringAmountThb: '150',
  summaryNotes: 'สรุป', prayerRequests: 'อธิษฐาน', careNeedsNotes: 'เยี่ยม', attendance: { a: 'absent', b: 'excused' },
};
const ids = ['a', 'b'];

describe('web report draft: store and restore', () => {
  it('round-trips every field', () => {
    expect(fromDraftPayload(toDraftPayload(filled, 3), blank, ids)).toEqual({ form: filled, baseVersion: 3 });
  });
  it('keeps zero and empty distinct from missing', () => {
    const fallback = { ...blank, childrenCount: 7, summaryNotes: 'เดิม' };
    const zero = fromDraftPayload({ childrenCount: 0, summaryNotes: '' }, fallback, ids);
    expect(zero.form).toMatchObject({ childrenCount: 0, summaryNotes: '' });
    const missing = fromDraftPayload({}, fallback, ids);
    expect(missing.form).toMatchObject({ childrenCount: 7, summaryNotes: 'เดิม' });
    expect(missing.baseVersion).toBeUndefined();
  });
  it('reads a legacy draft with a null reason', () => {
    expect(fromDraftPayload({ meetingHeld: true, notHeldReason: null }, blank, ids).form.notHeldReason).toBe('');
  });
  it('drops attendance of members no longer in the group', () => {
    const p = { attendance: [{ memberId: 'a', attendanceStatus: 'absent' }, { memberId: 'gone', attendanceStatus: 'present' }] };
    expect(fromDraftPayload(p, blank, ids).form.attendance).toEqual({ a: 'absent', b: 'present' });
  });
});

describe('web report draft: comparison with the server', () => {
  it('treats "0" and "0.00" offering as the same', () => {
    expect(sameAsServer(blank, { ...blank, offeringAmountThb: '0.00' })).toBe(true);
  });
  it('ignores counts and reason the server would discard', () => {
    expect(sameAsServer({ ...blank, notHeldReason: 'พิมพ์ค้าง' }, blank)).toBe(true);
    const off = { ...blank, meetingHeld: false, notHeldReason: 'ฝน' };
    expect(sameAsServer(off, { ...off, totalAttendees: 0, memberAttendees: 0, notHeldReason: ' ฝน ' })).toBe(true);
  });
  it('sees a changed note or attendance mark', () => {
    expect(sameAsServer({ ...blank, prayerRequests: 'x' }, blank)).toBe(false);
    expect(sameAsServer({ ...blank, attendance: { a: 'absent', b: 'present' } }, blank)).toBe(false);
  });
});

describe('web report draft: what to do with a stored draft', () => {
  const base = { hasDraft: true, same: false, locked: false };
  it('covers every outcome', () => {
    expect(decideDraft({ ...base, hasDraft: false })).toBe('use_server');
    expect(decideDraft({ ...base, same: true, locked: true })).toBe('discard_same');
    expect(decideDraft({ ...base, locked: true })).toBe('locked');
    expect(decideDraft({ ...base, baseVersion: 2, serverVersion: 2 })).toBe('restore');
    expect(decideDraft(base)).toBe('restore');
    expect(decideDraft({ ...base, baseVersion: 1, serverVersion: 2 })).toBe('conflict');
    expect(decideDraft({ ...base, serverVersion: 1 })).toBe('conflict');
  });
});

describe('web report draft: honest error messages', () => {
  it('classifies network, conflict and rejected', () => {
    expect(classifySaveError(new TypeError('Failed to fetch'))).toBe('network');
    expect(classifySaveError(new ApiClientError(409, 'VERSION_CONFLICT', 'x'))).toBe('conflict');
    expect(classifySaveError(new ApiClientError(400, 'VALIDATION_ERROR', 'x'))).toBe('rejected');
  });
  it('never shows the browser error and never claims a backup that failed', () => {
    expect(saveErrorMessage('network', 'Failed to fetch', true)).not.toContain('Failed');
    expect(saveErrorMessage('network', null, true)).toContain('เก็บไว้ในเครื่องแล้ว');
    expect(saveErrorMessage('network', null, false)).not.toContain('เก็บไว้ในเครื่องแล้ว');
    expect(saveErrorMessage('rejected', 'ข้อความจากระบบ', true)).toContain('ข้อความจากระบบ');
  });
});
