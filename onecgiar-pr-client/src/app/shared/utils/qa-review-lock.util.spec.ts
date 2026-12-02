import { isResultLockedByQaReview } from './qa-review-lock.util';

describe('isResultLockedByQaReview', () => {
  it.each([
    [{ inQA: 1, is_phase_open: 1 }, true],
    [{ inQA: '1', is_phase_open: '1' }, true],
    [{ inQA: true, is_phase_open: 1 }, true],
    [{ inQA: 0, is_phase_open: 1 }, false],
    [{ inQA: null, is_phase_open: 1 }, false],
    [{ inQA: 1, is_phase_open: 0 }, false],
    [null, false],
    [undefined, false]
  ])('%j -> %s', (row, expected) => {
    expect(isResultLockedByQaReview(row as any)).toBe(expected);
  });
});

/**
 * PAU-R-4 / DD-7: a global admin is never locked by QA review (the server lets the admin unsubmit
 * and edit). The flag is optional so a caller that forgets it keeps today's answer: locked.
 */
describe('isResultLockedByQaReview — admin flag (DD-7)', () => {
  const inQa = { inQA: 1, is_phase_open: 1 };

  it('is not locked for an admin on a result In QA', () => {
    expect(isResultLockedByQaReview(inQa, true)).toBe(false);
  });

  it('stays locked for a non-admin on a result In QA', () => {
    expect(isResultLockedByQaReview(inQa, false)).toBe(true);
  });

  it('stays locked when the admin flag is missing (fails closed)', () => {
    expect(isResultLockedByQaReview(inQa)).toBe(true);
    expect(isResultLockedByQaReview(inQa, undefined)).toBe(true);
  });

  it('is not locked for an admin on a result QA does not hold', () => {
    expect(isResultLockedByQaReview({ inQA: 0, is_phase_open: 1 }, true)).toBe(false);
  });
});
