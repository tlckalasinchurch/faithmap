'use client';

import { thaiLabel } from '@/lib/thai-labels';
import { waitingText } from '@/lib/approval-queue';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createRetryKeyKeeper } from '@/lib/idempotency';
import { apiRequest } from '@/lib/api-client';
import { formatPeriodLabel } from '@/lib/period-label';
import type { WorkspacePayload } from '@/lib/types';
import {
  buildReportPayload,
  getReportCapabilities,
  MINI_STATUS_TH,
  validateReportForm,
  type ReportForm,
} from '@/lib/mini-report';
import { StatusBadge } from '@/components/StatusBadge';
import { afterSubmitText } from '@/lib/mini-report-steps';
import { CheckCircle2 } from '@/components/icons';
import { BigButton, Field, Loading, Notice, ScreenTitle } from './ui';
import { MiniReportWizard } from './MiniReportWizard';

type Mark = 'present' | 'absent' | 'leave' | 'online';
const MARK_TH: Record<Mark, string> = { present: 'มา', absent: 'ไม่มา', leave: 'ลา', online: 'ร่วมออนไลน์' };

interface Detail {
  report: {
    id: string;
    status: string;
    isDraftHidden: boolean;
    meetingHeld: boolean | null;
    notHeldReason: string | null;
    meetingDate: string | null;
    newVisitorsCount: number;
    returningVisitorsCount: number;
    childrenCount: number;
    offeringAmountThb: string;
    summaryNotes: string | null;
    prayerRequests: string | null;
    careNeedsNotes: string | null;
    teachingTopic: string | null;
    scriptureRef: string | null;
    activities: { prayer?: boolean; fellowship?: boolean; other?: string | null } | null;
    locationText: string | null;
    atmosphereNotes: string | null;
    followupNeedsText: string | null;
    nextWeekPlan: string | null;
    supportNeededText: string | null;
    revisionReason: string | null;
    isBlocked: boolean;
    blockedReason: string | null;
    requiresSupervisorReview: boolean;
    submittedByUserId: string | null;
    bodyId: string | null;
    version: number;
  };
  attendanceRecords: Array<{ memberId: string; attendanceStatus: Mark }>;
}

