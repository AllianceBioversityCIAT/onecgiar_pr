import { BadRequestException } from '@nestjs/common';

/** Upper bound of the `resultIds` filter (PFE-R-4 / PFE-S-4.2). */
export const BASIC_REPORT_MAX_RESULT_IDS = 5000;

/**
 * Validates the optional `resultIds` filter of the basic report / full-metadata export.
 * There is no global ValidationPipe on these routes (P-13), so the check lives here and is
 * shared by the normalizer and by `enqueueExport` (same rule, 400 before queueing).
 *
 * - absent (undefined / null) or empty -> `undefined` (no restriction, same as today)
 * - not an array, any entry that is not a positive integer, or more than 5,000 entries
 *   -> BadRequestException
 *
 * @akili-spec changes/complete-metadata-export/program-full-export (PFE-R-4 / PFE-S-4.2)
 */
export function validateBasicReportResultIds(
  resultIds: unknown,
): number[] | undefined {
  if (resultIds == null) return undefined;
  if (!Array.isArray(resultIds)) {
    throw new BadRequestException('resultIds must be an array of integers.');
  }
  if (resultIds.length === 0) return undefined;
  if (resultIds.length > BASIC_REPORT_MAX_RESULT_IDS) {
    throw new BadRequestException(
      `resultIds accepts at most ${BASIC_REPORT_MAX_RESULT_IDS} entries.`,
    );
  }
  if (!resultIds.every((id) => Number.isSafeInteger(id) && id > 0)) {
    throw new BadRequestException(
      'resultIds must contain only positive integers.',
    );
  }
  return resultIds as number[];
}
