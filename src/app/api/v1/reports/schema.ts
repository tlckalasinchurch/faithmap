import { z } from 'zod';
import { isoDate } from '@/server/http/fields';

// Far above any real house group, and inside the integer column.
const headcount = z.number().int().min(0).max(100_000);
// numeric(12,2). A blank field means zero. Text such as "abc" must not be stored as NaN.
const offering = z
  .union([z.number(), z.string().max(20)])
  .refine((v) => Number(v) >= 0 && Number(v) < 1e10, 'invalid_amount');

const attendanceItemSchema = z.object({
  memberId: z.string().uuid(),
  attendanceStatus: z.enum(['present', 'absent', 'excused']),
});

const reportPayloadSchema = z.object({
  meetingHeld: z.boolean(),
  notHeldReason: z.string().max(4000).nullable().optional(),
  meetingDate: z.union([z.literal(''), isoDate]).nullable().optional(),
  totalAttendees: headcount,
  memberAttendees: headcount,
  newVisitorsCount: headcount,
  returningVisitorsCount: headcount,
  childrenCount: headcount,
  offeringAmountThb: offering.optional(),
  summaryNotes: z.string().max(4000).nullable().optional(),
  prayerRequests: z.string().max(4000).nullable().optional(),
  careNeedsNotes: z.string().max(4000).nullable().optional(),
  attendance: z.array(attendanceItemSchema).max(300).optional(),
  expectedVersion: z.number().int().positive().optional(),
});

export const reportActionSchema = z.discriminatedUnion('action', [
  z.object({
    action: z.literal('save_draft'),
    periodId: z.string().uuid(),
    groupId: z.string().uuid(),
    payload: reportPayloadSchema,
  }),
  z.object({
    action: z.literal('submit'),
    periodId: z.string().uuid(),
    groupId: z.string().uuid(),
    payload: reportPayloadSchema,
  }),
  z.object({
    action: z.literal('review'),
    reportId: z.string().uuid(),
    decision: z.enum(['forward', 'request_revision']),
    notesOrReason: z.string().max(4000).nullable().optional(),
    // Required: the person must name the version they looked at.
    expectedVersion: z.number().int().positive(),
  }),
  z.object({
    action: z.literal('approve'),
    reportId: z.string().uuid(),
    decision: z.enum(['approve', 'request_revision']),
    notesOrReason: z.string().max(4000).nullable().optional(),
    // Required: the person must name the version they looked at.
    expectedVersion: z.number().int().positive(),
  }),
  z.object({
    action: z.literal('unblock'),
    reportId: z.string().uuid(),
    notes: z.string().max(4000).nullable().optional(),
  }),
]);
