# Validation Report — Pending Review label in the Portfolio results export (ITSM-1987)

## 1. Document Control

| Field | Value |
|---|---|
| Spec Path | `bugfix/itsm-1987-export-status-label` |
| Validated | 2026-12-16 |
| Code validated | `1fcbe0bc1` (branch). The same code is merged in `staging` `434909ca8` and `performance-refactor` `cc52fb5ef` |
| Auditor | Claude Code `opus` (T3). The Implementer ran on the T2 wrapper, so author ≠ auditor holds |
| Inputs | `proposal.md`, `requirements.md`, `design.md`, `judgment.md`, `tasks.md`, `execution.md`. There is no `test-report.md`: this Lite bug spec has no `/akili-test` phase |

## 2. Summary

**Verdict: PASS with 2 WARN. Ready to archive once both WARNs are closed or accepted.**

| Result | Count |
|---|---|
| PASS | Every requirement (EXL-R-1..3, EXL-NFR-2) and both tasks |
| WARN | 2: the TEST `.xlsx` check (HITL) is still pending; the EXL-NFR-1 "PR note" belongs to the release PR, which does not exist yet |
| FAIL / BLOCKED | 0 |

What shipped: a Pending Review (5) row now reads `Pending review` (`resultStatusLabel(5)`) in the Results detail table and in the Excel `Status` cell. Buckets, filters and charts are unchanged.

## 3. Task Completion

| Task | Status | Evidence in `execution.md` | Result |
|---|---|---|---|
| T-1 Regression test + label rule | `[x]` | Red quoted (4 failed, `Expected "Pending review" / Received "Submitted"`); F-2 and F-3 executed red and reverted; 2 attempts, the 2nd a Reviewer PASS; Leader re-run VERIFIED | PASS |
| T-2 Module guide line | `[x]` | Reviewer PASS (the `skip-eligible` claim was not earned, so a Reviewer ran); Leader re-run VERIFIED | PASS |

## 4. File Existence

| `design.md` §4 file | Expected | In the diff `13ae4b476..1fcbe0bc1` | Result |
|---|---|---|---|
| `…/results-detail/results-detail.rows.ts` | modified | +5/−1 | PASS |
| `…/results-detail/results-detail.rows.spec.ts` | modified | +29 | PASS |
| `…/portfolio-overview/CLAUDE.md` | modified | +2/−1 (bullet + stamp) | PASS |
| `portfolio-status-slot.ts`, `portfolio-overview.copy.ts`, templates | must not change | absent from the diff | PASS |

No other code file changed. The remaining files in the diff are spec documents.

## 5. Build Integrity

| Check | Result | Source |
|---|---|---|
| `npx tsc -p tsconfig.app.json --noEmit` | 0 errors | Leader re-run on the same tree (2026-12-16). Not re-run here: the tree is identical |
| Jest `portfolio-overview/` (28 suites) | 828/828 passed | Re-run after the merge, on `performance-refactor` |
| `ng lint --quiet` on the 2 touched files | "All files pass linting." | Re-run during this validation |
| `prettier --check` on the 2 touched files | Reports issues, but **all predate this change**. Base `13ae4b476` fails on the same hunks, and no new line appears in the Prettier diff | Re-run during this validation |
| CI / SonarCloud | Not observed here | — |

## 6. Requirement Coverage

