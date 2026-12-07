// @akili-spec changes/complete-metadata-export/program-full-export
import { readFileSync } from 'fs';
import { join } from 'path';
import { defaultP25ExportColumns } from './p25-export-columns';

// Fixtures captured from the Results Center drawer (confirmP25ColumnsAndExport with every optional column
// checked) at HEAD 8f1b238e6, before the catalog was extracted. Order matters.
const golden: { noTypeFilter: string[]; typeFilterKp: string[] } = JSON.parse(
  readFileSync(join(__dirname, 'p25-export-columns.golden.json'), 'utf-8')
);

describe('defaultP25ExportColumns (PFE-R-2)', () => {
  it('equals what the drawer sends with no type filter, order included', () => {
    expect(defaultP25ExportColumns()).toEqual(golden.noTypeFilter);
  });

  it('equals what the drawer sends with type filter [6] (KP), order included', () => {
    expect(defaultP25ExportColumns([6])).toEqual(golden.typeFilterKp);
  });

  it('treats an empty type list as no filter', () => {
    expect(defaultP25ExportColumns([])).toEqual(golden.noTypeFilter);
  });
});
