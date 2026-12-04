import type { ReportQueueItem } from './types';

export type QueueFilter = 'mine' | 'pending' | 'blocked' | 'revision' | 'late' | 'approved' | 'drafts';

export const QUEUE_FILTERS: ReadonlyArray<{ id: QueueFilter; label: string }> = [
  { id: 'mine', label: 'รอฉันดำเนินการ' },
  { id: 'pending', label: 'รอตรวจ/อนุมัติทั้งหมด' },
  { id: 'blocked', label: 'ติดปัญหา' },
  { id: 'revision', label: 'ส่งกลับแก้ไข' },
  { id: 'late', label: 'ส่งช้า' },
  { id: 'approved', label: 'อนุมัติแล้ว' },
  { id: 'drafts', label: 'ฉบับร่าง' },
];

export function matchesQueueFilter(r: ReportQueueItem, filter: QueueFilter): boolean {
  switch (filter) {
    case 'mine':
      return r.workflow.actionRequired;
    case 'pending':
      return ['submitted', 'under_review'].includes(r.status) && !r.isBlocked;
    case 'blocked':
      return r.isBlocked && r.status !== 'approved';
    case 'revision':
      return r.status === 'needs_revision';
    case 'late':
      return r.isLate;
    case 'approved':
      return r.status === 'approved';
    case 'drafts':
      return r.status === 'draft' || r.isDraftHidden;
  }
}

/** One plain line: which step the report is on and who it is waiting for. */
export function waitingText(w: ReportQueueItem['workflow']): string | null {
  const names = w.waitingFor.join(', ');
  switch (w.step) {
    case 'supervisor_review':
      return names
        ? `รอการตรวจทานจากหัวหน้าแคร์หรือผู้ประสานงาน: ${names}`
        : 'รอการตรวจทาน แต่ตอนนี้ไม่มีหัวหน้าแคร์หรือผู้ประสานงานที่ตรวจได้ กรุณาแจ้งผู้ดูแลระบบ';
    case 'body_approval':
      return names
        ? `รอหัวหน้าบอดี้อนุมัติ: ${names}`
        : 'รอหัวหน้าบอดี้อนุมัติ แต่ตอนนี้ไม่มีหัวหน้าบอดี้ที่อนุมัติได้ กรุณาแจ้งผู้ดูแลระบบ';
    case 'admin_unblock':
      return 'ติดปัญหาส่งต่อ รอผู้ดูแลระบบแก้ไข';
    case 'leader_revision':
      return names ? `รอผู้นำกลุ่มแก้ไขแล้วส่งใหม่: ${names}` : 'รอผู้นำกลุ่มแก้ไขแล้วส่งใหม่';
    default:
      return null;
  }
}
