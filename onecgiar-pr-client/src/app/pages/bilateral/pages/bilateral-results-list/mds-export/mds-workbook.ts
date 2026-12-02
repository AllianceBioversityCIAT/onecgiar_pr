// @akili-spec bilateral/center-mds-export (CME-T-3, CME-R-3, CME-R-4, CME-R-5, CME-DD-2)
import type { Workbook } from 'exceljs';
import { MdsCatalogField, MdsCellValue, MdsExportRow, MdsSheetName } from './mds-export.types';
import { MDS_IDENTITY_KEYS, MDS_SHEET_ORDER, MDS_TYPE_SHEET_BY_RESULT_TYPE_ID, MDS_TYPE_SHEET_LEAD_KEYS } from './mds-field-catalog';

function cellValue(row: MdsExportRow, key: string): MdsCellValue {
  if (MDS_IDENTITY_KEYS.includes(key)) {
    switch (key) {
      case 'code':
        return row.result_code ?? null;
      case 'title':
        return row.title ?? null;
      case 'phase':
        return row.phase_name ?? null;
      case 'type':
        return row.result_type ?? null;
      case 'status':
        return row.status ?? null;
      case 'role':
        return row.role ?? null;
      default:
        return row.source ?? null;
    }
  }
  return row.values?.[key] ?? null;
}

/** Columns of a sheet. Type sheets are led by Code, Title, Phase (taken from the Summary identity entries). */
function sheetColumns(sheet: MdsSheetName, catalog: readonly MdsCatalogField[]): MdsCatalogField[] {
  const own = catalog.filter(c => c.sheet === sheet);
  if (sheet === 'Summary') return own;
  const lead = MDS_TYPE_SHEET_LEAD_KEYS.map(k => catalog.find(c => c.sheet === 'Summary' && c.key === k)).filter((c): c is MdsCatalogField => !!c);
  return [...lead, ...own];
}

/**
 * Builds the MDS workbook: Summary (all rows) plus one sheet per type that has at least one row,
 * in catalog sheet order. Missing values are empty cells; numbers stay numbers (0 stays 0).
 * Async only because exceljs is loaded lazily (same style as `ExportTablesService`).
 */
export async function buildMdsWorkbook(rows: readonly MdsExportRow[], catalog: readonly MdsCatalogField[]): Promise<Workbook> {
  const ExcelJSModule = await import('exceljs');
  const ExcelJS = ExcelJSModule.default;
  const workbook = new ExcelJS.Workbook();

  for (const sheet of MDS_SHEET_ORDER) {
    const sheetRows = sheet === 'Summary' ? rows : rows.filter(r => MDS_TYPE_SHEET_BY_RESULT_TYPE_ID[r.result_type_id] === sheet);
    if (sheet !== 'Summary' && sheetRows.length === 0) continue;

    const columns = sheetColumns(sheet, catalog);
    const ws = workbook.addWorksheet(sheet, { views: [{ state: 'frozen', ySplit: 1 }] });
    const header = ws.addRow(columns.map(c => c.header));
    header.font = { bold: true };
    for (const r of sheetRows) {
      ws.addRow(columns.map(c => cellValue(r, c.key)));
    }
    columns.forEach((c, i) => {
      ws.getColumn(i + 1).width = Math.min(Math.max(c.header.length + 2, 14), 60);
    });
  }
  return workbook;
}
