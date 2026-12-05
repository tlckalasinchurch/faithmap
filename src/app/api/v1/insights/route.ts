import { NextRequest, NextResponse } from 'next/server';
import { readJsonBody, safeValidationIssues } from '@/server/http/body';
import { z } from 'zod';
import { handleRouteError, requireAuth } from '@/server/http/session';
import { AppError } from '@/server/modules/errors';
import { buildMeetingBriefView } from '@/server/modules/insights/brief-view';
import {
  canTriggerBrief,
  exportScopedCsvData,
  exportScopedPrintableHtmlData,
  exportScopedXlsxData,
  generateMeetingBriefForPeriod,
} from '@/server/modules/insights/service';
import {
  markAllNotificationsRead,
  markNotificationRead,
} from '@/server/modules/notifications/service';
import { optionalUuidParam } from '@/server/http/fields';

export const dynamic = 'force-dynamic';

const insightsActionSchema = z.discriminatedUnion('action', [
  z.object({
    action: z.literal('generate_brief'),
    periodId: z.string().uuid(),
  }),
  z.object({
    action: z.literal('mark_notification_read'),
    notificationId: z.string().uuid(),
  }),
  z.object({
    action: z.literal('mark_all_notifications_read'),
  }),
]);

export async function GET(req: NextRequest) {
  try {
    const { db, actor } = await requireAuth(req);
    const dataset = req.nextUrl.searchParams.get('export');
    const periodId = optionalUuidParam(req.nextUrl.searchParams, 'periodId');
    // DEC-25 (Q-14): XLSX and PDF-printable exports share the CSV scope and audit.
    const format = req.nextUrl.searchParams.get('format') ?? 'csv';
    if (format !== 'csv' && format !== 'xlsx' && format !== 'pdf') {
      throw new AppError(400, 'INVALID_EXPORT_FORMAT', 'รองรับเฉพาะ format=csv, xlsx หรือ pdf');
    }

    if (dataset !== 'reports' && dataset !== 'visitors' && dataset !== 'attendance' && dataset !== 'brief') {
      throw new AppError(400, 'INVALID_EXPORT', 'รองรับเฉพาะ export=reports, visitors, attendance หรือ brief');
    }

    if (format === 'xlsx') {
      const exported = await exportScopedXlsxData(db, actor, dataset, periodId);
      return new NextResponse(new Uint8Array(exported.xlsx), {
        status: 200,
        headers: {
          'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
          'Content-Disposition': `attachment; filename="${exported.filename}"`,
        },
      });
    }

    if (format === 'pdf') {
      // PDF is a printable HTML document with print CSS (owner default, not confirmed vs a real PDF file).
      const exported = await exportScopedPrintableHtmlData(db, actor, dataset, periodId);
      return new NextResponse(exported.html, {
        status: 200,
        headers: {
          'Content-Type': 'text/html; charset=utf-8',
          'Content-Disposition': `attachment; filename="${exported.filename}"`,
        },
      });
    }

    const exported = await exportScopedCsvData(db, actor, dataset, periodId);
    return new NextResponse(exported.csv, {
      status: 200,
      headers: {
        'Content-Type': 'text/csv; charset=utf-8',
        'Content-Disposition': `attachment; filename="${exported.filename}"`,
      },
    });
  } catch (err) {
    return handleRouteError(err);
  }
}

export async function POST(req: NextRequest) {
  try {
    const { db, actor } = await requireAuth(req);
    const body = await readJsonBody(req);
    const parsed = insightsActionSchema.safeParse(body);
    if (!parsed.success) {
      throw new AppError(400, 'VALIDATION_ERROR', 'คำขอไม่ถูกต้อง');
    }

    const data = parsed.data;
    if (data.action === 'generate_brief') {
      const canTrigger = canTriggerBrief(actor);
      if (!canTrigger) {
        throw new AppError(403, 'FORBIDDEN', 'ไม่มีสิทธิ์สร้างสรุปประชุมผู้บริหาร');
      }
      const brief = await generateMeetingBriefForPeriod(db, data.periodId, {
        actorUserId: actor.user.id,
        isCronJob: false,
      });
      // Q-9: the response is built for the caller, the stored row is not returned as it is.
      return NextResponse.json({ ok: true, brief: buildMeetingBriefView(brief, actor) });
    }

    if (data.action === 'mark_notification_read') {
      const updated = await markNotificationRead(db, actor.user.id, data.notificationId);
      return NextResponse.json({ ok: true, updated });
    }

    const count = await markAllNotificationsRead(db, actor.user.id);
    return NextResponse.json({ ok: true, count });
  } catch (err) {
    return handleRouteError(err);
  }
}
