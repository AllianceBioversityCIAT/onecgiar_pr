# Archive Summary — Contribution requests export (ITSM-2153, child 1)

## 1. Document Control

| Field | Value |
|---|---|
| Original spec path | `changes/itsm-2153-portfolio-overview-adjustments/contribution-requests-export` |
| Archive path | `archive/2026-12-11-changes--itsm-2153-portfolio-overview-adjustments--contribution-requests-export` |
| Archive date | 2026-12-11 |
| Branch | `feature/itsm-2153-contribution-requests-export` (a spec branch: shared-file edits are recorded as pending items) |
| Parent | `changes/itsm-2153-portfolio-overview-adjustments/family.md`, row 1 → `done` |

## 2. Final Status

**Delivered and validated: PASS WITH WARNINGS.** The code is on `qa-development-2026-ss` and `performance-refactor`, and was verified on prtest. It is not yet on `staging`/`master`.

## 3. Requirements Delivered

| Requirement | Delivered |
|---|---|
| CRX-R-1 | "Export to Excel" button on the Contribution requests block: outline style, busy state, no button while loading, on error or when empty |
| CRX-R-2 | Sheet 1: requests by Program/Accelerator. Numbers as numbers, zero rows kept, no totals row |
| CRX-R-3 | Sheet 2: pending requests, with the result code as a hyperlink and "None" / "No date" fallbacks |
| CRX-R-4 | The Program filter is honoured (`_filtered` in the name), ignored filters do not change the file, and there is no refetch |
| NFR-1..5 | Copy file, no logging, 0.76 s on prtest, other callers unchanged, coverage kept |

## 4. Files Changed

| Commit | Content |
|---|---|
| `97d809ca4` | Spec |
| `2c539c4bb` (CRX-T-1) | `contribution-requests.export.ts` + spec (new); `export-tables.service.ts` `exportExcelSheets` (+48, additive) + specs, including the real-exceljs `export-tables.service.sheets.spec.ts` |
| `28a7308ff` (CRX-T-2) | `contribution-requests-block.component.{ts,html,spec.ts}`, `portfolio-overview.copy.ts`, folder `CLAUDE.md` |
| Cherry-picks | `qa-development-2026-ss` 9df401ffd · `performance-refactor` 90dababae |

## 5. Test Evidence

- Jest at HEAD: 5 suites, 118 tests, all green.
- CI run 48789958892 on `performance-refactor` is green.
- HITL on prtest (2026-12-10): 2 sheets with 13 and 755 rows, links correct, 0.76 s, keyboard OK.
- No `test-report.md`; its absence is accepted because the Reviewer, the re-run and the HITL evidence cover every scenario.

## 6. Validation Summary

`validation-report.md`: 0 FAIL, 3 WARN, archive-ready.

## 7. Accepted Warnings and Follow-ups

| # | Item | Owner and next step |
|---|---|---|
| W-1 | 390 px layout not checked | Phone-width pass later |
| W-2 | Two test-quality advisories: the `variant=outline` assert, and the DD-7 test that passes either way | Optional test tweak |
| W-3 | Release steps: staging → master PR (say `/api/bilateral/*` is unchanged), PROD deploy, resolve ITSM-2153 | Santiago, 2026-12-12 (the reply promised the release "tomorrow") |

## 8. Historical Notes

- The owner decided P2–P4 defaults on 2026-12-10, see `family.md` §4. This child was independent of them.
- The budget tripwire fired after T-1 (448 LOC against ~400). The owner raised it to ~700.
- Incident: the Chrome HITL clicks downloaded 4 real files to the owner's machine. See the kaizen entry.

## 9. Diagrams

None (the spec has no `diagrams/` folder or slot).
