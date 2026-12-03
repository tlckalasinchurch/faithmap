'use client';

/**
 * SCR-02/03/04 · People & Groups (FM-13 §4) — Group Directory + Group Detail + Member Profile drawer.
 * ข้อมูลทั้งหมดมาจาก WorkspacePayload ที่ server scope + mask (DEC-06) ให้แล้ว — หน้านี้ไม่เรียก API เพิ่ม
 * และไม่มีสิทธิ์ใหม่: server เป็นตัวชี้ขาด (canAccessGroup), ฝั่ง UI เพียงซ่อนปุ่มที่กดไม่ได้
 * Deep link: ?tab=groups&group=<groupId> — สถานะการเลือกถูกคุมโดย FaithMapApp (URL เป็น single source of truth)
 */

import { useEffect, useMemo, useState, type ReactNode } from 'react';
import {
  ArrowLeft,
  CalendarDays,
  EyeOff,
  FileEdit,
  HeartHandshake,
  MapPin,
  Search,
  Users,
  X,
} from 'lucide-react';
import type { AssignmentRole, MemberView, WorkspacePayload } from '@/lib/types';
import { StatusBadge } from './StatusBadge';

const DAYS = ['', 'จันทร์', 'อังคาร', 'พุธ', 'พฤหัสบดี', 'ศุกร์', 'เสาร์', 'อาทิตย์'];

const ROLE_TH: Record<AssignmentRole, string> = {
  group_leader: 'หัวหน้ากลุ่ม',
  care_leader: 'ผู้ดูแลแคร์',
  coordinator: 'ผู้ประสานงาน',
  body_leader: 'หัวหน้าบอดี้',
  other_authorized: 'ผู้รับผิดชอบอื่น',
};

const STATUS_OPTIONS: Array<{ value: string; label: string }> = [
  { value: 'ALL', label: 'ทุกสถานะ' },
  { value: 'not_submitted', label: 'ยังไม่ส่งรายงาน' },
  { value: 'draft', label: 'ฉบับร่าง (ส่วนตัว)' },
  { value: 'submitted', label: 'ส่งแล้ว · รอตรวจ' },
  { value: 'under_review', label: 'ผ่านตรวจทาน · รออนุมัติ' },
  { value: 'approved', label: 'อนุมัติแล้ว' },
  { value: 'needs_revision', label: 'ส่งกลับขอแก้ไข' },
  { value: 'blocked', label: 'ติดขัด (Blocked)' },
];

function meetingLabel(dayOfWeek: number | null, timeLocal: string | null): string {
  if (dayOfWeek === null) return 'ยังไม่กำหนดวันประชุม';
  const day = DAYS[dayOfWeek] ?? '';
  return `วัน${day}${timeLocal ? ` · ${timeLocal} น.` : ''}`;
}

function statusMatches(statusFilter: string, g: WorkspacePayload['groups'][number]): boolean {
  if (statusFilter === 'ALL') return true;
  if (statusFilter === 'blocked') return g.currentReport.isBlocked;
  if (statusFilter === 'not_submitted') {
    return g.currentReport.status === 'not_submitted' && !g.currentReport.isBlocked;
  }
  return g.currentReport.status === statusFilter;
}

