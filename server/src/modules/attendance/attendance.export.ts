import ExcelJS from 'exceljs';
import pdfmake from 'pdfmake';
import type { Content, TDocumentDefinitions } from 'pdfmake/interfaces';
import type { CellValue, ReportTable } from './attendance.teacher.service';

/**
 * Module 8 — turns a ReportTable (already scoped to the signed-in teacher and
 * the chosen filters) into a real .xlsx workbook or a paginated PDF. Neither
 * format ever sees anything the on-screen preview didn't: both are rendered
 * from the same object.
 */

const INSTITUTION = 'R. C. Patel Institute of Technology, Shirpur';
const PRODUCT = 'SmartAttend Pro';

// ---------------------------------------------------------------------------
// Excel
// ---------------------------------------------------------------------------

/**
 * Spreadsheet formula injection: a cell that *starts* with one of these can be
 * interpreted as a formula by Excel/LibreOffice/Sheets when edited or
 * re-imported. Prefixing an apostrophe keeps it inert text.
 */
const FORMULA_TRIGGERS = /^[=+\-@\t\r]/;

export function safeCell(value: CellValue): string | number {
  if (value === null) return '';
  if (typeof value === 'number') return value;
  return FORMULA_TRIGGERS.test(value) ? `'${value}` : value;
}

export async function reportToXlsx(report: ReportTable): Promise<Buffer> {
  const workbook = new ExcelJS.Workbook();
  workbook.creator = PRODUCT;
  workbook.created = new Date();
  const sheet = workbook.addWorksheet('Report', { views: [{ state: 'frozen', ySplit: 0 }] });

  sheet.addRow([`${PRODUCT} — ${report.title}`]).font = { bold: true, size: 14, color: { argb: 'FF0B2A4A' } };
  sheet.addRow([INSTITUTION]).font = { size: 11, color: { argb: 'FF162033' } };
  sheet.addRow([`Faculty: ${safeCell(report.facultyName)}`]);
  for (const [label, value] of report.filters) sheet.addRow([`${label}: ${safeCell(value)}`]);
  sheet.addRow([`Generated: ${report.generatedAt}`]);
  for (const [label, value] of report.summary) sheet.addRow([`${label}: ${value}`]);
  sheet.addRow([]);

  const headerRow = sheet.addRow(report.columns.map((c) => c.header));
  headerRow.font = { bold: true, color: { argb: 'FFFFFFFF' } };
  headerRow.eachCell((cell) => {
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF0B2A4A' } };
    cell.alignment = { vertical: 'middle', wrapText: true };
  });
  sheet.views = [{ state: 'frozen', ySplit: headerRow.number }];

  for (const row of report.rows) {
    const added = sheet.addRow(report.columns.map((c) => safeCell(row[c.key] ?? null)));
    report.columns.forEach((c, i) => {
      if (c.align === 'right') added.getCell(i + 1).alignment = { horizontal: 'right' };
    });
  }
  if (report.rows.length === 0) sheet.addRow(['No attendance records match the selected filters.']);

  sheet.addRow([]);
  for (const note of report.notes) sheet.addRow([note]).font = { italic: true, size: 9, color: { argb: 'FF64748B' } };
  if (report.truncated) sheet.addRow(['This export was limited to the first 10,000 rows. Narrow the filters to export the rest.']);

  report.columns.forEach((c, i) => {
    sheet.getColumn(i + 1).width = Math.max(10, Math.round(c.width * 9));
  });

  return Buffer.from(await workbook.xlsx.writeBuffer());
}

// ---------------------------------------------------------------------------
// PDF
// ---------------------------------------------------------------------------

// The PDF standard Helvetica family ships inside pdfkit, so no font files or
// network access are needed.
pdfmake.setFonts({
  Helvetica: { normal: 'Helvetica', bold: 'Helvetica-Bold', italics: 'Helvetica-Oblique', bolditalics: 'Helvetica-BoldOblique' },
});
// Reports never reference images or URLs; refuse any if one ever slips in.
pdfmake.setUrlAccessPolicy(() => false);

const NAVY = '#0B2A4A';
const MUTED = '#64748B';

/** The standard fonts only cover Latin-1/WinAnsi; replace anything outside it so text is never silently dropped. */
function pdfText(value: CellValue): string {
  if (value === null) return '';
  return String(value)
    .replace(/[‘’]/g, "'")
    .replace(/[“”]/g, '"')
    .replace(/[–—]/g, '-')
    .replace(/≥/g, '>=')
    .replace(/·/g, '-')
    .replace(/[^\x20-\x7E\xA0-\xFF]/g, '?');
}

