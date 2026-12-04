'use client';

import { useMemo, useRef, useState } from 'react';
import { AlertTriangle, CheckCircle2, Clock } from '@/components/icons';
import { deadlineLine } from '@/lib/briefing';
import type { ReportForm } from '@/lib/mini-report';
import {
  nextStep,
  prevStep,
  reviewSummary,
  stepErrors,
  submitErrors,
  visibleSteps,
  type ReportStep,
} from '@/lib/mini-report-steps';
import { BigButton, Field, Notice } from './ui';

type Mark = 'present' | 'absent' | 'leave' | 'online';
const MARK_TH: Record<Mark, string> = { present: 'มา', absent: 'ไม่มา', leave: 'ลา', online: 'ร่วมออนไลน์' };

const STEP_TITLE: Record<ReportStep, string> = {
  1: 'การประชุมและเช็คชื่อ',
  2: 'ตัวเลขและเรื่องราว',
  3: 'ตรวจและส่งรายงาน',
};

interface Props {
  period: { deadlineAt: string };
  members: Array<{ id: string; displayName: string }>;
  form: ReportForm;
  set: <K extends keyof ReportForm>(key: K, value: ReportForm[K]) => void;
  mark: (memberId: string, m: Mark) => void;
  busy: boolean;
  /** The reason a reviewer sent the report back, when it was. */
  revisionReason: string | null;
  hasDraft: boolean;
  /** Messages from the last save or submit, shown beside the buttons the leader just pressed. */
  message: { tone: 'error' | 'info'; text: string } | null;
  serverErrors: string[];
  onSaveDraft: () => Promise<void>;
  onSubmit: () => Promise<void>;
}

/**
 * The Group Leader's 3-step weekly report in the LINE MINI App (DESIGN.md section 6).
 * It only arranges the fields and checks that already exist; saving and submitting go through the
 * same parent calls as before (idempotency key, expectedVersion, server validation).
 */
