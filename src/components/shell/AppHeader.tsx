'use client';

import { useEffect, useRef } from 'react';
import { Bell, Menu, X } from '@/components/icons';
import { formatPeriodRange } from '@/lib/period-label';
import type { PeriodRow } from '@/lib/types';
import { AppSidebar, type DemoSwitch } from './AppSidebar';
import { BrandMark } from './BrandMark';
import type { NavItem, TabId } from './nav';
import { useModalDialog } from './useModalDialog';

function periodStatusLabel(status: string): string {
  if (status === 'open') return 'เปิดรับรายงาน';
  if (status === 'cutoff_reached') return 'ปิดรับแล้ว';
  if (status === 'brief_published') return 'สรุปผลแล้ว';
  return 'ปิดรอบ';
}

/** The reporting week every screen is scoped to. It lives in the frame because it scopes the whole workspace. */
export function PeriodSelect({
  periods,
  selectedPeriodId,
  onSelectPeriod,
  className = '',
}: {
  periods: PeriodRow[];
  selectedPeriodId: string;
  onSelectPeriod: (periodId: string) => void;
  className?: string;
}) {
  return (
    <label className={`flex min-w-0 flex-col gap-1 md:flex-row md:items-center md:gap-3 ${className}`}>
      <span className="shrink-0 text-base text-fm-ink-muted md:sr-only lg:not-sr-only">รอบสัปดาห์</span>
      <select
        aria-label="เลือกรอบสัปดาห์"
        value={selectedPeriodId}
        onChange={(e) => onSelectPeriod(e.target.value)}
        className="fm-input w-full min-w-0 flex-1 text-base xl:w-[26rem] xl:flex-none"
      >
        {periods.map((p) => (
          <option key={p.id} value={p.id}>
            {formatPeriodRange(p.startDate, p.endDate) ?? p.periodKey} · {periodStatusLabel(p.status)}
          </option>
        ))}
      </select>
    </label>
  );
}

function InboxButton({ unreadCount, onOpenInbox }: { unreadCount: number; onOpenInbox: () => void }) {
  return (
    <button
      type="button"
      onClick={onOpenInbox}
      aria-label={unreadCount > 0 ? `เปิดกล่องแจ้งเตือน ยังไม่อ่าน ${unreadCount} รายการ` : 'เปิดกล่องแจ้งเตือน'}
      className="relative inline-flex min-h-touch min-w-touch shrink-0 items-center justify-center gap-2 rounded-[0.75rem] px-3 text-base font-medium text-fm-ink-secondary transition-colors hover:bg-fm-paper-tint hover:text-fm-ink"
    >
      <Bell className="h-5 w-5" aria-hidden="true" />
      <span className="hidden xl:inline">แจ้งเตือน</span>
      {unreadCount > 0 && (
        <span
          aria-hidden="true"
          className="min-w-[1.5rem] rounded-full bg-fm-danger px-1.5 text-center text-base font-semibold tabular-nums leading-6 text-fm-paper"
        >
          {unreadCount}
        </span>
      )}
    </button>
  );
}

/**
 * The top bar. On a wide screen it sits beside the sidebar and carries the reporting week and the
 * inbox. Below 768px the sidebar folds away: the bar names the product and opens a full-screen
 * menu sheet that holds every screen, the week, the account and sign-out.
 */