export async function reportToPdf(report: ReportTable): Promise<Buffer> {
  const totalWidth = report.columns.reduce((sum, c) => sum + c.width, 0);
  const meta: Content[] = [...report.filters, ['Faculty', report.facultyName] as [string, string], ['Generated', report.generatedAt] as [string, string]].map(
    ([label, value]) => ({ text: [{ text: `${pdfText(label)}: `, bold: true }, pdfText(value)], fontSize: 9, margin: [0, 0, 0, 1] }),
  );

  const table: Content =
    report.rows.length === 0
      ? { text: 'No attendance records match the selected filters.', italics: true, color: MUTED, margin: [0, 8, 0, 8] }
      : {
          table: {
            headerRows: 1,
            dontBreakRows: true,
            widths: report.columns.map((c) => `${((c.width / totalWidth) * 100).toFixed(2)}%`),
            body: [
              report.columns.map((c) => ({ text: pdfText(c.header), bold: true, color: 'white', fillColor: NAVY, fontSize: 8.5 })),
              ...report.rows.map((row) =>
                report.columns.map((c) => ({ text: pdfText(row[c.key] ?? ''), fontSize: 8.5, alignment: c.align ?? 'left' })),
              ),
            ],
          },
          layout: {
            hLineWidth: (i: number) => (i === 0 ? 0 : 0.5),
            vLineWidth: () => 0,
            hLineColor: () => '#CFD8E6',
            paddingTop: () => 3,
            paddingBottom: () => 3,
            fillColor: (i: number) => (i > 0 && i % 2 === 0 ? '#F7F9FC' : null),
          },
        };

  const doc: TDocumentDefinitions = {
    pageSize: 'A4',
    pageOrientation: 'landscape',
    pageMargins: [36, 40, 36, 40],
    defaultStyle: { font: 'Helvetica', fontSize: 9, color: '#162033' },
    info: { title: `${PRODUCT} - ${report.title}`, author: PRODUCT, creator: PRODUCT },
    footer: (currentPage: number, pageCount: number) => ({
      columns: [
        { text: pdfText(`${PRODUCT} - ${report.title}`), color: MUTED, fontSize: 8 },
        { text: `Page ${currentPage} of ${pageCount}`, alignment: 'right', color: MUTED, fontSize: 8 },
      ],
      margin: [36, 10, 36, 0],
    }),
    content: [
      { text: PRODUCT, fontSize: 9, bold: true, color: '#B98C1B', characterSpacing: 1 },
      { text: INSTITUTION, fontSize: 11, color: NAVY, margin: [0, 2, 0, 2] },
      { text: pdfText(report.title), fontSize: 16, bold: true, color: NAVY, margin: [0, 0, 0, 8] },
      { canvas: [{ type: 'line', x1: 0, y1: 0, x2: 770, y2: 0, lineWidth: 1, lineColor: '#D9A928' }], margin: [0, 0, 0, 8] },
      ...meta,
      ...(report.summary.length
        ? [
            {
              text: report.summary.map(([label, value]) => `${pdfText(label)}: ${pdfText(value)}`).join('     '),
              bold: true,
              fontSize: 9.5,
              margin: [0, 6, 0, 10],
            } as Content,
          ]
        : []),
      table,
      ...(report.truncated
        ? [{ text: 'This export was limited to the first 10,000 rows. Narrow the filters to export the rest.', color: '#B51217', fontSize: 8, margin: [0, 6, 0, 0] } as Content]
        : []),
      ...report.notes.map((note) => ({ text: pdfText(note), italics: true, color: MUTED, fontSize: 7.5, margin: [0, 6, 0, 0] }) as Content),
    ],
  };

  return Buffer.from(await pdfmake.createPdf(doc).getBuffer());
}

/** e.g. SmartAttend_Subject_Attendance_Report_2026-10-10.xlsx — the date is the real generation date. */
export function reportFilename(report: ReportTable, extension: 'xlsx' | 'pdf', today: string): string {
  return `SmartAttend_${report.title.replace(/[^A-Za-z0-9]+/g, '_').replace(/^_|_$/g, '')}_${today}.${extension}`;
}