export function MiniReportWizard(p: Props) {
  const [step, setStep] = useState<0 | ReportStep>(0);
  const [errors, setErrors] = useState<string[]>([]);
  const topRef = useRef<HTMLDivElement>(null);
  const memberIds = useMemo(() => p.members.map((m) => m.id), [p.members]);
  const now = useMemo(() => new Date(), []);
  const pastDeadline = Date.parse(p.period.deadlineAt) <= now.getTime();

  function go(to: 0 | ReportStep) {
    setErrors([]);
    setStep(to);
    // A new step starts at the top, so the leader never lands mid-page.
    requestAnimationFrame(() => topRef.current?.scrollIntoView({ block: 'start' }));
  }

  function next(from: 1 | 2) {
    const errs = stepErrors(from, p.form, memberIds);
    if (errs.length > 0) {
      setErrors(errs);
      return;
    }
    go(nextStep(from, p.form));
  }

  async function submit() {
    const errs = submitErrors(p.form, memberIds);
    if (errs.length > 0) {
      setErrors(errs);
      return;
    }
    setErrors([]);
    await p.onSubmit();
  }

  const steps = visibleSteps(p.form);
  const shownErrors = errors.length > 0 ? errors : p.serverErrors;

  const messages = (
    <>
      {p.message && <Notice tone={p.message.tone}>{p.message.text}</Notice>}
      {shownErrors.length > 0 && (
        <Notice tone="error">
          <ul className="list-disc space-y-1 pl-5">
            {shownErrors.map((e) => (
              <li key={e}>{e}</li>
            ))}
          </ul>
        </Notice>
      )}
    </>
  );

  // ----- Before step 1: what needs to be reported -----
  if (step === 0) {
    return (
      <div ref={topRef} className="space-y-5">
        <div className="rounded-[0.875rem] border border-fm-border bg-fm-paper p-4 space-y-3">
          <h3 className="text-2xl font-semibold text-fm-ink">สิ่งที่ต้องรายงานสัปดาห์นี้</h3>
          <p className="flex items-start gap-2 text-lg text-fm-ink">
            <Clock className="mt-1 h-5 w-5 shrink-0" aria-hidden="true" />
            <span>{deadlineLine(p.period.deadlineAt, now)}</span>
          </p>
          {p.hasDraft && <p className="text-lg text-fm-ink-secondary">คุณมีฉบับร่างที่บันทึกไว้ ทำต่อได้เลย</p>}
        </div>
        {p.revisionReason && (
          <div className="rounded-[0.875rem] border border-fm-edge bg-fm-warn-soft p-4 text-lg text-fm-ink">
            <p className="flex items-start gap-2 font-semibold">
              <AlertTriangle className="mt-1 h-5 w-5 shrink-0" aria-hidden="true" />
              <span>รายงานถูกส่งกลับให้แก้ไข</span>
            </p>
            <p className="mt-2">เหตุผล: {p.revisionReason}</p>
          </div>
        )}
        <div>
          <p className="text-xl font-semibold text-fm-ink">มี 3 ขั้นตอน</p>
          <ol className="mt-2 space-y-2 text-lg text-fm-ink">
            {([1, 2, 3] as ReportStep[]).map((n) => (
              <li key={n} className="flex items-center gap-3">
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-fm-edge text-base font-semibold">
                  {n}
                </span>
                <span>{STEP_TITLE[n]}</span>
              </li>
            ))}
          </ol>
        </div>
        {messages}
        <BigButton onClick={() => go(1)}>{p.hasDraft || p.revisionReason ? 'ทำต่อ' : 'เริ่มรายงาน'}</BigButton>
      </div>
    );
  }

  const position = steps.indexOf(step) + 1;

  return (
    <div ref={topRef} className="space-y-5">
      <div>
        <p className="text-lg text-fm-ink-secondary" aria-live="polite">
          ขั้นที่ {position} จาก {steps.length}
        </p>
        <h3 className="text-2xl font-semibold text-fm-ink">{STEP_TITLE[step]}</h3>
        <div className="mt-3 flex gap-2" aria-hidden="true">
          {steps.map((s) => (
            <span key={s} className={`h-2 flex-1 rounded-full ${s <= step ? 'bg-fm-accent' : 'bg-fm-border'}`} />
          ))}
        </div>
      </div>

      {step === 1 && (
        <div className="space-y-5">
          <fieldset className="space-y-3" disabled={p.busy}>
            <legend className="text-xl font-semibold text-fm-ink">สัปดาห์นี้กลุ่มมีการประชุมหรือไม่</legend>
            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                aria-pressed={p.form.meetingHeld}
                onClick={() => p.set('meetingHeld', true)}
                className={`fm-btn min-h-[56px] text-lg ${p.form.meetingHeld ? 'fm-btn-primary' : 'fm-btn-secondary'}`}
              >
                มีประชุม
              </button>
              <button
                type="button"
                aria-pressed={!p.form.meetingHeld}
                onClick={() => p.set('meetingHeld', false)}
                className={`fm-btn min-h-[56px] text-lg ${!p.form.meetingHeld ? 'fm-btn-primary' : 'fm-btn-secondary'}`}
              >
                ไม่มีประชุม
              </button>
            </div>
          </fieldset>

          {!p.form.meetingHeld && (
            <Field label="เหตุผลที่ไม่ได้ประชุม">
              <textarea
                className="fm-input min-h-[120px] w-full text-lg"
                maxLength={4000}
                value={p.form.notHeldReason}
                disabled={p.busy}
                onChange={(e) => p.set('notHeldReason', e.target.value)}
              />
            </Field>
          )}

          {p.form.meetingHeld && (
            <>
              <Field label="วันที่ประชุม">
                <input
                  className="fm-input min-h-[56px] w-full text-lg"
                  type="date"
                  value={p.form.meetingDate}
                  disabled={p.busy}
                  onChange={(e) => p.set('meetingDate', e.target.value)}
                />
              </Field>

              <fieldset className="space-y-3" disabled={p.busy}>
                <legend className="text-xl font-semibold text-fm-ink">
                  เช็คชื่อสมาชิก ({p.members.length} คน)
                </legend>
                {p.members.length === 0 && <Notice tone="info">กลุ่มนี้ยังไม่มีรายชื่อสมาชิก</Notice>}
                <ul className="space-y-3">
                  {p.members.map((m) => (
                    <li key={m.id} className="space-y-2 rounded-[0.875rem] border border-fm-border bg-fm-paper p-3">
                      <p className="text-xl font-semibold text-fm-ink">{m.displayName}</p>
                      <div className="grid grid-cols-3 gap-2" role="group" aria-label={`สถานะของ ${m.displayName}`}>
                        {(Object.keys(MARK_TH) as Mark[]).map((k) => (
                          <button
                            key={k}
                            type="button"
                            aria-pressed={p.form.attendance[m.id] === k}
                            onClick={() => p.mark(m.id, k)}
                            className={`fm-btn min-h-[56px] text-lg ${p.form.attendance[m.id] === k ? 'fm-btn-primary' : 'fm-btn-secondary'}`}
                          >
                            {MARK_TH[k]}
                          </button>
                        ))}
                      </div>
                    </li>
                  ))}
                </ul>
              </fieldset>
            </>
          )}
        </div>
      )}

      {step === 2 && (
        <div className="space-y-5">
          {(
            [
              ['ผู้เยี่ยมใหม่ (คน)', 'newVisitorsCount'],
              ['ผู้เยี่ยมที่มาซ้ำ (คน)', 'returningVisitorsCount'],
              ['เด็ก (คน)', 'childrenCount'],
            ] as const
          ).map(([label, key]) => (
            <Field key={key} label={label}>
              <input
                className="fm-input min-h-[56px] w-full text-lg"
                inputMode="numeric"
                value={p.form[key]}
                disabled={p.busy}
                onChange={(e) => p.set(key, e.target.value)}
              />
            </Field>
          ))}
          <Field label="ยอดถวาย (บาท)">
            <input
              className="fm-input min-h-[56px] w-full text-lg"
              inputMode="decimal"
              value={p.form.offeringAmountThb}
              disabled={p.busy}
              onChange={(e) => p.set('offeringAmountThb', e.target.value)}
            />
          </Field>
          {(
            [
              ['สรุปการประชุม', 'summaryNotes'],
              ['เรื่องขอบคุณและอธิษฐาน', 'prayerRequests'],
              ['เรื่องที่ต้องดูแลสมาชิก', 'careNeedsNotes'],
            ] as const
          ).map(([label, key]) => (
            <Field key={key} label={label}>
              <textarea
                className="fm-input min-h-[120px] w-full text-lg"
                maxLength={4000}
                value={p.form[key]}
                disabled={p.busy}
                onChange={(e) => p.set(key, e.target.value)}
              />
            </Field>
          ))}
        </div>
      )}

      {step === 3 && (
        <div className="space-y-5">
          <p className="text-lg text-fm-ink-secondary">ตรวจดูให้ถูกต้องก่อนส่ง ถ้าอยากแก้ไขให้กด “แก้ไข” ข้างหัวข้อนั้น</p>
          <dl className="divide-y divide-fm-border rounded-[0.875rem] border border-fm-border bg-fm-paper">
            {reviewSummary(p.form, memberIds).map((row) => (
              <div key={row.label} className="flex items-start justify-between gap-3 p-4">
                <div className="min-w-0">
                  <dt className="text-base text-fm-ink-secondary">{row.label}</dt>
                  <dd className="mt-1 break-words text-lg text-fm-ink">{row.value}</dd>
                </div>
                <button
                  type="button"
                  onClick={() => go(row.step)}
                  disabled={p.busy}
                  className="fm-btn fm-btn-secondary min-h-touch shrink-0 px-4 text-base"
                  aria-label={`แก้ไข${row.label}`}
                >
                  แก้ไข
                </button>
              </div>
            ))}
          </dl>
          {pastDeadline && (
            <div className="flex items-start gap-2 rounded-[0.875rem] border border-fm-edge bg-fm-warn-soft p-4 text-lg text-fm-ink">
              <AlertTriangle className="mt-1 h-5 w-5 shrink-0" aria-hidden="true" />
              <span>เลยเวลา 20:00 น. วันอาทิตย์แล้ว ระบบจะบันทึกว่าส่งช้า</span>
            </div>
          )}
          <p className="flex items-start gap-2 text-lg text-fm-ink">
            <CheckCircle2 className="mt-1 h-5 w-5 shrink-0" aria-hidden="true" />
            <span>หลังส่งแล้วจะแก้ไขไม่ได้จนกว่าจะถูกส่งกลับ</span>
          </p>
        </div>
      )}

      {messages}

      <div className="space-y-3">
        {step === 3 ? (
          <BigButton onClick={() => void submit()} disabled={p.busy}>
            {p.busy ? 'กำลังส่ง…' : 'ยืนยันส่งรายงาน'}
          </BigButton>
        ) : (
          <BigButton onClick={() => next(step)} disabled={p.busy}>
            ถัดไป
          </BigButton>
        )}
        <div className="grid grid-cols-2 gap-3">
          <button
            type="button"
            onClick={() => go(position === 1 ? 0 : prevStep(step, p.form))}
            disabled={p.busy}
            className="fm-btn fm-btn-secondary min-h-[56px] text-lg"
          >
            ย้อนกลับ
          </button>
          <button
            type="button"
            onClick={() => void p.onSaveDraft()}
            disabled={p.busy}
            className="fm-btn fm-btn-secondary min-h-[56px] text-lg"
          >
            บันทึกฉบับร่าง
          </button>
        </div>
      </div>
    </div>
  );
}
