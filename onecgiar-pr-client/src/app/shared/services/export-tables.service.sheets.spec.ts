// @akili-spec changes/itsm-2153-portfolio-overview-adjustments/contribution-requests-export
// Real exceljs on purpose: export-tables.service.spec.ts mocks the module wholesale, so it cannot see what is written.
import * as ExcelJS from 'exceljs';
import * as FileSaver from 'file-saver';
import { ExcelSheetSpec, ExportTablesService } from './export-tables.service';

jest.mock('file-saver', () => ({ saveAs: jest.fn() }));
// exceljs only calls uuid for conditional-formatting ids; jsdom resolves uuid to its ESM build, which Jest cannot parse. exceljs itself stays real.
jest.mock('uuid', () => ({ v4: () => '00000000-0000-4000-8000-000000000000' }));

const readBlob = (blob: Blob): Promise<ArrayBuffer> =>
  new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as ArrayBuffer);
    reader.onerror = () => reject(reader.error);
    reader.readAsArrayBuffer(blob);
  });

describe('ExportTablesService.exportExcelSheets (real workbook)', () => {
  let alert: { show: jest.Mock };
  let service: ExportTablesService;
  const saveAs = FileSaver.saveAs as unknown as jest.Mock;

  const sheets = (secondName = 'Pending requests'): ExcelSheetSpec[] => [
    {
      name: 'By Program-Accelerator',
      columns: [
        { header: 'Code', key: 'code', width: 12 },
        { header: 'Received Pending', key: 'rp', width: 18 }
      ],
      rows: [
        { code: 'SP01', rp: 4 },
        { code: 'SP03', rp: 0 }
      ]
    },
    {
      name: secondName,
      columns: [
        { header: 'Result code', key: 'rc', width: 12 },
        { header: 'Days waiting', key: 'days', width: 12 },
        { header: 'Link', key: 'link', width: 40 }
      ],
      rows: [{ rc: 1001, days: null, link: 'https://prms.test/result/result-detail/1001/general-information?phase=7' }],
      linkKeys: ['link']
    }
  ];

  const readBack = async (): Promise<ExcelJS.Workbook> => {
    const blob = saveAs.mock.calls[0][0] as Blob;
    const workbook = new ExcelJS.Workbook();
    await workbook.xlsx.load(await readBlob(blob));
    return workbook;
  };

  beforeEach(() => {
    saveAs.mockClear();
    alert = { show: jest.fn() };
    service = new ExportTablesService(alert as any, {} as any);
  });

  it('writes both sheets by exact name and order, values as given, with the exact file name', async () => {
    const errorSpy = jest.spyOn(console, 'error').mockImplementation();
    await service.exportExcelSheets(sheets(), 'PRMS_contribution_requests_2026_2026-12-10.xlsx');

    expect(alert.show).not.toHaveBeenCalled();
    expect(saveAs).toHaveBeenCalledTimes(1);
    expect(saveAs.mock.calls[0][1]).toBe('PRMS_contribution_requests_2026_2026-12-10.xlsx');

    const wb = await readBack();
    expect(wb.worksheets.map(w => w.name)).toEqual(['By Program-Accelerator', 'Pending requests']);

    const first = wb.getWorksheet('By Program-Accelerator');
    expect(first.getRow(1).getCell(1).value).toBe('Code');
    expect(first.getRow(3).getCell(2).value).toBe(0);
    expect(typeof first.getRow(2).getCell(2).value).toBe('number');

    const second = wb.getWorksheet('Pending requests');
    expect(second.rowCount).toBe(2);
    expect(second.getRow(2).getCell(2).value).toBeNull();
    const link: any = second.getRow(2).getCell(3).value;
    expect(link.hyperlink).toBe('https://prms.test/result/result-detail/1001/general-information?phase=7');
    expect(errorSpy).not.toHaveBeenCalled();
    errorSpy.mockRestore();
  });

  it('reads back a { text, hyperlink } value written in a non-link column as a hyperlink cell (WCP-S-4.1)', async () => {
    const url = 'https://prms.test/result/result-detail/101/general-information?phase=36';
    await service.exportExcelSheets(
      [{ name: 'W1W2', columns: [{ header: 'Result code', key: 'rc', width: 12 }], rows: [{ rc: { text: '101', hyperlink: url } }] }],
      'x.xlsx'
    );
    expect(alert.show).not.toHaveBeenCalled();
    const cell = (await readBack()).getWorksheet('W1W2').getRow(2).getCell(1);
    expect(cell.type).toBe(ExcelJS.ValueType.Hyperlink);
    expect((cell.value as any).hyperlink).toBe(url);
    expect((cell.value as any).text).toBe('101');
  });

  it('sanitises an invalid sheet name instead of failing (A/B becomes AB)', async () => {
    await service.exportExcelSheets(sheets('A/B'), 'x.xlsx');
    expect(alert.show).not.toHaveBeenCalled();
    const wb = await readBack();
    expect(wb.worksheets.map(w => w.name)).toEqual(['By Program-Accelerator', 'AB']);
  });

  it('keeps a header-only sheet when there are no rows', async () => {
    const list = sheets();
    list[1].rows = [];
    await service.exportExcelSheets(list, 'x.xlsx');
    const wb = await readBack();
    expect(wb.getWorksheet('Pending requests').rowCount).toBe(1);
  });

  it('on failure shows the alert, resolves, and never logs to the console', async () => {
    const errorSpy = jest.spyOn(console, 'error').mockImplementation();
    const writeSpy = jest.spyOn(ExcelJS.Workbook.prototype.xlsx.constructor.prototype, 'writeBuffer').mockRejectedValue(new Error('boom'));
    await expect(service.exportExcelSheets(sheets(), 'x.xlsx')).resolves.toBeUndefined();
    expect(alert.show).toHaveBeenCalledTimes(1);
    expect(alert.show).toHaveBeenCalledWith(expect.objectContaining({ description: 'Error generating file', status: 'error' }));
    expect(saveAs).not.toHaveBeenCalled();
    expect(errorSpy).toHaveBeenCalledTimes(0);
    writeSpy.mockRestore();
    errorSpy.mockRestore();
  });
});
