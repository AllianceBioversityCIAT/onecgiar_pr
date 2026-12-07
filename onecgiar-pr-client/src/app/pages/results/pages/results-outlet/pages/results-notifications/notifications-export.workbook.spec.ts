// @akili-spec notifications/notifications-excel-export (NEX-T-4, NEX-R-3)
// exceljs pulls the ESM browser build of uuid, which this Jest setup cannot parse; only v4 is used.
jest.mock('uuid', () => ({ v4: () => '00000000-0000-4000-8000-000000000000' }));
import ExcelJS from 'exceljs';
import { buildNotificationsWorkbook } from './notifications-export.workbook';

/** NEX-R-3: the 24 headers, in order (fixture of what the server `columns` returns). */
const COLUMNS = [
  'notification_id',
  'notification_type',
  'notification_status',
  'sent_date',
  'response_date',
  'sender_type',
  'sender',
  'sender_program_code',
  'sender_program_name',
  'lead_center',
  'sent_by_user',
  'result_code',
  'result_title',
  'funding_source',
  'result_type',
  'result_status',
  'phase',
  'phase_year',
  'receiver_program_code',
  'receiver_program_name',
  'bilateral_projects',
  'bilateral_project_centers',
  'responded_by_user',
  'direction'
];

const row = (over: Record<string, any> = {}) => {
  const base: Record<string, any> = Object.fromEntries(COLUMNS.map(c => [c, null]));
  return { ...base, notification_id: 7, notification_status: 'Pending', sent_date: '2026-03-01T10:20:30.000Z', phase_year: 2026, ...over };
};

async function read(blob: Blob) {
  const wb = new ExcelJS.Workbook();
  const buf: ArrayBuffer = await new Promise((resolve, reject) => {
    // jsdom's Blob has no arrayBuffer()
    const fr = new FileReader();
    fr.onload = () => resolve(fr.result as ArrayBuffer);
    fr.onerror = () => reject(fr.error);
    fr.readAsArrayBuffer(blob);
  });
  await wb.xlsx.load(buf);
  return wb;
}

describe('buildNotificationsWorkbook', () => {
  it('has one sheet "Notifications" whose header row is the 24 columns in order, bold and frozen, with auto-filter', async () => {
    const wb = await read(await buildNotificationsWorkbook(COLUMNS, [row()]));
    expect(wb.worksheets.map(w => w.name)).toEqual(['Notifications']);
    const ws = wb.getWorksheet('Notifications')!;
    const headers = (ws.getRow(1).values as any[]).slice(1);
    expect(headers).toEqual(COLUMNS);
    expect(ws.getRow(1).font?.bold).toBe(true);
    expect(ws.views[0]).toEqual(expect.objectContaining({ state: 'frozen', ySplit: 1 }));
    expect(ws.autoFilter).toBeTruthy();
  });

  it('writes ISO date-times as Excel date cells, leaves absent values empty and numbers as numbers', async () => {
    const wb = await read(await buildNotificationsWorkbook(COLUMNS, [row()]));
    const ws = wb.getWorksheet('Notifications')!;
    const sent = ws.getCell(2, COLUMNS.indexOf('sent_date') + 1);
    expect(sent.type).toBe(ExcelJS.ValueType.Date);
    expect((sent.value as Date).toISOString()).toBe('2026-03-01T10:20:30.000Z');
    expect(ws.getCell(2, COLUMNS.indexOf('response_date') + 1).value).toBeNull();
    expect(ws.getCell(2, COLUMNS.indexOf('phase_year') + 1).value).toBe(2026);
    expect(ws.getCell(2, COLUMNS.indexOf('notification_id') + 1).value).toBe(7);
  });

  it('keeps non-date text (including date-like titles) as text', async () => {
    const wb = await read(await buildNotificationsWorkbook(COLUMNS, [row({ result_title: '2026-03-01 report', bilateral_projects: 'A; B' })]));
    const ws = wb.getWorksheet('Notifications')!;
    expect(ws.getCell(2, COLUMNS.indexOf('result_title') + 1).value).toBe('2026-03-01 report');
    expect(ws.getCell(2, COLUMNS.indexOf('bilateral_projects') + 1).value).toBe('A; B');
  });

  it('renders whatever columns it is given (header-only workbook for no rows)', async () => {
    const wb = await read(await buildNotificationsWorkbook(['a', 'b'], []));
    const ws = wb.getWorksheet('Notifications')!;
    expect((ws.getRow(1).values as any[]).slice(1)).toEqual(['a', 'b']);
    expect(ws.rowCount).toBe(1);
  });
});
