import type { ComponentType } from 'react';
import {
  Building2,
  ClipboardCheck,
  Database,
  FileEdit,
  LayoutDashboard,
  MapPin,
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
  | 'ingestion'
  | 'field-points';

export interface NavItem {
  id: TabId;
  /** Label in the top dock. */
  label: string;
  /** Shorter label for the 5-slot mobile bottom bar. */
  shortLabel: string;
  Icon: ComponentType<{ className?: string; 'aria-hidden'?: boolean | 'true' }>;
  inBottomBar: boolean;
}

/** What the menu needs to know about the signed-in person: their system role and active assignments. */
export interface NavActor {
  systemRole: SystemRole;
  bodyLeaderBodyIds: readonly string[];
  groupLeaderGroupIds: readonly string[];
  supervisorGroupIds: readonly string[];
}

const BOTTOM_BAR_SLOTS = 5;

/**
 * The screens this person works in, built from what they are responsible for (FM-13 §3).
 * A person holding several responsibilities gets the screens of all of them, once each.
 * The order is the priority order: the first five go in the mobile bottom bar, and the top
 * dock (which also scrolls on phones) shows every item, so nothing offered is unreachable.
 * Visibility here is presentation only; the API still enforces every permission (FM-06 §1).
 */
export function buildNavItems(actor: NavActor, blockedCount: number): NavItem[] {
  const isAdmin = actor.systemRole === 'admin' || actor.systemRole === 'super_admin';
  const isMissionLeader = actor.systemRole === 'mission_leader';
  const isBodyLeader = actor.bodyLeaderBodyIds.length > 0;
  const isGroupLeader = actor.groupLeaderGroupIds.length > 0;
  const isSupervisor = actor.supervisorGroupIds.length > 0;
  const withCount = (label: string) => (blockedCount > 0 ? `${label} (${blockedCount})` : label);

  // Body Leaders approve (CD-02); Supervisors only review (DEC-04); admins never approve,
  // they resolve blocked reports (CD-07). The same screen is named for the work done there.
  const approvals: Pick<NavItem, 'label' | 'shortLabel'> = isBodyLeader
    ? { label: withCount('ตรวจ/อนุมัติ'), shortLabel: 'อนุมัติ' }
    : isSupervisor
      ? { label: withCount('ตรวจรายงาน'), shortLabel: 'ตรวจ' }
      : { label: withCount('รายงานติดปัญหา'), shortLabel: 'ติดปัญหา' };

  const candidates: Array<Omit<NavItem, 'inBottomBar'> & { show: boolean }> = [
    { id: 'dashboard', label: 'ภาพรวม', shortLabel: 'ภาพรวม', Icon: LayoutDashboard, show: true },
    { id: 'approvals', ...approvals, Icon: ClipboardCheck, show: isBodyLeader || isSupervisor || isAdmin },
    // Only a Group Leader writes and submits a report (FM-06 §4), so for them it is a daily screen.
    { id: 'report', label: 'ส่งรายงาน 3 ขั้น', shortLabel: 'ส่งรายงาน', Icon: FileEdit, show: isGroupLeader },
    {
      id: 'brief',
      label: 'สรุปประชุม 20:30',
      shortLabel: 'สรุป',
      Icon: ScrollText,
      show: isAdmin || isMissionLeader || isBodyLeader,
    },
    {
      id: 'map',
      label: 'แผนที่กาฬสินธุ์',
      shortLabel: 'แผนที่',
      Icon: MapIcon,
      show: isAdmin || isMissionLeader || isBodyLeader,
    },
    // Mission Leadership sees this screen with personal details masked (DEC-06).
    {
      id: 'pastoral',
      label: 'สมาชิก & ผู้เยี่ยม',
      shortLabel: 'สมาชิก',
      Icon: Users,
      show: isGroupLeader || isSupervisor || isBodyLeader || isAdmin || isMissionLeader,
    },
    // Others who steward groups read reports here; Mission Leadership reads aggregates only (DEC-06)
  // and has no report screen. Everyone else who stewards groups reads reports here (drafts stay hidden by the API, FR-07.5).
    // It sits low in the order so it does not push their own daily work out of the bottom bar.
    {
      id: 'report',
      label: 'รายงานกลุ่ม',
      shortLabel: 'รายงาน',
      Icon: FileEdit,
      show: !isGroupLeader && (isSupervisor || isBodyLeader || isAdmin),
    },
    // Body Leaders manage group assignments in their own Body (DEC-09); admins manage everything.
    { id: 'governance', label: 'องค์กร & สิทธิ์', shortLabel: 'องค์กร', Icon: Building2, show: isAdmin || isBodyLeader },
    { id: 'ingestion', label: 'นำเข้า & ตรวจข้อมูล', shortLabel: 'นำเข้า', Icon: Database, show: isAdmin || isBodyLeader },
    { id: 'field-points', label: 'จุดลงพื้นที่', shortLabel: 'จุดพื้นที่', Icon: MapPin, show: isAdmin },
  ];

  return candidates
    .filter((item) => item.show)
    .map(({ show: _show, ...item }, index) => ({ ...item, inBottomBar: index < BOTTOM_BAR_SLOTS }));
}

/** A ?tab= value that is unknown, or not offered to this user, opens the dashboard instead of a blank page. */
export function resolveTab(requested: string | null | undefined, items: readonly NavItem[]): TabId {
  const match = items.find((item) => item.id === requested);
  return match ? match.id : 'dashboard';
}
