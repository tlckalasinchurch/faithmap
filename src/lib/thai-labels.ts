/** Plain Thai for stored codes. Display only; an unknown code is shown as stored, never hidden. */
const LABELS: Record<string, string> = {
  super_admin: 'ผู้ดูแลระบบสูงสุด',
  admin: 'ผู้ดูแลระบบ',
  mission_leader: 'ศิษยาภิบาล',
  standard_user: 'ผู้ใช้ทั่วไป',
  body_leader: 'หัวหน้าบอดี้',
  care_leader: 'หัวหน้าแคร์',
  coordinator: 'ผู้ประสานงาน',
  group_leader: 'ผู้นำกลุ่ม',
  other_authorized: 'ผู้ได้รับมอบหมายอื่น',
  member: 'สมาชิก',
  visitor: 'ผู้เยี่ยม',
  regular_attendee: 'ผู้ร่วมประจำ',
  active: 'ใช้งานอยู่',
  pending_activation: 'รอเปิดใช้งาน',
  revoked: 'เพิกถอนแล้ว',
  inactive: 'ไม่ใช้งาน',
  suspended: 'ระงับอยู่',
  NO_ELIGIBLE_BODY_LEADER: 'ยังไม่มีหัวหน้าบอดี้ที่อนุมัติได้',
  ONLY_SUBMITTER_IS_BODY_LEADER: 'หัวหน้าบอดี้เป็นผู้ส่งเอง จึงอนุมัติเองไม่ได้',
  PENDING_BODY_ASSIGNMENT: 'กลุ่มยังไม่ได้จัดเข้าบอดี้',
  success: 'สำเร็จ',
  denied: 'ไม่อนุญาต',
  error: 'ผิดพลาด',
};

export function thaiLabel(code: string): string {
  return LABELS[code] ?? code;
}

/** For pick lists whose visible label already says what is being chosen; keeps names readable at 360px. */
export function shortName(name: string): string {
  return name.replace(/^(กลุ่มพันธกิจบ้าน|บอดี้)(?=.)/, '');
}