export function GroupsTab({
  workspace,
  selectedGroupId,
  onSelectGroup,
  onNavigateTab,
  onOpenGroupReport,
  canOpenReport = true,
}: {
  workspace: WorkspacePayload;
  selectedGroupId: string | null;
  onSelectGroup: (groupId: string | null) => void;
  onNavigateTab: (tab: string) => void;
  onOpenGroupReport: (groupId: string) => void;
  canOpenReport?: boolean;
}) {
  const [search, setSearch] = useState('');
  const [bodyFilter, setBodyFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [leaderFilter, setLeaderFilter] = useState<'ALL' | 'WITH' | 'WITHOUT'>('ALL');
  const [selectedMember, setSelectedMember] = useState<MemberView | null>(null);

  const actor = workspace.actor;
  const isAdmin =
    actor.user.systemRole === 'admin' || actor.user.systemRole === 'super_admin';
  const groupLeaderGroupIds = new Set(actor.groupLeaderGroupIds);
  const supervisorGroupIds = new Set(actor.supervisorGroupIds);
  const bodyLeaderBodies = new Set(actor.bodyLeaderBodyIds);

  // ปิด Member drawer ด้วย Esc (พฤติกรรมเดียวกับ notification inbox ของแอป)
  useEffect(() => {
    if (!selectedMember) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setSelectedMember(null);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [selectedMember]);

  // เปลี่ยนกลุ่มแล้วต้องปิด drawer ของกลุ่มเก่าเสมอ
  useEffect(() => {
    setSelectedMember(null);
  }, [selectedGroupId]);

  const filteredGroups = useMemo(() => {
    const q = search.trim().toLowerCase();
    return workspace.groups
      .filter((g) => {
        if (bodyFilter !== 'ALL' && (g.bodyId ?? '') !== bodyFilter) return false;
        if (!statusMatches(statusFilter, g)) return false;
        const hasLeader = g.assignments.some(
          (a) => a.roleType === 'group_leader' && a.accountStatus === 'active'
        );
        if (leaderFilter === 'WITH' && !hasLeader) return false;
        if (leaderFilter === 'WITHOUT' && hasLeader) return false;
        if (q.length > 0) {
          const haystack = [
            g.nameTh,
            g.groupCode,
            g.district,
            g.subdistrict ?? '',
            g.village ?? '',
            g.bodyName,
          ]
            .join(' ')
            .toLowerCase();
          if (!haystack.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => a.nameTh.localeCompare(b.nameTh, 'th'));
  }, [workspace.groups, search, bodyFilter, statusFilter, leaderFilter]);

  const selectedGroup = selectedGroupId
    ? (workspace.groups.find((g) => g.id === selectedGroupId) ?? null)
    : null;

  // ---------- Member drawer (SCR-04) ----------
  let memberDrawer: ReactNode = null;
  if (selectedMember) {
    const m = selectedMember;
    memberDrawer = (
      <div
          role="dialog"
          aria-modal="true"
          aria-label="ข้อมูลสมาชิก"
          onClick={(e) => {
            if (e.target === e.currentTarget) setSelectedMember(null);
          }}
          className="fixed inset-0 z-50 flex justify-end bg-[#141413]/70"
        >
          <div className="flex h-full w-full max-w-md flex-col border-l-4 border-[#141413] bg-[#F0F4F8]">
            <div className="flex items-center justify-between gap-2 border-b-2 border-[#141413] bg-[#C8FF00] p-4">
              <div className="min-w-0">
                <h2 className="font-display truncate text-xl font-extrabold text-[#141413]">
                  {m.displayName}
                </h2>
                <p className="text-base font-bold text-[#141413]">โปรไฟล์สมาชิก</p>
              </div>
              <button
                type="button"
                aria-label="ปิดข้อมูลสมาชิก"
                onClick={() => setSelectedMember(null)}
                className="fm-btn fm-btn-paper min-h-[48px] min-w-[48px] shrink-0 p-2"
              >
                <X className="h-5 w-5" aria-hidden="true" />
              </button>
            </div>

            <div className="flex-1 space-y-4 overflow-y-auto p-4">
              <section className="fm-panel space-y-3 p-4">
                <div className="flex flex-wrap items-center gap-2">
                  <span
                    className={`fm-sticker ${
                      m.membershipStatus === 'active'
                        ? 'bg-[#D1FAE5] text-[#141413]'
                        : 'bg-[#E2E8F0] text-[#141413]'
                    }`}
                  >
                    {m.membershipStatus === 'active' ? 'กำลังเป็นสมาชิก' : m.membershipStatus}
                  </span>
                  <span className="fm-sticker bg-white text-[#141413]">
                    {m.membershipRole || 'สมาชิก'}
                  </span>
                </div>
                <dl className="tabular-nums space-y-2 text-base font-medium text-[#141413]">
                  <div className="flex justify-between gap-3">
                    <dt className="font-bold text-[#3F3F46]">รหัสสมาชิก</dt>
                    <dd className="font-mono font-extrabold">{m.memberCode}</dd>
                  </div>
                  <div className="flex justify-between gap-3">
                    <dt className="font-bold text-[#3F3F46]">กลุ่ม</dt>
                    <dd className="text-right font-extrabold">{m.groupName}</dd>
                  </div>
                </dl>
              </section>

              <section className="fm-panel space-y-2 p-4">
                <h3 className="font-display text-lg font-extrabold text-[#141413]">
                  ช่องทางติดต่อ
                </h3>
                {m.piiMasked ? (
                  <div className="flex items-start gap-2.5 rounded-xl border-2 border-[#141413] bg-[#E2E8F0] p-3 text-base font-bold text-[#141413]">
                    <EyeOff className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" />
                    <span>
                      ข้อมูลส่วนตัวปิดบังตามนโยบาย DEC-06 — เห็นเฉพาะผู้รับผิดชอบกลุ่มนี้โดยตรง
                      หัวหน้าบอดี้ในบอดี้เดียวกัน และผู้ดูแลระบบ
                    </span>
                  </div>
                ) : (
                  <dl className="tabular-nums space-y-2 text-base font-medium text-[#141413]">
                    <div className="flex justify-between gap-3">
                      <dt className="font-bold text-[#3F3F46]">โทรศัพท์</dt>
                      <dd className="font-mono font-extrabold">{m.phone ?? '—'}</dd>
                    </div>
                    <div className="flex justify-between gap-3">
                      <dt className="font-bold text-[#3F3F46]">อีเมล</dt>
                      <dd className="text-right font-extrabold">{m.email ?? '—'}</dd>
                    </div>
                  </dl>
                )}
              </section>

              <section className="fm-panel space-y-2 p-4">
                <h3 className="font-display text-lg font-extrabold text-[#141413]">
                  การดูแลและติดตาม
                </h3>
                <p className="text-base font-medium text-[#27272A]">
                  งานเยี่ยมติดตามของผู้มาใหม่/สมาชิกกลุ่มนี้อยู่ในพื้นที่ Pastoral Care และประวัติการเข้าร่วมอ่านได้จากรายงานสัปดาห์ (สำหรับ role ที่มีสิทธิ์)
                </p>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedMember(null);
                      onNavigateTab('pastoral');
                    }}
                    className="fm-btn fm-btn-violet text-base"
                  >
                    <HeartHandshake className="h-5 w-5" aria-hidden="true" />
                    <span>เปิดงานดูแล</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setSelectedMember(null)}
                    className="fm-btn fm-btn-paper text-base"
                  >
                    <span>ปิด</span>
                  </button>
                </div>
              </section>
            </div>
          </div>
        </div>
    );
  }

  // ---------- Group detail (SCR-03) ----------
  if (selectedGroupId) {
    if (!selectedGroup) {
      return (
        <section className="fm-panel mx-auto max-w-xl space-y-3 bg-white p-6 text-center">
          <h1 className="font-display text-2xl font-extrabold text-[#141413]">ไม่พบกลุ่มนี้</h1>
          <p className="text-base font-medium text-[#27272A]">
            กลุ่มอาจถูกลบ เปลี่ยนบอดี้ หรืออยู่นอกขอบเขตสิทธิ์ของคุณ
          </p>
          <button
            type="button"
            onClick={() => onSelectGroup(null)}
            className="fm-btn fm-btn-lime text-base"
          >
            <ArrowLeft className="h-5 w-5" aria-hidden="true" />
            <span>กลับรายชื่อกลุ่ม</span>
          </button>
        </section>
      );
    }

    const g = selectedGroup;
    const gMembers = workspace.members.filter((mm) => mm.groupId === g.id);
    const gReports = workspace.reports.filter((r) => r.groupId === g.id);
    const periodKey = workspace.overview.selectedPeriod.periodKey;
    const canSubmitThisGroup =
      canOpenReport &&
      (isAdmin ||
        groupLeaderGroupIds.has(g.id) ||
        supervisorGroupIds.has(g.id) ||
        (g.bodyId !== null && bodyLeaderBodies.has(g.bodyId)));

    return (
      <div className="space-y-6">
        <button
          type="button"
          onClick={() => onSelectGroup(null)}
          className="fm-btn fm-btn-paper text-base"
        >
          <ArrowLeft className="h-5 w-5" aria-hidden="true" />
          <span>กลับรายชื่อกลุ่ม</span>
        </button>

        {/* Header */}
        <section className="fm-panel-ink p-5 sm:p-7">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="min-w-0">
              <h1 className="font-display text-2xl font-extrabold tracking-tight text-[#F0F4F8] sm:text-3xl">
                {g.nameTh}
              </h1>
              <p className="mt-1.5 text-base font-medium text-[#E2E8F0]">
                {g.bodyName} · อ.{g.district}
                {g.subdistrict ? ` · ต.{g.subdistrict}` : ''}
              </p>
            </div>
            <span className="rounded-md border border-[#F0F4F8] bg-[#27272A] px-2 py-0.5 font-mono text-base font-bold text-[#F0F4F8]">
              {g.groupCode}
            </span>
          </div>
          <div className="mt-4 flex flex-wrap gap-2">
            <span
              className={`fm-sticker ${
                g.status === 'active' ? 'bg-[#C8FF00] text-[#141413]' : 'bg-[#E2E8F0] text-[#141413]'
              }`}
            >
              {g.status === 'active' ? 'ใช้งาน' : g.status}
            </span>
            {g.assignmentStatus === 'pending_assignment' ? (
              <span className="fm-sticker bg-[#FFB703] text-[#141413]">
                รอมอบหมายผู้รับผิดชอบ
              </span>
            ) : (
              <span className="fm-sticker bg-[#D1FAE5] text-[#141413]">มอบหมายผู้รับผิดชอบแล้ว</span>
            )}
            {g.locationStatus === 'verified' ? (
              <span className="fm-sticker bg-[#D1FAE5] text-[#141413]">ยืนยันพิกัดแล้ว</span>
            ) : (
              <span className="fm-sticker bg-[#FFB703] text-[#141413]">รอยืนยันพิกัด/สถานที่</span>
            )}
            <span className="fm-sticker bg-[#27272A] text-[#F0F4F8]">
              <CalendarDays className="h-4 w-4" aria-hidden="true" />
              {meetingLabel(g.meetingDayOfWeek, g.meetingTimeLocal)}
            </span>
          </div>
          <div className="mt-5 flex flex-wrap gap-2.5">
            {canSubmitThisGroup && (
              <button
                type="button"
                onClick={() => onOpenGroupReport(g.id)}
                className="fm-btn fm-btn-lime text-base"
              >
                <FileEdit className="h-5 w-5" aria-hidden="true" />
                <span>ส่งรายงานกลุ่มนี้</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => onNavigateTab('map')}
              className="fm-btn border-[#F0F4F8] bg-[#27272A] text-base text-[#F0F4F8] hover:bg-[#1D4ED8]"
            >
              <MapPin className="h-5 w-5" aria-hidden="true" />
              <span>ดูบนแผนที่</span>
            </button>
            <button
              type="button"
              onClick={() => onNavigateTab('pastoral')}
              className="fm-btn border-[#F0F4F8] bg-[#27272A] text-base text-[#F0F4F8] hover:bg-[#1D4ED8]"
            >
              <HeartHandshake className="h-5 w-5" aria-hidden="true" />
              <span>เปิดงานดูแล</span>
            </button>
          </div>
        </section>

        <div className="grid gap-6 lg:grid-cols-12">
          {/* ข้อมูลพื้นฐาน + ผู้รับผิดชอบ */}
          <div className="space-y-6 lg:col-span-5">
            <section className="fm-panel overflow-hidden">
              <div className="border-b-2 border-[#141413] bg-[#E2E8F0] px-5 py-3.5">
                <h2 className="font-display text-xl font-extrabold text-[#141413]">ข้อมูลพื้นฐาน</h2>
              </div>
              <dl className="tabular-nums divide-y-2 divide-[#141413] text-base">
                <div className="flex justify-between gap-3 p-4">
                  <dt className="font-bold text-[#3F3F46]">วัน-เวลาประชุม</dt>
                  <dd className="text-right font-extrabold text-[#141413]">
                    {meetingLabel(g.meetingDayOfWeek, g.meetingTimeLocal)}
                  </dd>
                </div>
                <div className="flex justify-between gap-3 p-4">
                  <dt className="font-bold text-[#3F3F46]">เป้าหมายผู้เข้าร่วม</dt>
                  <dd className="font-mono font-extrabold text-[#141413]">
                    {g.targetAttendance} คน
                  </dd>
                </div>
                <div className="p-4">
                  <dt className="font-bold text-[#3F3F46]">ที่อยู่โดยสรุป</dt>
                  <dd className="mt-1 font-medium text-[#141413]">
                    {g.addressSummary ?? '—'}
                  </dd>
                </div>
                {g.notes && (
                  <div className="p-4">
                    <dt className="font-bold text-[#3F3F46]">บันทึกกลุ่ม</dt>
                    <dd className="mt-1 font-medium text-[#141413]">{g.notes}</dd>
                  </div>
                )}
              </dl>
            </section>

            <section className="fm-panel overflow-hidden">
              <div className="border-b-2 border-[#141413] bg-[#E2E8F0] px-5 py-3.5">
                <h2 className="font-display text-xl font-extrabold text-[#141413]">
                  ผู้รับผิดชอบ ({g.assignments.length})
                </h2>
              </div>
              {g.assignments.length === 0 ? (
                <div className="bg-[#FEF3C7] p-5 text-center">
                  <p className="text-base font-extrabold text-[#141413]">
                    ยังไม่มีผู้รับผิดชอบถูกมอบหมาย
                  </p>
                  <p className="mt-1 text-base font-medium text-[#27272A]">
                    ผู้ดูแลระบบ/หัวหน้าบอดี้มอบหมายได้ที่ Organization &amp; สิทธิ์
                  </p>
                </div>
              ) : (
                <ul className="divide-y-2 divide-[#141413]">
                  {g.assignments.map((a) => (
                    <li
                      key={a.id}
                      className="flex flex-wrap items-center justify-between gap-2 bg-white p-4"
                    >
                      <div className="min-w-0">
                        <div className="text-base font-extrabold text-[#141413]">
                          {a.displayName}
                        </div>
                        <div className="text-base font-medium text-[#27272A]">
                          {ROLE_TH[a.roleType] ?? a.roleType}
                        </div>
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {a.isPrimary && (
                          <span className="fm-sticker bg-[#C8FF00] text-[#141413]">หลัก</span>
                        )}
                        {a.accountStatus !== 'active' && (
                          <span className="fm-sticker bg-[#FFE4E6] text-[#881337]">
                            บัญชีไม่พร้อมใช้งาน
                          </span>
                        )}
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </div>

          {/* สมาชิก + รายงาน */}
          <div className="space-y-6 lg:col-span-7">
            <section className="fm-panel overflow-hidden">
              <div className="flex items-center justify-between gap-2 border-b-2 border-[#141413] bg-[#C8FF00] px-5 py-3.5">
                <h2 className="font-display text-xl font-extrabold text-[#141413]">
                  <Users className="mr-1.5 inline h-5 w-5 align-[-3px]" aria-hidden="true" />
                  สมาชิก ({gMembers.length})
                </h2>
              </div>
              {gMembers.length === 0 ? (
                <div className="p-6 text-center">
                  <p className="text-lg font-extrabold text-[#141413]">
                    ยังไม่มีรายชื่อสมาชิกในกลุ่มนี้
                  </p>
                  <p className="mt-1 text-base font-medium text-[#27272A]">
                    เพิ่มสมาชิกได้ผ่านหน้า Pastoral Care หรือ Data Import (ผู้ดูแลระบบ)
                  </p>
                </div>
              ) : (
                <ul className="divide-y-2 divide-[#141413]">
                  {gMembers.map((m) => (
                    <li key={m.id}>
                      <button
                        type="button"
                        onClick={() => setSelectedMember(m)}
                        className="flex w-full flex-wrap items-center justify-between gap-2 bg-white px-5 py-3.5 text-left transition hover:bg-[#F0F4F8]"
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-2 text-base font-extrabold text-[#141413] sm:text-lg">
                            <span className="truncate">{m.displayName}</span>
                            {m.piiMasked && (
                              <EyeOff
                                className="h-4 w-4 shrink-0 text-[#3F3F46]"
                                aria-hidden="true"
                              />
                            )}
                          </div>
                          <div className="text-base font-medium text-[#27272A]">
                            {m.membershipRole || 'สมาชิก'} ·{' '}
                            {m.membershipStatus === 'active' ? 'กำลังเป็นสมาชิก' : m.membershipStatus}
                          </div>
                        </div>
                        <span className="shrink-0 rounded-md border border-[#141413] bg-[#E2E8F0] px-2 py-0.5 font-mono text-base font-bold text-[#141413]">
                          {m.memberCode}
                        </span>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </section>

            <section className="fm-panel overflow-hidden">
              <div className="border-b-2 border-[#141413] bg-[#E2E8F0] px-5 py-3.5">
                <h2 className="font-display text-xl font-extrabold text-[#141413]">
                  รายงานรอบ {periodKey}
                </h2>
              </div>
              {gReports.length === 0 ? (
                <div className="p-6 text-center">
                  <p className="text-lg font-extrabold text-[#141413]">
                    ยังไม่มีการรายงานของกลุ่มนี้ในรอบที่เลือก
                  </p>
                  {canSubmitThisGroup && (
                    <button
                      type="button"
                      onClick={() => onOpenGroupReport(g.id)}
                      className="fm-btn fm-btn-lime mt-3 text-base"
                    >
                      <FileEdit className="h-5 w-5" aria-hidden="true" />
                      <span>ส่งรายงานเลย</span>
                    </button>
                  )}
                </div>
              ) : (
                <div className="space-y-3 p-5">
                  {gReports.map((r) => (
                    <article key={r.id} className="space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <StatusBadge
                          status={r.status}
                          isBlocked={r.isBlocked}
                          isLate={r.isLate}
                        />
                        <span className="rounded-md border border-[#141413] bg-[#E2E8F0] px-2 py-0.5 font-mono text-base font-bold text-[#141413]">
                          v{r.version}
                        </span>
                      </div>
                      <div className="tabular-nums grid grid-cols-2 gap-2 sm:grid-cols-4">
                        <div className="rounded-lg border border-[#141413] bg-[var(--fm-canvas)] p-2.5 text-center">
                          <div className="text-base font-bold text-[#27272A]">ประชุม</div>
                          <div className="font-extrabold text-[#141413]">
                            {r.meetingHeld ? 'จัด' : 'งด'}
                          </div>
                        </div>
                        <div className="rounded-lg border border-[#141413] bg-[var(--fm-canvas)] p-2.5 text-center">
                          <div className="text-base font-bold text-[#27272A]">ผู้เข้าร่วม</div>
                          <div className="font-mono font-extrabold text-[#141413]">
                            {r.totalAttendees}
                          </div>
                        </div>
                        <div className="rounded-lg border border-[#141413] bg-[var(--fm-canvas)] p-2.5 text-center">
                          <div className="text-base font-bold text-[#27272A]">ผู้เยี่ยมใหม่</div>
                          <div className="font-mono font-extrabold text-[#1D4ED8]">
                            {r.newVisitorsCount}
                          </div>
                        </div>
                        <div className="rounded-lg border border-[#141413] bg-[var(--fm-canvas)] p-2.5 text-center">
                          <div className="text-base font-bold text-[#27272A]">ผู้ส่ง</div>
                          <div className="truncate font-extrabold text-[#141413]">
                            {r.submittedByName ?? '—'}
                          </div>
                        </div>
                      </div>
                      {r.submittedAt && (
                        <p className="font-mono text-base font-bold text-[#3F3F46]">
                          ส่งเมื่อ {new Date(r.submittedAt).toLocaleString('th-TH')}
                          {r.supervisorReviewedAt
                            ? ` · ตรวจทาน ${new Date(r.supervisorReviewedAt).toLocaleString('th-TH')}`
                            : ''}
                          {r.approvedAt
                            ? ` · อนุมัติ ${new Date(r.approvedAt).toLocaleString('th-TH')}`
                            : ''}
                        </p>
                      )}
                      {r.revisionReason && (
                        <p className="rounded-xl border-2 border-[#141413] bg-[#FEF3C7] p-3 text-base font-bold text-[#141413]">
                          เหตุผลส่งกลับ: {r.revisionReason}
                        </p>
                      )}
                      {r.isBlocked && (
                        <p className="rounded-xl border-2 border-[#141413] bg-[#FFE4E6] p-3 text-base font-bold text-[#881337]">
                          ติดขัด: {r.blockedReason ?? 'รอการแก้ไขโครงสร้างบอดี้'}
                        </p>
                      )}
                      {canSubmitThisGroup &&
                        ['not_submitted', 'draft', 'needs_revision'].includes(r.status) &&
                        !r.isBlocked && (
                          <button
                            type="button"
                            onClick={() => onOpenGroupReport(g.id)}
                            className="fm-btn fm-btn-lime text-base"
                          >
                            <FileEdit className="h-5 w-5" aria-hidden="true" />
                            <span>
                              {r.status === 'needs_revision' ? 'แก้ไขและส่งใหม่' : 'ส่งรายงาน'}
                            </span>
                          </button>
                        )}
                    </article>
                  ))}
                  <p className="text-base font-medium text-[#3F3F46]">
                    ประวัติข้ามรอบ: เปลี่ยนรอบสัปดาห์จากหัวแอปเพื่อดูรายงานรอบก่อน ๆ
                  </p>
                </div>
              )}
            </section>
          </div>
        </div>

        {memberDrawer}
      </div>
    );
  }

  // ---------- Directory (SCR-02) ----------
  return (
    <>
      <GroupDirectoryBody
        workspace={workspace}
        search={search}
        setSearch={setSearch}
        bodyFilter={bodyFilter}
        setBodyFilter={setBodyFilter}
        statusFilter={statusFilter}
        setStatusFilter={setStatusFilter}
        leaderFilter={leaderFilter}
        setLeaderFilter={setLeaderFilter}
        filteredGroups={filteredGroups}
        onSelectGroup={onSelectGroup}
      />
      {memberDrawer}
    </>
  );
}

function GroupDirectoryBody({
  workspace,
  search,
  setSearch,
  bodyFilter,
  setBodyFilter,
  statusFilter,
  setStatusFilter,
  leaderFilter,
  setLeaderFilter,
  filteredGroups,
  onSelectGroup,
}: {
  workspace: WorkspacePayload;
  search: string;
  setSearch: (v: string) => void;
  bodyFilter: string;
  setBodyFilter: (v: string) => void;
  statusFilter: string;
  setStatusFilter: (v: string) => void;
  leaderFilter: 'ALL' | 'WITH' | 'WITHOUT';
  setLeaderFilter: (v: 'ALL' | 'WITH' | 'WITHOUT') => void;
  filteredGroups: WorkspacePayload['groups'];
  onSelectGroup: (groupId: string | null) => void;
}) {
  const hasFilters =
    search.trim().length > 0 || bodyFilter !== 'ALL' || statusFilter !== 'ALL' || leaderFilter !== 'ALL';

  return (
    <div className="space-y-6">
      <section className="fm-panel-ink p-5 sm:p-7">
        <h1 className="font-display flex items-center gap-2.5 text-3xl font-extrabold tracking-tight text-[#F0F4F8]">
          <Users className="h-7 w-7 text-[#C8FF00]" aria-hidden="true" />
          <span>People &amp; Groups</span>
        </h1>
        <p className="mt-2 text-base font-medium text-[#E2E8F0]">
          กลุ่มพันธกิจในขอบเขตของคุณ {workspace.groups.length} กลุ่ม — ค้นหา กรอง แล้วเปิดดูรายละเอียดทุกกลุ่ม
        </p>
      </section>

      <section className="fm-panel space-y-4 p-5">
        <div className="relative">
          <Search
            className="pointer-events-none absolute left-3.5 top-1/2 h-5 w-5 -translate-y-1/2 text-[#3F3F46]"
            aria-hidden="true"
          />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="ค้นหาชื่อกลุ่ม · รหัส · อำเภอ · บอดี้…"
            aria-label="ค้นหากลุ่มพันธกิจ"
            className="fm-input w-full pl-11"
          />
        </div>
        <div className="grid gap-3 sm:grid-cols-3">
          <label className="block">
            <span className="mb-1.5 block text-base font-bold text-[#3F3F46]">บอดี้</span>
            <select
              value={bodyFilter}
              onChange={(e) => setBodyFilter(e.target.value)}
              className="fm-input w-full"
            >
              <option value="ALL">ทุกบอดี้</option>
              {workspace.bodies.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.nameTh} ({b.code})
                </option>
              ))}
            </select>
          </label>
          <label className="block">
            <span className="mb-1.5 block text-base font-bold text-[#3F3F46]">สถานะรายงานสัปดาห์นี้</span>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="fm-input w-full"
            >
              {STATUS_OPTIONS.map((o) => (
                <option key={o.value} value={o.value}>
                  {o.label}
                </option>
              ))}
            </select>
          </label>
          <label className="block">
            <span className="mb-1.5 block text-base font-bold text-[#3F3F46]">หัวหน้ากลุ่ม</span>
            <select
              value={leaderFilter}
              onChange={(e) => setLeaderFilter(e.target.value as 'ALL' | 'WITH' | 'WITHOUT')}
              className="fm-input w-full"
            >
              <option value="ALL">ทั้งหมด</option>
              <option value="WITH">มีหัวหน้ากลุ่มแล้ว</option>
              <option value="WITHOUT">ยังไม่มีหัวหน้ากลุ่ม</option>
            </select>
          </label>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="tabular-nums text-base font-extrabold text-[#141413]">
            พบ {filteredGroups.length} จาก {workspace.groups.length} กลุ่ม
          </p>
          {hasFilters && (
            <button
              type="button"
              onClick={() => {
                setSearch('');
                setBodyFilter('ALL');
                setStatusFilter('ALL');
                setLeaderFilter('ALL');
              }}
              className="fm-btn fm-btn-paper min-h-[48px] px-3.5 py-1.5 text-base"
            >
              <X className="h-4 w-4" aria-hidden="true" />
              <span>ล้างตัวกรอง</span>
            </button>
          )}
        </div>
      </section>

      <section className="fm-panel overflow-hidden" aria-label="รายชื่อกลุ่มพันธกิจ">
        {filteredGroups.length === 0 ? (
          <div className="bg-white p-8 text-center">
            <p className="text-lg font-extrabold text-[#141413]">
              {workspace.groups.length === 0
                ? 'ยังไม่มีกลุ่มพันธกิจในขอบเขตของคุณ'
                : 'ไม่พบกลุ่มที่ตรงกับเงื่อนไข'}
            </p>
            <p className="mt-1.5 text-base font-medium text-[#27272A]">
              {workspace.groups.length === 0
                ? 'เมื่อผู้ดูแลระบบมอบหมายกลุ่มให้บัญชีของคุณ รายการจะปรากฏที่นี่'
                : 'ลองปรับตัวกรองค้นหาหรือล้างตัวกรองเพื่อดูกลุ่มทั้งหมด'}
            </p>
          </div>
        ) : (
          <ul className="divide-y-2 divide-[#141413]">
            {filteredGroups.map((g) => {
              const leader =
                g.assignments.find((a) => a.roleType === 'group_leader' && a.isPrimary) ??
                g.assignments.find((a) => a.roleType === 'group_leader') ??
                null;
              return (
                <li key={g.id}>
                  <button
                    type="button"
                    onClick={() => onSelectGroup(g.id)}
                    className="flex w-full flex-wrap items-center justify-between gap-3 bg-white px-5 py-4 text-left transition hover:bg-[#F0F4F8] sm:px-6"
                  >
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-base font-extrabold text-[#141413] sm:text-lg">
                          {g.nameTh}
                        </span>
                        <span className="rounded-md border border-[#141413] bg-[#E2E8F0] px-2 py-0.5 font-mono text-base font-bold text-[#141413]">
                          {g.groupCode}
                        </span>
                        {g.assignmentStatus === 'pending_assignment' && (
                          <span className="fm-sticker bg-[#FFB703] text-[#141413]">
                            รอมอบหมาย
                          </span>
                        )}
                      </div>
                      <div className="mt-1 text-base font-medium text-[#27272A]">
                        {g.bodyName} · อ.{g.district} · {meetingLabel(g.meetingDayOfWeek, g.meetingTimeLocal)}
                      </div>
                      <div className="mt-0.5 text-base font-medium text-[#3F3F46]">
                        หัวหน้ากลุ่ม: {leader?.displayName ?? '— ยังไม่มอบหมาย —'}
                      </div>
                    </div>
                    <StatusBadge
                      status={g.currentReport.status}
                      isBlocked={g.currentReport.isBlocked}
                      isLate={g.currentReport.isLate}
                    />
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
}
