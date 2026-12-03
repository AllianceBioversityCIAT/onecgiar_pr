/**
 * QA review lock (client side of the server's `isResultUnderQaReview`).
 *
 * While QA holds a result (`inQA`, from `result.in_qa`) in an open phase (`is_phase_open`), no
 * section may be saved by a regular user. The server answers 409 to General information in that
 * state; this keeps the form read-only so the user never gets that far.
 *
 * A global admin is the exception (PAU-R-4 / DD-7): the server lets the admin unsubmit a result In
 * QA and edit it, so callers pass `rolesSE.isAdmin` and the lock gives way. The flag is optional on
 * purpose: a caller that forgets it keeps the locked answer (fails closed). The flag is UI only, the
 * server decides what is actually allowed.
 *
 * Same predicate as the server on purpose, without the `in_qa` global variable: the server does not
 * read it either, and a front that allowed what the back refuses would only produce save errors.
 */
export const QA_REVIEW_LOCK_REASON = 'This result is under QA review, so it can only be viewed until QA releases it.';

export function isResultLockedByQaReview(result: { inQA?: unknown; is_phase_open?: unknown } | null | undefined, isAdmin?: boolean): boolean {
  if (!result) return false;
  if (isAdmin === true) return false;
  return Number(result.inQA) === 1 && Number(result.is_phase_open) === 1;
}
