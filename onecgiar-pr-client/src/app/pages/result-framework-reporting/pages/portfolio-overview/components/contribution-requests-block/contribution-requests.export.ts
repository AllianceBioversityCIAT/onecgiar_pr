// @akili-spec changes/itsm-2153-portfolio-overview-adjustments/contribution-requests-export
// Pure sheet builders for the contribution-requests export (CRX-DD-1). No Angular. The caller passes the already
// filtered and sorted lists the screen shows, plus the copy strings, so the file cannot drift from the screen.
import type { ExcelSheetSpec } from '../../../../../../shared/services/export-tables.service';
import { ContributionRequestsByProgram, PendingContributionRequest } from '../../../../../../shared/interfaces/portfolio-contribution-requests.interface';
import { resultUrl } from '../results-detail/results-detail.rows';
import { daysWaiting, formatRequestedDate } from './contribution-requests.format';

/** Copy the builders need (the block passes `PORTFOLIO_OVERVIEW_COPY.contributions`); keys of `headers` are the column keys. */
export interface ContributionsExportLabels {
  sheetPrograms: string;
  sheetPending: string;
  noCode: string;
  noDate: string;
  headers: Record<string, string>;
}

const col = (labels: ContributionsExportLabels, key: string, width: number) => ({ header: labels.headers[key], key, width });

/** CRX-R-2: one row per P/A row in the given order; the six counts stay numbers; no totals row (CRX-DD-4). */
export function toProgramSheet(rows: readonly ContributionRequestsByProgram[], labels: ContributionsExportLabels): ExcelSheetSpec {
  return {
    name: labels.sheetPrograms,
    columns: [
      col(labels, 'code', 12),
      col(labels, 'shortName', 36),
      col(labels, 'receivedPending', 18),
      col(labels, 'receivedAccepted', 18),
      col(labels, 'receivedDeclined', 18),
      col(labels, 'sentPending', 14),
      col(labels, 'sentAccepted', 14),
      col(labels, 'sentDeclined', 14)
    ],
    rows: rows.map(r => ({
      code: r.code,
      shortName: r.shortName,
      receivedPending: r.received.pending,
      receivedAccepted: r.received.accepted,
      receivedDeclined: r.received.declined,
      sentPending: r.sent.pending,
      sentAccepted: r.sent.accepted,
      sentDeclined: r.sent.declined
    }))
  };
}

/** CRX-R-3: one row per pending request, keeping the order given (the caller sorted it). Days are measured against `loadedAt`. */
export function toPendingSheet(
  pending: readonly PendingContributionRequest[],
  ctx: { versionId: number | string | null | undefined; origin: string; loadedAt: Date },
  labels: ContributionsExportLabels
): ExcelSheetSpec {
  return {
    name: labels.sheetPending,
    columns: [
      col(labels, 'resultCode', 14),
      col(labels, 'title', 60),
      col(labels, 'requestedBy', 16),
      col(labels, 'requestedTo', 16),
      col(labels, 'requestedDate', 16),
      col(labels, 'daysWaiting', 14),
      col(labels, 'link', 60)
    ],
    linkKeys: ['link'],
    rows: pending.map(item => ({
      resultCode: item.resultCode,
      title: item.title,
      requestedBy: item.requesterCode ?? labels.noCode,
      requestedTo: item.approvingCode ?? labels.noCode,
      requestedDate: formatRequestedDate(item.requestedDate) ?? labels.noDate,
      daysWaiting: daysWaiting(item.requestedDate, ctx.loadedAt),
      link: resultUrl(item.resultCode, ctx.versionId, ctx.origin)
    }))
  };
}

const pad = (n: number): string => String(n).padStart(2, '0');

/** CRX-DD-5: `PRMS_contribution_requests_<phaseYear>_<YYYY-MM-DD>[_filtered].xlsx`, local date. */
export function contributionsExportFileName(phaseYear: number | string, date: Date, filtered: boolean): string {
  const day = `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
  return `PRMS_contribution_requests_${phaseYear}_${day}${filtered ? '_filtered' : ''}.xlsx`;
}
