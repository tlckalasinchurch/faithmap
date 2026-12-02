'use client';

import type { NavItem, TabId } from './nav';

/** Thumb-reach bar for phones and LINE LIFF: the five daily screens, above the safe area. */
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
      className="fixed inset-x-0 bottom-0 z-30 border-t-2 border-fm-edge bg-fm-ink pb-[env(safe-area-inset-bottom)] md:hidden"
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
              className={`flex min-h-[56px] flex-col items-center justify-center gap-0.5 px-1 py-1.5 text-sm font-extrabold ${
                isActive ? 'bg-fm-accent-soft text-fm-ink' : 'text-fm-paper'
              }`}
            >
              <Icon className="h-5 w-5" aria-hidden="true" />
              <span className="whitespace-nowrap">{shortLabel}</span>
            </button>
          );
        })}
      </div>
    </nav>
  );
}
