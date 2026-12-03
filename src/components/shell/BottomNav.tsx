'use client';

import type { NavItem, TabId } from './nav';

/**
 * Thumb-reach bar for phones and LINE LIFF: the five daily screens, above the safe area.
 * Same ground as the page and a 1px rule; the active screen is a pale teal pill behind its
 * icon with the label in ink, so it reads at a glance without a block of colour.
 */
export function BottomNav({
  navItems,
  activeTab,
  onNavigate,
}: {
  navItems: NavItem[];
  activeTab: TabId;
  onNavigate: (tab: TabId) => void;
}) {
  const items = navItems.filter((item) => item.inBottomBar);
  return (
    <nav
      aria-label="เมนูลัดมือถือ"
      className="fixed inset-x-0 bottom-0 z-30 border-t border-fm-border bg-fm-canvas pb-[env(safe-area-inset-bottom)] md:hidden"
    >
      <div className="grid" style={{ gridTemplateColumns: `repeat(${items.length}, minmax(0, 1fr))` }}>
        {items.map(({ id, shortLabel, Icon }) => {
          const isActive = activeTab === id;
          return (
            <button
              key={id}
              type="button"
              aria-current={isActive ? 'page' : undefined}
              onClick={() => onNavigate(id)}
              className={`flex min-h-[64px] flex-col items-center justify-start gap-1 px-0.5 pb-1.5 pt-2 text-center text-base leading-tight ${
                isActive ? 'font-semibold text-fm-ink' : 'font-medium text-fm-ink-muted'
              }`}
            >
              <span
                className={`inline-flex h-8 w-14 items-center justify-center rounded-full transition-colors ${
                  isActive ? 'bg-fm-accent-soft text-fm-accent' : ''
                }`}
              >
                <Icon className="h-5 w-5" aria-hidden="true" />
              </span>
              <span className="max-w-full">{shortLabel}</span>
            </button>
          );
        })}
      </div>
    </nav>
  );
}
