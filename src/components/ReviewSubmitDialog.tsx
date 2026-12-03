'use client';

import { useRef } from 'react';
import type { WebReportForm } from '@/lib/web-report-draft';
import { useModalDialog } from './shell/useModalDialog';

type Payload = Omit<WebReportForm, 'attendance'> & { attendance: { attendanceStatus: string }[] };

/**
 * Last look before a report leaves the author. Shows what will be sent, as typed;
 * it changes nothing and sends nothing until the confirm button is pressed.
 */
export function ReviewSubmitDialog({
  title,
  payload,
  onCancel,
  onConfirm,
}: {
  title: string;
  payload: Payload;
  onCancel: () => void;
  onConfirm: () => void;
}) {
  const panelRef = useRef<HTMLDivElement>(null);
  const backRef = useRef<HTMLButtonElement>(null);
  useModalDialog(true, onCancel, panelRef, backRef);

  const absent = payload.attendance.filter((a) => a.attendanceStatus !== 'present').length;
  const rows: [string, string][] = payload.meetingHeld
    ? [
        ['ผู้เข้าร่วมทั้งหมด', `${payload.totalAttendees} คน`],
        ['สมาชิกที่มา', `${payload.memberAttendees} คน`],
        ['ผู้เยี่ยมใหม่', `${payload.newVisitorsCount} คน`],
        ['ผู้เยี่ยมที่กลับมา', `${payload.returningVisitorsCount} คน`],
        ['เด็ก', `${payload.childrenCount} คน`],
        ['เงินถวาย', payload.offeringAmountThb == null ? 'ไม่ได้กรอก' : `${payload.offeringAmountThb} บาท`],
        ['สมาชิกที่ขาดหรือลา', `${absent} คน`],
      ]
    : [['การพบปะ', `ไม่ได้จัด: ${payload.notHeldReason || 'ไม่ได้ระบุเหตุผล'}`]];
  const notes: [string, string | null | undefined][] = [
    ['สรุปการพบปะ', payload.summaryNotes],
    ['คำอธิษฐาน', payload.prayerRequests],
    ['การเยี่ยมเยียนหรือดูแลเร่งด่วน', payload.careNeedsNotes],
  ];

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-fm-ink/70 sm:items-center sm:p-4">
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="fm-review-title"
        className="flex max-h-[92dvh] w-full max-w-lg flex-col rounded-t-2xl bg-fm-paper sm:rounded-2xl"
      >
        <div className="border-b border-fm-border px-5 py-4">
          <h2 id="fm-review-title" className="font-display text-xl font-semibold text-fm-ink">
            ตรวจทานก่อนส่ง
          </h2>
          <p className="text-base text-fm-ink-muted">{title}</p>
        </div>
        <div className="overflow-y-auto px-5 py-3 text-lg text-fm-ink">
          <dl className="divide-y divide-fm-border">
            {rows.map(([k, v]) => (
              <div key={k} className="flex justify-between gap-4 py-2">
                <dt className="text-fm-ink-muted">{k}</dt>
                <dd className="text-right font-semibold tabular-nums">{v}</dd>
              </div>
            ))}
            {notes.map(([k, v]) => (
              <div key={k} className="py-2">
                <dt className="text-fm-ink-muted">{k}</dt>
                <dd className="whitespace-pre-wrap break-words">{v?.trim() || 'ไม่ได้กรอก'}</dd>
              </div>
            ))}
          </dl>
        </div>
        <div className="space-y-2 border-t border-fm-border px-5 py-4">
          <p className="text-base text-fm-ink-muted">ส่งแล้วจะแก้ไม่ได้ จนกว่าผู้ตรวจจะส่งกลับมา</p>
          <button type="button" onClick={onConfirm} className="fm-btn fm-btn-primary w-full">
            ยืนยันส่งรายงานประจำสัปดาห์
          </button>
          <button ref={backRef} type="button" onClick={onCancel} className="fm-btn fm-btn-secondary w-full">
            กลับไปแก้ไข
          </button>
        </div>
      </div>
    </div>
  );
}
