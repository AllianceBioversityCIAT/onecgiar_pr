// @akili-spec changes/itsm-2153-portfolio-overview-adjustments/contribution-requests-export
import {
  ContributionRequestCounts,
  ContributionRequestsByProgram,
  PendingContributionRequest
} from '../../../../../../shared/interfaces/portfolio-contribution-requests.interface';
import { ContributionsExportLabels, contributionsExportFileName, toPendingSheet, toProgramSheet } from './contribution-requests.export';

const labels: ContributionsExportLabels = {
  sheetPrograms: 'By Program-Accelerator',
  sheetPending: 'Pending requests',
  noCode: 'None',
  noDate: 'No date',
  headers: {
    code: 'Code',
    shortName: 'Short name',
    receivedPending: 'Received Pending',
    receivedAccepted: 'Received Accepted',
    receivedDeclined: 'Received Declined',
    sentPending: 'Sent Pending',
    sentAccepted: 'Sent Accepted',
    sentDeclined: 'Sent Declined',
    resultCode: 'Result code',
    title: 'Title',
    requestedBy: 'Requested by',
    requestedTo: 'Requested to',
    requestedDate: 'Requested date',
    daysWaiting: 'Days waiting',
    link: 'Link'
  }
};

const counts = (pending = 0, accepted = 0, declined = 0): ContributionRequestCounts => ({ pending, accepted, declined });
const pa = (code: string, shortName: string, received: ContributionRequestCounts, sent: ContributionRequestCounts): ContributionRequestsByProgram => ({
  initiativeId: 1,
  code,
  shortName,
  received,
  sent
});
const req = (requestId: number, requesterCode: string | null, approvingCode: string | null, requestedDate: string | null): PendingContributionRequest => ({
  requestId,
  resultCode: 1000 + requestId,
  title: `Result ${requestId}`,
  requesterCode,
  approvingCode,
  requestedDate
});

describe('contribution-requests.export (CRX-T-1)', () => {
  describe('toProgramSheet (CRX-S-2.1, CRX-S-2.2)', () => {
    const input = [
      pa('SP01', 'Breeding', counts(4, 2, 1), counts(3, 0, 5)),
      pa('A3', 'A3', counts(1, 1, 1), counts(2, 2, 2)),
      pa('SP03', 'Climate', counts(0, 0, 0), counts(0, 0, 0))
    ];

    it('names the sheet and keeps columns in the specified order', () => {
      const sheet = toProgramSheet(input, labels);
      expect(sheet.name).toBe('By Program-Accelerator');
      expect(sheet.columns.map(c => c.header)).toEqual([
        'Code',
        'Short name',
        'Received Pending',
        'Received Accepted',
        'Received Declined',
        'Sent Pending',
        'Sent Accepted',
        'Sent Declined'
      ]);
    });

    it('writes the six counts as numbers, zeros included (falsifier 1)', () => {
      const sheet = toProgramSheet(input, labels);
      const keys = sheet.columns.map(c => c.key);
      const zero = sheet.rows[2];
      keys.slice(2).forEach(k => {
        expect(typeof zero[k]).toBe('number');
        expect(zero[k]).toBe(0);
      });
      const first = sheet.rows[0];
      expect(keys.slice(2).map(k => first[k])).toEqual([4, 2, 1, 3, 0, 5]);
    });

    it('always writes the short name, also when it equals the code (falsifier 2)', () => {
      const sheet = toProgramSheet(input, labels);
      const nameKey = sheet.columns[1].key;
      expect(sheet.rows[1][nameKey]).toBe('A3');
      expect(sheet.rows[0][nameKey]).toBe('Breeding');
    });

    it('has exactly one row per input row and no totals row, in input order (falsifier 3)', () => {
      const sheet = toProgramSheet(input, labels);
      expect(sheet.rows.length).toBe(3);
      const codeKey = sheet.columns[0].key;
      expect(sheet.rows.map(r => r[codeKey])).toEqual(['SP01', 'A3', 'SP03']);
    });

    it('with no rows yields the header and no data rows (CRX-S-4.4)', () => {
      const sheet = toProgramSheet([], labels);
      expect(sheet.rows).toEqual([]);
      expect(sheet.columns.length).toBe(8);
    });
  });

  describe('toPendingSheet (CRX-S-3.1..3.3)', () => {
    const loadedAt = new Date('2026-12-10T12:00:00Z');
    const ctx = { versionId: 7, origin: 'https://prms.test', loadedAt };

    it('names the sheet, orders columns and marks the link column', () => {
      const sheet = toPendingSheet([], ctx, labels);
      expect(sheet.name).toBe('Pending requests');
      expect(sheet.columns.map(c => c.header)).toEqual(['Result code', 'Title', 'Requested by', 'Requested to', 'Requested date', 'Days waiting', 'Link']);
      expect(sheet.linkKeys).toEqual([sheet.columns[6].key]);
      expect(sheet.rows).toEqual([]);
    });

    it('keeps the input order (falsifier 4)', () => {
      const newer = req(2, 'SP01', 'SP02', '2026-12-08T00:00:00Z');
      const older = req(1, 'SP01', 'SP02', '2026-11-01T00:00:00Z');
      const sheet = toPendingSheet([newer, older], ctx, labels);
      const k = sheet.columns[0].key;
      expect(sheet.rows.map(r => r[k])).toEqual([1002, 1001]);
    });

    it('fills each cell like the screen: date, days number, same-phase link', () => {
      const sheet = toPendingSheet([req(1, 'SP01', 'SP02', '2026-12-05T09:00:00Z')], ctx, labels);
      const [rc, title, by, to, date, days, link] = sheet.columns.map(c => sheet.rows[0][c.key]);
      expect(rc).toBe(1001);
      expect(title).toBe('Result 1');
      expect(by).toBe('SP01');
      expect(to).toBe('SP02');
      expect(date).toBe('2026-12-05');
      expect(typeof days).toBe('number');
      expect(days).toBe(5);
      expect(link).toBe('https://prms.test/result/result-detail/1001/general-information?phase=7');
    });

    it('writes None / No date and an empty days cell for missing values (falsifier 5)', () => {
      const sheet = toPendingSheet([req(1, null, null, null)], ctx, labels);
      const [, , by, to, date, days] = sheet.columns.map(c => sheet.rows[0][c.key]);
      expect(by).toBe('None');
      expect(to).toBe('None');
      expect(date).toBe('No date');
      expect(days).toBeNull();
    });

    it('treats an unreadable date as No date', () => {
      const sheet = toPendingSheet([req(1, 'SP01', 'SP02', 'garbage')], ctx, labels);
      const [, , , , date, days] = sheet.columns.map(c => sheet.rows[0][c.key]);
      expect(date).toBe('No date');
      expect(days).toBeNull();
    });
  });

  describe('contributionsExportFileName (CRX-S-4.1, CRX-S-4.2)', () => {
    const date = new Date(2026, 11, 10, 15, 30);
    it('has no suffix without a Program filter', () => {
      expect(contributionsExportFileName(2026, date, false)).toBe('PRMS_contribution_requests_2026_2026-12-10.xlsx');
    });
    it('ends in _filtered with a Program filter (falsifier 6)', () => {
      expect(contributionsExportFileName(2026, date, true)).toBe('PRMS_contribution_requests_2026_2026-12-10_filtered.xlsx');
    });
  });
});
