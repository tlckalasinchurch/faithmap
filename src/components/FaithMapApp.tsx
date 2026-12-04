'use client';

import { useCallback, useEffect, useState } from 'react';
import { apiRequest } from '@/lib/api-client';
import { formatPeriodLabel } from '@/lib/period-label';
import type {
  ActorPayload,
  WorkspacePayload,
} from '@/lib/types';
import { LoginView } from './LoginView';
import { needsRoleAssignment } from '@/lib/liff/login-flow';
import { TeamFieldPointsTab } from './TeamFieldPointsTab';
import { Notice } from './ui/Notice';
import { DashboardTab } from './DashboardTab';
import { WeeklyReportTab } from './WeeklyReportTab';
import { ApprovalQueueTab } from './ApprovalQueueTab';
import { MeetingBriefTab } from './MeetingBriefTab';
import { KalasinMapTab } from './KalasinMapTab';
import { PastoralCareTab } from './PastoralCareTab';
import { GovernanceTab } from './GovernanceTab';
import { DataIngestionTab } from './DataIngestionTab';
import { clearAllOfflineDrafts } from '@/lib/offline-drafts';
import { AppHeader, MenuSheet } from './shell/AppHeader';
import { AppSidebar } from './shell/AppSidebar';
import { BottomNav } from './shell/BottomNav';
import { NotificationDrawer } from './shell/NotificationDrawer';
import { buildNavItems, resolveTab, type TabId } from './shell/nav';
import type { QueueFilter } from '@/lib/approval-queue';

/** One line under the person's name in the sidebar: what they are responsible for, in plain Thai. */
function describeRole(actor: ActorPayload): string {
  const parts: string[] = [];
  if (actor.user.systemRole === 'super_admin' || actor.user.systemRole === 'admin') parts.push('ผู้ดูแลระบบ');
  if (actor.user.systemRole === 'mission_leader') parts.push('ผู้นำพันธกิจ');
  if (actor.bodyLeaderBodyIds.length > 0) parts.push('หัวหน้าบอดี้');
  if (actor.supervisorGroupIds.length > 0) parts.push('ผู้ดูแลกลุ่ม');
  if (actor.groupLeaderGroupIds.length > 0) parts.push('หัวหน้ากลุ่ม');
  return parts.length > 0 ? parts.join(' · ') : 'ผู้ใช้งาน';
}

interface AuthState {
  authenticated: boolean;
  actor: ActorPayload | null;
}

