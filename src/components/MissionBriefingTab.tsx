'use client';

/**
 * SCR-01 · Mission Briefing (FM-13 §4) — หน้าที่ตอบคำถาม "ตอนนี้พันธกิจเป็นอย่างไร และผมต้องทำอะไร?"
 * หลักการ: ข้อความนำ (See) → เรื่องที่ต้องสนใจเรียงตามความสำคัญ (Understand) →
 * action ตาม role (Act) → ลิงก์ไปรายละเอียด (Follow Through). ไม่มีกราฟหนัก ๆ บนหน้าแรก.
 * ข้อมูลทั้งหมดมาจาก WorkspacePayload ที่ server scope + mask (DEC-06) ให้แล้ว — หน้านี้ไม่เรียก API เพิ่ม.
 */

import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  ClipboardCheck,
  FileWarning,
  HeartHandshake,
  LayoutDashboard,
  Map as MapIcon,
  RotateCcw,
  ScrollText,
  ShieldAlert,
  Sparkles,
  UserRoundX,
  Users,
  FileEdit,
} from 'lucide-react';
import type { WorkspacePayload } from '@/lib/types';
import { StatusBadge } from './StatusBadge';

const REPORT_STATUS_TH: Record<string, string> = {
  approved: 'อนุมัติแล้ว',
  submitted: 'ส่งแล้ว · รอตรวจทาน',
  under_review: 'ผ่านตรวจทาน · รออนุมัติ',
  needs_revision: 'ส่งกลับขอแก้ไข',
  draft: 'ฉบับร่างส่วนตัว',
  not_submitted: 'ยังไม่ส่งรายงาน',
};

type Tone = 'coral' | 'amber' | 'cobalt' | 'emerald' | 'neutral';

const TONE_CLASSES: Record<Tone, string> = {
  coral: 'bg-[#FFE4E6] text-[#881337] border-[#141413]',
  amber: 'bg-[#FEF3C7] text-[#141413] border-[#141413]',
  cobalt: 'bg-[#DBEAFE] text-[#141413] border-[#141413]',
  emerald: 'bg-[#D1FAE5] text-[#141413] border-[#141413]',
  neutral: 'bg-white text-[#141413] border-[#141413]',
};

interface AttentionItem {
  id: string;
  Icon: typeof AlertTriangle;
  tone: Tone;
  title: string;
  detail: string;
  actionLabel?: string;
  onAction?: () => void;
}

interface RoleAction {
  id: string;
  Icon: typeof AlertTriangle;
  text: string;
  actionLabel?: string;
  onAction?: () => void;
}

