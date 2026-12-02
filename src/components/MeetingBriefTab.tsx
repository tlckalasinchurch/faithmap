'use client';

import { useState } from 'react';
import { Check, Copy, FileText, Lock, Sparkles } from '@/components/icons';
import { apiRequest } from '@/lib/api-client';
import { formatPeriodLabel } from '@/lib/period-label';
import type { WorkspacePayload } from '@/lib/types';

export function MeetingBriefTab({
  workspace,
  onRefresh,
}: {
  workspace: WorkspacePayload;
  onRefresh: () => Promise<void>;
}) {
  const [selectedBriefId, setSelectedBriefId] = useState<string>(
    workspace.briefs[0]?.id ?? ''
  );
  const [generating, setGenerating] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const brief =
    workspace.briefs.find((b) => b.id === selectedBriefId) || workspace.briefs[0];
  const canGenerate =
    workspace.actor.user.systemRole === 'admin' ||
    workspace.actor.user.systemRole === 'super_admin' ||
    workspace.actor.user.systemRole === 'mission_leader' ||
    workspace.actor.bodyLeaderBodyIds.length > 0;

  async function handleGenerateCurrentBrief() {
    setGenerating(true);
    setFeedback(null);
    try {
      const res = await apiRequest<{ brief: { id: string } }>('/api/v1/insights', {
        method: 'POST',
        body: {
          action: 'generate_brief',
          periodId: workspace.overview.selectedPeriod.id,
        },
      });
      setSelectedBriefId(res.brief.id);
      setFeedback('สร้างสรุปประชุมผู้บริหาร (Immutable Snapshot) เรียบร้อยแล้ว');
      await onRefresh();
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : 'ไม่สามารถสร้างสรุปประชุมได้');
    } finally {
      setGenerating(false);
    }
  }

  const s = (brief?.sectionsJson ?? {}) as Record<string, unknown>;
  const subHealth = (s.section2SubmissionHealth ?? {}) as Record<string, number>;
  const attTrend = (s.section3AttendanceTrend ?? {}) as Record<string, number>;
  const bodyRows = Array.isArray(s.section4BodyBreakdown)
    ? (s.section4BodyBreakdown as Array<Record<string, unknown>>)
    : [];
  const lateMissing = Array.isArray(s.section5LateAndMissingGroups)
    ? (s.section5LateAndMissingGroups as string[])
    : [];
  const blockedList = Array.isArray(s.section6BlockedAndEscalations)
    ? (s.section6BlockedAndEscalations as string[])
    : [];
  const visitorSummary = (s.section7NewVisitorsSummary ?? {}) as Record<string, number>;
  const openFollowUps = Array.isArray(s.section8OpenFollowUps)
    ? (s.section8OpenFollowUps as string[])
    : [];
  const prayerThemes = Array.isArray(s.section9PrayerAndCareThemes)
    ? (s.section9PrayerAndCareThemes as string[])
    : [];
  const actionDecisions = Array.isArray(s.section10ActionDecisions)
    ? (s.section10ActionDecisions as string[])
    : [];

  async function handleCopySummary() {
    if (!brief) return;
    const text = [
      `⚡ สรุปประชุมผู้นำพันธกิจบ้าน จ.กาฬสินธุ์ (${brief.periodKey})`,
      `• ส่งรายงาน: ${subHealth.submitted ?? 0}/${subHealth.expected ?? 0} (อนุมัติ ${subHealth.approved ?? 0})`,
      `• ผู้เข้าร่วมรวม: ${attTrend.periodAttendance ?? 0} ท่าน (ผู้เยี่ยมใหม่ ${attTrend.newVisitors ?? 0})`,
      `• ข้อเสนอตัดสินใจ: ${actionDecisions.join(' | ') || '-'}`,
    ].join('\n');
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setFeedback('คัดลอกข้อความไม่สำเร็จ');
    }
  }

  return (
    <div className="space-y-6">
      <section className="fm-panel-deep flex flex-col justify-between gap-4 p-6 sm:flex-row sm:items-center">
        <div>
          <h1 className="font-display text-3xl font-extrabold text-fm-canvas">
            สรุปประชุมผู้นำวันอาทิตย์ 20:30 น. (10 หัวข้อ)
          </h1>
          <p className="mt-1.5 text-base font-medium text-fm-paper-tint">
            บันทึกสรุปประจำสัปดาห์สำหรับผู้นำและศิษยาภิบาล (ซ่อนข้อมูลส่วนตัวรายบุคคล)
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {workspace.briefs.length > 0 && (
            <select
              aria-label="เลือกฉบับสรุปประชุม"
              value={brief?.id ?? ''}
              onChange={(e) => setSelectedBriefId(e.target.value)}
              className="min-h-[48px] rounded-xl border border-fm-canvas bg-fm-ink-secondary px-4 py-2 text-base font-bold text-fm-canvas"
            >
              {workspace.briefs.map((b) => (
                <option key={b.id} value={b.id} className="bg-fm-ink text-fm-canvas">
                  {formatPeriodLabel(b)}
                </option>
              ))}
            </select>
          )}

          {brief && (
            <button
              type="button"
              onClick={handleCopySummary}
              className="fm-btn fm-btn-secondary text-sm"
            >
              {copied ? (
                <Check className="h-4 w-4 text-fm-ok" aria-hidden="true" />
              ) : (
                <Copy className="h-4 w-4" aria-hidden="true" />
              )}
              <span>{copied ? 'คัดลอกเข้า LINE แล้ว!' : 'คัดลอกส่งแชตผู้นำ'}</span>
            </button>
          )}

          {canGenerate && (
            <button
              type="button"
              disabled={generating}
              onClick={handleGenerateCurrentBrief}
              className="fm-btn fm-btn-primary text-base"
            >
              <Sparkles className="h-5 w-5" aria-hidden="true" />
              <span>
                {generating
                  ? 'กำลังบันทึก…'
                  : `ออกรายงานสรุป${formatPeriodLabel(workspace.overview.selectedPeriod)}`}
              </span>
            </button>
          )}
        </div>
      </section>

      {feedback && (
        <div className="fm-panel bg-fm-accent-soft p-4 text-base font-extrabold text-fm-ink">
          {feedback}
        </div>
      )}

      {!brief ? (
        <div className="fm-panel p-8 text-center text-lg font-bold text-fm-ink-secondary">
          <FileText className="mx-auto mb-3 h-10 w-10 text-fm-ink" aria-hidden="true" />
          <p>ยังไม่มีเอกสารสรุปประชุมสำหรับบทบาทของคุณหรือรอบที่เลือก</p>
        </div>
      ) : (
        <section className="fm-panel overflow-hidden">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b-2 border-fm-edge bg-fm-paper-tint px-6 py-4">
            <div>
              <h2 className="font-display text-2xl font-extrabold text-fm-ink">
                หัวข้อที่ 1 · ภาพรวม: {String(s.section1Overview ?? brief.periodKey)}
              </h2>
              <p className="tabular-nums text-sm font-bold text-fm-ink-secondary">
                สร้างเมื่อ {new Date(brief.generatedAt).toLocaleString('th-TH')}
              </p>
            </div>
            <span className="fm-sticker bg-fm-accent-soft text-fm-ink">
              <Lock className="h-4 w-4" aria-hidden="true" />
              <span>บันทึกถาวรแล้ว</span>
            </span>
          </div>

          <div className="grid divide-y-2 divide-fm-ink md:grid-cols-2 md:divide-y-0">
            <div className="border-b-2 border-fm-edge bg-white p-5 md:border-r-2">
              <h3 className="font-display text-lg font-extrabold text-fm-ink">
                หัวข้อที่ 2 · ภาพรวมการส่งรายงาน
              </h3>
              <p className="tabular-nums mt-2 tabular-nums text-base font-bold text-fm-ink-secondary">
                ต้องส่ง {subHealth.expected ?? 0} · ส่งแล้ว {subHealth.submitted ?? 0} · อนุมัติแล้ว{' '}
                {subHealth.approved ?? 0} · ค้างส่ง {subHealth.missing ?? 0}
              </p>
            </div>

            <div className="border-b-2 border-fm-edge bg-fm-info-soft p-5">
              <h3 className="font-display text-lg font-extrabold text-fm-ink">
                หัวข้อที่ 3 · สถิติผู้เข้าร่วมประจำสัปดาห์
              </h3>
              <p className="tabular-nums mt-2 tabular-nums text-base font-bold text-fm-ink">
                ผู้เข้าร่วมรวม {attTrend.periodAttendance ?? 0} ท่าน · ผู้เยี่ยมใหม่{' '}
                {attTrend.newVisitors ?? 0} · กลับมาเยี่ยม {attTrend.returningVisitors ?? 0}
              </p>
            </div>

            <div className="border-b-2 border-fm-edge bg-fm-canvas p-5 md:col-span-2">
              <h3 className="font-display text-lg font-extrabold text-fm-ink">
                หัวข้อที่ 4 · สรุปแยกตามบอดี้พันธกิจ
              </h3>
              <div className="mt-3 grid gap-3 sm:grid-cols-2">
                {bodyRows.map((row, idx) => (
                  <div
                    key={idx}
                    className="rounded-xl border border-fm-edge bg-white px-4 py-3 text-base font-bold text-fm-ink"
                  >
                    <span className="font-extrabold">{String(row.bodyName)}</span>: กลุ่ม{' '}
                    {String(row.activeGroups)} · อนุมัติ {String(row.approved)} · ผู้เข้าร่วม{' '}
                    {String(row.attendance)}
                  </div>
                ))}
              </div>
            </div>

            <div className="border-b-2 border-fm-edge bg-white p-5 md:border-r-2">
              <h3 className="font-display text-lg font-extrabold text-fm-ink">
                หัวข้อที่ 5 · กลุ่มที่ส่งช้าหรือยังไม่ส่ง
              </h3>
              <ul className="mt-2 list-disc space-y-1 pl-5 text-base font-medium text-fm-ink-secondary">
                {lateMissing.length > 0 ? (
                  lateMissing.map((item, i) => <li key={i}>{item}</li>)
                ) : (
                  <li>ส่งครบตรงเวลาทุกกลุ่ม</li>
                )}
              </ul>
            </div>

            <div className="border-b-2 border-fm-edge bg-fm-danger-soft p-5">
              <h3 className="font-display text-lg font-extrabold text-fm-danger-ink">
                หัวข้อที่ 6 · รายการติดปัญหาส่งต่อ
              </h3>
              <ul className="mt-2 list-disc space-y-1 pl-5 text-base font-bold text-fm-danger-ink">
                {blockedList.length > 0 ? (
                  blockedList.map((item, i) => <li key={i}>{item}</li>)
                ) : (
                  <li>ไม่มีรายการติดขัด</li>
                )}
              </ul>
            </div>

            <div className="border-b-2 border-fm-edge bg-white p-5 md:border-r-2">
              <h3 className="font-display text-lg font-extrabold text-fm-ink">
                หัวข้อที่ 7 · สรุปผู้เยี่ยมใหม่
              </h3>
              <p className="mt-2 text-base font-medium text-fm-ink-secondary">
                ผู้เยี่ยมใหม่ {visitorSummary.totalNewVisitors ?? 0} ท่าน · กลับมาเยี่ยม{' '}
                {visitorSummary.returningVisitors ?? 0} ท่าน (ไม่เปิดเผยชื่อและเบอร์โทรรายบุคคล)
              </p>
            </div>

            <div className="border-b-2 border-fm-edge bg-white p-5">
              <h3 className="font-display text-lg font-extrabold text-fm-ink">
                หัวข้อที่ 8 · งานเยี่ยมติดตามที่เปิดอยู่
              </h3>
              <ul className="mt-2 list-disc space-y-1 pl-5 text-base font-medium text-fm-ink-secondary">
                {openFollowUps.length > 0 ? (
                  openFollowUps.map((f, i) => <li key={i}>{f}</li>)
                ) : (
                  <li>ไม่มีรายการติดตามค้าง</li>
                )}
              </ul>
            </div>

            <div className="bg-white p-5 md:border-r-2 md:border-fm-edge">
              <h3 className="font-display text-lg font-extrabold text-fm-ink">
                หัวข้อที่ 9 · หัวข้ออธิษฐานและการอภิบาล
              </h3>
              <ul className="mt-2 list-disc space-y-1 pl-5 text-base font-medium text-fm-ink-secondary">
                {prayerThemes.map((t, i) => (
                  <li key={i}>{t}</li>
                ))}
              </ul>
            </div>

            <div className="bg-fm-accent-soft p-5">
              <h3 className="font-display text-lg font-extrabold text-fm-ink">
                หัวข้อที่ 10 · ข้อเสนอเพื่อการตัดสินใจในที่ประชุม
              </h3>
              <ul className="mt-2 list-disc space-y-1 pl-5 text-base font-extrabold text-fm-ink">
                {actionDecisions.map((d, i) => (
                  <li key={i}>{d}</li>
                ))}
              </ul>
            </div>
          </div>
        </section>
      )}
    </div>
  );
}
