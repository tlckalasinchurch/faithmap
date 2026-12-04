'use client';

import { thaiLabel } from '@/lib/thai-labels';
import { PageHeader } from './ui/PageHeader';
import { useCallback, useRef, useState } from 'react';
import {
  CheckCircle2,
  EyeOff,
  RotateCcw,
  ShieldAlert,
  Unlock,
} from '@/components/icons';
import { apiRequest } from '@/lib/api-client';
import { Notice } from './ui/Notice';
import { formatPeriodLabel } from '@/lib/period-label';
import { QUEUE_FILTERS, matchesQueueFilter, waitingText, type QueueFilter } from '@/lib/approval-queue';
import { ConfirmDialog } from './ConfirmDialog';
import type { ReportQueueItem, WorkspacePayload } from '@/lib/types';
import { StatusBadge } from './StatusBadge';

export function ApprovalQueueTab({
  workspace,
  initialFilter = 'mine',
  onRefresh,
  onOpenReportForGroup,
  onOpenGovernance,
}: {
  workspace: WorkspacePayload;
  initialFilter?: QueueFilter;
  onRefresh: () => Promise<void>;
  onOpenReportForGroup: (groupId: string) => void;
  onOpenGovernance: () => void;
}) {
  const [notesById, setNotesById] = useState<Record<string, string>>({});
  const [busyId, setBusyId] = useState<string | null>(null);
  const [results, setResults] = useState<Record<string, { type: 'ok' | 'err'; text: string }>>({});
  const [statusFilter, setStatusFilter] = useState<QueueFilter>(initialFilter);
  // A report just acted on stays in view, so its result is read where the button was pressed.
  const [actedIds, setActedIds] = useState<ReadonlySet<string>>(new Set());
  const [reasonErrorId, setReasonErrorId] = useState<string | null>(null);
  const [confirming, setConfirming] = useState<ReportQueueItem | null>(null);
  const closeConfirm = useCallback(() => setConfirming(null), []);
  const noteInputRefs = useRef<Record<string, HTMLInputElement | null>>({});

  const filteredReports = workspace.reports.filter(
    (r) => actedIds.has(r.id) || matchesQueueFilter(r, statusFilter)
  );

  async function runAction(
    report: ReportQueueItem,
    body: Record<string, unknown>,
    successMsg: string
  ) {
    setBusyId(report.id);
    setResults(({ [report.id]: _old, ...rest }) => rest);
    setActedIds((prev) => new Set(prev).add(report.id));
    try {
      await apiRequest('/api/v1/reports', {
        method: 'POST',
        body,
      });
      setResults((prev) => ({ ...prev, [report.id]: { type: 'ok', text: successMsg } }));
      setNotesById((prev) => ({ ...prev, [report.id]: '' }));
      await onRefresh();
    } catch (err) {
      setResults((prev) => ({
        ...prev,
        [report.id]: { type: 'err', text: err instanceof Error ? err.message : 'ดำเนินการไม่สำเร็จ' },
      }));
    } finally {
      setBusyId(null);
    }
  }

  /** Sending a report back needs a reason; say so beside the field instead of asking the server. */
  function returnReport(report: ReportQueueItem, action: 'review' | 'approve') {
    const reason = (notesById[report.id] ?? '').trim();
    if (!reason) {
      setReasonErrorId(report.id);
      noteInputRefs.current[report.id]?.focus();
      return;
    }
    void runAction(
      report,
      {
        action,
        reportId: report.id,
        decision: 'request_revision',
        notesOrReason: reason,
        expectedVersion: report.version,
      },
      `ส่งกลับรายงาน ${report.groupName} ให้ผู้นำกลุ่มแก้ไขแล้ว`
    );
  }

  function approve(report: ReportQueueItem) {
    setConfirming(null);
    void runAction(
      report,
      {
        action: 'approve',
        reportId: report.id,
        decision: 'approve',
        notesOrReason: (notesById[report.id] ?? '').trim() || 'อนุมัติ',
        expectedVersion: report.version,
      },
      `อนุมัติรายงาน ${report.groupName} เรียบร้อยแล้ว`
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title={`ตรวจและอนุมัติรายงาน · ${formatPeriodLabel(workspace.overview.selectedPeriod)}`}
        description="เปิดรายงานที่รออยู่ อ่านแล้วกดผ่านหรือส่งกลับ หัวหน้าแคร์หรือผู้ประสานงานตรวจก่อน แล้วหัวหน้าบอดี้อนุมัติ"
      />

      <div className="flex flex-wrap items-center gap-2">
        {QUEUE_FILTERS.map((f) => {
          const count = workspace.reports.filter((r) => matchesQueueFilter(r, f.id)).length;
          return (
            <button
              key={f.id}
              type="button"
              onClick={() => {
                setStatusFilter(f.id);
                setActedIds(new Set());
                setResults({});
              }}
              aria-pressed={statusFilter === f.id}
              className={`min-h-[48px] rounded-xl border border-fm-edge px-3.5 py-1.5 text-base font-semibold text-fm-ink ${
                statusFilter === f.id ? 'bg-fm-accent-soft' : 'bg-fm-paper'
              }`}
            >
              {f.label} ({count})
            </button>
          );
        })}
      </div>

      <section className="fm-panel divide-y divide-fm-border overflow-hidden">
        {filteredReports.length === 0 ? (
          <p className="p-8 text-center text-base font-bold text-fm-ink">
            {statusFilter === 'mine'
              ? 'ตอนนี้ไม่มีรายงานที่รอคุณดำเนินการ ดูรายงานอื่นได้จากปุ่มด้านบน'
              : 'ไม่มีรายงานในหมวดนี้'}
          </p>
        ) : (
        filteredReports.map((report) => {
          const w = report.workflow;
          const noteText = notesById[report.id] ?? '';
          const canWrite = w.canForward || w.canReview || w.canReturn;
          const waiting = waitingText(w);
          const result = results[report.id];
          const noteId = `fm-note-${report.id}`;

          return (
            <article key={report.id} className="bg-white p-6">
              <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-start">
                <div>
                  <div className="flex flex-wrap items-center gap-2.5">
                    <h2 className="font-display text-2xl font-semibold text-fm-ink">
                      {report.groupName}
                    </h2>
                    <span className="rounded-lg border border-fm-edge bg-fm-paper-tint px-2.5 py-0.5 text-base font-bold text-fm-ink">
                      {report.bodyName}
                    </span>
                  </div>
                  <div className="mt-2.5">
                    <StatusBadge
                      status={report.status}
                      isBlocked={report.isBlocked}
                      isLate={report.isLate}
                    />
                  </div>
                </div>

                <div className="text-base sm:text-right">
                  {report.requiresSupervisorReview ? (
                    <span className="fm-sticker bg-fm-canvas text-fm-ink">
                      เส้นทาง: ผู้นำกลุ่ม → ผู้ตรวจทาน (แคร์/ประสานงาน) → หัวหน้าบอดี้
                    </span>
                  ) : (
                    <span className="fm-sticker bg-fm-accent-soft text-fm-ink">
                      เส้นทางตรง: ไม่มีผู้ตรวจทาน → หัวหน้าบอดี้อนุมัติได้ทันที
                    </span>
                  )}
                </div>
              </div>

              {waiting && <p className="mt-3 text-lg font-semibold text-fm-ink">{waiting}</p>}

              {report.isDraftHidden ? (
                <div className="mt-4 flex items-center gap-3 rounded-xl border border-fm-edge bg-fm-paper-tint p-4 text-base font-bold text-fm-ink">
                  <EyeOff className="h-5 w-5 shrink-0" aria-hidden="true" />
                  <span>
                    ผู้นำกลุ่มกำลังแก้ไขฉบับร่างส่วนตัว ข้อมูลรายละเอียดยังไม่เปิดให้ดูจนกว่าจะกดส่งรายงาน
                  </span>
                </div>
              ) : (
                <div className="mt-4 space-y-3">
                  <div className="tabular-nums grid grid-cols-2 divide-x divide-fm-border rounded-xl border border-fm-border bg-fm-canvas text-base xl:grid-cols-4">
                    <div className="p-3">
                      <div className="text-base font-bold text-fm-ink-secondary">สถานะประชุม</div>
                      <div className="mt-0.5 font-semibold text-fm-ink">
                        {report.meetingHeld ? 'จัดประชุม' : 'งดประชุม'}
                      </div>
                    </div>
                    <div className="p-3">
                      <div className="text-base font-bold text-fm-ink-secondary">ผู้เข้าร่วมรวม</div>
                      <div className="mt-0.5 tabular-nums font-semibold text-fm-ink">
                        {report.totalAttendees} คน
                      </div>
                    </div>
                    <div className="p-3">
                      <div className="text-base font-bold text-fm-ink-secondary">ผู้เยี่ยมใหม่</div>
                      <div className="mt-0.5 tabular-nums font-semibold text-fm-info">
                        {report.newVisitorsCount} คน
                      </div>
                    </div>
                    <div className="p-3">
                      <div className="text-base font-bold text-fm-ink-secondary">ผู้ส่งรายงาน</div>
                      <div className="mt-0.5 font-bold text-fm-ink">
                        {report.submittedByName ?? '-'}
                      </div>
                    </div>
                  </div>

                  {report.summaryNotes && (
                    <p className="text-base font-medium text-fm-ink">
                      <strong className="font-semibold">สรุปกลุ่ม:</strong> {report.summaryNotes}
                    </p>
                  )}
                  {report.prayerRequests && (
                    <p className="text-base font-medium text-fm-ink">
                      <strong className="font-semibold">คำอธิษฐาน:</strong> {report.prayerRequests}
                    </p>
                  )}
                  {report.revisionReason &&
                    (report.status === 'needs_revision' ? (
                      <p className="rounded-xl border border-fm-edge bg-fm-warn-soft p-3 text-base font-bold text-fm-ink">
                        <strong>เหตุผลส่งกลับแก้ไข:</strong> {report.revisionReason}
                      </p>
                    ) : (
                      <p className="text-base text-fm-ink-muted">
                        ประวัติ: เคยส่งกลับแก้ไขด้วยเหตุผล “{report.revisionReason}” (แก้และส่งใหม่แล้ว)
                      </p>
                    ))}
                  {report.isBlocked && (
                    <div className="flex items-start gap-2.5 rounded-xl border border-fm-edge bg-fm-danger-soft p-3.5 text-base font-bold text-fm-danger-ink">
                      <ShieldAlert
                        className="mt-0.5 h-5 w-5 shrink-0 text-fm-danger"
                        aria-hidden="true"
                      />
                      <div>
                        <strong>ติดปัญหาส่งต่อ:</strong> {thaiLabel(report.blockedReason ?? '')}
                      </div>
                    </div>
                  )}
                </div>
              )}

              <div className="mt-4 space-y-3 border-t border-fm-border pt-4">
                {w.selfSubmitted && (
                  <p className="text-base font-semibold text-fm-danger-ink">
                    ผู้ส่งรายงานตรวจหรืออนุมัติรายงานของตนเองไม่ได้
                  </p>
                )}
                {w.canReturn && !w.canApprove && (
                  <p className="text-base text-fm-ink-secondary">
                    ปุ่มอนุมัติจะขึ้นเมื่อผ่านการตรวจทานแล้ว ระหว่างนี้ยังส่งกลับให้แก้ไขได้
                  </p>
                )}

                {canWrite && (
                  <div>
                    <label htmlFor={noteId} className="mb-1.5 block text-lg font-semibold text-fm-ink">
                      หมายเหตุ หรือเหตุผลที่ส่งกลับ (ต้องกรอกเมื่อส่งกลับ)
                    </label>
                    <input
                      id={noteId}
                      ref={(el) => {
                        noteInputRefs.current[report.id] = el;
                      }}
                      type="text"
                      value={noteText}
                      aria-invalid={reasonErrorId === report.id}
                      aria-describedby={reasonErrorId === report.id ? `${noteId}-error` : undefined}
                      onChange={(e) => {
                        setReasonErrorId((prev) => (prev === report.id ? null : prev));
                        setNotesById((prev) => ({ ...prev, [report.id]: e.target.value }));
                      }}
                      className={`fm-input w-full ${
                        reasonErrorId === report.id ? 'border-fm-danger ring-2 ring-fm-danger' : ''
                      }`}
                    />
                    {reasonErrorId === report.id && (
                      <p id={`${noteId}-error`} role="alert" className="mt-1 text-base font-semibold text-fm-danger">
                        กรุณาระบุเหตุผลก่อนกดส่งกลับ
                      </p>
                    )}
                  </div>
                )}

                {w.unblock && (
                  <p className="text-base font-semibold text-fm-ink">
                    {w.unblock.ready
                      ? 'หัวหน้าบอดี้พร้อมอนุมัติแล้ว กดปลดล็อกเพื่อส่งต่อ'
                      : report.blockedReason === 'PENDING_BODY_ASSIGNMENT' || w.unblock.reason === 'PENDING_BODY_ASSIGNMENT'
                        ? 'ยังปลดล็อกไม่ได้: รายงานนี้ยังไม่ได้ผูกกับบอดี้ กรุณาจัดกลุ่มเข้าบอดี้ก่อน'
                        : `ยังปลดล็อกไม่ได้: ${thaiLabel(w.unblock.reason ?? '')} กรุณามอบหมายหัวหน้าบอดี้ที่บัญชีใช้งานได้และไม่ใช่ผู้ส่งรายงานก่อน`}
                  </p>
                )}

                <div className="flex flex-wrap gap-2.5">
                  {w.canForward && (
                    <button
                      type="button"
                      disabled={busyId === report.id}
                      onClick={() =>
                        runAction(
                          report,
                          {
                            action: 'review',
                            reportId: report.id,
                            decision: 'forward',
                            notesOrReason: noteText.trim() || 'ตรวจทานถูกต้อง',
                            expectedVersion: report.version,
                          },
                          `ตรวจทานรายงาน ${report.groupName} และส่งต่อหัวหน้าบอดี้แล้ว`
                        )
                      }
                      className="fm-btn fm-btn-primary text-base"
                    >
                      <CheckCircle2 className="h-5 w-5" aria-hidden="true" />
                      <span>ผ่านการตรวจทาน → ส่งต่อหัวหน้าบอดี้</span>
                    </button>
                  )}
                  {w.canApprove && (
                    <button
                      type="button"
                      disabled={busyId === report.id}
                      onClick={() => setConfirming(report)}
                      className="fm-btn fm-btn-primary text-base"
                    >
                      <CheckCircle2 className="h-5 w-5" aria-hidden="true" />
                      <span>อนุมัติรายงาน</span>
                    </button>
                  )}
                  {(w.canReview || w.canReturn) && (
                    <button
                      type="button"
                      disabled={busyId === report.id}
                      onClick={() => returnReport(report, w.canReturn ? 'approve' : 'review')}
                      className="fm-btn bg-fm-warn text-base text-fm-ink"
                    >
                      <RotateCcw className="h-5 w-5" aria-hidden="true" />
                      <span>ส่งกลับขอแก้ไข</span>
                    </button>
                  )}
                  {w.unblock && (
                    <>
                      <button
                        type="button"
                        disabled={busyId === report.id || !w.unblock.ready}
                        onClick={() =>
                          runAction(
                            report,
                            {
                              action: 'unblock',
                              reportId: report.id,
                              notes: 'ผู้ดูแลระบบตรวจสอบความพร้อมบอดี้แล้ว',
                            },
                            `ปลดล็อกรายงาน ${report.groupName} เรียบร้อยแล้ว`
                          )
                        }
                        className="fm-btn fm-btn-danger text-base"
                      >
                        <Unlock className="h-5 w-5" aria-hidden="true" />
                        <span>ปลดล็อกให้ส่งต่อได้</span>
                      </button>
                      {!w.unblock.ready && (
                        <button type="button" onClick={onOpenGovernance} className="fm-btn fm-btn-secondary text-base">
                          ไปหน้าองค์กรและสิทธิ์
                        </button>
                      )}
                    </>
                  )}
                  <button
                    type="button"
                    onClick={() => onOpenReportForGroup(report.groupId)}
                    className="fm-btn fm-btn-secondary text-base"
                  >
                    <span>เปิดดูรายงานของกลุ่ม</span>
                  </button>
                </div>

                {result && (
                  <Notice tone={result.type === 'ok' ? 'success' : 'error'}>{result.text}</Notice>
                )}
              </div>
            </article>
          );
        }))}
      </section>

      {confirming && (
        <ConfirmDialog
          title={`อนุมัติรายงานของ ${confirming.groupName}`}
          confirmLabel="ยืนยันอนุมัติรายงาน"
          onCancel={closeConfirm}
          onConfirm={() => approve(confirming)}
        >
          <p>อนุมัติแล้วจะย้อนกลับไม่ได้</p>
        </ConfirmDialog>
      )}
    </div>
  );
}
