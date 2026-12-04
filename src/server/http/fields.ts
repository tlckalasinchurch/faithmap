import { z } from 'zod';
import { AppError } from '@/server/modules/errors';

/** A real calendar date as YYYY-MM-DD. The database refuses anything else with a server error. */
export const isoDate = z.string().refine((v) => z.iso.date().safeParse(v).success, 'invalid_date');

/** A uuid from the query string, or undefined when absent. A malformed one is a 400, not a database error. */
export function optionalUuidParam(params: URLSearchParams, name: string): string | undefined {
  const raw = params.get(name);
  if (!raw) return undefined;
  if (!z.string().uuid().safeParse(raw).success) {
    throw new AppError(400, 'VALIDATION_ERROR', 'รหัสอ้างอิงไม่ถูกต้อง กรุณารีเฟรชหน้าจอแล้วลองใหม่');
  }
  return raw;
}
