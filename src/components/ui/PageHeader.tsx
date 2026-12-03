import type { ReactNode } from 'react';

/**
 * The one page heading for the web app: where you are, one plain sentence on what to do here,
 * and the screen's controls. Quiet on purpose (DESIGN.md: no filled bands, a single rule).
 */
export function PageHeader({
  title,
  description,
  children,
}: {
  title: string;
  description: string;
  children?: ReactNode;
}) {
  return (
    <header className="flex min-w-0 flex-col gap-4 border-b border-fm-border pb-5">
      <div className="max-w-3xl">
        <h1 className="font-display text-2xl font-semibold text-fm-ink sm:text-3xl">{title}</h1>
        <p className="mt-1.5 text-lg text-fm-ink-muted">{description}</p>
      </div>
      {children && <div className="flex min-w-0 flex-wrap items-center gap-3">{children}</div>}
    </header>
  );
}
