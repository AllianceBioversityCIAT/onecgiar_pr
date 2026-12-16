// exceljs is mocked with a minimal recording fake (same style as export-tables.service.spec.ts):
// the real library (and its uuid dependency) is never loaded, so the spec is independent of Node/ESM interop.
jest.mock('exceljs', () => {
  class FakeRow {
    font?: { bold?: boolean };
    constructor(private readonly cells: unknown[]) {}
    // exceljs row.values is 1-based: index 0 is empty.
    get values(): unknown[] {
      return [undefined, ...this.cells];
    }
    getCell(col: number) {
      return { value: this.cells[col - 1] };
    }
  }
  class FakeWorksheet {
    rows: FakeRow[] = [];
    views: unknown[];
    constructor(
      public name: string,
      options?: { views?: unknown[] }
    ) {
      this.views = options?.views ?? [];
    }
    addRow(cells: unknown[]) {
      const r = new FakeRow(cells);
      this.rows.push(r);
      return r;
    }
    getRow(n: number) {
      return this.rows[n - 1];
    }
    getColumn() {
      return { width: 0 };
    }
    get rowCount() {
      return this.rows.length;
    }
  }
  class FakeWorkbook {
    worksheets: FakeWorksheet[] = [];
    addWorksheet(name: string, options?: { views?: unknown[] }) {
      const ws = new FakeWorksheet(name, options);
      this.worksheets.push(ws);
      return ws;
    }
    getWorksheet(name: string) {
      return this.worksheets.find(w => w.name === name);
    }
  }
  return { __esModule: true, default: { Workbook: FakeWorkbook }, Workbook: FakeWorkbook };
});

import { buildMdsWorkbook } from './mds-workbook';
import { MDS_FIELD_CATALOG } from './mds-field-catalog';
import { MdsExportRow } from './mds-export.types';

// Static fixture copied from design §8.2 (NOT derived from the catalog file).
const LEAD = ['Code', 'Title', 'Phase'];
const EXPECTED_HEADERS: Record<string, string[]> = {
  Summary: [
    'Code',
    'Title',
    'Phase',
    'Result type',
    'Status',
    'Rejection justification',
    'Rejected by',
    'Rejected on',
    'Role',
    'Origin',
    'Description',
    'Lead Contact Person',
    'Annual update',
    'Reason for discontinuation',
    'Merge/split target',
    'Lead center',
    'Contributing centers (context, not MDS)',
    'Lead project',
    'External partners',
    'Mapped to planned ToC indicator',
    'Level',
    'ToC result',
    'Indicator',
    'Contribution to indicator target',
    'Geographic scope',
    'Regions',
    'Countries',
    'Sub-national details',
    'Evidence'
  ],
  'Knowledge product': [
    ...LEAD,
    'Handle (identifier, not MDS)',
    'Is this knowledge product a MELIA Product?',
    'MELIA planned question',
    'Select MELIA type',
    'Select the MELIA study from the drop-down',
    'Select MELIA from those included in OST Section 6.3'
  ],
  'Innovation development': [...LEAD, 'Innovation typology (nature)', 'Readiness level', 'Short title'],
  'Innovation use': [...LEAD, 'Actors', 'Other quantitative measures of innovation use', 'Investment by CGIAR W3 or bilateral projects', 'Current use update'],
  'Policy change': [...LEAD, 'Policy type', 'Stage', 'Whose policy is this? (Implementing organizations)'],
  'Capacity sharing': [...LEAD, 'People trained - Female', 'People trained - Male', 'People trained - Non-binary', 'People trained - Unknown', 'Delivery method', 'Length of training']
};

const row = (id: number, typeId: number, values: MdsExportRow['values'] = {}): MdsExportRow => ({
  result_id: id,
  result_code: 1000 + id,
  title: `T${id}`,
  result_type_id: typeId,
  result_type: 'x',
  status: 'Editing',
  role: 'Lead',
  phase_name: 'Reporting 2025',
  version_id: 1,
  source: 'API',
  values
});

const headerOf = (ws: any): any[] => (ws.getRow(1).values as any[]).slice(1);
const isEmpty = (v: unknown) => v === null || v === undefined || v === '';