| Clause | Task | Code | Test evidence | Result |
|---|---|---|---|---|
| EXL-S-1.1 THEN label / AND Excel cell / BUT not `Submitted` | T-1 | `rows.ts` `status:` line | Row 1 asserts both `detail.status` and `toExportRows(...).Status` | PASS |
| EXL-S-1.2 name only, any case or spacing | T-1 | `isPendingReview` uses `text()` (trim) and `toLowerCase` | Row 3 (`'  pending REVIEW '`, no id) | PASS |
| EXL-S-1.3 string `'5'`; `'3'` + name | T-1 | `Number(status_id) === 5` or a name match | Rows 2 and 4 | PASS |
| EXL-S-1.3 BUT `5` + `Approved` → `Approved` | T-1 | `slot === 'submitted'` guard | Row 5; F-2 proved the guard is load-bearing | PASS |
| EXL-S-1.3 AND IT MUST not throw / not print `undefined` | T-1 | `text()` returns `''` for non-strings; `Number(undefined)` is `NaN` | Row 12 → `Editing` | PASS |
| EXL-S-2.1 labels 1/2/3/4/6/7 | T-1 | unchanged path | Rows 6–11 | PASS |
| EXL-S-2.1 AND IT MUST rejection columns only for 7 | T-1 (existing) | `slot === 'rejected'` unchanged (EXL-DD-4) | The existing PRE-R-7 block is green | PASS |
| EXL-S-3.1 bucket stays `submitted` | T-1 | `resolveStatusSlot` untouched | Bucket assertion; the filter and status-slot specs are green | PASS |
| EXL-S-3.1 BUT no new bucket / option / URL / segment | T-1 | slot, copy and filter files not in the diff | Diff scope (§4) | PASS |
| EXL-NFR-1 client-only | T-1 | No server file in the diff | §4 | PASS |
| EXL-NFR-1 PR states "no `/api/bilateral/*` payload change" | release | The fix commit message says it. No PR exists yet: the branch went to `staging` by direct merge | — | **WARN** (carry to the `staging → master` release PR) |
| EXL-NFR-2 canonical label, no literal | T-1 | `resultStatusLabel(5)` | F-3 proved a literal fails | PASS |
| Defect class "real Excel content" | HITL | — | No automated check, by design | **WARN** (pending TEST check) |

AI Agent: `no`, so there is no eval gate.

## 7. Linting & Code Quality

No spec violation found. Advisory notes (4R):

| Lens | Note |
|---|---|
| Readability | `isPendingReview` sits beside the other row helpers and carries a one-line ITSM-1987 comment. Clear |
| Reliability | The name test duplicates the rule in `portfolio-status-slot.ts:14`. If that rule changes, both places must move together. Accepted in EXL-DD-3, which keeps the rule private and leaves the slot untouched |
| Resilience | Missing or loose fields are covered (rows 2, 3, 12) |
| Risk | Status sort order shifts: `Pending review` now sorts between `Editing` and `Quality Assessed`. This was accepted in the proposal (R-2, design §8) |

`execution.md` carries no open `ADVISORY` findings.

## 8. Design Conformance

| Item | Result |
|---|---|
| EXL-DD-1 precedence (bucket first, then id or name) | PASS: the code matches |
| EXL-DD-2 `resultStatusLabel(5)` | PASS |
| EXL-DD-3 rule private to `rows.ts`; slot table not edited | PASS |
| EXL-DD-4 rejection columns keyed on the bucket | PASS |
| Budget (2 tasks, ~60 LOC, 1 round per task) | Tasks 2/2; LOC about 36; review rounds 3/2. The overrun was approved at the T-1 gate |
| Proposal intent, non-goals, success criteria | PASS. Visual Reference: None |
| Cross-document figures and text | Proposal §13 writes **Pending Review**, while requirements and code use `Pending review`. This is resolved in EXL-NFR-2 (canonical casing, same words), so no action is needed |

## 9. Test Evidence Summary

| Evidence | Value |
|---|---|
| Red before the fix (real spec) | `Tests: 4 failed, 36 passed, 40 total`, failing on the label assertion |
| Falsifiers | F-1 red; F-2 red on row 5; F-3 red on rows 1–4. All reverted |
| Green | 828/828 in `portfolio-overview/` on the branch and after the merge into `performance-refactor` |
| Excel file | Not verified automatically. TEST HITL is pending |

## 10. Agent Guide / Constitution Impact

There is no `## Constitution Impact` block, because no module was created or reshaped. The folder guide `portfolio-overview/CLAUDE.md` was updated in the same commit (T-2). The `Verified` stamp is current. PASS.

## 11. Remediation

| # | Severity | Action | Owner |
|---|---|---|---|
| 1 | ~~WARN~~ CLOSED 2026-12-16 (TEST PASS, see execution.md HITL; OQ-3 still open) | After `staging` deploys to TEST: export the P25 portfolio results and confirm the `Status` cell of a status-5 Q2 code reads `Pending review`. With the same code, read `submission_status` in the TEST full metadata export (P-10 / OQ-3). Record both in `execution.md` | Santiago |
| 2 | WARN | In the next `staging → master` release PR, add "ITSM-1987: client-only, no `/api/bilateral/*` payload change" | Santiago / release author |

## 12. Archive Readiness Recommendation

**Ready to archive after remediation #1** (the TEST export check), or as soon as Santiago accepts it as a post-archive item. #2 is part of the release and does not block archiving.

```text
/akili-archive bugfix/itsm-1987-export-status-label
```