export function AppHeader({
  periods,
  selectedPeriodId,
  onSelectPeriod,
  unreadCount,
  onOpenInbox,
  menuOpen,
  onToggleMenu,
}: {
  periods: PeriodRow[];
  selectedPeriodId: string;
  onSelectPeriod: (periodId: string) => void;
  unreadCount: number;
  onOpenInbox: () => void;
  menuOpen: boolean;
  onToggleMenu: (open: boolean) => void;
}) {
  return (
    <header className="sticky top-0 z-30 border-b border-fm-border bg-fm-canvas">
      <div className="flex h-16 items-center gap-3 px-4 sm:px-6 lg:px-8">
        <div className="flex min-w-0 items-center gap-2.5 md:hidden">
          <BrandMark className="h-8 w-8 shrink-0" />
          <span className="font-display text-lg font-semibold text-fm-ink">FaithMap</span>
        </div>

        <PeriodSelect
          periods={periods}
          selectedPeriodId={selectedPeriodId}
          onSelectPeriod={onSelectPeriod}
          className="hidden flex-1 md:flex"
        />

        <div className="ml-auto flex items-center gap-1">
          <InboxButton unreadCount={unreadCount} onOpenInbox={onOpenInbox} />
          <button
            type="button"
            onClick={() => onToggleMenu(!menuOpen)}
            aria-expanded={menuOpen}
            aria-controls={menuOpen ? 'fm-menu-sheet' : undefined}
            className="inline-flex min-h-touch shrink-0 items-center gap-2 rounded-[0.75rem] px-3 text-base font-medium text-fm-ink-secondary transition-colors hover:bg-fm-paper-tint hover:text-fm-ink md:hidden"
          >
            <Menu className="h-5 w-5" aria-hidden="true" />
            <span>เมนู</span>
          </button>
        </div>
      </div>
    </header>
  );
}

/** Full-screen menu for phones. Escape or the close button returns to the screen. */
export function MenuSheet({
  open,
  onClose,
  periods,
  selectedPeriodId,
  onSelectPeriod,
  navItems,
  activeTab,
  onNavigate,
  displayName,
  roleLabel,
  onLogout,
  demo,
}: {
  open: boolean;
  onClose: () => void;
  periods: PeriodRow[];
  selectedPeriodId: string;
  onSelectPeriod: (periodId: string) => void;
  navItems: NavItem[];
  activeTab: TabId;
  onNavigate: (tab: TabId) => void;
  displayName: string;
  roleLabel: string;
  onLogout: () => void;
  demo: DemoSwitch | null;
}) {
  const panelRef = useRef<HTMLDivElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  useModalDialog(open, onClose, panelRef, closeRef);

  // From 768px the sidebar is on screen, so an open sheet must close and release the scroll lock.
  useEffect(() => {
    if (!open) return;
    const wide = window.matchMedia('(min-width: 768px)');
    if (wide.matches) onClose();
    const onChange = (e: MediaQueryListEvent) => {
      if (e.matches) onClose();
    };
    wide.addEventListener('change', onChange);
    return () => wide.removeEventListener('change', onChange);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      ref={panelRef}
      id="fm-menu-sheet"
      role="dialog"
      aria-modal="true"
      aria-label="เมนู FaithMap"
      className="fixed inset-0 z-50 flex flex-col bg-fm-canvas md:hidden"
    >
      <div className="flex h-16 shrink-0 items-center gap-2.5 border-b border-fm-border px-4 sm:px-6">
        <BrandMark className="h-8 w-8 shrink-0" />
        <span className="font-display text-lg font-semibold text-fm-ink">FaithMap</span>
        <button
          ref={closeRef}
          type="button"
          onClick={onClose}
          className="ml-auto inline-flex min-h-touch items-center gap-2 rounded-[0.75rem] px-3 text-base font-medium text-fm-ink-secondary hover:bg-fm-paper-tint"
        >
          <X className="h-5 w-5" aria-hidden="true" />
          <span>ปิดเมนู</span>
        </button>
      </div>
      <div className="shrink-0 border-b border-fm-border px-4 py-4 sm:px-6">
        <PeriodSelect periods={periods} selectedPeriodId={selectedPeriodId} onSelectPeriod={onSelectPeriod} />
      </div>
      <div className="min-h-0 flex-1">
        <AppSidebar
          showBrand={false}
          navItems={navItems}
          activeTab={activeTab}
          onNavigate={(tab) => {
            onNavigate(tab);
            onClose();
          }}
          displayName={displayName}
          roleLabel={roleLabel}
          onLogout={onLogout}
          demo={demo}
        />
      </div>
    </div>
  );
}
