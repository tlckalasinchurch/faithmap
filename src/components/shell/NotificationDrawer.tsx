'use client';

import { useEffect, useRef } from 'react';
import { CheckCheck, X } from '@/components/icons';
import type { NotificationView } from '@/lib/types';

const FOCUSABLE = 'button:not([disabled]), [href], input, select, textarea, [tabindex]:not([tabindex="-1"])';

/**
 * In-app notification inbox (DEC-07: in-app + LINE OA only, no Web Push).
 * A real modal dialog: focus moves in on open, Tab stays inside, Escape or the backdrop
 * closes it, focus returns to whatever opened it, and the page behind does not scroll.
 */
export function NotificationDrawer({
  notifications,
  unreadCount,
  onClose,
  onMarkAllRead,
}: {
  notifications: NotificationView[];
  unreadCount: number;
  onClose: () => void;
  onMarkAllRead: () => void;
}) {
  const panelRef = useRef<HTMLDivElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const opener = document.activeElement as HTMLElement | null;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    closeRef.current?.focus();

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
        return;
      }
      if (e.key !== 'Tab' || !panelRef.current) return;
      const focusable = Array.from(panelRef.current.querySelectorAll<HTMLElement>(FOCUSABLE));
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (!first || !last) return;
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      document.body.style.overflow = previousOverflow;
      opener?.focus();
    };
  }, [onClose]);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="fm-inbox-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="fixed inset-0 z-50 flex justify-end bg-fm-ink/70"
    >
      <div ref={panelRef} className="flex h-full w-full max-w-md flex-col border-l-4 border-fm-edge bg-fm-canvas">
        <div className="flex items-center justify-between border-b-2 border-fm-edge bg-fm-accent-soft p-4">
          <div>
            <h2 id="fm-inbox-title" className="font-display text-xl font-extrabold text-fm-ink">
              กล่องแจ้งเตือน
            </h2>
            <p className="text-sm font-bold text-fm-ink">แจ้งเตือนในระบบและ LINE OA</p>
          </div>
          <button
            ref={closeRef}
            type="button"
            aria-label="ปิดกล่องแจ้งเตือน"
            onClick={onClose}
            className="fm-btn fm-btn-secondary min-h-[48px] min-w-[48px] p-2"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        {unreadCount > 0 && (
          <div className="border-b-2 border-fm-edge bg-fm-paper-tint p-3">
            <button type="button" onClick={onMarkAllRead} className="fm-btn fm-btn-secondary w-full">
              <CheckCheck className="h-4 w-4" aria-hidden="true" />
              <span>ทำเครื่องหมายว่าอ่านแล้วทั้งหมด ({unreadCount})</span>
            </button>
          </div>
        )}

        <ul className="divide-y-2 divide-fm-ink overflow-y-auto">
          {notifications.length === 0 ? (
            <li className="p-8 text-center text-base font-bold text-fm-ink-secondary">
              ยังไม่มีรายการแจ้งเตือนในรอบนี้
            </li>
          ) : (
            notifications.map((n) => (
              <li
                key={n.id}
                className={`p-4 ${n.readAt ? 'bg-fm-paper text-fm-ink-secondary' : 'bg-fm-info-soft text-fm-ink'}`}
              >
                <p className="text-base font-extrabold">
                  {!n.readAt && <span className="sr-only">ยังไม่อ่าน: </span>}
                  {n.title}
                </p>
                <p className="mt-1 text-base font-medium">{n.body}</p>
                <p className="mt-1.5 tabular-nums text-sm font-bold tabular-nums text-fm-ink-secondary">
                  {new Date(n.createdAt).toLocaleString('th-TH')}
                </p>
              </li>
            ))
          )}
        </ul>
      </div>
    </div>
  );
}