export function MissionBriefingTab({
  workspace,
  selectedPeriodId,
  onSelectPeriod,
  onNavigateTab,
  onOpenGroupReport,
  onOpenGroup,
  canOpenReport = true,
  canOpenBrief = true,
  canOpenApprovals = true,
}: {
  workspace: WorkspacePayload;
  selectedPeriodId: string;
  onSelectPeriod: (periodId: string) => void;
  onNavigateTab: (tab: string) => void;
  onOpenGroupReport: (groupId: string) => void;
  onOpenGroup: (groupId: string) => void;
  canOpenReport?: boolean;
  canOpenBrief?: boolean;
  canOpenApprovals?: boolean;
}) {
  const { metrics, selectedPeriod, periods, bodyBreakdown } = workspace.overview;
  const actor = workspace.actor;
  const actorId = actor.user.id;
  const groupLeaderGroupIds = new Set(actor.groupLeaderGroupIds);
  const supervisorGroupIds = new Set(actor.supervisorGroupIds);
  const bodyLeaderBodies = new Set(actor.bodyLeaderBodyIds);
  const isAdmin =
    actor.user.systemRole === 'admin' || actor.user.systemRole === 'super_admin';
  const isPastor = actor.user.systemRole === 'mission_leader';

  const expected = metrics.expectedReports;
  const submissionRate = expected > 0 ? Math.round((metrics.submittedReports / expected) * 100) : 0;

  // FR-02.4: active groups without an active group leader (server already scoped `groups`).
  const leaderlessGroups = workspace.groups.filter(
    (g) =>
      g.status === 'active' &&
      !g.assignments.some((a) => a.roleType === 'group_leader' && a.accountStatus === 'active')
  );
  const pendingAssignmentGroups = workspace.groups.filter(
    (g) => g.assignmentStatus === 'pending_assignment'
  );
  const revisionReports = workspace.reports.filter(
    (r) => r.status === 'needs_revision' && !r.isDraftHidden
  );
  const urgentFollowUps = workspace.followUps.filter(
    (f) =>
      f.status === 'open' &&
      (f.priority === 'high' || (f.dueDate !== null && new Date(f.dueDate).getTime() < Date.now()))
  );
  const awaitingVisitors = workspace.visitors.filter((v) => v.followupStatus === 'awaiting_followup');
  const blockedCount = metrics.blockedReports;

  const watchGroups = workspace.groups
    .filter(
      (g) =>
        g.currentReport.isBlocked ||
        g.currentReport.status === 'needs_revision' ||
        g.currentReport.isLate
    )
    .slice(0, 8);

  // ---- ข้อความสรุปสถานการณ์ประจำสัปดาห์ (สร้างจาก metrics จริง) ----
  const summarySentences: string[] = [];
  if (expected === 0) {
    summarySentences.push(
      `รอบ ${selectedPeriod.periodKey} ยังไม่มีกลุ่มพันธกิจที่ต้องส่งรายงานในขอบเขตของคุณ`
    );
    if (metrics.openFollowUps > 0) {
      summarySentences.push(`มีงานเยี่ยมติดตามเปิดอยู่ ${metrics.openFollowUps} งาน`);
    }
  } else {
    const lead =
      submissionRate >= 90
        ? 'ข้อมูลครบเกือบทุกกลุ่ม'
        : submissionRate >= 70
          ? 'เริ่มยังขาดข้อมูลจากบางกลุ่ม'
          : 'ยังขาดข้อมูลจำนวนมาก — ควรเร่งก่อนปิดรอบ 20:00 น.';
    summarySentences.push(
      `กลุ่มส่งรายงานแล้ว ${metrics.submittedReports}/${expected} กลุ่ม (${submissionRate}%) — ${lead}`
    );
    const facts: string[] = [];
    if (metrics.missingReports > 0) {
      facts.push(
        `ค้างส่ง ${metrics.missingReports} กลุ่ม${
          metrics.lateReports > 0 ? ` (ส่งล่าช้า ${metrics.lateReports} กลุ่ม)` : ''
        }`
      );
    }
    if (blockedCount > 0) facts.push(`รายงานติดขัดรอปลดล็อก ${blockedCount} กลุ่ม`);
    if (revisionReports.length > 0) facts.push(`ถูกส่งกลับขอแก้ไข ${revisionReports.length} รายงาน`);
    if (facts.length > 0) summarySentences.push(facts.join(' · '));
    const life: string[] = [];
    if (metrics.heldMeetings > 0) {
      life.push(
        `จัดประชุมแล้ว ${metrics.heldMeetings} กลุ่ม${
          metrics.confirmedNotHeld > 0 ? ` (งดประชุม ${metrics.confirmedNotHeld})` : ''
        }`
      );
    }
    if (metrics.periodAttendance > 0) life.push(`ผู้เข้าร่วมรวม ${metrics.periodAttendance} คน`);
    if (metrics.newVisitors > 0 || metrics.returningVisitors > 0) {
      life.push(`ผู้เยี่ยมใหม่ ${metrics.newVisitors} คน · กลับมาเยี่ยม ${metrics.returningVisitors} คน`);
    }
    if (metrics.openFollowUps > 0) life.push(`งานเยี่ยมติดตามเปิดอยู่ ${metrics.openFollowUps} งาน`);
    if (life.length > 0) summarySentences.push(life.join(' · '));
  }

  // ---- เรื่องที่ต้องให้ความสนใจ เรียง P1 → P6 ----
  const attention: AttentionItem[] = [];
  if (blockedCount > 0) {
    attention.push({
      id: 'blocked',
      Icon: ShieldAlert,
      tone: 'coral',
      title: `รายงานติดขัดรอปลดล็อก ${blockedCount} กลุ่ม`,
      detail:
        'บอดี้ยังไม่มีหัวหน้าบอดี้ที่พร้อมอนุมัติ (CD-07) — ผู้ดูแลระบบต้องตรวจสอบและปลดล็อกก่อนส่งต่อ',
      actionLabel: canOpenApprovals ? 'เปิดคิวตรวจ/ปลดล็อก' : undefined,
      onAction: canOpenApprovals ? () => onNavigateTab('approvals') : undefined,
    });
  }
  if (revisionReports.length > 0) {
    attention.push({
      id: 'revision',
      Icon: RotateCcw,
      tone: 'amber',
      title: `รายงานถูกส่งกลับขอแก้ไข ${revisionReports.length} กลุ่ม`,
      detail: 'ผู้นำกลุ่มต้องแก้ไขตามเหตุผลแล้วส่งใหม่ภายในรอบนี้',
      actionLabel: canOpenReport ? 'ไปส่งรายงาน' : undefined,
      onAction: canOpenReport ? () => onNavigateTab('report') : undefined,
    });
  }
  if (leaderlessGroups.length > 0) {
    attention.push({
      id: 'leaderless',
      Icon: UserRoundX,
      tone: 'amber',
      title: `กลุ่มที่ยังไม่มีหัวหน้ากลุ่ม ${leaderlessGroups.length} กลุ่ม`,
      detail:
        'ต้องมอบหมายหัวหน้ากลุ่มเพื่อให้ส่งรายงานได้ครบวงจร (FR-02.4) — ผู้ดูแลระบบจัดการได้ที่ Organization & สิทธิ์',
      actionLabel: 'ดูกลุ่มเหล่านี้',
      onAction: () => onNavigateTab('groups'),
    });
  }
  if (pendingAssignmentGroups.length > 0) {
    attention.push({
      id: 'pending-assignment',
      Icon: Users,
      tone: 'cobalt',
      title: `กลุ่มรอมอบหมายผู้รับผิดชอบ ${pendingAssignmentGroups.length} กลุ่ม`,
      detail: 'ยังไม่มีผู้นำกลุ่ม/ผู้รับผิดชอบที่ใช้งานบัญชีได้',
      actionLabel: 'เปิดรายชื่อกลุ่ม',
      onAction: () => onNavigateTab('groups'),
    });
  }
  if (urgentFollowUps.length > 0) {
    attention.push({
      id: 'urgent-followups',
      Icon: HeartHandshake,
      tone: 'coral',
      title: `งานเยี่ยมติดตามเร่งด่วน/เกินกำหนด ${urgentFollowUps.length} งาน`,
      detail: 'รวมงานอัตโนมัติจากการขาดประชุม 2–3 สัปดาห์ และผู้มาใหม่ที่ยังไม่กลับ',
      actionLabel: 'เปิดงานดูแล',
      onAction: () => onNavigateTab('pastoral'),
    });
  }
  if (awaitingVisitors.length > 0) {
    attention.push({
      id: 'awaiting-visitors',
      Icon: Users,
      tone: 'cobalt',
      title: `ผู้มาใหม่รอติดตาม ${awaitingVisitors.length} คน`,
      detail: 'ยังอยู่ในสถานะ awaiting_followup — ต้องมีคนติดต่อตาม consent (PDPA) (PDPA/DEC-10)',
      actionLabel: 'เปิดงานดูแล',
      onAction: () => onNavigateTab('pastoral'),
    });
  }

  // ---- การดำเนินงานที่ควรทำต่อ (ตาม role) ----
  const roleActions: RoleAction[] = [];
  if (canOpenReport) {
    for (const g of workspace.groups.filter((grp) => groupLeaderGroupIds.has(grp.id))) {
      const statusLabel = g.currentReport.isBlocked
        ? 'ติดขัด (Blocked)'
        : (REPORT_STATUS_TH[g.currentReport.status] ?? g.currentReport.status);
      const actionable =
        !g.currentReport.isBlocked &&
        ['not_submitted', 'draft', 'needs_revision'].includes(g.currentReport.status);
      roleActions.push({
        id: `leader-${g.id}`,
        Icon: actionable ? FileEdit : CheckCircle2,
        text: `กลุ่ม ${g.nameTh} — รายงานสัปดาห์นี้: ${statusLabel}`,
        actionLabel: actionable ? (g.currentReport.status === 'needs_revision' ? 'แก้ไขและส่งใหม่' : 'ส่งรายงาน') : undefined,
        onAction: actionable ? () => onOpenGroupReport(g.id) : undefined,
      });
    }
  }
  if (canOpenApprovals && supervisorGroupIds.size > 0) {
    const pendingReview = workspace.reports.filter(
      (r) =>
        supervisorGroupIds.has(r.groupId) &&
        !r.isDraftHidden &&
        !r.isBlocked &&
        r.status === 'submitted'
    );
    if (pendingReview.length > 0) {
      roleActions.push({
        id: 'supervisor-review',
        Icon: ClipboardCheck,
        text: `มีรายงานรอคุณตรวจทาน ${pendingReview.length} รายการในกลุ่มที่รับผิดชอบ`,
        actionLabel: 'เปิดคิวตรวจทาน',
        onAction: () => onNavigateTab('approvals'),
      });
    }
  }
  if (canOpenApprovals && bodyLeaderBodies.size > 0) {
    const awaitingApproval = workspace.reports.filter(
      (r) =>
        r.bodyId !== null &&
        bodyLeaderBodies.has(r.bodyId) &&
        !r.isBlocked &&
        !r.isDraftHidden &&
        r.status === 'under_review' &&
        r.submittedByUserId !== actorId &&
        !(r.requiresSupervisorReview && !r.supervisorReviewedAt)
    );
    if (awaitingApproval.length > 0) {
      roleActions.push({
        id: 'body-approve',
        Icon: CheckCircle2,
        text: `รออนุมัติจากคุณ ${awaitingApproval.length} รายงาน (ผ่านตรวจทานแล้ว)`,
        actionLabel: 'เปิดคิวอนุมัติ',
        onAction: () => onNavigateTab('approvals'),
      });
    }
  }
  if (isAdmin && blockedCount > 0) {
    roleActions.push({
      id: 'admin-unblock',
      Icon: ShieldAlert,
      text: `รายงานติดขัด ${blockedCount} กลุ่ม ต้องให้คุณตรวจสอบและปลดล็อก`,
      actionLabel: 'ไปปลดล็อก',
      onAction: () => onNavigateTab('approvals'),
    });
  }
  if (canOpenBrief) {
    roleActions.push({
      id: 'brief',
      Icon: ScrollText,
      text: isPastor
        ? 'สรุปประชุม 20:30 (ภาพรวมองค์กร) พร้อมแล้ว'
        : 'สรุปประชุม 20:30 ของรอบนี้พร้อมใช้งาน',
      actionLabel: 'เปิดสรุปประชุม',
      onAction: () => onNavigateTab('brief'),
    });
  }

  const links: Array<{ id: string; label: string; Icon: typeof MapIcon; to: string }> = [
    { id: 'link-groups', label: 'People & Groups', Icon: Users, to: 'groups' },
  ];
  if (canOpenReport || canOpenApprovals) {
    links.push({
      id: 'link-reports',
      label: 'Mission Reports',
      Icon: FileEdit,
      to: canOpenApprovals ? 'approvals' : 'report',
    });
  }
  links.push({ id: 'link-care', label: 'Pastoral Care', Icon: HeartHandshake, to: 'pastoral' });
  links.push({ id: 'link-map', label: 'Mission Map', Icon: MapIcon, to: 'map' });
  links.push({
    id: 'link-meetings',
    label: 'Meeting & Insights',
    Icon: LayoutDashboard,
    to: canOpenBrief ? 'brief' : 'dashboard',
  });

  return (
    <div className="space-y-6">
      {/* Hero: หัวข้อ + ช่วงเวลา + Rhythm Bar + action หลักของ role */}
      <section className="fm-panel-ink min-w-0 p-5 sm:p-7">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h1 className="font-display flex items-center gap-2.5 text-3xl font-extrabold tracking-tight text-[#F0F4F8] sm:text-4xl">
              <Sparkles className="h-7 w-7 text-[#C8FF00]" aria-hidden="true" />
              <span>Mission Briefing</span>
            </h1>
            <p className="mt-2 text-base font-medium text-[#E2E8F0]">
              รอบ {selectedPeriod.periodKey} · จันทร์ {selectedPeriod.startDate} ถึงอาทิตย์{' '}
              {selectedPeriod.endDate} · ปิดรับรายงาน 20:00 น. · ประชุมสรุป 20:30 น.
            </p>
          </div>
          <span className="fm-sticker bg-[#FFB703] text-[#141413]">
            ส่งแล้ว {submissionRate}%
          </span>
        </div>

        {/* Signature: Live Mission Rhythm Bar (DESIGN.md) */}
        <div className="mt-5 border-y-2 border-[#27272A] py-4">
          <div className="flex items-center justify-between gap-3 text-base font-bold text-[#F0F4F8]">
            <span className="min-w-0">ความคืบหน้าการส่งรายงานในขอบเขตของคุณ</span>
            <span className="tabular-nums shrink-0 font-mono text-base text-[#C8FF00]">
              {metrics.submittedReports} / {expected} กลุ่ม
            </span>
          </div>
          <div className="mt-2.5 h-5 w-full overflow-hidden rounded-full border-2 border-[#F0F4F8] bg-[#27272A] p-0.5">
            <div
              className="h-full w-full origin-left rounded-full bg-[#C8FF00] transition-transform duration-300"
              style={{ transform: `scaleX(${Math.max(0.08, submissionRate / 100)})` }}
            />
          </div>
          <div className="tabular-nums mt-4 grid grid-cols-3 gap-3 text-left">
            <div className="border-r border-[#27272A] pr-2">
              <div className="font-mono text-2xl font-extrabold text-[#C8FF00]">
                {metrics.activeBodies}
              </div>
              <div className="text-base font-bold text-[#E2E8F0]">บอดี้ใช้งาน</div>
            </div>
            <div className="border-r border-[#27272A] pr-2">
              <div className="font-mono text-2xl font-extrabold text-[#F0F4F8]">
                {metrics.heldMeetings}
              </div>
              <div className="text-base font-bold text-[#E2E8F0]">
                จัดประชุม (งด {metrics.confirmedNotHeld})
              </div>
            </div>
            <div>
              <div className="font-mono text-2xl font-extrabold text-[#FFB703]">
                {metrics.openFollowUps}
              </div>
              <div className="text-base font-bold text-[#E2E8F0]">งานเยี่ยมติดตามเปิดอยู่</div>
            </div>
          </div>
        </div>

        <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2.5">
            {canOpenReport && (
              <button
                type="button"
                onClick={() => onNavigateTab('report')}
                className="fm-btn fm-btn-lime text-base"
              >
                <FileEdit className="h-5 w-5" aria-hidden="true" />
                <span>ส่งรายงานสัปดาห์นี้</span>
              </button>
            )}
            {canOpenBrief && (
              <button
                type="button"
                onClick={() => onNavigateTab('brief')}
                className="fm-btn border-[#F0F4F8] bg-[#27272A] text-base text-[#F0F4F8] hover:bg-[#1D4ED8]"
              >
                <ScrollText className="h-5 w-5" aria-hidden="true" />
                <span>สรุปประชุม 20:30</span>
              </button>
            )}
          </div>
          <select
            aria-label="เลือกรอบสัปดาห์"
            value={selectedPeriodId}
            onChange={(e) => onSelectPeriod(e.target.value)}
            className="min-h-[48px] w-full max-w-full rounded-xl border-2 border-[#F0F4F8] bg-[#27272A] px-3 py-2 text-base font-bold text-[#F0F4F8] sm:w-auto"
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
                <option key={p.id} value={p.id} className="bg-[#141413] text-[#F0F4F8]">
                  {p.periodKey} ({p.startDate} – {p.endDate}) {statusLabel}
                </option>
              );
            })}
          </select>
        </div>
      </section>

      {/* ข้อความสรุปสถานการณ์ */}
      <section className="fm-panel p-5 sm:p-6" aria-label="สรุปสถานการณ์ประจำสัปดาห์">
        <h2 className="font-display text-xl font-extrabold text-[#141413] sm:text-2xl">
          สรุปสถานการณ์ประจำสัปดาห์
        </h2>
        <div className="mt-2 space-y-1.5">
          {summarySentences.map((line, i) => (
            <p key={i} className="text-base font-medium leading-relaxed text-[#27272A] sm:text-lg">
              {line}
            </p>
          ))}
        </div>
      </section>

      {/* เรื่องที่ต้องให้ความสนใจ (เรียงความสำคัญ) */}
      <section className="fm-panel overflow-hidden" aria-label="เรื่องที่ต้องให้ความสนใจ">
        <div className="flex items-center justify-between gap-2 border-b-2 border-[#141413] bg-[#E2E8F0] px-5 py-3.5 sm:px-6">
          <h2 className="font-display text-xl font-extrabold text-[#141413]">
            เรื่องที่ต้องให้ความสนใจ
          </h2>
          <span className="fm-sticker bg-white text-[#141413]">{attention.length} รายการ</span>
        </div>
        {attention.length === 0 ? (
          <div className="bg-[#D1FAE5] p-6 text-center">
            <CheckCircle2 className="mx-auto h-8 w-8 text-[#047857]" aria-hidden="true" />
            <p className="mt-2 text-lg font-extrabold text-[#141413]">
              ไม่มีเรื่องเร่งด่วนในขอบเขตของคุณสัปดาห์นี้
            </p>
            <p className="mt-1 text-base font-medium text-[#27272A]">
              ทุกการส่งรายงานและการอนุมัติเดินครบตามเส้นทาง — กดอ่านรายละเอียดได้ที่ลิงก์ด้านล่าง
            </p>
          </div>
        ) : (
          <ul className="divide-y-2 divide-[#141413]">
            {attention.map((item, index) => (
              <li key={item.id} className={`flex flex-col gap-3 p-5 sm:flex-row sm:items-center ${TONE_CLASSES[item.tone]}`}>
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border-2 border-[#141413] bg-white font-mono text-base font-extrabold text-[#141413]">
                  {index + 1}
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <item.Icon className="h-5 w-5 shrink-0" aria-hidden="true" />
                    <h3 className="text-lg font-extrabold">{item.title}</h3>
                  </div>
                  <p className="mt-1 text-base font-medium">{item.detail}</p>
                </div>
                {item.actionLabel && item.onAction && (
                  <button
                    type="button"
                    onClick={item.onAction}
                    className="fm-btn fm-btn-paper shrink-0 text-base"
                  >
                    <span>{item.actionLabel}</span>
                    <ArrowRight className="h-5 w-5" aria-hidden="true" />
                  </button>
                )}
              </li>
            ))}
          </ul>
        )}
      </section>

      {/* กลุ่มที่ต้องติดตาม */}
      <section className="fm-panel overflow-hidden" aria-label="กลุ่มที่ต้องติดตาม">
        <div className="flex items-center justify-between gap-2 border-b-2 border-[#141413] bg-[#C8FF00] px-5 py-3.5 sm:px-6">
          <h2 className="font-display text-xl font-extrabold text-[#141413]">กลุ่มที่ต้องติดตาม</h2>
          <button
            type="button"
            onClick={() => onNavigateTab('groups')}
            className="fm-btn fm-btn-paper min-h-[48px] px-3.5 py-1.5 text-base"
          >
            เปิดรายชื่อกลุ่ม
          </button>
        </div>
        {watchGroups.length === 0 ? (
          <div className="p-6 text-center">
            <p className="text-lg font-extrabold text-[#141413]">
              ไม่มีกลุ่มที่ติดขัด ถูกส่งกลับ หรือส่งล่าช้าสัปดาห์นี้
            </p>
          </div>
        ) : (
          <ul className="divide-y-2 divide-[#141413]">
            {watchGroups.map((g) => (
              <li key={g.id}>
                <button
                  type="button"
                  onClick={() => onOpenGroup(g.id)}
                  className="flex w-full flex-wrap items-center justify-between gap-3 bg-white px-5 py-4 text-left transition hover:bg-[#F0F4F8] sm:px-6"
                >
                  <div className="min-w-0">
                    <div className="text-base font-extrabold text-[#141413] sm:text-lg">
                      {g.nameTh}
                    </div>
                    <div className="text-base font-medium text-[#27272A]">
                      อ.{g.district} · {g.bodyName}
                      {g.currentReport.isBlocked && g.currentReport.blockedReason
                        ? ` · ${g.currentReport.blockedReason}`
                        : ''}
                    </div>
                  </div>
                  <StatusBadge
                    status={g.currentReport.status}
                    isBlocked={g.currentReport.isBlocked}
                    isLate={g.currentReport.isLate}
                  />
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>

      {/* การดำเนินงานที่ควรทำต่อ (ตาม role) */}
      {roleActions.length > 0 && (
        <section className="fm-panel overflow-hidden" aria-label="สิ่งที่ควรทำต่อ">
          <div className="border-b-2 border-[#141413] bg-[#E2E8F0] px-5 py-3.5 sm:px-6">
            <h2 className="font-display text-xl font-extrabold text-[#141413]">
              สิ่งที่ควรทำต่อสำหรับคุณ
            </h2>
          </div>
          <ul className="divide-y-2 divide-[#141413]">
            {roleActions.map((action) => (
              <li
                key={action.id}
                className="flex flex-col gap-3 bg-white p-5 sm:flex-row sm:items-center sm:px-6"
              >
                <action.Icon className="h-5 w-5 shrink-0 text-[#27272A]" aria-hidden="true" />
                <p className="min-w-0 flex-1 text-base font-bold text-[#141413] sm:text-lg">
                  {action.text}
                </p>
                {action.actionLabel && action.onAction && (
                  <button
                    type="button"
                    onClick={action.onAction}
                    className="fm-btn fm-btn-lime shrink-0 text-base"
                  >
                    <span>{action.actionLabel}</span>
                    <ArrowRight className="h-5 w-5" aria-hidden="true" />
                  </button>
                )}
              </li>
            ))}
          </ul>
        </section>
      )}

      {/* ลิงก์ไปรายละเอียด + บริบทบอดี้ย่อ */}
      <section className="fm-panel p-5 sm:p-6" aria-label="ลิงก์ ดูข้อมูลรายละเอียด">
        <h2 className="font-display text-xl font-extrabold text-[#141413]">
          ไปดูข้อมูลรายละเอียด
        </h2>
        <div className="mt-3 flex flex-wrap gap-2.5">
          {links.map((link) => (
            <button
              key={link.id}
              type="button"
              onClick={() => onNavigateTab(link.to)}
              className="fm-btn fm-btn-paper text-base"
            >
              <link.Icon className="h-5 w-5" aria-hidden="true" />
              <span>{link.label}</span>
            </button>
          ))}
          <button
            type="button"
            onClick={() => onNavigateTab('dashboard')}
            className="fm-btn fm-btn-paper text-base"
          >
            <LayoutDashboard className="h-5 w-5" aria-hidden="true" />
            <span>ภาพรวมรายรอบ + ตารางรายบอดี้</span>
          </button>
        </div>
        {bodyBreakdown.length > 0 && (
          <p className="mt-3 text-base font-medium text-[#3F3F46]">
            บอดี้ที่ ACTIVE ในขอบเขต: {bodyBreakdown.map((b) => b.bodyName).join(' · ')}
          </p>
        )}
      </section>
    </div>
  );
}
