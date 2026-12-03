'use client';

import { useCallback, useEffect, useState } from 'react';
import {
  Bell,
  Building2,
  CheckCheck,
  ClipboardCheck,
  FileEdit,
  HeartHandshake,
  LayoutDashboard,
  LogOut,
  Map as MapIcon,
  MapPin,
  MoreHorizontal,
  ScrollText,
  Sparkles,
  Users,
  X,
} from 'lucide-react';
import { apiRequest } from '@/lib/api-client';
import type {
  ActorPayload,
  DemoAccountOption,
  WorkspacePayload,
} from '@/lib/types';
import { LoginView } from './LoginView';
import { needsRoleAssignment } from '@/lib/liff/login-flow';
import { DashboardTab } from './DashboardTab';
import { MissionBriefingTab } from './MissionBriefingTab';
import { GroupsTab } from './GroupsTab';
import { WeeklyReportTab } from './WeeklyReportTab';
import { ApprovalQueueTab } from './ApprovalQueueTab';
import { MeetingBriefTab } from './MeetingBriefTab';
import { KalasinMapTab } from './KalasinMapTab';
import { PastoralCareTab } from './PastoralCareTab';
import { GovernanceTab } from './GovernanceTab';
import { DataIngestionTab } from './DataIngestionTab';
import { TeamFieldPointsTab } from './TeamFieldPointsTab';

interface AuthState {
  authenticated: boolean;
  actor: ActorPayload | null;
  demoEnabled: boolean;
  demoAccounts: DemoAccountOption[];
}

/** FM-13 §1.4 — Navigation model: 6 main areas + system administration.
 *  Each area holds the leaf tab ids (the `?tab=` values) that belong to it. */
interface NavLeaf {
  id: string;
  label: string;
  Icon: typeof LayoutDashboard;
}

interface NavArea {
  id: string;
  label: string;
  shortName: string;
  Icon: typeof LayoutDashboard;
  leaves: NavLeaf[];
}

