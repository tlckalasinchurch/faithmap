'use client';

import { Bell, LogOut, Sparkles } from '@/components/icons';
import type { DemoAccountOption } from '@/lib/types';
import type { NavItem, TabId } from './nav';

/**
 * Sticky carbon-ink command header: brand and period on the first row, the screen dock
 * on the second. The dock scrolls sideways on phones instead of hiding behind a menu.
 */
export function AppHeader({
  periodLabel,
  displayName,
  navItems,
  activeTab,
  onNavigate,
  unreadCount,
  onOpenInbox,
  onLogout,
  demo,
}: {
  periodLabel: string;
  displayName: string;
  navItems: NavItem[];
  activeTab: TabId;
  onNavigate: (tab: TabId) => void;
  unreadCount: number;
  onOpenInbox: () => void;
  onLogout: () => void;
  demo: { accounts: DemoAccountOption[]; currentUserId: string; onSwitch: (userId: string) => void } | null;
}) {
  return (
    <header className="sticky top-0 z-30 border-b-2 border-fm-edge bg-fm-ink text-fm-canvas">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3">
        <div className="flex min-w-0 flex-wrap items-center gap-3">
          <span className="font-display inline-flex items-center gap-2 rounded-xl border border-fm-edge bg-fm-accent-soft px-3.5 py-1 text-xl font-extrabold tracking-tight text-fm-ink">
            <Sparkles className="h-5 w-5" aria-hidden="true" />
            <span>FaithMap</span>
          </span>
          <span className="hidden rounded-full border border-fm-canvas/30 bg-fm-ink-secondary px-3 py-1 text-sm font-bold text-fm-canvas sm:inline-block">
            พันธกิจบ้าน จ.กาฬสินธุ์ · {periodLabel}
          </span>
        </div>

        {/* On phones this row takes the full width so all three controls share one line. */}
        <div className="flex w-full min-w-0 items-center gap-2.5 sm:w-auto">
          {demo && (
            <select
              aria-label="สลับบทบาทผู้ใช้งานทดสอบ"
              value={demo.currentUserId}
              onChange={(e) => demo.onSwitch(e.target.value)}
              className="min-h-[48px] min-w-0 flex-1 rounded-xl border border-fm-accent sm:max-w-[260px] sm:flex-none bg-fm-ink-secondary px-3 text-base font-bold text-fm-canvas"
            >
              {demo.accounts.map((acc) => (
                <option key={acc.id} value={acc.id} className="bg-fm-ink text-fm-canvas">
                  {acc.displayName}
                </option>
              ))}
            </select>
          )}

          <button
            type="button"
            onClick={onOpenInbox}
            aria-label={unreadCount > 0 ? `เปิดกล่องแจ้งเตือน ยังไม่อ่าน ${unreadCount} รายการ` : 'เปิดกล่องแจ้งเตือน'}
            className="relative inline-flex min-h-[48px] min-w-[48px] shrink-0 items-center justify-center rounded-xl border border-fm-canvas bg-fm-ink-secondary px-3 font-bold text-fm-canvas transition hover:bg-fm-info"
          >
            <Bell className="h-5 w-5" aria-hidden="true" />
            {unreadCount > 0 && (
              <span
                aria-hidden="true"
                className="ml-1.5 rounded-full border border-fm-edge bg-fm-accent-soft px-2 py-0.5 tabular-nums text-sm font-extrabold tabular-nums text-fm-ink"
              >
                {unreadCount}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={onLogout}
            aria-label="ออกจากระบบ"
            className="inline-flex min-h-[48px] min-w-[48px] shrink-0 items-center justify-center gap-1.5 rounded-xl border border-fm-canvas bg-fm-ink-secondary px-3.5 text-base font-bold text-fm-canvas transition hover:bg-fm-danger"
          >
            <LogOut className="h-5 w-5" aria-hidden="true" />
            <span className="hidden sm:inline">ออก</span>
          </button>
        </div>
      </div>

      <div className="border-t border-fm-edge-secondary bg-fm-ink">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-3 px-4 py-2.5">
          <nav
            aria-label="เมนูหลัก FaithMap"
            className="flex min-w-0 flex-1 gap-2 overflow-x-auto pb-1 md:flex-wrap md:overflow-visible md:pb-0"
          >
            {navItems.map(({ id, label, Icon }) => {
              const isActive = activeTab === id;
              return (
                <button
                  key={id}
                  type="button"
                  aria-current={isActive ? 'page' : undefined}
                  onClick={() => onNavigate(id)}
                  className={`flex min-h-[48px] shrink-0 items-center gap-2 rounded-xl border px-3 py-2 text-base font-extrabold transition ${
                    isActive
                      ? 'border-fm-edge bg-fm-accent-soft text-fm-ink shadow-[3px_3px_0px_#1d4ed8]'
                      : 'border-fm-edge-secondary bg-fm-ink-secondary text-fm-canvas hover:border-fm-accent'
                  }`}
                >
                  <Icon className="h-5 w-5 shrink-0" aria-hidden="true" />
                  <span className="whitespace-nowrap">{label}</span>
                </button>
              );
            })}
          </nav>

          {/* The demo switcher already names the signed-in user; show the name only without it. */}
          {!demo && (
            <span className="hidden shrink-0 rounded-lg border border-fm-canvas/30 bg-fm-ink-secondary px-3 py-1.5 text-sm font-bold text-fm-canvas xl:inline-block">
              {displayName}
            </span>
          )}
        </div>
      </div>
    </header>
  );
}
