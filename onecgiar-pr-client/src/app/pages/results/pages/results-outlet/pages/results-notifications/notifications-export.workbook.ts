// @akili-spec notifications/notifications-excel-export (NEX-T-4, NEX-R-3, NEX-DD-1)
import { NOTIFICATIONS_EXPORT_COPY } from '../../../../../../internationalization/notifications-export.copy';

export type NotificationsExportCell = string | number | boolean | null | undefined;
export type NotificationsExportRow = Record<string, NotificationsExportCell>;

const XLSX_MIME = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
const ISO_DATE_TIME = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d+)?(Z|[+-]\d{2}:\d{2})?$/;

/** ISO-8601 date-time string -> Date; anything else is returned untouched (absent stays empty). */
function toCell(value: NotificationsExportCell): string | number | boolean | Date | null {
  if (value === null || value === undefined) return null;
  if (typeof value === 'string' && ISO_DATE_TIME.test(value)) {
    const d = new Date(value);
    if (!Number.isNaN(d.getTime())) return d;
  }
  return value;
}

/**
 * Builds the Notifications workbook: one sheet, header row from the server's `columns` (rendered as
 * given, in order), ISO strings as Excel date cells, bold + frozen header, auto-filter. exceljs is
 * loaded lazily (same style as `mds-workbook.ts`).
 */
export async function buildNotificationsWorkbook(columns: readonly string[], rows: readonly NotificationsExportRow[]): Promise<Blob> {
  const ExcelJSModule = await import('exceljs');
  const ExcelJS = ExcelJSModule.default;
  const workbook = new ExcelJS.Workbook();
  const ws = workbook.addWorksheet(NOTIFICATIONS_EXPORT_COPY.sheetName, { views: [{ state: 'frozen', ySplit: 1 }] });

  const header = ws.addRow([...columns]);
  header.font = { bold: true };
  for (const r of rows) {
    ws.addRow(columns.map(c => toCell(r?.[c])));
  }
  columns.forEach((c, i) => {
    const col = ws.getColumn(i + 1);
    col.width = Math.min(Math.max(c.length + 2, 14), 60);
    if (/_date$/.test(c)) col.numFmt = 'yyyy-mm-dd hh:mm:ss';
  });
  if (columns.length > 0) {
    ws.autoFilter = { from: { row: 1, column: 1 }, to: { row: 1, column: columns.length } };
  }

  const buffer = await workbook.xlsx.writeBuffer();
  return new Blob([buffer], { type: XLSX_MIME });
}
