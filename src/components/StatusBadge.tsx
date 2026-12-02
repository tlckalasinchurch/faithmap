'use client';

import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  Eye,
  FileEdit,
  ShieldAlert,
} from '@/components/icons';

const STATUS_META: Record<
  string,
  { label: string; classes: string; Icon: typeof CheckCircle2 }
> = {
  approved: {
    label: 'อนุมัติแล้ว',
    classes: 'bg-fm-accent-soft text-fm-ink border-fm-edge',
    Icon: CheckCircle2,
  },
  submitted: {
    label: 'ส่งแล้ว · รอตรวจ',
    classes: 'bg-fm-info-soft text-fm-ink border-fm-edge',
    Icon: Clock,
  },
  under_review: {
    label: 'ผ่านตรวจทาน · รออนุมัติ',
    classes: 'bg-fm-info text-fm-paper border-fm-edge',
    Icon: Eye,
  },
  needs_revision: {
    label: 'ส่งกลับขอแก้ไข',
    classes: 'bg-fm-warn text-fm-ink border-fm-edge',
    Icon: AlertTriangle,
  },
  draft: {
    label: 'ฉบับร่างส่วนตัว',
    classes: 'bg-fm-paper-tint text-fm-ink border-fm-edge',
    Icon: FileEdit,
  },
  not_submitted: {
    label: 'ยังไม่ส่งรายงาน',
    classes: 'bg-fm-paper text-fm-ink border-fm-edge',
    Icon: Clock,
  },
  blocked: {
    label: 'ติดปัญหาส่งต่อ (ขาดหัวหน้า)',
    classes: 'bg-fm-danger text-fm-paper border-fm-edge',
    Icon: ShieldAlert,
  },
};

export function StatusBadge({
  status,
  isBlocked = false,
  isLate = false,
}: {
  status: string;
  isBlocked?: boolean;
  isLate?: boolean;
}) {
  const key = isBlocked ? 'blocked' : status;
  const meta = STATUS_META[key] ?? {
    label: status,
    classes: 'bg-fm-paper-tint text-fm-ink border-fm-edge',
    Icon: Clock,
  };
  const Icon = meta.Icon;

  return (
    <span className="inline-flex flex-wrap items-center gap-2">
      <span className={`fm-sticker ${meta.classes}`}>
        <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
        <span>{meta.label}</span>
      </span>
      {isLate && (
        <span className="fm-sticker border-fm-edge bg-fm-danger-soft text-fm-danger-ink">
          ส่งหลัง 20:00 น.
        </span>
      )}
    </span>
  );
}
