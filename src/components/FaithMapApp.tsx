'use client';

import { useCallback, useEffect, useState } from 'react';
import { apiRequest } from '@/lib/api-client';
import { formatPeriodLabel } from '@/lib/period-label';
import type {
  ActorPayload,
  DemoAccountOption,
  WorkspacePayload,
} from '@/lib/types';
import { LoginView } from './LoginView';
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
import { AppHeader } from './shell/AppHeader';
import { BottomNav } from './shell/BottomNav';
import { NotificationDrawer } from './shell/NotificationDrawer';
import { buildNavItems, resolveTab, type TabId } from './shell/nav';

interface AuthState {
  authenticated: boolean;
  actor: ActorPayload | null;
  demoEnabled: boolean;
  demoAccounts: DemoAccountOption[];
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

  const navigateTab = useCallback((tab: string) => {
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

  const loadApp = useCallback(
    async (overridePeriodId?: string, skipAutoDemo?: boolean) => {
      setErrorMsg(null);
      try {
        let authRes = await apiRequest<AuthState>('/api/v1/auth');

        if (
          !authRes.authenticated &&
          authRes.demoEnabled &&
          authRes.demoAccounts.length > 0 &&
          !skipAutoDemo &&
          !manualLoginScreen
        ) {
          const preferred =
            authRes.demoAccounts.find((a) => a.username === 'admin_kanok') ??
            authRes.demoAccounts[0];
          if (preferred) {
            await apiRequest('/api/v1/auth', {
              method: 'POST',
              body: { action: 'demo_switch', userId: preferred.id },
            });
            authRes = await apiRequest<AuthState>('/api/v1/auth');
          }
        }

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
    [selectedPeriodId, manualLoginScreen]
  );

  useEffect(() => {
    void loadApp();
  }, [loadApp]);

  async function handleDemoSwitch(userId: string) {
    if (!userId) return;
    setLoading(true);
    setManualLoginScreen(false);
    if (typeof window !== 'undefined') {
      window.sessionStorage.removeItem('fm_manual_login');
    }
    try {
      await apiRequest('/api/v1/auth', {
        method: 'POST',
        body: { action: 'demo_switch', userId },
      });
      await loadApp(undefined, true);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'สลับบัญชีไม่สำเร็จ');
      setLoading(false);
    }
  }

  async function handleLogout() {
    setManualLoginScreen(true);
    if (typeof window !== 'undefined') {
      window.sessionStorage.setItem('fm_manual_login', '1');
    }
    // DEC-06: draft backups hold prayer requests and care notes; drop them before signing out.
    await clearAllOfflineDrafts();
    await apiRequest('/api/v1/auth', {
      method: 'POST',
      body: { action: 'logout' },
    });
    setWorkspace(null);
    await loadApp(undefined, true);
  }

  async function handleMarkAllRead() {
    await apiRequest('/api/v1/insights', {
      method: 'POST',
      body: { action: 'mark_all_notifications_read' },
    });
    await loadApp();
  }

  if (loading && !auth) {
    return (
      <div className="flex min-h-screen items-center justify-center px-4">
        <div className="fm-panel bg-fm-accent-soft px-6 py-4 text-lg font-extrabold text-fm-ink">
          กำลังเปิดระบบ FaithMap จังหวัดกาฬสินธุ์…
        </div>
      </div>
    );
  }

  if (!auth || !auth.authenticated || !workspace) {
    return (
      <LoginView
        demoEnabled={auth?.demoEnabled ?? true}
        demoAccounts={auth?.demoAccounts ?? []}
        onAuthenticated={async () => {
          setManualLoginScreen(false);
          setLoading(true);
          await loadApp(undefined, true);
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

  return (
    <div className="min-h-screen overflow-x-hidden text-fm-ink">
      <AppHeader
        periodLabel={formatPeriodLabel(workspace.overview.selectedPeriod)}
        displayName={workspace.actor.user.displayName}
        navItems={navItems}
        activeTab={tab}
        onNavigate={navigateTab}
        unreadCount={unreadCount}
        onOpenInbox={() => setInboxOpen(true)}
        onLogout={handleLogout}
        demo={
          auth.demoEnabled
            ? { accounts: auth.demoAccounts, currentUserId: workspace.actor.user.id, onSwitch: handleDemoSwitch }
            : null
        }
      />

      <main className="mx-auto w-full min-w-0 max-w-7xl overflow-x-hidden px-4 pb-24 pt-6 md:pb-8">
        {errorMsg && (
          <Notice tone="error" className="mb-5">
            {errorMsg}
          </Notice>
        )}

        {tab === 'dashboard' && (
          <DashboardTab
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
            workspace={workspace}
            preselectedGroupId={reportTargetGroupId}
            onRefresh={() => loadApp()}
          />
        )}

        {tab === 'approvals' && (
          <ApprovalQueueTab
            workspace={workspace}
            onRefresh={() => loadApp()}
            onOpenReportForGroup={(gid) => {
              setReportTargetGroupId(gid);
              navigateTab('report');
            }}
          />
        )}

        {tab === 'brief' && <MeetingBriefTab workspace={workspace} onRefresh={() => loadApp()} />}

        {tab === 'map' && (
          <KalasinMapTab
            workspace={workspace}
            onSelectGroupReport={(gid) => {
              setReportTargetGroupId(gid);
              navigateTab('report');
            }}
          />
        )}

        {tab === 'pastoral' && <PastoralCareTab workspace={workspace} onRefresh={() => loadApp()} />}

        {tab === 'governance' && <GovernanceTab workspace={workspace} onRefresh={() => loadApp()} />}

        {tab === 'ingestion' && (
          <DataIngestionTab workspace={workspace} onRefreshWorkspace={() => loadApp()} />
        )}
      </main>

      <BottomNav navItems={navItems} activeTab={tab} onNavigate={navigateTab} />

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
