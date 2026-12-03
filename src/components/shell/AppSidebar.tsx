'use client';

import { LogOut } from '@/components/icons';
import type { DemoAccountOption } from '@/lib/types';
import { BrandMark } from './BrandMark';
import type { NavItem, TabId } from './nav';

export interface DemoSwitch {
  accounts: DemoAccountOption[];
  currentUserId: string;
  onSwitch: (userId: string) => void;
}

/**
 * The product's frame: mark and scope at the top, the screens this person works in, and the
 * signed-in person at the foot. Used as the desktop sidebar and inside the phone menu sheet.
 * The active screen is a pale teal row with the label in the dark teal ink (accent ladder):
 * the full brand hue appears only on the active icon.
 */
export function AppSidebar({
  navItems,
  activeTab,
  onNavigate,
  displayName,
  roleLabel,
  onLogout,
  demo,
  showBrand = true,
}: {
  navItems: NavItem[];
  activeTab: TabId;
  onNavigate: (tab: TabId) => void;
  displayName: string;
  roleLabel: string;
  onLogout: () => void;
  demo: DemoSwitch | null;
  showBrand?: boolean;
}) {
  return (
    <div className="flex h-full flex-col">
      {showBrand && (
        <div className="flex h-16 shrink-0 items-center gap-3 border-b border-fm-border px-5">
          <BrandMark />
          <div className="min-w-0 leading-tight">
            <div className="font-display text-lg font-semibold text-fm-ink">FaithMap</div>
            <div className="text-base text-fm-ink-muted">พันธกิจบ้าน กาฬสินธุ์</div>
          </div>
        </div>
      )}

      <nav aria-label="เมนูหลัก FaithMap" className="flex-1 overflow-y-auto px-3 py-5">
        <p className="px-3 pb-2 text-base text-fm-ink-muted">หน้าจอของคุณ</p>
        <ul className="space-y-1">
          {navItems.map(({ id, label, Icon }) => {
            const isActive = activeTab === id;
            return (
              <li key={id}>
                <button
                  type="button"
                  aria-current={isActive ? 'page' : undefined}
                  onClick={() => onNavigate(id)}
                  className={`flex min-h-touch w-full items-center gap-3 rounded-[0.75rem] px-3 text-left text-base transition-colors ${
                    isActive
                      ? 'bg-fm-accent-soft font-semibold text-fm-accent-hover'
                      : 'font-medium text-fm-ink-secondary hover:bg-fm-paper-tint hover:text-fm-ink'
                  }`}
                >
                  <Icon
                    className={`h-5 w-5 shrink-0 ${isActive ? 'text-fm-accent' : 'text-fm-ink-muted'}`}
                    aria-hidden="true"
                  />
                  <span className="min-w-0 flex-1 py-1 leading-snug">{label}</span>
                </button>
              </li>
            );
          })}
        </ul>
      </nav>

      <div className="shrink-0 space-y-3 border-t border-fm-border px-5 py-4">
        <div className="min-w-0">
          <div className="truncate text-base font-semibold text-fm-ink">{displayName}</div>
          <div className="text-base text-fm-ink-muted">{roleLabel}</div>
        </div>
        {demo && (
          <label className="block">
            <span className="mb-1 block text-base text-fm-ink-muted">สลับบัญชีทดสอบ</span>
            <select
              aria-label="สลับบทบาทผู้ใช้งานทดสอบ"
              value=""
              onChange={(e) => demo.onSwitch(e.target.value)}
              className="fm-input w-full text-base"
            >
              <option value="" disabled>
                เลือกบัญชีอื่น
              </option>
              {demo.accounts.map((acc) => (
                <option key={acc.id} value={acc.id}>
                  {acc.displayName}
                </option>
              ))}
            </select>
          </label>
        )}
        <button
          type="button"
          onClick={onLogout}
          className="inline-flex min-h-touch w-full items-center gap-3 rounded-[0.75rem] px-3 text-base font-medium text-fm-ink-secondary transition-colors hover:bg-fm-danger-soft hover:text-fm-danger-ink"
        >
          <LogOut className="h-5 w-5 shrink-0" aria-hidden="true" />
          <span>ออกจากระบบ</span>
        </button>
      </div>
    </div>
  );
}
