import { REJECTION_EXPORT_HEADERS, rejectionExportCells } from './bilateral-rejection-export';

// @akili-spec changes/itsm-1927-rejection-rationale-export (RRX-R-1, RRX-S-1.1, RRX-S-1.2, RRX-S-3.3)
describe('rejectionExportCells', () => {
  const fields = {
    rejection_comment: 'Evidence link broken',
    rejection_initiative_code: 'SP03',
    rejection_initiative_name: 'Breeding for Tomorrow',
    rejected_at: '2026-11-10',
  };

  it('names the three export columns', () => {
    expect(REJECTION_EXPORT_HEADERS).toEqual(['Rejection justification', 'Rejected by', 'Rejected on']);
  });

  it('fills comment, SP label and date for a rejected row', () => {
    expect(rejectionExportCells(fields, true)).toEqual(['Evidence link broken', 'SP03 - Breeding for Tomorrow', '2026-11-10']);
  });

  it('stays empty when the row is not rejected, even if the fields are present', () => {
    expect(rejectionExportCells(fields, false)).toEqual(['', '', '']);
  });

  it('leaves Rejected by empty when the record has no SP', () => {
    const cells = rejectionExportCells(
      { ...fields, rejection_initiative_code: null, rejection_initiative_name: null },
      true,
    );
    expect(cells).toEqual(['Evidence link broken', '', '2026-11-10']);
  });

  it('gives empties for all-null fields', () => {
    expect(
      rejectionExportCells(
        { rejection_comment: null, rejection_initiative_code: null, rejection_initiative_name: null, rejected_at: null },
        true,
      ),
    ).toEqual(['', '', '']);
  });
});
