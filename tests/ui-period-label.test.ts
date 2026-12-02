import { describe, expect, it } from 'vitest';
import { formatPeriodLabel, formatPeriodRange, formatThaiDate } from '@/lib/period-label';

/** Users read "สัปดาห์ 16–22 พ.ย. 2569", not the ISO week key "2026-W47". */
describe('period label', () => {
  it('formats a week inside one month', () => {
    expect(formatPeriodRange('2026-11-16', '2026-11-22')).toBe('16–22 พ.ย. 2569');
  });

  it('formats a week that crosses a month', () => {
    expect(formatPeriodRange('2026-11-30', '2026-12-06')).toBe('30 พ.ย. – 6 ธ.ค. 2569');
  });

  it('formats a week that crosses a year', () => {
    expect(formatPeriodRange('2026-12-28', '2027-01-03')).toBe('28 ธ.ค. 2569 – 3 ม.ค. 2570');
  });

  it('prefixes the label with สัปดาห์', () => {
    expect(formatPeriodLabel({ startDate: '2026-11-16', endDate: '2026-11-22', periodKey: '2026-W47' })).toBe(
      'สัปดาห์ 16–22 พ.ย. 2569'
    );
  });

  it('falls back to the period key when the dates are not ISO dates', () => {
    expect(formatPeriodLabel({ startDate: '', endDate: 'x', periodKey: '2026-W47' })).toBe('2026-W47');
  });

  it('accepts timestamps by reading only their date part', () => {
    expect(formatPeriodRange('2026-11-16T00:00:00+07:00', '2026-11-22T23:59:59+07:00')).toBe('16–22 พ.ย. 2569');
  });

  it('writes one date in Thai with the Buddhist year', () => {
    expect(formatThaiDate('2026-11-16')).toBe('16 พ.ย. 2569');
    expect(formatThaiDate('2027-01-03T00:00:00+07:00')).toBe('3 ม.ค. 2570');
  });

  it('returns the input unchanged when it is not a date', () => {
    expect(formatThaiDate('')).toBe('');
    expect(formatThaiDate('soon')).toBe('soon');
  });
});