function emptyForm(weekStart: string): ReportForm {
  return {
    meetingHeld: true,
    notHeldReason: '',
    meetingDate: weekStart,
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
}

export function MiniReports({ data, reload }: { data: WorkspacePayload; reload: () => Promise<void> }) {
  const period = data.overview.selectedPeriod;
  const [openGroupId, setOpenGroupId] = useState<string | null>(null);
  const leaderIds = useMemo(() => new Set(data.actor.groupLeaderGroupIds), [data.actor.groupLeaderGroupIds]);

  // Rows: every report in scope, plus the groups this person leads that have no report yet.
  const reportByGroup = useMemo(() => new Map(data.reports.map((r) => [r.groupId, r])), [data.reports]);
  const emptyLeaderGroups = data.groups.filter((g) => leaderIds.has(g.id) && !reportByGroup.has(g.id));

  if (openGroupId) {
    return (
      <ReportEditor
        key={openGroupId}
        data={data}
        groupId={openGroupId}
        onBack={() => {
          setOpenGroupId(null);
          void reload();
        }}
        reload={reload}
      />
    );
  }

  return (
    <section className="space-y-4">
      <ScreenTitle>รายงานประจำสัปดาห์</ScreenTitle>
      <p className="text-lg text-fm-ink-secondary">{formatPeriodLabel(period)}</p>
      {data.reports.length === 0 && emptyLeaderGroups.length === 0 && (
        <Notice tone="info">ยังไม่มีรายงานในสัปดาห์นี้</Notice>
      )}
      <ul className="space-y-3">
        {emptyLeaderGroups.map((g) => (
          <li key={g.id} className="space-y-2 border border-fm-edge bg-white p-4">
            <p className="text-xl font-bold">{g.nameTh}</p>
            <p className="text-lg text-fm-ink-secondary">{MINI_STATUS_TH.not_submitted}</p>
            <BigButton onClick={() => setOpenGroupId(g.id)}>เริ่มรายงาน</BigButton>
          </li>
        ))}
        {data.reports.map((r) => (
          <li key={r.id} className="space-y-2 border border-fm-edge bg-white p-4">
            <p className="text-xl font-bold">{r.groupName}</p>
            <p className="text-lg text-fm-ink-secondary">{r.district}</p>
            <StatusBadge status={r.status} isBlocked={r.isBlocked} isLate={r.isLate} />
            {r.status === 'needs_revision' && r.revisionReason && (
              <p className="text-lg">เหตุผลที่ส่งกลับ: {r.revisionReason}</p>
            )}
            <BigButton tone="paper" onClick={() => setOpenGroupId(r.groupId)}>
              {leaderIds.has(r.groupId) && ['draft', 'needs_revision'].includes(r.status) ? 'เปิดและแก้ไข' : 'เปิดดู'}
            </BigButton>
          </li>
        ))}
      </ul>
    </section>
  );
}

function ReportEditor({
  data,
  groupId,
  onBack,
  reload,
}: {
  data: WorkspacePayload;
  groupId: string;
  onBack: () => void;
  reload: () => Promise<void>;
}) {
  const period = data.overview.selectedPeriod;
  const group = data.groups.find((g) => g.id === groupId);
  const groupMembers = useMemo(() => data.members.filter((m) => m.groupId === groupId), [data.members, groupId]);

  const [loading, setLoading] = useState(true);
  const [detail, setDetail] = useState<Detail | null>(null);
  const retryKeys = useRef(createRetryKeyKeeper());
  const [form, setForm] = useState<ReportForm>(() => emptyForm(period.startDate));
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ tone: 'error' | 'info'; text: string } | null>(null);
  const [errors, setErrors] = useState<string[]>([]);
  const [reviewNote, setReviewNote] = useState('');
  const [submittedOk, setSubmittedOk] = useState(false);

  // silent = refresh after a save without swapping in the loading screen (which would reset the step).
  const load = useCallback(async (silent = false) => {
    if (!silent) setLoading(true);
    try {
      const res = await apiRequest<{ detail: Detail | null }>(
        `/api/v1/reports?periodId=${period.id}&groupId=${groupId}`
      );
      setDetail(res.detail);
      const next = emptyForm(period.startDate);
      const att: Record<string, Mark> = {};
      const r = res.detail?.report;
      if (r && !r.isDraftHidden) {
        next.meetingHeld = r.meetingHeld ?? true;
        next.notHeldReason = r.notHeldReason ?? '';
        next.meetingDate = r.meetingDate || period.startDate;
        next.newVisitorsCount = String(r.newVisitorsCount);
        next.returningVisitorsCount = String(r.returningVisitorsCount);
        next.childrenCount = String(r.childrenCount);
        next.offeringAmountThb = String(r.offeringAmountThb ?? '0');
        next.summaryNotes = r.summaryNotes ?? '';
        next.prayerRequests = r.prayerRequests ?? '';
        next.careNeedsNotes = r.careNeedsNotes ?? '';
        next.teachingTopic = r.teachingTopic ?? '';
        next.scriptureRef = r.scriptureRef ?? '';
        next.actPrayer = Boolean(r.activities?.prayer);
        next.actFellowship = Boolean(r.activities?.fellowship);
        next.actOther = r.activities?.other ?? '';
        next.locationText = r.locationText ?? '';
        next.atmosphereNotes = r.atmosphereNotes ?? '';
        next.followupNeedsText = r.followupNeedsText ?? '';
        next.nextWeekPlan = r.nextWeekPlan ?? '';
        next.supportNeededText = r.supportNeededText ?? '';
        for (const rec of res.detail!.attendanceRecords) att[rec.memberId] = rec.attendanceStatus;
      } else {
        // A new report starts with nobody marked. The leader must mark each person on purpose.
      }
      next.attendance = att;
      setForm(next);
    } catch (e) {
      setMessage({ tone: 'error', text: e instanceof Error ? e.message : 'โหลดรายงานไม่สำเร็จ' });
    } finally {
      setLoading(false);
    }
  }, [period.id, period.startDate, groupId]);

  useEffect(() => {
    void load();
  }, [load]);

  const report = detail?.report && !detail.report.isDraftHidden ? detail.report : null;
  const listItem = data.reports.find((r) => r.groupId === groupId);
  const status = report?.status ?? 'not_submitted';
  const caps = getReportCapabilities({
    status,
    isBlocked: report?.isBlocked ?? false,
    requiresSupervisorReview: report?.requiresSupervisorReview ?? listItem?.requiresSupervisorReview ?? false,
    submittedByUserId: report?.submittedByUserId ?? null,
    actorUserId: data.actor.user.id,
    isGroupLeader: data.actor.groupLeaderGroupIds.includes(groupId),
    isSupervisor: data.actor.supervisorGroupIds.includes(groupId),
    isBodyLeader: report?.bodyId ? data.actor.bodyLeaderBodyIds.includes(report.bodyId) : false,
  });

  function set<K extends keyof ReportForm>(key: K, value: ReportForm[K]) {
    setForm((f) => ({ ...f, [key]: value }));
  }
  function mark(memberId: string, m: Mark) {
    setForm((f) => ({ ...f, attendance: { ...f.attendance, [memberId]: m } }));
  }

  async function send(body: Record<string, unknown>, okText: string): Promise<boolean> {
    setBusy(true);
    setMessage(null);
    try {
      await apiRequest('/api/v1/reports', {
        method: 'POST',
        body,
        // Same body again after a failure = same key, so the server replays instead of acting twice.
        idempotencyKey: retryKeys.current.keyFor(body),
      });
      retryKeys.current.succeeded();
      setReviewNote('');
      setErrors([]);
      await reload();
      await load(true);
      setMessage({ tone: 'info', text: okText }); // after the screen shows the new status
      return true;
    } catch (e) {
      setMessage({ tone: 'error', text: e instanceof Error ? e.message : 'ทำรายการไม่สำเร็จ' });
      return false;
    } finally {
      setBusy(false);
    }
  }

  function groupBody(action: 'save_draft' | 'submit') {
    const activeIds = new Set(groupMembers.map((m) => m.id));
    const filteredAttendance: Record<string, Mark> = {};
    for (const [id, status] of Object.entries(form.attendance)) {
      if (activeIds.has(id)) filteredAttendance[id] = status;
    }
    return {
      action,
      periodId: period.id,
      groupId,
      payload: buildReportPayload({ ...form, attendance: filteredAttendance }, report?.version),
    };
  }

  async function saveDraft() {
    const errs = validateReportForm(form).filter((e) => !e.includes('เหตุผลที่ไม่ได้จัดการประชุม'));
    setErrors(errs);
    if (errs.length) return;
    await send(groupBody('save_draft'), 'บันทึกฉบับร่างแล้ว (ยังไม่ได้ส่ง)');
  }

  async function submit() {
    // The wizard has checked every step; the server checks again and decides.
    const ok = await send(groupBody('submit'), 'ส่งรายงานแล้ว');
    if (ok) setSubmittedOk(true);
  }

  async function review(decision: 'forward' | 'request_revision') {
    if (!report) return;
    if (decision === 'request_revision' && !reviewNote.trim()) {
      setErrors(['กรุณาเขียนเหตุผลที่ส่งกลับให้แก้ไข']);
      return;
    }
    setErrors([]);
    await send(
      { action: 'review', reportId: report.id, decision, notesOrReason: reviewNote.trim() || null, expectedVersion: report.version },
      decision === 'forward' ? 'ส่งต่อให้หัวหน้าบอดี้แล้ว' : 'ส่งกลับให้แก้ไขแล้ว'
    );
  }

  async function approve(decision: 'approve' | 'request_revision') {
    if (!report) return;
    if (decision === 'request_revision' && !reviewNote.trim()) {
      setErrors(['กรุณาเขียนเหตุผลที่ส่งกลับให้แก้ไข']);
      return;
    }
    setErrors([]);
    await send(
      { action: 'approve', reportId: report.id, decision, notesOrReason: reviewNote.trim() || null, expectedVersion: report.version },
      decision === 'approve' ? 'อนุมัติรายงานแล้ว' : 'ส่งกลับให้แก้ไขแล้ว'
    );
  }

  const disabled = !caps.canEdit || busy;
  const numberInput = (label: string, key: 'newVisitorsCount' | 'returningVisitorsCount' | 'childrenCount') => (
    <Field label={label}>
      <input
        className="fm-input min-h-[56px] w-full text-lg"
        inputMode="numeric"
        value={form[key]}
        disabled={disabled}
        onChange={(e) => set(key, e.target.value)}
      />
    </Field>
  );

  return (
    <section className="space-y-5">
      <BigButton tone="paper" onClick={onBack}>
        ← กลับรายการรายงาน
      </BigButton>
      <ScreenTitle>{group?.nameTh ?? 'รายงานกลุ่ม'}</ScreenTitle>
      <p className="text-lg text-fm-ink-secondary">{formatPeriodLabel(period)}</p>
      {loading ? (
        <Loading />
      ) : (
        <>
          <div className="space-y-2">
            <StatusBadge status={status} isBlocked={report?.isBlocked} isLate={listItem?.isLate} />
            {!caps.canEdit && <p className="text-lg">{MINI_STATUS_TH[status] ?? status}</p>}
            {!caps.canEdit && listItem && waitingText(listItem.workflow) && (
              <p className="text-lg font-semibold text-fm-ink">{waitingText(listItem.workflow)}</p>
            )}
          </div>
          {!caps.canEdit && status === 'needs_revision' && report?.revisionReason && (
            <Notice tone="warn">ส่งกลับให้แก้ไข เหตุผล: {report.revisionReason}</Notice>
          )}
          {report?.isBlocked && <Notice tone="warn">รายงานนี้ถูกระงับ: {report.blockedReason ? thaiLabel(report.blockedReason) : 'ติดต่อผู้ดูแลระบบ'}</Notice>}
          {!caps.canEdit && !submittedOk && message && <Notice tone={message.tone}>{message.text}</Notice>}
          {!caps.canEdit && errors.length > 0 && (
            <Notice tone="error">
              <ul className="list-disc space-y-1 pl-5">
                {errors.map((e) => (
                  <li key={e}>{e}</li>
                ))}
              </ul>
            </Notice>
          )}
          {submittedOk && !caps.canEdit && (
            <div className="space-y-4 rounded-[0.875rem] border border-fm-edge bg-fm-ok-soft p-5" role="status">
              <p className="flex items-start gap-3 text-2xl font-semibold text-fm-ink">
                <CheckCircle2 className="mt-1 h-7 w-7 shrink-0" aria-hidden="true" />
                <span>ส่งรายงานแล้ว ขอบคุณครับ/ค่ะ</span>
              </p>
              <p className="text-lg text-fm-ink">{afterSubmitText(report?.requiresSupervisorReview ?? listItem?.requiresSupervisorReview ?? false)}</p>
              <BigButton tone="paper" onClick={onBack}>
                กลับรายการรายงาน
              </BigButton>
            </div>
          )}
          {!submittedOk && caps.readOnly && status !== 'not_submitted' && (
            <Notice tone="info">รายงานนี้อยู่ในสถานะที่แก้ไขไม่ได้ คุณดูข้อมูลได้อย่างเดียว</Notice>
          )}
          {caps.readOnly && status === 'not_submitted' && (
            <Notice tone="info">กลุ่มนี้ยังไม่ได้ส่งรายงาน และคุณไม่ได้เป็นผู้รับผิดชอบกลุ่มนี้</Notice>
          )}

          {caps.canEdit && (
            <MiniReportWizard
              period={period}
              members={groupMembers.map((m) => ({ id: m.id, displayName: m.displayName }))}
              form={form}
              set={set}
              mark={mark}
              busy={busy}
              revisionReason={status === 'needs_revision' ? (report?.revisionReason ?? null) : null}
              hasDraft={status === 'draft'}
              message={message}
              serverErrors={errors}
              onSaveDraft={saveDraft}
              onSubmit={submit}
            />
          )}

          {!caps.canEdit && !submittedOk && report && (
            <form
              className="space-y-5"
              onSubmit={(e) => {
                e.preventDefault();
              }}
            >
              <fieldset className="space-y-3" disabled={disabled}>
                <legend className="text-xl font-bold">สัปดาห์นี้มีการประชุมหรือไม่</legend>
                <div className="grid grid-cols-2 gap-3">
                  <BigButton tone={form.meetingHeld ? 'lime' : 'paper'} onClick={() => set('meetingHeld', true)}>
                    มีประชุม
                  </BigButton>
                  <BigButton tone={!form.meetingHeld ? 'lime' : 'paper'} onClick={() => set('meetingHeld', false)}>
                    ไม่มีประชุม
                  </BigButton>
                </div>
              </fieldset>

              {!form.meetingHeld && (
                <Field label="เหตุผลที่ไม่ได้ประชุม">
                  <textarea
                    className="fm-input min-h-[120px] w-full text-lg"
                    maxLength={4000}
                    value={form.notHeldReason}
                    disabled={disabled}
                    onChange={(e) => set('notHeldReason', e.target.value)}
                  />
                </Field>
              )}

              {form.meetingHeld && (
                <>
                  <Field label="วันที่ประชุม">
                    <input
                      className="fm-input min-h-[56px] w-full text-lg"
                      type="date"
                      value={form.meetingDate}
                      disabled={disabled}
                      onChange={(e) => set('meetingDate', e.target.value)}
                    />
                  </Field>

                  <fieldset className="space-y-3" disabled={disabled}>
                    <legend className="text-xl font-bold">เช็คชื่อสมาชิก ({groupMembers.length} คน)</legend>
                    {groupMembers.length === 0 && <Notice tone="info">กลุ่มนี้ยังไม่มีรายชื่อสมาชิก</Notice>}
                    <ul className="space-y-3">
                      {groupMembers.map((m) => (
                        <li key={m.id} className="space-y-2 border border-fm-edge bg-white p-3">
                          <p className="text-xl font-bold">{m.displayName}</p>
                          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4" role="group" aria-label={`สถานะของ ${m.displayName}`}>
                            {(Object.keys(MARK_TH) as Mark[]).map((k) => (
                              <button
                                key={k}
                                type="button"
                                aria-pressed={form.attendance[m.id] === k}
                                onClick={() => mark(m.id, k)}
                                className={`fm-btn min-h-[56px] text-lg font-bold ${form.attendance[m.id] === k ? 'fm-btn-primary' : 'fm-btn-secondary'}`}
                              >
                                {MARK_TH[k]}
                              </button>
                            ))}
                          </div>
                        </li>
                      ))}
                    </ul>
                  </fieldset>

                  {numberInput('ผู้เยี่ยมใหม่ (คน)', 'newVisitorsCount')}
                  {numberInput('ผู้เยี่ยมที่มาซ้ำ (คน)', 'returningVisitorsCount')}
                  {numberInput('เด็ก (คน)', 'childrenCount')}
                  <Field label="ยอดถวาย (บาท)">
                    <input
                      className="fm-input min-h-[56px] w-full text-lg"
                      inputMode="decimal"
                      value={form.offeringAmountThb}
                      disabled={disabled}
                      onChange={(e) => set('offeringAmountThb', e.target.value)}
                    />
                  </Field>
                  <Field label="หัวข้อที่สอนหรือแบ่งปัน">
                    <input className="fm-input min-h-[56px] w-full text-lg" maxLength={300} value={form.teachingTopic} disabled={disabled} onChange={(e) => set('teachingTopic', e.target.value)} />
                  </Field>
                  <Field label="พระคัมภีร์ที่ใช้ (ถ้ามี)">
                    <input className="fm-input min-h-[56px] w-full text-lg" maxLength={200} value={form.scriptureRef} disabled={disabled} onChange={(e) => set('scriptureRef', e.target.value)} />
                  </Field>
                  <fieldset className="space-y-2" disabled={disabled}>
                    <legend className="text-xl font-bold">กิจกรรมที่ทำ</legend>
                    <label className="flex min-h-[56px] items-center gap-3 text-lg font-bold">
                      <input type="checkbox" className="h-12 w-12 shrink-0" checked={form.actPrayer} onChange={(e) => set('actPrayer', e.target.checked)} />
                      อธิษฐานร่วมกัน
                    </label>
                    <label className="flex min-h-[56px] items-center gap-3 text-lg font-bold">
                      <input type="checkbox" className="h-12 w-12 shrink-0" checked={form.actFellowship} onChange={(e) => set('actFellowship', e.target.checked)} />
                      สามัคคีธรรมและรับประทานอาหารร่วมกัน
                    </label>
                    <input className="fm-input min-h-[56px] w-full text-lg" maxLength={300} placeholder="กิจกรรมอื่น ๆ (ถ้ามี)" aria-label="กิจกรรมอื่น ๆ" value={form.actOther} onChange={(e) => set('actOther', e.target.value)} />
                  </fieldset>
                  <Field label="สถานที่ประชุม">
                    <input className="fm-input min-h-[56px] w-full text-lg" maxLength={500} value={form.locationText} disabled={disabled} onChange={(e) => set('locationText', e.target.value)} />
                  </Field>
                  <Field label="บรรยากาศการประชุม">
                    <textarea className="fm-input min-h-[96px] w-full text-lg" maxLength={2000} value={form.atmosphereNotes} disabled={disabled} onChange={(e) => set('atmosphereNotes', e.target.value)} />
                  </Field>
                  <Field label="เรื่องที่ต้องการติดตามต่อ">
                    <textarea className="fm-input min-h-[96px] w-full text-lg" maxLength={2000} value={form.followupNeedsText} disabled={disabled} onChange={(e) => set('followupNeedsText', e.target.value)} />
                  </Field>
                  <Field label="แผนสัปดาห์หน้า">
                    <textarea className="fm-input min-h-[96px] w-full text-lg" maxLength={2000} value={form.nextWeekPlan} disabled={disabled} onChange={(e) => set('nextWeekPlan', e.target.value)} />
                  </Field>
                  <Field label="สิ่งที่ต้องการให้ช่วย">
                    <textarea className="fm-input min-h-[96px] w-full text-lg" maxLength={2000} value={form.supportNeededText} disabled={disabled} onChange={(e) => set('supportNeededText', e.target.value)} />
                  </Field>
                  <Field label="สรุปการประชุม">
                    <textarea className="fm-input min-h-[120px] w-full text-lg" maxLength={4000} value={form.summaryNotes} disabled={disabled} onChange={(e) => set('summaryNotes', e.target.value)} />
                  </Field>
                  <Field label="เรื่องขอบคุณและอธิษฐาน">
                    <textarea className="fm-input min-h-[120px] w-full text-lg" maxLength={4000} value={form.prayerRequests} disabled={disabled} onChange={(e) => set('prayerRequests', e.target.value)} />
                  </Field>
                  <Field label="เรื่องที่ต้องดูแลสมาชิก">
                    <textarea className="fm-input min-h-[120px] w-full text-lg" maxLength={4000} value={form.careNeedsNotes} disabled={disabled} onChange={(e) => set('careNeedsNotes', e.target.value)} />
                  </Field>
                </>
              )}
            </form>
          )}

          {(caps.canReview || caps.canApprove) && (
            <div className="space-y-3 border-t-2 border-fm-edge pt-4">
              <ScreenTitle>ตรวจรายงาน</ScreenTitle>
              <Field label="หมายเหตุ (จำเป็นเมื่อส่งกลับ)">
                <textarea className="fm-input min-h-[120px] w-full text-lg" maxLength={4000} value={reviewNote} onChange={(e) => setReviewNote(e.target.value)} />
              </Field>
              {caps.canReview && (
                <BigButton onClick={() => void review('forward')} disabled={busy}>
                  ตรวจแล้ว ส่งต่อหัวหน้าบอดี้
                </BigButton>
              )}
              {caps.canApprove && (
                <BigButton onClick={() => void approve('approve')} disabled={busy}>
                  อนุมัติรายงาน
                </BigButton>
              )}
              <BigButton tone="coral" onClick={() => void (caps.canApprove ? approve('request_revision') : review('request_revision'))} disabled={busy}>
                ส่งกลับให้แก้ไข
              </BigButton>
            </div>
          )}
        </>
      )}
    </section>
  );
}
