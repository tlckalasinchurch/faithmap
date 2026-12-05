import { NextRequest, NextResponse } from 'next/server';
import { handleRouteError, requireAuth } from '@/server/http/session';
import { AppError } from '@/server/modules/errors';
import { optionalUuidParam } from '@/server/http/fields';
import {
  listReportPhotos,
  uploadGroupPhoto,
  uploadReportPhoto,
} from '@/server/modules/photos/service';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  try {
    const { db, actor } = await requireAuth(req);
    const weeklyReportId = optionalUuidParam(req.nextUrl.searchParams, 'weeklyReportId');
    if (!weeklyReportId) {
      throw new AppError(400, 'VALIDATION_ERROR', 'กรุณาระบุ weeklyReportId');
    }
    const photos = await listReportPhotos(db, actor, weeklyReportId);
    return NextResponse.json({ ok: true, photos });
  } catch (err) {
    return handleRouteError(err);
  }
}

/**
 * Upload a photo (multipart form). Fields: `file` (the image), `consentGiven` ('true'),
 * and either `weeklyReportId` (report photo) or `groupId` (group photo).
 * Consent is required: the uploader confirms permission to use the photo. The consent wording
 * and whether everyone in the photo must consent are NOT confirmed by the owner yet (DEC-26).
 */
export async function POST(req: NextRequest) {
  try {
    const { db, actor } = await requireAuth(req);
    const form = await req.formData();
    const file = form.get('file');
    if (!(file instanceof File)) {
      throw new AppError(400, 'VALIDATION_ERROR', 'กรุณาแนบไฟล์รูปภาพ');
    }
    const consentGiven = form.get('consentGiven') === 'true';
    const body = Buffer.from(await file.arrayBuffer());
    const weeklyReportId = form.get('weeklyReportId');
    const groupId = form.get('groupId');
    if (typeof weeklyReportId === 'string' && weeklyReportId) {
      const photo = await uploadReportPhoto(db, actor, {
        weeklyReportId,
        contentType: file.type,
        sizeBytes: file.size,
        consentGiven,
        body,
      });
      return NextResponse.json({ ok: true, photo }, { status: 201 });
    }
    if (typeof groupId === 'string' && groupId) {
      const group = await uploadGroupPhoto(db, actor, {
        groupId,
        contentType: file.type,
        sizeBytes: file.size,
        consentGiven,
        body,
      });
      return NextResponse.json({ ok: true, group }, { status: 201 });
    }
    throw new AppError(400, 'VALIDATION_ERROR', 'กรุณาระบุ weeklyReportId หรือ groupId');
  } catch (err) {
    return handleRouteError(err);
  }
}
