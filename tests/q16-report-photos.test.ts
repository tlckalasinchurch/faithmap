import { describe, expect, it } from 'vitest';
import { eq } from 'drizzle-orm';
import { createInMemoryTestRuntime } from '@/server/db/client';
import { ensureSchema } from '@/server/db/migrate';
import { ensureSeeded, SEED_IDS } from '@/server/db/seed';
import { houseMissionGroups, reportPhotos, securityAuditLogs, users, weeklyReports } from '@/server/db/schema';
import { buildActorContext } from '@/server/modules/identity/service';
import { getReportDetailForGroup } from '@/server/modules/reporting/service';
import type { PhotoStorage } from '@/server/modules/photos/blob';
import {
  REPORT_PHOTO_MAX_BYTES,
  listReportPhotos,
  uploadGroupPhoto,
  uploadReportPhoto,
  validatePhotoUpload,
} from '@/server/modules/photos/service';

async function loadActor(db: Awaited<ReturnType<typeof createInMemoryTestRuntime>>['db'], userId: string) {
  const [u] = await db.select().from(users).where(eq(users.id, userId));
  return buildActorContext(db, u!);
}

/** Fake storage: records uploads, never touches the network. */
class FakePhotoStorage implements PhotoStorage {
  uploads: Array<{ pathname: string; contentType: string; size: number }> = [];
  async upload(pathname: string, body: Buffer, contentType: string) {
    this.uploads.push({ pathname, contentType, size: body.length });
    return { url: `https://fake.blob/${pathname}`, pathname };
  }
  async delete(_url: string) {}
}

const JPEG = { contentType: 'image/jpeg', sizeBytes: 1234, consentGiven: true, body: Buffer.from('fake-jpeg') };

