import { asc, eq } from 'drizzle-orm';
import type { FaithMapDb } from '@/server/db/client';
import { houseMissionGroups, reportPhotos, weeklyReports } from '@/server/db/schema';
import { AppError } from '../errors';
import { canViewUnmaskedGroupPii } from '../authz/policy';
import { recordSecurityAudit } from '../audit/service';
import type { ActorContext } from '../identity/service';
import { photoStorage, type PhotoStorage } from './blob';

/**
 * DEC-26 (Q-16, owner defaults — flagged for review): max 5 MB per photo, JPEG/PNG/WebP only.
 * Consent is required at upload; the uploader confirms it. The consent wording and whether
 * everyone in the photo must consent are NOT confirmed by the owner yet.
 */
export const REPORT_PHOTO_MAX_BYTES = 5 * 1024 * 1024;
export const REPORT_PHOTO_CONTENT_TYPES = ['image/jpeg', 'image/png', 'image/webp'] as const;

export interface ReportPhotoView {
  id: string;
  weeklyReportId: string;
  blobUrl: string;
  contentType: string;
  sizeBytes: number;
  consentGiven: boolean;
  uploadedByUserId: string | null;
  createdAt: string;
}

function toView(row: typeof reportPhotos.$inferSelect): ReportPhotoView {
  return {
    id: row.id,
    weeklyReportId: row.weeklyReportId,
    blobUrl: row.blobUrl,
    contentType: row.contentType,
    sizeBytes: row.sizeBytes,
    consentGiven: row.consentGiven,
    uploadedByUserId: row.uploadedByUserId,
    createdAt: row.createdAt.toISOString(),
  };
}

/** Pure validation, testable without a store: file type, size, and consent. */
export function validatePhotoUpload(input: {
  contentType: string;
  sizeBytes: number;
  consentGiven: boolean;
}): void {
  if (!(REPORT_PHOTO_CONTENT_TYPES as readonly string[]).includes(input.contentType)) {
    throw new AppError(400, 'PHOTO_TYPE_NOT_SUPPORTED', 'รับเฉพาะรูป JPEG, PNG หรือ WebP');
  }
  if (!Number.isInteger(input.sizeBytes) || input.sizeBytes <= 0 || input.sizeBytes > REPORT_PHOTO_MAX_BYTES) {
    throw new AppError(400, 'PHOTO_TOO_LARGE', 'รูปภาพต้องมีขนาดไม่เกิน 5 MB');
  }
  if (!input.consentGiven) {
    throw new AppError(400, 'PHOTO_CONSENT_REQUIRED', 'กรุณายืนยันว่าได้รับอนุญาตให้ใช้รูปนี้ก่อนอัปโหลด');
  }
}

function extensionFor(contentType: string): string {
  if (contentType === 'image/png') return 'png';
  if (contentType === 'image/webp') return 'webp';
  return 'jpg';
}

function assertCanManagePhotos(actor: ActorContext, groupId: string, bodyId: string | null): void {
  // Only a steward of the group (Group Leader, Care Leader, Coordinator), its Body Leader,
  // or an admin may attach a photo. A pastor reads reports but never attaches photos (DEC-06).
  if (!canViewUnmaskedGroupPii(actor, groupId, bodyId)) {
    throw new AppError(403, 'FORBIDDEN', 'ไม่มีสิทธิ์แนบรูปกับรายงานนี้');
  }
}

export async function uploadReportPhoto(
  db: FaithMapDb,
  actor: ActorContext,
  input: {
    weeklyReportId: string;
    contentType: string;
    sizeBytes: number;
    consentGiven: boolean;
    body: Buffer;
  },
  storage: PhotoStorage = photoStorage
): Promise<ReportPhotoView> {
  validatePhotoUpload(input);
  const [report] = await db.select().from(weeklyReports).where(eq(weeklyReports.id, input.weeklyReportId));
  if (!report) throw new AppError(404, 'REPORT_NOT_FOUND', 'ไม่พบรายงานที่ระบุ');
  assertCanManagePhotos(actor, report.groupId, report.bodyId);
  const stored = await storage.upload(
    `faithmap/reports/${report.id}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${extensionFor(input.contentType)}`,
    input.body,
    input.contentType
  );
  const [row] = await db
    .insert(reportPhotos)
    .values({
      weeklyReportId: report.id,
      blobUrl: stored.url,
      blobPathname: stored.pathname,
      contentType: input.contentType,
      sizeBytes: input.sizeBytes,
      consentGiven: input.consentGiven,
      uploadedByUserId: actor.user.id,
    })
    .returning();
  await recordSecurityAudit(db, {
    actorUserId: actor.user.id,
    action: 'report_photo_uploaded',
    targetType: 'weekly_report',
    targetId: report.id,
    metadata: {
      photoId: row!.id,
      contentType: input.contentType,
      sizeBytes: input.sizeBytes,
      consentGiven: true,
    },
  });
  return toView(row!);
}

export async function listReportPhotos(
  db: FaithMapDb,
  actor: ActorContext,
  weeklyReportId: string
): Promise<ReportPhotoView[]> {
  const [report] = await db.select().from(weeklyReports).where(eq(weeklyReports.id, weeklyReportId));
  if (!report) throw new AppError(404, 'REPORT_NOT_FOUND', 'ไม่พบรายงานที่ระบุ');
  // Visibility (DEC-06): report photos are Restricted Data. A pastor sees none; stewards,
  // the Body Leader and admins see them.
  if (!canViewUnmaskedGroupPii(actor, report.groupId, report.bodyId)) return [];
  const rows = await db
    .select()
    .from(reportPhotos)
    .where(eq(reportPhotos.weeklyReportId, weeklyReportId))
    .orderBy(asc(reportPhotos.createdAt));
  return rows.map(toView);
}

/**
 * Group photos reuse the existing `group_photo_url` column: after upload it is set to the Blob URL.
 * Group photos are visible per group scope (they are not Restricted Data like report photos).
 */
export async function uploadGroupPhoto(
  db: FaithMapDb,
  actor: ActorContext,
  input: {
    groupId: string;
    contentType: string;
    sizeBytes: number;
    consentGiven: boolean;
    body: Buffer;
  },
  storage: PhotoStorage = photoStorage
): Promise<{ groupId: string; groupPhotoUrl: string }> {
  validatePhotoUpload(input);
  const [group] = await db.select().from(houseMissionGroups).where(eq(houseMissionGroups.id, input.groupId));
  if (!group) throw new AppError(404, 'GROUP_NOT_FOUND', 'ไม่พบกลุ่มพันธกิจบ้านที่ระบุ');
  assertCanManagePhotos(actor, group.id, group.bodyId);
  const stored = await storage.upload(
    `faithmap/groups/${group.id}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${extensionFor(input.contentType)}`,
    input.body,
    input.contentType
  );
  await db
    .update(houseMissionGroups)
    .set({ groupPhotoUrl: stored.url, updatedAt: new Date() })
    .where(eq(houseMissionGroups.id, group.id));
  await recordSecurityAudit(db, {
    actorUserId: actor.user.id,
    action: 'group_photo_uploaded',
    targetType: 'house_mission_group',
    targetId: group.id,
    metadata: { contentType: input.contentType, sizeBytes: input.sizeBytes, consentGiven: true },
  });
  return { groupId: group.id, groupPhotoUrl: stored.url };
}
