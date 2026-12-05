import { describe, expect, it } from 'vitest';
import ExcelJS from 'exceljs';
import { eq } from 'drizzle-orm';
import { createInMemoryTestRuntime } from '@/server/db/client';
import { ensureSchema } from '@/server/db/migrate';
import { ensureSeeded, SEED_IDS } from '@/server/db/seed';
import { securityAuditLogs, users, visitors } from '@/server/db/schema';
import { buildActorContext } from '@/server/modules/identity/service';
import {
  exportScopedCsvData,
  exportScopedPrintableHtmlData,
  exportScopedXlsxData,
} from '@/server/modules/insights/service';

async function loadActor(db: Awaited<ReturnType<typeof createInMemoryTestRuntime>>['db'], userId: string) {
  const [u] = await db.select().from(users).where(eq(users.id, userId));
  return buildActorContext(db, u!);
}

/** Read an XLSX buffer back into plain rows (first row is the header). */
async function readXlsxRows(buffer: Buffer): Promise<unknown[][]> {
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.load(buffer);
  const sheet = wb.getWorksheet('Export');
  expect(sheet).toBeTruthy();
  const rows: unknown[][] = [];
  sheet!.eachRow((row) => {
    rows.push((row.values as unknown[]).slice(1));
  });
  return rows;
}

describe('Q-14 / DEC-25: XLSX and PDF-printable exports', () => {
  it('xlsx reports export has the same rows as csv, and both exclude drafts', async () => {
    const runtime = await createInMemoryTestRuntime();
    try {
      await ensureSchema(runtime);
      await ensureSeeded(runtime.db);
      const admin = await loadActor(runtime.db, SEED_IDS.users.admin);

      const csv = await exportScopedCsvData(runtime.db, admin, 'reports');
      const xlsx = await exportScopedXlsxData(runtime.db, admin, 'reports');
      expect(csv.filename).toMatch(/\.csv$/);
      expect(xlsx.filename).toMatch(/\.xlsx$/);

      const csvLines = csv.csv.replace(/^\uFEFF/, '').split('\r\n');
      const csvHeader = csvLines[0]!.split(',');
      const csvRows = csvLines.slice(1);
      const xlsxRows = await readXlsxRows(xlsx.xlsx);

      expect(xlsxRows[0]).toEqual(csvHeader);
      expect(xlsxRows.length - 1).toBe(csvRows.length);
      // The seed has 4 submitted reports and 1 draft (Buengwichai): the draft is excluded.
      expect(csvRows.length).toBe(4);
      expect(xlsxRows.slice(1).every((r) => String(r[3]) !== 'draft')).toBe(true);
      // Same group codes in the same order.
      expect(xlsxRows.slice(1).map((r) => String(r[0]))).toEqual(csvRows.map((l) => l.split(',')[0]));
    } finally {
      await runtime.close();
    }
  });

  it('printable html (pdf) has the same rows, print css, and a .html filename', async () => {
    const runtime = await createInMemoryTestRuntime();
    try {
      await ensureSchema(runtime);
      await ensureSeeded(runtime.db);
      const admin = await loadActor(runtime.db, SEED_IDS.users.admin);

      const csv = await exportScopedCsvData(runtime.db, admin, 'reports');
      const pdf = await exportScopedPrintableHtmlData(runtime.db, admin, 'reports');
      expect(pdf.filename).toMatch(/\.html$/);
      expect(pdf.html).toContain('@media print');
      expect(pdf.html).toContain('<table>');
      const csvLines = csv.csv.replace(/^\uFEFF/, '').split('\r\n');
      expect(pdf.html).toContain(csvLines[0]!.split(',')[0]!); // header cell
      expect(pdf.html).toContain(csvLines[1]!.split(',')[0]!); // first group code
      // One header row plus one row per data row.
      expect(pdf.html.match(/<tr>/g)?.length).toBe(csvLines.length);
    } finally {
      await runtime.close();
    }
  });

  it('xlsx visitors export masks PII for a pastor exactly like csv, and audits per format', async () => {
    const runtime = await createInMemoryTestRuntime();
    try {
      await ensureSchema(runtime);
      await ensureSeeded(runtime.db);
      const pastor = await loadActor(runtime.db, SEED_IDS.users.pastor);

      const csv = await exportScopedCsvData(runtime.db, pastor, 'visitors');
      const xlsx = await exportScopedXlsxData(runtime.db, pastor, 'visitors');
      const xlsxRows = await readXlsxRows(xlsx.xlsx);
      const csvRows = csv.csv.replace(/^\uFEFF/, '').split('\r\n').slice(1);
      expect(xlsxRows.length - 1).toBe(csvRows.length);
      expect(csvRows.length).toBeGreaterThan(0);

      const realVisitors = await runtime.db.select().from(visitors);
      const xlsxText = JSON.stringify(xlsxRows);
      for (const v of realVisitors) {
        expect(xlsxText).not.toContain(v.fullName);
        if (v.nickname) expect(xlsxText).not.toContain(v.nickname);
        if (v.phoneE164) expect(xlsxText).not.toContain(v.phoneE164);
        expect(csv.csv).not.toContain(v.fullName);
      }

      const audits = await runtime.db.select().from(securityAuditLogs);
      expect(audits.some((a) => a.action === 'csv_export_visitors')).toBe(true);
      expect(audits.some((a) => a.action === 'xlsx_export_visitors')).toBe(true);
    } finally {
      await runtime.close();
    }
  });
});
