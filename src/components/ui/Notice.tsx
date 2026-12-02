import type { ReactNode } from 'react';

export type NoticeTone = 'success' | 'error';

const toneClass: Record<NoticeTone, string> = {
  success: 'bg-fm-emerald-soft text-fm-ink',
  error: 'bg-fm-coral-soft text-fm-coral-ink',
};

/**
 * Inline result message for the web app. Errors interrupt assistive tech (role="alert");
 * confirmations are announced politely (role="status") so they never cut the user off.
 */
export function Notice({
  tone,
  children,
  className = '',
}: {
  tone: NoticeTone;
  children: ReactNode;
  className?: string;
}) {
  return (
    <div
      role={tone === 'error' ? 'alert' : 'status'}
      className={`fm-panel p-4 text-base font-bold ${toneClass[tone]} ${className}`.trim()}
    >
      {children}
    </div>
  );
}
