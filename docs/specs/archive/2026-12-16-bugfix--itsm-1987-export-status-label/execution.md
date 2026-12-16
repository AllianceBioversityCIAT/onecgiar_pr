# Execution — Pending Review label in the Portfolio results export (ITSM-1987)

## Document Control

| Field | Value |
|---|---|
| Spec Path | `bugfix/itsm-1987-export-status-label` |
| Branch | `bugfix/itsm-1987-export-status-label` (base `13ae4b476`) |
| Approval Mode | `gated` |
| Leader | Claude Code, `opus` (T1) |
| Implementer / Reviewer wrappers | `.claude/agents/akili-implementer.md` (T2) / `akili-reviewer.md` (T3) |
| Persona drift | `akili doctor --agents`: no blocking drift (tester `context-alignment` custom-edited) |
| Started | 2026-12-16 |

## Task Execution History

### T-1 · Regression test + label rule — PASS (2026-12-16)

- **Attempts:** 2
- **Requirements covered:** EXL-R-1, EXL-R-2, EXL-R-3, EXL-NFR-1, EXL-NFR-2 (scenarios EXL-S-1.1, S-1.2, S-1.3, S-2.1, S-3.1)
- **Skills:** `angular-developer`, `tdd` (per tasks.md; no deviation). Effort: medium (attempt 1), high (attempt 2, bump after FAIL).

#### Attempt 1

- **Files changed:** `onecgiar-pr-client/src/app/pages/result-framework-reporting/pages/portfolio-overview/components/results-detail/results-detail.rows.spec.ts` (new `describe('ITSM-1987 row status label (EXL)')`, 12-row `it.each` through `toDetailRows` + `toExportRows`, bucket assertion, `resolveStatusSlot` import); `…/results-detail.rows.ts` (import `resultStatusLabel`, private `isPendingReview`, `status` rule).
- **Red run (real spec, before fix):** rows 1–4 failed on the label assertion:
  ```
  × 1 id 5 Pending Review -> label in the screen rows and the Excel Status column
  × 2 id "5" Pending Review -> ...
  × 3 no id, padded name -> ...
  × 4 id "3" Pending Review -> ...
  Expected: "Pending review"
  Received: "Submitted"   (x4)
  Tests:       4 failed, 36 passed, 40 total
  ```
- **Falsifiers (post-fix code, each reverted):** F-1 = red run above. F-2 (guard dropped): `× 5 id 5 Approved`, `Expected: "Approved"` / `Received: "Pending review"`, 1 failed / 39 passed. F-3 (literal `'Pending Review'`): rows 1–4 `Expected: "Pending review"` / `Received: "Pending Review"`, 4 failed / 36 passed.
- **Implementer verification:** jest portfolio-overview `Test Suites: 28 passed, 28 total` / `Tests: 828 passed, 828 total`; `npx tsc -p tsconfig.app.json --noEmit` 0 errors; `ng lint --quiet --lint-file-patterns` (2 files) "All files pass linting."; diff stat 2 files.
- **Evidence re-run (Leader inline, non-author):** VERIFIED — jest portfolio-overview 28/28 suites, 828/828 tests; tsc exit 0; no `.only`/`.skip`/`xit`/`xdescribe` under `portfolio-overview/`.
- **Reviewer verdict:** FAIL (verbatim):
  1. **Discovered Issue:** The diff alters a line outside the task. `RD/results-detail.rows.ts:64` changed from `const collator = new Intl.Collator(...)` to `const collator =new Intl.Collator(...)`: the space after `=` was dropped while inserting the `isPendingReview` helper above it. The code still runs the same way, but the line is now malformed, has nothing to do with ITSM-1987, and will be flagged by prettier (the client ships `eslint-plugin-prettier`/`prettier`) or by Sonar later.
     - **Violated Rule:** `docs/specs/bugfix/itsm-1987-export-status-label/tasks.md` §T-1 "Done when: The diff matches the scope" together with Scope step 2, which limits changes to `status` in `toDetailRows`, the label predicate and the import. Also reviewer checklist "Stability & Integrity" (unrelated code preserved).
     - **Remediation Suggestion:** Put the space back so the line reads `const collator = new Intl.Collator(undefined, { numeric: true, sensitivity: 'base' });`, the same as at base `13ae4b476`. Then confirm `git diff` shows only the added comment, the `isPendingReview` line, the import and the `status:` line in `rows.ts`. No new test run is needed beyond the touched spec, because the change is whitespace only.
- **runtime events:** none

#### Attempt 2 (rework, effort high)

- **Files changed:** `…/results-detail.rows.ts` (collator line restored to base; no other edit).
- **Implementer verification:** `git diff` of rows.ts shows only the import, the comment + `isPendingReview` line and the `status:` line; jest `results-detail/` 2 suites / 58 tests passed; lint "All files pass linting."
- **Evidence re-run (Leader inline, non-author):** VERIFIED — jest portfolio-overview 28/28 suites, 828/828 tests; diff stat rows.spec.ts +29, rows.ts +5/−1; collator line absent from the diff.
- **Reviewer verdict:** PASS — "Attempt 2 fixes the one issue from attempt 1, and T-1 now meets the spec." Label rule matches step 2, `resultStatusLabel(5)` = `'Pending review'` (EXL-NFR-2), table covers EXL-S-1.1..S-2.1 on screen row and Excel cell, bucket assertion covers EXL-S-3.1, slot/filter/copy/template files untouched (EXL-R-3, EXL-NFR-1).
- **ADVISORY:** none returned.
- **runtime events:** none