describe('Q-16 / DEC-26: group and report photos via Vercel Blob', () => {
  it('validation rejects a bad type, an oversized file, and a missing consent', async () => {
    expect(() => validatePhotoUpload({ contentType: 'image/gif', sizeBytes: 100, consentGiven: true })).toThrowError(
      /PHOTO_TYPE_NOT_SUPPORTED/
    );
    expect(() =>
      validatePhotoUpload({ contentType: 'image/png', sizeBytes: REPORT_PHOTO_MAX_BYTES + 1, consentGiven: true })
    ).toThrowError(/PHOTO_TOO_LARGE/);
    expect(() => validatePhotoUpload({ contentType: 'image/webp', sizeBytes: 100, consentGiven: false })).toThrowError(
      /PHOTO_CONSENT_REQUIRED/
    );
    expect(() => validatePhotoUpload({ contentType: 'image/jpeg', sizeBytes: 100, consentGiven: true })).not.toThrow();
  });

  it('upload stores the photo, the group leader and admin see it, the pastor sees none', async () => {
    const runtime = await createInMemoryTestRuntime();
    try {
      await ensureSchema(runtime);
      await ensureSeeded(runtime.db);
      const storage = new FakePhotoStorage();
      const leader = await loadActor(runtime.db, SEED_IDS.users.leaderNongkung);
      const admin = await loadActor(runtime.db, SEED_IDS.users.admin);
      const pastor = await loadActor(runtime.db, SEED_IDS.users.pastor);

      const [report] = await runtime.db
        .select()
        .from(weeklyReports)
        .where(eq(weeklyReports.groupId, SEED_IDS.groups.nongkung));
      expect(report).toBeTruthy();

      // A pastor may read the report but never attaches a photo (DEC-06).
      await expect(
        uploadReportPhoto(runtime.db, pastor, { weeklyReportId: report!.id, ...JPEG }, storage)
      ).rejects.toMatchObject({ status: 403 });
      expect(storage.uploads).toHaveLength(0);

      const photo = await uploadReportPhoto(runtime.db, leader, { weeklyReportId: report!.id, ...JPEG }, storage);
      expect(photo.blobUrl).toBe(`https://fake.blob/${storage.uploads[0]!.pathname}`);
      expect(photo.consentGiven).toBe(true);
      expect(storage.uploads[0]!.pathname).toMatch(new RegExp(`^faithmap/reports/${report!.id}/`));
      expect(storage.uploads[0]!.contentType).toBe('image/jpeg');

      expect((await listReportPhotos(runtime.db, leader, report!.id)).map((p) => p.id)).toEqual([photo.id]);
      expect((await listReportPhotos(runtime.db, admin, report!.id)).map((p) => p.id)).toEqual([photo.id]);
      expect(await listReportPhotos(runtime.db, pastor, report!.id)).toEqual([]);

      // The report detail carries the photos for a steward and hides them from a pastor.
      const detailLeader = await getReportDetailForGroup(runtime.db, leader, report!.periodId, SEED_IDS.groups.nongkung);
      expect(detailLeader!.photos.map((p) => p.id)).toEqual([photo.id]);
      const detailPastor = await getReportDetailForGroup(runtime.db, pastor, report!.periodId, SEED_IDS.groups.nongkung);
      expect(detailPastor!.photos).toEqual([]);
      expect(JSON.stringify(detailPastor)).not.toContain('fake.blob');

      const audits = await runtime.db.select().from(securityAuditLogs);
      expect(audits.some((a) => a.action === 'report_photo_uploaded')).toBe(true);
    } finally {
      await runtime.close();
    }
  });

  it('group photo upload sets group_photo_url to the Blob URL', async () => {
    const runtime = await createInMemoryTestRuntime();
    try {
      await ensureSchema(runtime);
      await ensureSeeded(runtime.db);
      const storage = new FakePhotoStorage();
      const leader = await loadActor(runtime.db, SEED_IDS.users.leaderNongkung);

      const out = await uploadGroupPhoto(
        runtime.db,
        leader,
        { groupId: SEED_IDS.groups.nongkung, ...JPEG },
        storage
      );
      expect(out.groupPhotoUrl).toBe(`https://fake.blob/${storage.uploads[0]!.pathname}`);
      const [group] = await runtime.db
        .select()
        .from(houseMissionGroups)
        .where(eq(houseMissionGroups.id, SEED_IDS.groups.nongkung));
      expect(group!.groupPhotoUrl).toBe(out.groupPhotoUrl);
      const audits = await runtime.db.select().from(securityAuditLogs);
      expect(audits.some((a) => a.action === 'group_photo_uploaded')).toBe(true);
    } finally {
      await runtime.close();
    }
  });

  it('migration 0006 applies on PGlite: the table, its checks, and the cascade work', async () => {
    const runtime = await createInMemoryTestRuntime();
    try {
      await ensureSchema(runtime);
      await ensureSeeded(runtime.db);

      const [report] = await runtime.db
        .select()
        .from(weeklyReports)
        .where(eq(weeklyReports.groupId, SEED_IDS.groups.nongkung));

      const [row] = await runtime.db
        .insert(reportPhotos)
        .values({
          weeklyReportId: report!.id,
          blobUrl: 'https://fake.blob/faithmap/reports/x.jpg',
          blobPathname: 'faithmap/reports/x.jpg',
          contentType: 'image/jpeg',
          sizeBytes: 100,
          consentGiven: true,
          uploadedByUserId: SEED_IDS.users.leaderNongkung,
        })
        .returning();
      expect(row!.id).toBeTruthy();

      await expect(
        runtime.db.insert(reportPhotos).values({
          weeklyReportId: report!.id,
          blobUrl: 'https://fake.blob/bad.gif',
          blobPathname: 'bad.gif',
          contentType: 'image/gif',
          sizeBytes: 100,
          consentGiven: true,
        })
      ).rejects.toThrow();
      await expect(
        runtime.db.insert(reportPhotos).values({
          weeklyReportId: report!.id,
          blobUrl: 'https://fake.blob/big.jpg',
          blobPathname: 'big.jpg',
          contentType: 'image/jpeg',
          sizeBytes: REPORT_PHOTO_MAX_BYTES + 1,
          consentGiven: true,
        })
      ).rejects.toThrow();

      // Deleting the report cascades to its photos.
      await runtime.db.delete(weeklyReports).where(eq(weeklyReports.id, report!.id));
      expect(await runtime.db.select().from(reportPhotos)).toEqual([]);
    } finally {
      await runtime.close();
    }
  });
});
