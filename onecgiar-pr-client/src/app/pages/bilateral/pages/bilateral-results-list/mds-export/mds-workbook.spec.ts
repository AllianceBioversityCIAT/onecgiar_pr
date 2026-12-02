// exceljs pulls uuid (ESM-only in the browser build); stub it so the real workbook builder runs under Jest.
jest.mock('uuid', () => ({ v4: () => 'test-uuid' }));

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
    expect(sum.getRow(2).getCell(24).value).toBe('A; B; C');
    expect(sum.getRow(2).getCell(26).value).toBe('l1; l2');
  });
});