describe('buildMdsWorkbook', () => {
  it('creates only Summary + type sheets that have rows, in catalog order (a)', async () => {
    const wb = await buildMdsWorkbook([row(1, 1), row(2, 7), row(3, 8)], MDS_FIELD_CATALOG);
    expect(wb.worksheets.map(w => w.name)).toEqual(['Summary', 'Innovation development', 'Policy change']);
    expect(wb.getWorksheet('Summary')!.rowCount).toBe(4);
  });

  it('headers equal the design 8.2 fixture on every sheet (b)', async () => {
    const wb = await buildMdsWorkbook([row(1, 6), row(2, 7), row(3, 2), row(4, 1), row(5, 5)], MDS_FIELD_CATALOG);
    expect(wb.worksheets.map(w => w.name)).toEqual(Object.keys(EXPECTED_HEADERS));
    for (const ws of wb.worksheets) expect(headerOf(ws)).toEqual(EXPECTED_HEADERS[ws.name]);
  });

  it('bold frozen header row', async () => {
    const wb = await buildMdsWorkbook([row(1, 1)], MDS_FIELD_CATALOG);
    const ws = wb.getWorksheet('Policy change')!;
    expect(ws.getRow(1).font?.bold).toBe(true);
    expect(ws.views[0]).toMatchObject({ state: 'frozen', ySplit: 1 });
  });

  it('null is an empty cell and 0 stays number 0 (c)', async () => {
    const wb = await buildMdsWorkbook([row(1, 5, { capdev_female: 0, capdev_male: 3 }), row(2, 1, { lead_contact_person: null })], MDS_FIELD_CATALOG);
    const sum = wb.getWorksheet('Summary')!;
    const col = EXPECTED_HEADERS['Summary'].indexOf('Lead Contact Person') + 1;
    expect(isEmpty(sum.getRow(2).getCell(col).value)).toBe(true);
    expect(isEmpty(sum.getRow(3).getCell(col).value)).toBe(true);
    const cap = wb.getWorksheet('Capacity sharing')!;
    expect(cap.getRow(2).getCell(4).value).toBe(0);
    expect(cap.getRow(2).getCell(5).value).toBe(3);
    expect(isEmpty(cap.getRow(2).getCell(6).value)).toBe(true);
  });

  it('identity cells and multi-value strings pass through; one row per result', async () => {
    const wb = await buildMdsWorkbook([row(1, 1, { countries: 'A; B; C', evidence: 'l1; l2' })], MDS_FIELD_CATALOG);
    const sum = wb.getWorksheet('Summary')!;
    expect(sum.rowCount).toBe(2);
    expect(sum.getRow(2).getCell(1).value).toBe(1001);
    expect(sum.getRow(2).getCell(2).value).toBe('T1');
    expect(sum.getRow(2).getCell(3).value).toBe('Reporting 2025');
    expect(sum.getRow(2).getCell(EXPECTED_HEADERS['Summary'].indexOf('Countries') + 1).value).toBe('A; B; C');
    expect(sum.getRow(2).getCell(EXPECTED_HEADERS['Summary'].indexOf('Evidence') + 1).value).toBe('l1; l2');
  });

  describe('rejection columns (RRX-R-2)', () => {
    const rejection = { rejection_comment: 'Missing evidence', rejection_initiative_code: 'SP03', rejection_initiative_name: 'Climate Action', rejected_at: '2026-12-01' };
    const summaryCell = async (r: MdsExportRow, header: string) => {
      const wb = await buildMdsWorkbook([r], MDS_FIELD_CATALOG);
      return wb.getWorksheet('Summary')!.getRow(2).getCell(EXPECTED_HEADERS['Summary'].indexOf(header) + 1).value;
    };

    it('fills the three cells for a Rejected row (S-2.1)', async () => {
      const r = { ...row(1, 1), status: 'Rejected', ...rejection };
      expect(await summaryCell(r, 'Rejection justification')).toBe('Missing evidence');
      expect(await summaryCell(r, 'Rejected by')).toBe('SP03 - Climate Action');
      expect(await summaryCell(r, 'Rejected on')).toBe('2026-12-01');
    });

    it('leaves them empty for an Approved row carrying an older rejection (S-2.1)', async () => {
      const r = { ...row(1, 1), status: 'Approved', ...rejection };
      for (const h of ['Rejection justification', 'Rejected by', 'Rejected on']) expect(isEmpty(await summaryCell(r, h))).toBe(true);
    });

    it('cuts a 40,000-character comment to the Excel cell limit (S-2.2)', async () => {
      const r = { ...row(1, 1), status: 'Rejected', ...rejection, rejection_comment: 'x'.repeat(40000) };
      const v = await summaryCell(r, 'Rejection justification');
      expect((v as string).length).toBe(32767);
    });

    it('leaves the type sheets unchanged', async () => {
      const r = { ...row(1, 1), status: 'Rejected', ...rejection };
      const wb = await buildMdsWorkbook([r], MDS_FIELD_CATALOG);
      expect(headerOf(wb.getWorksheet('Policy change')!)).toEqual(EXPECTED_HEADERS['Policy change']);
    });
  });
});
