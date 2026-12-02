'use client';

import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Clock,
  FileEdit,
  ShieldAlert,
  Users,
} from '@/components/icons';
import type { Briefing, BriefingItem, BriefingKind, BriefingTarget } from '@/lib/briefing';

const KIND_ICON: Record<BriefingKind, typeof Clock> = {
  blocked: ShieldAlert,
  awaiting_review: Clock,
  needs_revision: AlertTriangle,
  not_submitted: FileEdit,
  late: Clock,
  follow_up: Users,
  all_clear: CheckCircle2,
};

// Soft fill + ink text, as DESIGN.md requires: a state is never shown by colour alone.
const TONE_CLASS: Record<BriefingItem['tone'], string> = {
  danger: 'bg-fm-danger-soft border-fm-danger',
  warn: 'bg-fm-warn-soft border-fm-edge',
  info: 'bg-fm-info-soft border-fm-edge',
  ok: 'bg-fm-ok-soft border-fm-edge',
};

/**
 * The Shepherd's Briefing, shared by the web app and the LINE MINI app (DESIGN.md section 5).
 * It only renders and routes: opening a screen never approves, submits or edits anything.
 */
export function BriefingView({
  title,
  briefing,
  canOpen,
  onOpen,
  headingLevel = 'h1',
  compact = false,
}: {
  title: string;
  briefing: Briefing;
  /** A screen this shell does not have gets no button (nothing is invented for LINE). */
  canOpen: (target: BriefingTarget) => boolean;
  onOpen: (target: BriefingTarget, groupId: string | null) => void;
  headingLevel?: 'h1' | 'h2';
  compact?: boolean;
}) {
  const Heading = headingLevel;
  const size = compact ? 'text-lg' : 'text-xl';
  return (
    <section aria-labelledby="fm-briefing-title" className="space-y-4">
      <div>
        <Heading id="fm-briefing-title" className="font-display text-3xl font-semibold text-fm-ink">
          {title}
        </Heading>
        <p className="mt-2 flex items-start gap-2 text-lg text-fm-ink-secondary">
          <Clock className="mt-1 h-5 w-5 shrink-0" aria-hidden="true" />
          <span>{briefing.timeLine}</span>
        </p>
        <p className="mt-1 text-base text-fm-ink-muted">{briefing.progress}</p>
      </div>

      <ol className="space-y-4">
        {briefing.items.map((item, index) => {
          const Icon = KIND_ICON[item.kind];
          const open = canOpen(item.target);
          return (
            <li key={item.kind} className={`rounded-[0.875rem] border p-4 sm:p-5 ${TONE_CLASS[item.tone]}`}>
              <h2 className={`flex items-start gap-3 font-display ${size} font-semibold text-fm-ink`}>
                <Icon className="mt-1 h-6 w-6 shrink-0" aria-hidden="true" />
                <span>{item.headline}</span>
              </h2>

              {item.entries.length > 0 && (
                <ul className="mt-3 divide-y divide-fm-border border-t border-fm-border">
                  {item.entries.map((entry) => (
                    <li key={`${entry.groupId ?? 'x'}-${entry.label}-${entry.sub ?? ''}`} className="py-2">
                      {open && entry.groupId ? (
                        <button
                          type="button"
                          onClick={() => onOpen(item.target, entry.groupId)}
                          className="flex min-h-touch w-full items-center justify-between gap-3 rounded-lg px-1 text-left text-lg text-fm-ink hover:bg-fm-paper-tint"
                        >
                          <span>
                            <span className="font-semibold">{entry.label}</span>
                            {entry.sub && <span className="block text-base text-fm-ink-secondary">{entry.sub}</span>}
                          </span>
                          <ArrowRight className="h-5 w-5 shrink-0" aria-hidden="true" />
                        </button>
                      ) : (
                        <span className="block px-1 text-lg text-fm-ink">
                          <span className="font-semibold">{entry.label}</span>
                          {entry.sub && <span className="block text-base text-fm-ink-secondary">{entry.sub}</span>}
                        </span>
                      )}
                    </li>
                  ))}
                  {item.moreCount > 0 && (
                    <li className="py-2 text-base text-fm-ink-secondary">และอีก {item.moreCount} กลุ่ม</li>
                  )}
                </ul>
              )}

              {open && (
                <div className="mt-4">
                  <button
                    type="button"
                    onClick={() => onOpen(item.target, null)}
                    className={`fm-btn ${index === 0 ? 'fm-btn-primary' : 'fm-btn-secondary'} w-full sm:w-auto`}
                  >
                    <span>{item.actionLabel}</span>
                    <ArrowRight className="h-5 w-5" aria-hidden="true" />
                  </button>
                </div>
              )}
            </li>
          );
        })}
      </ol>
    </section>
  );
}
