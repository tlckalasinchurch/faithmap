'use client';

import { useRef, type ReactNode } from 'react';
import { useModalDialog } from './shell/useModalDialog';

/** A last question before something that cannot be undone. Focus starts on the way back. */
export function ConfirmDialog({
  title,
  children,
  confirmLabel,
  onCancel,
  onConfirm,
}: {
  title: string;
  children: ReactNode;
  confirmLabel: string;
  onCancel: () => void;
  onConfirm: () => void;
}) {
  const panelRef = useRef<HTMLDivElement>(null);
  const backRef = useRef<HTMLButtonElement>(null);
  useModalDialog(true, onCancel, panelRef, backRef);

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-fm-ink/70 sm:items-center sm:p-4">
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="fm-confirm-title"
        className="w-full max-w-lg space-y-3 rounded-t-2xl bg-fm-paper p-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))] sm:rounded-2xl"
      >
        <h2 id="fm-confirm-title" className="font-display text-xl font-semibold text-fm-ink">
          {title}
        </h2>
        <div className="text-lg text-fm-ink">{children}</div>
        <button type="button" onClick={onConfirm} className="fm-btn fm-btn-primary w-full">
          {confirmLabel}
        </button>
        <button ref={backRef} type="button" onClick={onCancel} className="fm-btn fm-btn-secondary w-full">
          ยกเลิก
        </button>
      </div>
    </div>
  );
}
