'use client';

import type { ReactNode } from 'react';

/** The tone names are kept for existing callers; each maps to a class that exists in globals.css. */
const TONE_CLASS = {
  lime: 'fm-btn-primary',
  paper: 'fm-btn-secondary',
  coral: 'fm-btn-danger',
  violet: 'fm-btn-secondary',
} as const;

/** Shared large-type building blocks. Every tap target is at least 56px high. */
export function BigButton({
  children,
  onClick,
  tone = 'lime',
  disabled,
  type = 'button',
}: {
  children: ReactNode;
  onClick?: () => void;
  tone?: 'lime' | 'paper' | 'coral' | 'violet';
  disabled?: boolean;
  type?: 'button' | 'submit';
}) {
  return (
    <button
      type={type}
      onClick={onClick}
      disabled={disabled}
      className={`fm-btn ${TONE_CLASS[tone]} min-h-[56px] w-full text-lg font-bold`}
    >
      {children}
    </button>
  );
}

export function Notice({ tone, children }: { tone: 'error' | 'info' | 'warn'; children: ReactNode }) {
  const style =
    tone === 'error'
      ? 'bg-fm-danger-soft border-fm-danger'
      : tone === 'warn'
        ? 'bg-fm-warn-soft border-fm-warn-ink'
        : 'bg-fm-info-soft border-fm-info';
  return (
    <div role={tone === 'error' ? 'alert' : 'status'} className={`border p-4 text-lg leading-relaxed text-fm-ink ${style}`}>
      {children}
    </div>
  );
}

export function Field({
  label,
  children,
}: {
  label: string;
  children: ReactNode;
}) {
  return (
    <label className="block space-y-2">
      <span className="block text-xl font-bold text-fm-ink">{label}</span>
      {children}
    </label>
  );
}

export function ScreenTitle({ children }: { children: ReactNode }) {
  return <h2 className="text-2xl font-extrabold leading-snug text-fm-ink">{children}</h2>;
}

export function Loading({ text = 'กำลังโหลด…' }: { text?: string }) {
  return (
    <p role="status" className="py-8 text-center text-xl text-fm-ink-secondary">
      {text}
    </p>
  );
}
