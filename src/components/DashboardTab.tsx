'use client';

import {
  CheckCircle2,
  Clock,
  Download,
  ShieldAlert,
  UserPlus,
  Users,
} from '@/components/icons';
import { useMemo } from 'react';
import type { WorkspacePayload } from '@/lib/types';
import { formatPeriodLabel } from '@/lib/period-label';
import { StatusBadge } from './StatusBadge';
import { BriefingView } from './briefing/BriefingView';
import { buildBriefing } from '@/lib/briefing';

export function DashboardTab({
  workspace,
  selectedPeriodId,
  onSelectPeriod,
  onNavigateTab,
  onOpenGroupReport,
  canOpenTab,
}: {
  workspace: WorkspacePayload;
  selectedPeriodId: string;
  onSelectPeriod: (periodId: string) => void;
  onNavigateTab: (tab: string) => void;
  onOpenGroupReport: (groupId: string) => void;
  /** True when this person's menu offers the screen, so a briefing item never links to a screen they lack. */
  canOpenTab: (tab: string) => boolean;
}) {
  const { metrics, selectedPeriod, periods, bodyBreakdown } = workspace.overview;
  const briefing = useMemo(() => buildBriefing(workspace, new Date()), [workspace]);
  const submissionRate =
    metrics.expectedReports > 0
      ? Math.round((metrics.submittedReports / metrics.expectedReports) * 100)
      : 0;

  return (
    <div className="space-y-6">
      <div className="max-w-3xl">
        <BriefingView
          title={formatPeriodLabel(selectedPeriod)}
          briefing={briefing}
          canOpen={(target) => canOpenTab(target.tab)}
          onOpen={(target, groupId) => {
            if (target.tab === 'report' && groupId) onOpenGroupReport(groupId);
            else onNavigateTab(target.tab);
          }}
        />
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <select
          aria-label="เลือกรอบสัปดาห์"
          value={selectedPeriodId}
          onChange={(e) => onSelectPeriod(e.target.value)}
          className="fm-input w-full sm:w-auto"
        >
          {periods.map((p) => {
            const statusLabel =
              p.status === 'open'
                ? 'เปิดรับรายงาน'
                : p.status === 'cutoff_reached'
                  ? 'ปิดรับแล้ว'
                  : p.status === 'brief_published'
                    ? 'สรุปผลแล้ว'
                    : 'ปิดรอบ';
            return (
              <option key={p.id} value={p.id}>
                {formatPeriodLabel(p)} · {statusLabel}
              </option>
            );
          })}
        </select>
        <a
          href={`/api/v1/insights?export=reports&periodId=${selectedPeriod.id}`}
          className="fm-btn fm-btn-secondary"
        >
          <Download className="h-5 w-5" aria-hidden="true" />
          <span>CSV รายงาน</span>
        </a>
      </div>

      <details className="fm-panel p-4 sm:p-5">
        <summary className="flex min-h-touch cursor-pointer items-center text-lg font-semibold text-fm-ink">
          ดูตัวเลขประจำสัปดาห์ทั้งหมด
        </summary>
        <div className="grid gap-6 pt-4 lg:grid-cols-12">
        {/* Right 2x2 Tactile KPI Matrix (5 cols) */}
        <section
          aria-label="ตัวชี้วัดหลักประจำสัปดาห์"
          className="fm-panel grid min-w-0 grid-cols-1 divide-y-2 divide-fm-ink overflow-hidden sm:grid-cols-2 sm:divide-y-0 lg:col-span-12"
        >
          <div className="flex flex-col justify-between border-b-2 border-fm-edge bg-fm-accent-soft p-5 sm:border-r-2">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-display text-lg font-extrabold text-fm-ink">
                รายงานที่ส่งแล้ว
              </h2>
              <CheckCircle2 className="h-5 w-5 text-fm-ink" aria-hidden="true" />
            </div>
            <div className="tabular-nums my-3 tabular-nums text-4xl font-extrabold text-fm-ink">
              {metrics.submittedReports}/{metrics.expectedReports}
            </div>
            <p className="text-sm font-bold text-fm-ink">
              กลุ่มพันธกิจใช้งานทั้งหมด {metrics.activeGroups} กลุ่ม
            </p>
          </div>

          <div className="flex flex-col justify-between border-b-2 border-fm-edge bg-fm-warn-soft p-5">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-display text-lg font-extrabold text-fm-ink">
                ค้างส่ง / ร่างส่วนตัว
              </h2>
              <Clock className="h-5 w-5 text-fm-ink" aria-hidden="true" />
            </div>
            <div className="tabular-nums my-3 tabular-nums text-4xl font-extrabold text-fm-ink">
              {metrics.missingReports}
            </div>
            <p className="text-sm font-bold text-fm-ink-secondary">
              ส่งหลังกำหนด 20:00 น. {metrics.lateReports} กลุ่ม
            </p>
          </div>

          <div className="flex flex-col justify-between bg-fm-info-soft p-5 sm:border-r-2 sm:border-fm-edge">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-display text-lg font-extrabold text-fm-ink">
                ผู้เข้าร่วมสัปดาห์นี้
              </h2>
              <Users className="h-5 w-5 text-fm-ink" aria-hidden="true" />
            </div>
            <div className="tabular-nums my-3 tabular-nums text-4xl font-extrabold text-fm-ink">
              {metrics.periodAttendance}
            </div>
            <p className="text-sm font-bold text-fm-ink">
              ผู้เยี่ยมใหม่ {metrics.newVisitors} · กลับมาเยี่ยม {metrics.returningVisitors}
            </p>
          </div>

          <div
            className={`flex flex-col justify-between p-5 ${
              metrics.blockedReports > 0 ? 'bg-fm-danger-soft' : 'bg-fm-paper'
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-display text-lg font-extrabold text-fm-ink">
                ติดปัญหาส่งต่อ
              </h2>
              {metrics.blockedReports > 0 ? (
                <ShieldAlert className="h-5 w-5 text-fm-danger" aria-hidden="true" />
              ) : (
                <UserPlus className="h-5 w-5 text-fm-ink" aria-hidden="true" />
              )}
            </div>
            <div className="tabular-nums my-3 tabular-nums text-4xl font-extrabold text-fm-ink">
              {metrics.blockedReports}
            </div>
            <p className="text-sm font-bold text-fm-ink-secondary">
              {metrics.blockedReports > 0
                ? 'รอผู้ดูแลระบบตรวจสอบและปลดล็อก'
                : 'เส้นทางอนุมัติปกติครบทุกบอดี้'}
            </p>
          </div>
        </section>
        </div>
      </details>

      {/* Live Group Rhythm Radar + Body Breakdown Ledger */}
      <div className="grid gap-6 lg:grid-cols-12">
        {/* Body Breakdown Ledger (7 cols) */}
        <section className="fm-panel min-w-0 overflow-hidden lg:col-span-7">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b-2 border-fm-edge bg-fm-paper-tint px-6 py-4">
            <h2 className="font-display text-2xl font-extrabold text-fm-ink">
              สรุปยอดแยกตามสายงานบอดี้
            </h2>
            <a
              href="/api/v1/insights?export=visitors"
              className="fm-btn fm-btn-secondary min-h-[48px] px-3.5 py-1.5 text-sm"
            >
              <Download className="h-4 w-4" aria-hidden="true" />
              <span>ส่งออก CSV ผู้เยี่ยม</span>
            </a>
          </div>

          {/* Mobile Stacked Cards (prevents horizontal table truncation on 390px screens) */}
          <div className="divide-y-2 divide-fm-ink md:hidden">
            {bodyBreakdown.map((b) => (
              <div key={b.bodyId} className="space-y-3 bg-fm-paper p-4">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-base font-extrabold text-fm-ink">{b.bodyName}</span>
                  <span className="rounded-md border border-fm-edge bg-fm-paper-tint px-2 py-0.5 tabular-nums text-sm font-bold text-fm-ink">
                    {b.bodyCode}
                  </span>
                </div>
                <div className="tabular-nums grid grid-cols-3 gap-2 text-center tabular-nums text-sm sm:grid-cols-5">
                  <div className="rounded-lg border border-fm-edge bg-fm-canvas p-2">
                    <div className="text-sm font-bold">ทั้งหมด</div>
                    <div className="font-extrabold">{b.expectedReports}</div>
                  </div>
                  <div className="rounded-lg border border-fm-edge bg-fm-canvas p-2">
                    <div className="text-sm font-bold">ส่งแล้ว</div>
                    <div className="font-extrabold text-fm-info">{b.submittedReports}</div>
                  </div>
                  <div className="rounded-lg border border-fm-edge bg-fm-canvas p-2">
                    <div className="text-sm font-bold">อนุมัติ</div>
                    <div className="font-extrabold text-fm-ok">{b.approvedReports}</div>
                  </div>
                  <div className="rounded-lg border border-fm-edge bg-fm-canvas p-2">
                    <div className="text-sm font-bold">ติดขัด</div>
                    <div className="font-extrabold text-fm-danger">{b.blockedReports}</div>
                  </div>
                  <div className="rounded-lg border border-fm-edge bg-fm-accent-soft p-2">
                    <div className="text-sm font-bold">คนรวม</div>
                    <div className="font-extrabold text-fm-ink">{b.attendance}</div>
                  </div>
                </div>
              </div>
            ))}
          </div>

          <div className="hidden overflow-x-auto md:block">
            <table className="w-full min-w-[580px] border-collapse text-left">
              <thead>
                <tr className="border-b-2 border-fm-edge bg-fm-canvas text-sm font-extrabold text-fm-ink">
                  <th className="py-3.5 pl-6 pr-4">บอดี้พันธกิจ</th>
                  <th className="px-3 py-3.5 text-right">ทั้งหมด</th>
                  <th className="px-3 py-3.5 text-right">ส่งแล้ว</th>
                  <th className="px-3 py-3.5 text-right">อนุมัติ</th>
                  <th className="px-3 py-3.5 text-right">ติดขัด</th>
                  <th className="py-3.5 pl-3 pr-6 text-right">ผู้เข้าร่วม</th>
                </tr>
              </thead>
              <tbody className="tabular-nums divide-y-2 divide-fm-ink text-base">
                {bodyBreakdown.map((b) => (
                  <tr key={b.bodyId} className="bg-white transition hover:bg-fm-canvas">
                    <td className="py-4 pl-6 pr-4 font-extrabold text-fm-ink">
                      {b.bodyName}
                      <span className="ml-2 rounded-md border border-fm-edge bg-fm-paper-tint px-2 py-0.5 tabular-nums text-sm font-bold text-fm-ink">
                        {b.bodyCode}
                      </span>
                    </td>
                    <td className="px-3 py-4 text-right tabular-nums font-bold">
                      {b.expectedReports}
                    </td>
                    <td className="px-3 py-4 text-right tabular-nums font-extrabold text-fm-info">
                      {b.submittedReports}
                    </td>
                    <td className="px-3 py-4 text-right tabular-nums font-extrabold text-fm-ok">
                      {b.approvedReports}
                    </td>
                    <td className="px-3 py-4 text-right tabular-nums font-extrabold text-fm-danger">
                      {b.blockedReports}
                    </td>
                    <td className="py-4 pl-3 pr-6 text-right tabular-nums text-lg font-extrabold text-fm-ink">
                      {b.attendance}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        {/* Live Group Feed Strip (5 cols) */}
        <section className="fm-panel min-w-0 overflow-hidden lg:col-span-5">
          <div className="flex items-center justify-between gap-2 border-b-2 border-fm-edge bg-fm-accent-soft px-6 py-4">
            <h2 className="font-display text-2xl font-extrabold text-fm-ink">
              รายชื่อกลุ่มบ้านทั้งหมด ({workspace.groups.length})
            </h2>
            <button
              type="button"
              onClick={() => onNavigateTab('map')}
              className="fm-btn fm-btn-secondary min-h-[48px] px-3.5 py-1.5 text-sm"
            >
              ดูแผนที่
            </button>
          </div>

          <div className="divide-y-2 divide-fm-ink">
            {workspace.groups.map((g) => (
              <button
                key={g.id}
                type="button"
                onClick={() => onOpenGroupReport(g.id)}
                className="flex w-full flex-wrap items-center justify-between gap-3 bg-fm-paper px-6 py-4 text-left transition-colors hover:bg-fm-canvas"
              >
                <div>
                  <div className="text-base font-extrabold text-fm-ink">{g.nameTh}</div>
                  <div className="text-sm font-medium text-fm-ink-secondary">
                    อ.{g.district} · {g.bodyName}
                  </div>
                </div>
                <StatusBadge
                  status={g.currentReport.status}
                  isBlocked={g.currentReport.isBlocked}
                  isLate={g.currentReport.isLate}
                />
              </button>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}
