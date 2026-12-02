import type { ComponentType } from 'react';
import {
  Building2,
  ClipboardCheck,
  Database,
  FileEdit,
  LayoutDashboard,
  Map as MapIcon,
  ScrollText,
  Users,
} from '@/components/icons';
import type { SystemRole } from '@/lib/types';

export type TabId =
  | 'dashboard'
  | 'report'
  | 'approvals'
  | 'brief'
  | 'map'
  | 'pastoral'
  | 'governance'
  | 'ingestion';

export interface NavItem {
  id: TabId;
  /** Label in the top dock. */
  label: string;
  /** Shorter label for the 5-slot mobile bottom bar. */
  shortLabel: string;
  Icon: ComponentType<{ className?: string; 'aria-hidden'?: boolean | 'true' }>;
  inBottomBar: boolean;
}

/**
 * The one list of screens the web app shows. The top dock and the mobile bottom bar both
 * read it, so a screen cannot appear in one and be missing from the other by accident.
 * Visibility here is presentation only; the API still enforces every permission.
 */
export function buildNavItems(
  actor: { systemRole: SystemRole; bodyLeaderBodyIds: readonly string[] },
  blockedCount: number
): NavItem[] {
  const items: NavItem[] = [
    { id: 'dashboard', label: 'ภาพรวม', shortLabel: 'ภาพรวม', Icon: LayoutDashboard, inBottomBar: true },
    { id: 'report', label: 'ส่งรายงาน 3 ขั้น', shortLabel: 'ส่งรายงาน', Icon: FileEdit, inBottomBar: true },
    {
      id: 'approvals',
      label: blockedCount > 0 ? `ตรวจ/อนุมัติ (${blockedCount})` : 'ตรวจ/อนุมัติ',
      shortLabel: 'อนุมัติ',
      Icon: ClipboardCheck,
      inBottomBar: true,
    },
    { id: 'brief', label: 'สรุปประชุม 20:30', shortLabel: 'สรุป 20:30', Icon: ScrollText, inBottomBar: true },
    { id: 'map', label: 'แผนที่กาฬสินธุ์', shortLabel: 'แผนที่', Icon: MapIcon, inBottomBar: true },
    { id: 'pastoral', label: 'สมาชิก & ผู้เยี่ยม', shortLabel: 'สมาชิก', Icon: Users, inBottomBar: false },
    { id: 'governance', label: 'องค์กร & สิทธิ์', shortLabel: 'องค์กร', Icon: Building2, inBottomBar: false },
  ];
  const canImport =
    actor.systemRole === 'super_admin' || actor.systemRole === 'admin' || actor.bodyLeaderBodyIds.length > 0;
  if (canImport) {
    items.push({
      id: 'ingestion',
      label: 'นำเข้า & ตรวจข้อมูล',
      shortLabel: 'นำเข้า',
      Icon: Database,
      inBottomBar: false,
    });
  }
  return items;
}

/** A ?tab= value that is unknown, or not offered to this user, opens the dashboard instead of a blank page. */
export function resolveTab(requested: string | null | undefined, items: readonly NavItem[]): TabId {
  const match = items.find((item) => item.id === requested);
  return match ? match.id : 'dashboard';
}
