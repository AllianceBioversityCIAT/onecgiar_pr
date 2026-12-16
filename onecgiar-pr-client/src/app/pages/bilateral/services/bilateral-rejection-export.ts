// @akili-spec changes/itsm-1927-rejection-rationale-export (RRX-R-1, DD-4)
import { scienceProgramLabel } from '../../../shared/utils/science-program-label.util';

/** Export-only columns appended after the visible picker columns (CSV) — never picker columns. */
export const REJECTION_EXPORT_HEADERS = ['Rejection justification', 'Rejected by', 'Rejected on'] as const;

export interface RejectionExportFields {
  rejection_comment?: string | null;
  rejection_initiative_code?: string | null;
  rejection_initiative_name?: string | null;
  rejected_at?: string | null;
}

/**
 * `[comment, 'SP03 - Name', date]` for a row at status Rejected; all `''` otherwise, so an older
 * rejection never shows on a resubmitted/approved row (RRX-S-1.2). Null fields give `''`.
 */
export function rejectionExportCells(fields: RejectionExportFields, isRejected: boolean): [string, string, string] {
  if (!isRejected) return ['', '', ''];
  return [
    fields.rejection_comment ?? '',
    scienceProgramLabel(fields.rejection_initiative_code, fields.rejection_initiative_name),
    fields.rejected_at ?? '',
  ];
}