export function FaithMapApp() {
  const [auth, setAuth] = useState<AuthState | null>(null);
  const [workspace, setWorkspace] = useState<WorkspacePayload | null>(null);
  const [selectedPeriodId, setSelectedPeriodId] = useState<string>('');
  const [activeTab, setActiveTab] = useState<string>('dashboard');
  const [reportTargetGroupId, setReportTargetGroupId] = useState<string | null>(null);
  const [inboxOpen, setInboxOpen] = useState(false);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [manualLoginScreen, setManualLoginScreen] = useState(() => {
    if (typeof window === 'undefined') return false;
    return window.sessionStorage.getItem('fm_manual_login') === '1';
  });

  const [queueFilter, setQueueFilter] = useState<QueueFilter>('mine');
  const navigateTab = useCallback((tab: string, filter: QueueFilter = 'mine') => {
    setQueueFilter(filter);
    setActiveTab(tab);
    if (typeof window !== 'undefined') {
      const url = new URL(window.location.href);
      url.searchParams.set('tab', tab);
      window.history.pushState({ tab }, '', url.toString());
    }
  }, []);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const params = new URLSearchParams(window.location.search);
    const initialTab = params.get('tab');
    if (initialTab) setActiveTab(initialTab);

    const handlePopState = () => {
      const nextTab = new URLSearchParams(window.location.search).get('tab') || 'dashboard';
      setActiveTab(nextTab);
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  // Stable so the drawer's focus handling does not restart on every render.
  const closeInbox = useCallback(() => setInboxOpen(false), []);
  const [menuOpen, setMenuOpen] = useState(false);
  const closeMenu = useCallback(() => setMenuOpen(false), []);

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
    setErrorMsg(null);
    setMenuOpen(false);
    try {
      // DEC-06: draft backups hold prayer requests and care notes; drop them before signing out.
      await clearAllOfflineDrafts();
      await apiRequest('/api/v1/auth', {
        method: 'POST',
        body: { action: 'logout' },
      });
    } catch {
      // The session is still open: say so, or the person may walk away from a signed-in device.
      setErrorMsg('ออกจากระบบไม่สำเร็จ บัญชียังเข้าใช้งานอยู่ กรุณาตรวจอินเทอร์เน็ตแล้วกดออกจากระบบอีกครั้ง');
      return;
    }
    setManualLoginScreen(true);
    if (typeof window !== 'undefined') {
      window.sessionStorage.setItem('fm_manual_login', '1');
    }
    setWorkspace(null);
    await loadApp();
  }

  async function handleMarkAllRead() {
    try {
      await apiRequest('/api/v1/insights', {
        method: 'POST',
        body: { action: 'mark_all_notifications_read' },
      });
      await loadApp();
    } catch (err) {
      closeInbox(); // the message is on the page behind the drawer
      setErrorMsg(err instanceof Error ? err.message : 'ทำเครื่องหมายว่าอ่านแล้วไม่สำเร็จ');
    }
  }

  if (loading && (!auth || (auth.authenticated && !workspace))) {
    return (
      <div className="flex min-h-screen items-center justify-center px-4">
        <div role="status" className="fm-panel px-6 py-4 text-lg font-semibold text-fm-ink">
          กำลังเปิดระบบ FaithMap จังหวัดกาฬสินธุ์…
        </div>
      </div>
    );
  }

  // A verified account with no group or role yet waits here instead of seeing an empty app.
  if (auth?.authenticated && !workspace) {
    const waitingForRole = needsRoleAssignment(auth.actor);
    return (
      <div className="flex min-h-screen items-center justify-center px-4">
        <section className="fm-panel max-w-md space-y-4 p-6 text-center">
          <h1 className="font-display text-2xl font-semibold text-fm-ink">
            {waitingForRole ? 'รอผู้ดูแลกำหนดกลุ่มบ้านให้ท่าน' : 'เปิดข้อมูลไม่สำเร็จ'}
          </h1>
          <p className="text-base text-fm-ink-secondary">
            {waitingForRole
              ? `สวัสดี ${auth.actor?.user.displayName ?? ''} บัญชีของท่านได้รับอนุมัติแล้ว แต่ผู้ดูแลระบบยังไม่ได้กำหนดกลุ่มบ้านหรือตำแหน่งให้ เมื่อกำหนดแล้วให้กด “ลองอีกครั้ง”`
              : errorMsg ?? 'กรุณาลองอีกครั้ง หากยังไม่ได้ให้ติดต่อผู้ดูแลระบบ'}
          </p>
          <div className="flex flex-wrap justify-center gap-3">
            <button
              type="button"
              className="fm-btn fm-btn-primary"
              disabled={loading}
              onClick={() => {
                setLoading(true);
                void loadApp();
              }}
            >
              ลองอีกครั้ง
            </button>
            <button type="button" className="fm-btn fm-btn-secondary" onClick={() => void handleLogout()}>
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
  const navItems = buildNavItems(
    {
      systemRole: workspace.actor.user.systemRole,
      bodyLeaderBodyIds: workspace.actor.bodyLeaderBodyIds,
      groupLeaderGroupIds: workspace.actor.groupLeaderGroupIds,
      supervisorGroupIds: workspace.actor.supervisorGroupIds,
    },
    workspace.overview.metrics.blockedReports
  );
  const tab: TabId = resolveTab(activeTab, navItems);
  const roleLabel = describeRole(workspace.actor);
  const canOpenReport = navItems.some((item) => item.id === 'report');
  const actorKey = workspace.actor.user.id;
  const selectPeriod = async (pid: string) => {
    setSelectedPeriodId(pid);
    await loadApp(pid);
  };

  return (
    <div className="min-h-screen text-fm-ink md:grid md:grid-cols-[15rem_minmax(0,1fr)] lg:grid-cols-[16rem_minmax(0,1fr)]">
      <a
        href="#fm-main"
        className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-50 focus:rounded-[0.75rem] focus:bg-fm-paper focus:px-4 focus:py-3 focus:font-semibold"
      >
        ข้ามไปเนื้อหาหลัก
      </a>
      <aside className="sticky top-0 hidden h-screen border-r border-fm-border bg-fm-canvas md:block">
        <AppSidebar
          navItems={navItems}
          activeTab={tab}
          onNavigate={navigateTab}
          displayName={workspace.actor.user.displayName}
          roleLabel={roleLabel}
          onLogout={handleLogout}
        />
      </aside>

      <div className="min-w-0">
      <AppHeader
        periods={workspace.overview.periods}
        selectedPeriodId={selectedPeriodId}
        onSelectPeriod={selectPeriod}
        unreadCount={unreadCount}
        onOpenInbox={() => setInboxOpen(true)}
        menuOpen={menuOpen}
        onToggleMenu={setMenuOpen}
      />

      <main
        id="fm-main"
        tabIndex={-1}
        className="mx-auto w-full min-w-0 max-w-[76rem] overflow-x-hidden px-4 pb-[calc(8rem+env(safe-area-inset-bottom))] pt-6 sm:px-6 md:pb-12 lg:px-8 lg:pt-8"
      >
        {errorMsg && (
          <Notice tone="error" className="mb-5">
            {errorMsg}
          </Notice>
        )}

        {tab === 'dashboard' && (
          <DashboardTab
            key={`dash-${actorKey}`}
            workspace={workspace}
            selectedPeriodId={selectedPeriodId}
            onSelectPeriod={async (pid) => {
              setSelectedPeriodId(pid);
              await loadApp(pid);
            }}
            onNavigateTab={navigateTab}
            canOpenTab={(t) => navItems.some((item) => item.id === t)}
            onOpenGroupReport={(gid) => {
              setReportTargetGroupId(gid);
              navigateTab('report');
            }}
          />
        )}

        {tab === 'report' && (
          <WeeklyReportTab
            key={`report-${actorKey}`}
            workspace={workspace}
            preselectedGroupId={reportTargetGroupId}
            onRefresh={() => loadApp()}
          />
        )}

        {tab === 'approvals' && (
          <ApprovalQueueTab
            key={queueFilter}
            initialFilter={queueFilter}
            workspace={workspace}
            onOpenGovernance={() => navigateTab('governance')}
            onRefresh={() => loadApp()}
            onOpenReportForGroup={(gid) => {
              setReportTargetGroupId(gid);
              navigateTab('report');
            }}
          />
        )}

        {tab === 'brief' && <MeetingBriefTab
            key={`brief-${actorKey}`} workspace={workspace} onRefresh={() => loadApp()} />}

        {tab === 'map' && (
          <KalasinMapTab
            key={`map-${actorKey}`}
            workspace={workspace}
            canOpenReport={canOpenReport}
            onSelectGroupReport={(gid) => {
              setReportTargetGroupId(gid);
              navigateTab('report');
            }}
          />
        )}

        {tab === 'pastoral' && <PastoralCareTab
            key={`pastoral-${actorKey}`} workspace={workspace} onRefresh={() => loadApp()} />}

        {tab === 'governance' && <GovernanceTab
            key={`governance-${actorKey}`} workspace={workspace} onRefresh={() => loadApp()} />}

        {tab === 'field-points' && <TeamFieldPointsTab key={`field-${actorKey}`} workspace={workspace} />}

        {tab === 'ingestion' && (
          <DataIngestionTab
            key={`ingestion-${actorKey}`} workspace={workspace} onRefreshWorkspace={() => loadApp()} />
        )}
      </main>
      </div>

      <BottomNav navItems={navItems} activeTab={tab} onNavigate={navigateTab} />

      <MenuSheet
        open={menuOpen}
        onClose={closeMenu}
        periods={workspace.overview.periods}
        selectedPeriodId={selectedPeriodId}
        onSelectPeriod={selectPeriod}
        navItems={navItems}
        activeTab={tab}
        onNavigate={navigateTab}
        displayName={workspace.actor.user.displayName}
        roleLabel={roleLabel}
        onLogout={handleLogout}
      />

      {inboxOpen && (
        <NotificationDrawer
          notifications={workspace.notifications}
          unreadCount={unreadCount}
          onClose={closeInbox}
          onMarkAllRead={handleMarkAllRead}
        />
      )}
    </div>
  );
}