export function FaithMapApp() {
  const [auth, setAuth] = useState<AuthState | null>(null);
  const [workspace, setWorkspace] = useState<WorkspacePayload | null>(null);
  const [selectedPeriodId, setSelectedPeriodId] = useState<string>('');
  const [activeTab, setActiveTab] = useState<string>('home');
  const [groupFocusId, setGroupFocusId] = useState<string | null>(null);
  const [reportTargetGroupId, setReportTargetGroupId] = useState<string | null>(null);
  const [inboxOpen, setInboxOpen] = useState(false);
  const [moreMenuOpen, setMoreMenuOpen] = useState(false);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [manualLoginScreen, setManualLoginScreen] = useState(() => {
    if (typeof window === 'undefined') return false;
    return window.sessionStorage.getItem('fm_manual_login') === '1';
  });

  const navigateTab = useCallback((tab: string, extraParams?: Record<string, string>) => {
    setActiveTab(tab);
    setMoreMenuOpen(false);
    const nextGroup = extraParams?.group ?? null;
    setGroupFocusId(nextGroup);
    if (typeof window !== 'undefined') {
      const url = new URL(window.location.href);
      url.searchParams.set('tab', tab);
      if (nextGroup) url.searchParams.set('group', nextGroup);
      else url.searchParams.delete('group');
      window.history.pushState({ tab, group: nextGroup }, '', url.toString());
    }
  }, []);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const params = new URLSearchParams(window.location.search);
    const initialTab = params.get('tab');
    if (initialTab) setActiveTab(initialTab);
    setGroupFocusId(params.get('group'));

    const handlePopState = () => {
      const search = new URLSearchParams(window.location.search);
      setActiveTab(search.get('tab') || 'home');
      setGroupFocusId(search.get('group'));
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  useEffect(() => {
    if (!inboxOpen && !moreMenuOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setInboxOpen(false);
        setMoreMenuOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [inboxOpen, moreMenuOpen]);

  const loadApp = useCallback(
    async (overridePeriodId?: string) => {
      setErrorMsg(null);
      try {
        const authRes = await apiRequest<AuthState>('/api/v1/auth');
        setAuth(authRes);

        if (!authRes.authenticated) {
          setWorkspace(null);
          setLoading(false);
          return;
        }

        const pQuery = overridePeriodId || selectedPeriodId;
        const ws = await apiRequest<WorkspacePayload>(
          `/api/v1/workspace${pQuery ? `?periodId=${encodeURIComponent(pQuery)}` : ''}`
        );
        setWorkspace(ws);
        setSelectedPeriodId(ws.overview.selectedPeriod.id);
      } catch (err) {
        setErrorMsg(err instanceof Error ? err.message : 'ไม่สามารถโหลดข้อมูลได้');
      } finally {
        setLoading(false);
      }
    },
    [selectedPeriodId]
  );

  useEffect(() => {
    void loadApp();
  }, [loadApp]);

  async function handleLogout() {
    setManualLoginScreen(true);
    if (typeof window !== 'undefined') {
      window.sessionStorage.setItem('fm_manual_login', '1');
    }
    await apiRequest('/api/v1/auth', {
      method: 'POST',
      body: { action: 'logout' },
    });
    setWorkspace(null);
    await loadApp();
  }

  async function handleMarkAllRead() {
    await apiRequest('/api/v1/insights', {
      method: 'POST',
      body: { action: 'mark_all_notifications_read' },
    });
    await loadApp();
  }

  if (loading && (!auth || (auth.authenticated && !workspace))) {
    return (
      <div className="flex min-h-screen items-center justify-center px-4">
        <div className="fm-panel bg-[#C8FF00] px-6 py-4 text-lg font-extrabold text-[#141413]">
          กำลังเปิดระบบ FaithMap จังหวัดกาฬสินธุ์…
        </div>
      </div>
    );
  }

  if (auth?.authenticated && !workspace) {
    const waitingForRole = needsRoleAssignment(auth.actor);
    return (
      <div className="flex min-h-screen items-center justify-center px-4 py-8 text-[#141413]">
        <section className="fm-panel w-full max-w-md space-y-4 bg-white p-6">
          <h1 className="font-display text-2xl font-extrabold">
            {waitingForRole ? 'รอผู้ดูแลกำหนดกลุ่มบ้านให้ท่าน' : 'เปิดข้อมูลไม่สำเร็จ'}
          </h1>
          <p className="text-base text-[#27272A]">
            {waitingForRole
              ? `สวัสดี ${auth.actor?.user.displayName ?? ''} บัญชีของท่านได้รับอนุมัติแล้ว แต่ผู้ดูแลระบบยังไม่ได้กำหนดกลุ่มบ้านหรือตำแหน่งให้ เมื่อกำหนดแล้วให้กด “ลองอีกครั้ง”`
              : errorMsg ?? 'กรุณาลองอีกครั้ง หากยังไม่ได้ให้ติดต่อผู้ดูแลระบบ'}
          </p>
          <div className="space-y-3">
            <button
              type="button"
              onClick={() => {
                setLoading(true);
                void loadApp();
              }}
              className="fm-btn fm-btn-lime min-h-[52px] w-full text-base font-bold"
            >
              ลองอีกครั้ง
            </button>
            <button
              type="button"
              onClick={() => void handleLogout()}
              className="fm-btn fm-btn-paper min-h-[48px] w-full text-base font-bold"
            >
              ออกจากระบบ
            </button>
          </div>
        </section>
      </div>
    );
  }

  if (!auth || !auth.authenticated || !workspace) {
    return (
      <LoginView
        autoSignIn={!manualLoginScreen}
        onUserStartedSignIn={() => {
          if (typeof window !== 'undefined') window.sessionStorage.removeItem('fm_manual_login');
        }}
        onAuthenticated={async () => {
          setManualLoginScreen(false);
          setLoading(true);
          await loadApp();
        }}
      />
    );
  }

  const unreadCount = workspace.notifications.filter((n) => !n.readAt).length;
  const blockedCount = workspace.overview.metrics.blockedReports;
  const actorRole = workspace.actor.user.systemRole;
  const isAdmin = actorRole === 'super_admin' || actorRole === 'admin';
  const isPastor = actorRole === 'mission_leader';
  const isBodyLeader = workspace.actor.bodyLeaderBodyIds.length > 0;
  const isSupervisor = workspace.actor.supervisorGroupIds.length > 0;
  const isGroupLeader = workspace.actor.groupLeaderGroupIds.length > 0;
  const canOpenReport = isAdmin || isGroupLeader || isBodyLeader || isSupervisor;
  const canOpenApprovals = isAdmin || isBodyLeader || isSupervisor;
  const canOpenBrief = isAdmin || isPastor || isBodyLeader;
  const actorKey = workspace.actor.user.id;

  // Leaf tab ids เดิมคงที่ทุกตัว (?tab=report, ?tab=approvals, ?tab=pastoral, ?tab=dashboard,
  // ?tab=governance, ?tab=ingestion, ?tab=field-points) — ลิงก์เดิมและ e2e scripts ยังทำงานได้
  const navAreas: NavArea[] = [
    {
      id: 'home',
      label: 'Mission Briefing',
      shortName: 'หน้าแรก',
      Icon: Sparkles,
      leaves: [{ id: 'home', label: 'Mission Briefing', Icon: Sparkles }],
    },
    {
      id: 'groups',
      label: 'People & Groups',
      shortName: 'กลุ่ม',
      Icon: Users,
      leaves: [{ id: 'groups', label: 'กลุ่มพันธกิจ', Icon: Users }],
    },
    {
      id: 'reports',
      label: 'Mission Reports',
      shortName: 'รายงาน',
      Icon: FileEdit,
      leaves: [
        ...(canOpenReport ? [{ id: 'report', label: 'ส่งรายงาน 3 ขั้น', Icon: FileEdit }] : []),
        ...(canOpenApprovals
          ? [
              {
                id: 'approvals',
                label: blockedCount > 0 ? `ตรวจ/อนุมัติ (${blockedCount})` : 'ตรวจ/อนุมัติ',
                Icon: ClipboardCheck,
              },
            ]
          : []),
      ],
    },
    {
      id: 'care',
      label: 'Pastoral Care',
      shortName: 'อภิบาล',
      Icon: HeartHandshake,
      leaves: [{ id: 'pastoral', label: 'สมาชิก & ผู้เยี่ยม', Icon: HeartHandshake }],
    },
    {
      id: 'map',
      label: 'Mission Map',
      shortName: 'แผนที่',
      Icon: MapIcon,
      leaves: [{ id: 'map', label: 'แผนที่กาฬสินธุ์', Icon: MapIcon }],
    },
    {
      id: 'meetings',
      label: 'Meeting & Insights',
      shortName: 'ประชุม',
      Icon: ScrollText,
      leaves: [
        ...(canOpenBrief ? [{ id: 'brief', label: 'สรุปประชุม 20:30', Icon: ScrollText }] : []),
        { id: 'dashboard', label: 'ภาพรวมรายรอบ', Icon: LayoutDashboard },
      ],
    },
    {
      id: 'admin',
      label: 'System Admin',
      shortName: 'ดูแลระบบ',
      Icon: Building2,
      leaves: [
        ...(isAdmin || isBodyLeader
          ? [{ id: 'governance', label: 'องค์กร & สิทธิ์', Icon: Building2 }]
          : []),
        ...(isAdmin || isBodyLeader
          ? [{ id: 'ingestion', label: 'นำเข้า & ตรวจข้อมูล', Icon: ClipboardCheck }]
          : []),
        ...(isAdmin ? [{ id: 'field-points', label: 'จุดลงพื้นที่', Icon: MapPin }] : []),
      ],
    },
  ].filter((area) => area.leaves.length > 0);

  const visibleLeafIds = new Set(navAreas.flatMap((area) => area.leaves.map((leaf) => leaf.id)));
  const effectiveTab = visibleLeafIds.has(activeTab) ? activeTab : 'home';
  const activeArea =
    navAreas.find((area) => area.leaves.some((leaf) => leaf.id === effectiveTab)) ?? navAreas[0]!;

  function defaultLeafOf(area: NavArea): string {
    if (area.id === 'reports') return canOpenApprovals ? 'approvals' : 'report';
    if (area.id === 'meetings') return canOpenBrief ? 'brief' : 'dashboard';
    return area.leaves[0]?.id ?? 'home';
  }

  return (
    <div className="min-h-screen overflow-x-hidden text-[#141413]">
      {/* Carbon-Ink Studio Command Header */}
      <header className="sticky top-0 z-30 border-b-2 border-[#141413] bg-[#141413] text-[#F0F4F8]">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3">
          <div className="flex flex-wrap items-center gap-3">
            <span className="font-display inline-flex items-center gap-2 rounded-xl border-2 border-[#141413] bg-[#C8FF00] px-3.5 py-1 text-xl font-extrabold tracking-tight text-[#141413]">
              <Sparkles className="h-5 w-5" aria-hidden="true" />
              <span>FaithMap</span>
            </span>
            <span className="hidden rounded-full border border-[#F0F4F8]/30 bg-[#27272A] px-3 py-1 text-base font-bold text-[#F0F4F8] sm:inline-block">
              พันธกิจบ้าน จ.กาฬสินธุ์ ({workspace.overview.selectedPeriod.periodKey})
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <span className="inline-flex min-h-[48px] items-center rounded-xl border-2 border-[#C8FF00] bg-[#27272A] px-3.5 text-base font-bold text-[#F0F4F8]">
              {workspace.actor.user.displayName}
            </span>

            <button
              type="button"
              onClick={() => setInboxOpen(true)}
              aria-label="เปิดกล่องแจ้งเตือน"
              className="relative inline-flex min-h-[48px] min-w-[48px] items-center justify-center rounded-xl border-2 border-[#F0F4F8] bg-[#27272A] px-3 font-bold text-[#F0F4F8] transition hover:bg-[#1D4ED8]"
            >
              <Bell className="h-5 w-5" aria-hidden="true" />
              {unreadCount > 0 && (
                <span className="ml-1.5 rounded-full border border-[#141413] bg-[#C8FF00] px-2 py-0.5 text-base font-extrabold text-[#141413]">
                  {unreadCount}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={handleLogout}
              className="inline-flex min-h-[48px] items-center gap-1.5 rounded-xl border-2 border-[#F0F4F8] bg-[#27272A] px-3.5 text-base font-bold text-[#F0F4F8] transition hover:bg-[#BE123C]"
            >
              <LogOut className="h-4 w-4" aria-hidden="true" />
              <span className="hidden sm:inline">ออก</span>
            </button>
          </div>
        </div>

        {/* Desktop Role-Scoped Navigation Dock (hidden on < md to prevent duplicate mobile nav) */}
        <div className="hidden border-t border-[#27272A] bg-[#18181B] md:block">
          <div className="mx-auto flex max-w-7xl items-center justify-between gap-3 px-4 py-2.5">
            <nav
              aria-label="เมนูหลัก FaithMap"
              className="flex min-w-0 flex-1 flex-wrap gap-2"
            >
              {navAreas.map((area) => {
                const Icon = area.Icon;
                const isActive = activeArea.id === area.id;
                return (
                  <button
                    key={area.id}
                    type="button"
                    onClick={() => navigateTab(defaultLeafOf(area))}
                    className={`flex min-h-[48px] shrink-0 items-center gap-2 rounded-xl border-2 px-3 py-2 text-base font-extrabold transition ${
                      isActive
                        ? 'border-[#141413] bg-[#C8FF00] text-[#141413] shadow-[3px_3px_0px_#1D4ED8]'
                        : 'border-[#27272A] bg-[#27272A] text-[#F0F4F8] hover:border-[#C8FF00]'
                    }`}
                  >
                    <Icon className="h-5 w-5 shrink-0" aria-hidden="true" />
                    <span className="whitespace-nowrap">{area.label}</span>
                  </button>
                );
              })}
            </nav>
          </div>
        </div>
      </header>

      {/* Main Studio Canvas */}
      <main className="mx-auto w-full min-w-0 max-w-7xl overflow-x-hidden px-4 pb-24 pt-6 md:pb-8">
        {errorMsg && (
          <div
            role="alert"
            className="fm-panel mb-5 bg-[#FFE4E6] p-4 text-base font-bold text-[#881337]"
          >
            {errorMsg}
          </div>
        )}

        {/* Sub-Nav chips: แสดงเมื่อพื้นที่ที่ใช้อยู่มีมากกว่า 1 leaf (FM-13 §1.4) */}
        {activeArea.leaves.length > 1 && (
          <nav
            aria-label={`เมนูย่อย: ${activeArea.label}`}
            className="mb-5 flex flex-wrap gap-2"
          >
            {activeArea.leaves.map((leaf) => {
              const isActive = effectiveTab === leaf.id;
              return (
                <button
                  key={leaf.id}
                  type="button"
                  onClick={() => navigateTab(leaf.id)}
                  aria-current={isActive ? 'page' : undefined}
                  className={`min-h-[48px] rounded-xl border-2 border-[#141413] px-4 py-2 text-base font-extrabold transition ${
                    isActive
                      ? 'bg-[#C8FF00] text-[#141413] shadow-[2px_2px_0px_#141413]'
                      : 'bg-white text-[#141413] hover:bg-[#E2E8F0]'
                  }`}
                >
                  {leaf.label}
                </button>
              );
            })}
          </nav>
        )}

        {effectiveTab === 'home' && (
          <MissionBriefingTab
            key={`home-${actorKey}`}
            workspace={workspace}
            selectedPeriodId={selectedPeriodId}
            canOpenReport={canOpenReport}
            canOpenBrief={canOpenBrief}
            canOpenApprovals={canOpenApprovals}
            onSelectPeriod={async (pid) => {
              setSelectedPeriodId(pid);
              await loadApp(pid);
            }}
            onNavigateTab={navigateTab}
            onOpenGroupReport={(gid) => {
              if (!canOpenReport) return;
              setReportTargetGroupId(gid);
              navigateTab('report');
            }}
            onOpenGroup={(gid) => navigateTab('groups', { group: gid })}
          />
        )}

        {effectiveTab === 'groups' && (
          <GroupsTab
            key={`groups-${actorKey}`}
            workspace={workspace}
            selectedGroupId={groupFocusId}
            onSelectGroup={(gid) => navigateTab('groups', gid ? { group: gid } : undefined)}
            onNavigateTab={navigateTab}
            onOpenGroupReport={(gid) => {
              if (!canOpenReport) return;
              setReportTargetGroupId(gid);
              navigateTab('report');
            }}
          />
        )}

        {effectiveTab === 'dashboard' && (
          <DashboardTab
            key={`dash-${actorKey}`}
            workspace={workspace}
            selectedPeriodId={selectedPeriodId}
            canOpenReport={canOpenReport}
            canOpenBrief={canOpenBrief}
            canOpenApprovals={canOpenApprovals}
            onSelectPeriod={async (pid) => {
              setSelectedPeriodId(pid);
              await loadApp(pid);
            }}
            onNavigateTab={navigateTab}
            onOpenGroupReport={(gid) => {
              if (!canOpenReport) return;
              setReportTargetGroupId(gid);
              navigateTab('report');
            }}
          />
        )}

        {effectiveTab === 'report' && (
          <WeeklyReportTab
            key={`report-${actorKey}`}
            workspace={workspace}
            preselectedGroupId={reportTargetGroupId}
            onRefresh={() => loadApp()}
          />
        )}

        {effectiveTab === 'approvals' && (
          <ApprovalQueueTab
            key={`approvals-${actorKey}`}
            workspace={workspace}
            onRefresh={() => loadApp()}
            onOpenReportForGroup={(gid) => {
              setReportTargetGroupId(gid);
              navigateTab('report');
            }}
          />
        )}

        {effectiveTab === 'brief' && (
          <MeetingBriefTab key={`brief-${actorKey}`} workspace={workspace} onRefresh={() => loadApp()} />
        )}

        {effectiveTab === 'map' && (
          <KalasinMapTab
            key={`map-${actorKey}`}
            workspace={workspace}
            canOpenReport={canOpenReport}
            onSelectGroupReport={(gid) => {
              if (!canOpenReport) return;
              setReportTargetGroupId(gid);
              navigateTab('report');
            }}
          />
        )}

        {effectiveTab === 'pastoral' && (
          <PastoralCareTab key={`pastoral-${actorKey}`} workspace={workspace} onRefresh={() => loadApp()} />
        )}

        {effectiveTab === 'governance' && (
          <GovernanceTab key={`governance-${actorKey}`} workspace={workspace} onRefresh={() => loadApp()} />
        )}

        {effectiveTab === 'field-points' && (
          <TeamFieldPointsTab key={`field-${actorKey}`} workspace={workspace} />
        )}

        {effectiveTab === 'ingestion' && (
          <DataIngestionTab key={`ingestion-${actorKey}`} workspace={workspace} onRefreshWorkspace={() => loadApp()} />
        )}
      </main>

      {/* Mobile / LINE LIFF Single Primary Bottom Navigation Bar */}
      {(() => {
        const hasOverflow = navAreas.length > 4;
        const primaryMobileItems = hasOverflow ? navAreas.slice(0, 4) : navAreas;
        const overflowMobileItems = hasOverflow ? navAreas.slice(4) : [];
        const isOverflowActive = overflowMobileItems.some((area) => area.id === activeArea.id);
        const colClass = hasOverflow ? 'grid-cols-4' : 'grid-cols-5';

        return (
          <>
            <nav
              aria-label="เมนูลัดมือถือ"
              className="fixed inset-x-0 bottom-0 z-30 border-t-2 border-[var(--fm-ink)] bg-[#18181B] pb-[env(safe-area-inset-bottom)] md:hidden"
            >
              <div className={`grid ${colClass}`}>
                {primaryMobileItems.map((area) => {
                  const Icon = area.Icon;
                  const isActive = activeArea.id === area.id;
                  return (
                    <button
                      key={`bottom-${area.id}`}
                      type="button"
                      onClick={() => navigateTab(defaultLeafOf(area))}
                      className={`flex min-h-[56px] flex-col items-center justify-center gap-0.5 px-1 py-1.5 text-base font-extrabold ${
                        isActive
                          ? 'bg-[var(--fm-lime)] text-[var(--fm-ink)]'
                          : 'text-[var(--fm-paper)]'
                      }`}
                    >
                      <Icon className="h-5 w-5" aria-hidden="true" />
                      <span className="whitespace-nowrap">{area.shortName}</span>
                    </button>
                  );
                })}
                {hasOverflow && (
                  <button
                    type="button"
                    aria-expanded={moreMenuOpen}
                    onClick={() => setMoreMenuOpen((prev) => !prev)}
                    className={`flex min-h-[56px] flex-col items-center justify-center gap-0.5 px-1 py-1.5 text-base font-extrabold ${
                      isOverflowActive || moreMenuOpen
                        ? 'bg-[var(--fm-lime)] text-[var(--fm-ink)]'
                        : 'text-[var(--fm-paper)]'
                    }`}
                  >
                    <MoreHorizontal className="h-5 w-5" aria-hidden="true" />
                    <span className="whitespace-nowrap">เพิ่มเติม</span>
                  </button>
                )}
              </div>
            </nav>

            {hasOverflow && moreMenuOpen && (
              <div
                role="dialog"
                aria-modal="true"
                aria-label="เมนูเพิ่มเติม"
                onClick={(e) => {
                  if (e.target === e.currentTarget) setMoreMenuOpen(false);
                }}
                className="fixed inset-0 z-40 flex items-end bg-[#141413]/70 md:hidden"
              >
                <div className="w-full border-t-4 border-[#141413] bg-[#F0F4F8] p-4 pb-[calc(1rem+env(safe-area-inset-bottom))]">
                  <div className="mb-3 flex items-center justify-between">
                    <h2 className="font-display text-xl font-extrabold text-[#141413]">
                      เมนูเพิ่มเติม
                    </h2>
                    <button
                      type="button"
                      aria-label="ปิดเมนูเพิ่มเติม"
                      onClick={() => setMoreMenuOpen(false)}
                      className="fm-btn fm-btn-paper min-h-[48px] min-w-[48px] p-2"
                    >
                      <X className="h-5 w-5" />
                    </button>
                  </div>
                  <div className="grid gap-2">
                    {overflowMobileItems.map((area) => {
                      const Icon = area.Icon;
                      const isActive = activeArea.id === area.id;
                      return (
                        <button
                          key={`more-${area.id}`}
                          type="button"
                          onClick={() => navigateTab(defaultLeafOf(area))}
                          className={`flex min-h-[48px] w-full items-center gap-3 rounded-xl border-2 border-[#141413] px-4 py-3 text-left text-base font-extrabold ${
                            isActive
                              ? 'bg-[#C8FF00] text-[#141413]'
                              : 'bg-white text-[#141413]'
                          }`}
                        >
                          <Icon className="h-5 w-5 shrink-0" aria-hidden="true" />
                          <span>{area.label}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}
          </>
        );
      })()}

      {/* In-App Notification Inbox Drawer (DEC-07: In-App + LINE OA only, zero Web Push) */}
      {inboxOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="กล่องแจ้งเตือนภายในแอป"
          onClick={(e) => {
            if (e.target === e.currentTarget) setInboxOpen(false);
          }}
          className="fixed inset-0 z-50 flex justify-end bg-[#141413]/70"
        >
          <div className="flex h-full w-full max-w-md flex-col border-l-4 border-[#141413] bg-[#F0F4F8]">
            <div className="flex items-center justify-between border-b-2 border-[#141413] bg-[#C8FF00] p-4">
              <div>
                <h2 className="font-display text-xl font-extrabold text-[#141413]">
                  กล่องแจ้งเตือน
                </h2>
                <p className="text-base font-bold text-[#141413]">
                  แจ้งเตือนในระบบและ LINE OA
                </p>
              </div>
              <button
                type="button"
                aria-label="ปิดกล่องแจ้งเตือน"
                onClick={() => setInboxOpen(false)}
                className="fm-btn fm-btn-paper min-h-[48px] min-w-[48px] p-2"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {unreadCount > 0 && (
              <div className="border-b-2 border-[#141413] bg-[#E2E8F0] p-3">
                <button
                  type="button"
                  onClick={handleMarkAllRead}
                  className="fm-btn fm-btn-violet w-full text-base"
                >
                  <CheckCheck className="h-4 w-4" />
                  <span>ทำเครื่องหมายว่าอ่านแล้วทั้งหมด ({unreadCount})</span>
                </button>
              </div>
            )}

            <div className="divide-y-2 divide-[#141413] overflow-y-auto">
              {workspace.notifications.length === 0 ? (
                <div className="bg-white p-8 text-center">
                  <p className="text-lg font-extrabold text-[#141413]">
                    ยังไม่มีรายการแจ้งเตือนในรอบนี้
                  </p>
                  <p className="mt-1.5 text-base font-medium text-[#27272A]">
                    ระบบจะแจ้งเตือนที่นี่เมื่อมีการส่งรายงาน ขอแก้ไขรายงาน อนุมัติ หรือส่งคำเตือนประจำสัปดาห์
                  </p>
                </div>
              ) : (
                workspace.notifications.map((n) => (
                  <div
                    key={n.id}
                    className={`p-4 ${
                      n.readAt
                        ? 'bg-white text-[#27272A]'
                        : 'bg-[#DBEAFE] text-[#141413]'
                    }`}
                  >
                    <div className="text-base font-extrabold">{n.title}</div>
                    <p className="mt-1 text-base font-medium">{n.body}</p>
                    <p className="mt-1.5 font-mono text-base font-bold text-[#27272A]">
                      {new Date(n.createdAt).toLocaleString('th-TH')}
                    </p>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