- **spawns:** implementer 14 calls, 132095 tokens, ended complete; reviewer 6 calls, 37512 tokens, ended fail; implementer 6 calls, 107115 tokens, ended complete; reviewer (resumed) not reported by host, ended complete
- **Decisions made:** Commit deferred: T-2 must ship in the same commit as T-1 (tasks.md T-2 "Done when"). No execute-time spec edits.
- **Issues encountered:** the attempt-1 whitespace slip came from inserting the helper above an existing line. Git warns that LF will become CRLF in `rows.spec.ts` (Windows autocrlf, harmless).
- **Budget (design.md §10):** tasks 1/2 · LOC +34/−1 (≈ 6 prod + 29 test, under ~60) · review rounds **2** against **1 per task**. Over budget by one round; cause: attempt-1 whitespace FAIL. Escalated at the T-1 gate; Santiago approved continuing to T-2 ("SI", 2026-12-16).
- **Final verification:** jest portfolio-overview 828/828 passed; tsc 0 errors; lint pass on the touched files; diff = 2 scoped files.

### T-2 · Module guide line — PASS (2026-12-16)

- **Attempts:** 1
- **Requirements covered:** EXL-R-1, EXL-R-3 (documentation of the rule); design §4, EXL-DD-3, P-12
- **Skills:** `angular-developer` (per tasks.md). Effort: low.
- **Review intensity:** the task's `Review` field says `skip-eligible`, but the claim was **not earned**: condition 1 fails because no falsifier was executed red (Red run is n/a for a docs task). So a conformance Reviewer ran. This was reported at the T-2 gate.

#### Attempt 1

- **Files changed:** `onecgiar-pr-client/src/app/pages/result-framework-reporting/pages/portfolio-overview/CLAUDE.md`. The `**Verified:**` stamp gained `2026-12-16 · bugfix/itsm-1987-export-status-label EXL-T-2 (row/Excel Status shows Pending review via resultStatusLabel)`, and one bullet was added at line 46 under "Results detail + export".
- **Implementer verification:** `git diff --stat` on the target shows 1 file changed, 2 insertions(+), 1 deletion(-). `grep -n "Pending review"` hits line 3 and line 46.
- **Not Done / Assumptions (verbatim, assumptions only, no owed item, so no continuation):**
  - I did not read `results-detail.rows.ts`. I took the `isPendingReview` and `resultStatusLabel(5)` names from your brief.
  - I did not run `git diff -- <target>` in full, because line 3 is very long and would pass the output cap. The `--stat` plus the `grep` hits cover the same check.
  - The stamp is a short parenthetical, not just the `2026-12-16 · branch EXL-T-2` pair. I kept the existing `+`-joined format and added a few words of context.
- **Evidence re-run (Leader inline, non-author):** VERIFIED. The word-diff shows only the stamp prefix and the new bullet. The grep hits lines 3 and 46. The bullet names `resultStatusLabel`, not a literal.
- **Reviewer verdict:** PASS. The reviewer read `results-detail.rows.ts` itself and found the bullet matches the T-1 code. The placement is under Results detail + export, before Gotchas. The "do not align" warning matches P-12. The stamp follows the file's `date · spec TASK (context)` + format. The older stamp entries are unchanged. The implementer's assumptions are resolved by that read.
- **ADVISORY:** none returned.
- **runtime events:** none

- **spawns:** implementer 7 calls, 103644 tokens, ended partial (assumptions only); reviewer (resumed) not reported by host, ended complete
- **Decisions made:** T-1 and T-2 are committed together, as T-2 "Done when" requires.
- **Budget (design.md §10):** tasks 2/2 · LOC +36/−2 in total (≈ 6 prod + 29 test + 1 doc, under ~60) · review rounds **3** against **2** (1 per task). The one extra round is the T-1 rework, which Santiago approved at the T-1 gate.
- **Final verification:** T-2 checks green. The T-1 suite is unchanged, at 828/828.

## Summary

Both tasks PASS. Pending Review (status 5) results now read `Pending review` in the Portfolio results detail table and in the `Status` column of `PRMS_portfolio_results_….xlsx`, using the canonical `resultStatusLabel(5)`. Buckets, filters, charts and the `Submitted / Pending review` filter label are unchanged. The change is client-only, with no `/api/bilateral/*` payload change (EXL-NFR-1). The module guide records the rule.

**Open HITL (from tasks.md, not a task):**
- On TEST, export the P25 portfolio results and check that the `Status` cell of a status-5 Q2 code reads `Pending review`.
- On TEST, read `submission_status` in the full metadata export for the same code (P-10 / OQ-3).

## HITL — TEST export check (2026-12-16)

| Check | Result |
|---|---|
| Environment | **TEST** (`prtest.ciat.cgiar.org`), after `staging` `3d3c1ee59` deployed (staging CI green) |
| Screen: Portfolio overview → Results detail | Status-5 rows read `Pending review` (e.g. 10315, 10314, 10313, P25 W3/Bilateral) |
| Excel: `PRMS_portfolio_results_Reporting_2026_-_P25_2026-12-16.xlsx`, `Status` column | `Pending review` 223 · `Submitted` 145 · `Editing` 777 · `Quality Assessed` 78 · `Approved` 44 · `Rejected` 14 · `Discontinued` 3 (total 1284). 223 + 145 = 368, which matches the `Submitted` bucket card, so EXL-R-3 holds. Code 10315 reads `Pending review` |
| Verdict | **PASS**. Validation WARN #1 (real `.xlsx` content) is closed |
| OQ-3 `submission_status` in the full metadata export | Not run. That export is an async job that emails a download link; left to Santiago. It is outside this spec's scope (P-10) |
