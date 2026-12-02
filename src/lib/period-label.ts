/**
 * Human labels for reporting periods. The ISO week key ("2026-W47") is an internal id;
 * people read the dates. Works on the YYYY-MM-DD part of the string only, so no
 * timezone conversion happens here (CD-05: the dates already are Bangkok dates).
 */
const THAI_MONTHS = ['ม.ค.', 'ก.พ.', 'มี.ค.', 'เม.ย.', 'พ.ค.', 'มิ.ย.', 'ก.ค.', 'ส.ค.', 'ก.ย.', 'ต.ค.', 'พ.ย.', 'ธ.ค.'];
const BUDDHIST_ERA_OFFSET = 543;

interface DateParts {
  day: number;
  month: string;
  year: number;
}

function parts(value: string): DateParts | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(value);
  if (!m) return null;
  const month = THAI_MONTHS[Number(m[2]) - 1];
  if (!month) return null;
  return { day: Number(m[3]), month, year: Number(m[1]) + BUDDHIST_ERA_OFFSET };
}

/** "16 พ.ย. 2569" for one date (Buddhist year); the input unchanged when it is not a date. */
export function formatThaiDate(value: string): string {
  const d = parts(value);
  return d ? `${d.day} ${d.month} ${d.year}` : value;
}

/** "16–22 พ.ย. 2569", "30 พ.ย. – 6 ธ.ค. 2569", "28 ธ.ค. 2569 – 3 ม.ค. 2570"; null if unparseable. */
export function formatPeriodRange(startDate: string, endDate: string): string | null {
  const a = parts(startDate);
  const b = parts(endDate);
  if (!a || !b) return null;
  if (a.year !== b.year) return `${a.day} ${a.month} ${a.year} – ${b.day} ${b.month} ${b.year}`;
  if (a.month !== b.month) return `${a.day} ${a.month} – ${b.day} ${b.month} ${b.year}`;
  return `${a.day}–${b.day} ${b.month} ${b.year}`;
}

export function formatPeriodLabel(period: { startDate: string; endDate: string; periodKey: string }): string {
  const range = formatPeriodRange(period.startDate, period.endDate);
  return range ? `สัปดาห์ ${range}` : period.periodKey;
}
