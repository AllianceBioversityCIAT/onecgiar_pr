# Judgment Day — contribution-requests-export (design review)

| Field | Value |
|---|---|
| Target | `requirements.md` + `design.md` of this folder, repo at `b90b283c1` (spec files uncommitted) |
| Mode | `/akili-specify` Step 2.5 — Review Design |
| Judges | 2 blind read-only judges (A, B), model `sonnet` (author `opus`: author ≠ auditor) |
| Round | 1 |
| Date | 2026-12-10 |

## Premise Ledger attack

Both judges re-derived P-1..P-8 from source. **All reproduce.** Neither could refute P-9 (UNVERIFIED, Low; stays on the HITL pause). Count line "8 verified, 1 UNVERIFIED" matches 9 rows. Two rows are **incomplete**, which is not the same as wrong: P-7/P-8 (A-1/B-1) and P-4 (B-3).

## Merged findings

Severe confirmed by both: **0**. Severe suspect: **0**. Contradictions: **0**.

| ID | Sev | Judges | Finding | Proposed fix |
|---|---|---|---|---|
| J-1 | warning | A-1, B-1 | P-7's pattern misses the block **selector**. `portfolio-overview.component.spec.ts` (≈1176, 1285-1322) mounts the real block, several of its TestBed setups (≈459/468, 668, 772, 799) do not stub `ExportTablesService`, and `portfolio-selection-breakdown.integration.spec.ts:164` stubs only `exportExcel`. An eager `inject(ExportTablesService)` in the block would build `OutcomeIndicatorService → ApiService/TypeOneReportService` in those specs | Inject the service **lazily** inside the handler (`Injector`), so mounting the block never builds the chain; widen P-7 to the selector; name both page specs in T-2 Consumers |
| J-2 | warning | A-3, B-2 | Sheet names unspecified; the natural name contains `/` (forbidden in Excel; exceljs throws) and the new method does not say it sanitises | Fix names in the design: `By Program-Accelerator`, `Pending requests` (≤31, no `: \ / ? * [ ]`); the new method reuses the same sanitiser as `exportExcelMultipleSheets`; service spec asserts it; add a premise row |
| J-3 | warning | A-4, B-4 | Header layout cites `justify-between`, but the title row is `flex flex-wrap items-center gap-[8px]` (`block.html:11`) with h2 + chip | Button is the last child of that row with `ml-auto`; at 390 px it wraps to its own line |
| J-4 | warning | B-5 (A-6 as suggestion) | No re-entry guard in the handler; the Brain mock swallows `[disabled]` | Handler returns early when not exportable or `exporting()`, as `results-detail.component.ts:139`; one test |
| J-5 | warning | A-2 | Sheet 1 "P/A name" has no explicit source; screen shows `shortName` only when ≠ code | Name = `shortName`, always written (even when equal to code) |
| J-6 | warning | A-5 | Program filter can leave 0 table rows while `isEmpty()` is false | Allowed: sheet 1 header-only, sheet 2 per its own filter; new scenario CRX-S-4.4 |
| J-7 | warning | B-3 | P-4's `grep -v export-tables.service` also hides `export-tables.service.spec.ts`, which covers `exportExcelMultipleSheets` (≈1221-1305, 1626-1635) and `formatWorksheet` spies | Re-run without `-v`; list those blocks as pre-existing coverage that must stay green |
| J-8 | warning | B-6 | The template's header comment (`block.html:1-5`) also says the block is read-only with only expand/toggle/retry controls | Add it to the same-commit doc edits |
| J-9 | suggestion | B-7 | `exportExcel` does `console.error(error)`; NFR-2 forbids logging data | New method shows the alert and does **not** log the error object |
| J-10 | suggestion | A-8, B-8 | Disabling the focused button can drop keyboard focus | Keep parity with Results detail (`disabled`); record as accepted |
| J-11 | suggestion | A-7 | Days waiting is measured at load time; file-name date local vs request date UTC | One-line note in requirements |
| J-12 | suggestion | B-9 | ~110 prod LOC is tight | Budget already has a 400 LOC tripwire; no change |

## Round 1 outcome

No severe finding confirmed. The owner chose **Fix and Re-judge**. J-1..J-9 and J-11 were applied, J-10 was recorded as an accepted risk (CRX-S-1.3), and J-12 was left as is.

## Scoped re-judgment (fix delta only)

Both judges confirmed that every applied fix resolves its J-n. New findings from the delta:

| ID | Sev | Judges | Finding | Resolution |
|---|---|---|---|---|
| JR-1 | warning | JR-A-1, JR-B-2 | P-10 could be settled at source. Its "over 31 chars is refused" half is false: exceljs throws on `* ? : \ / [ ]`, an empty name, "History", a `'` edge and a duplicate, but only warns and truncates on length | Verified by the architect (`exceljs/lib/doc/worksheet.js:145-171`); P-10 verified; CRX-DD-8 corrected; count line now "9 verified, 1 UNVERIFIED" |
| JR-2 | warning | JR-A-2, JR-B-3 | A "real exceljs" test cannot live in `export-tables.service.spec.ts`, because it mocks exceljs module-wide (`:12`) | New file `export-tables.service.sheets.spec.ts` in §4; requirements §8 rows reworded |
| JR-3 | warning | JR-A-3, JR-B-1 | §9 extracted the sanitiser out of `exportExcelMultipleSheets` while claiming existing methods are untouched | Sanitiser **copied** into the new method; old method byte-for-byte unchanged; P-4/P-8 reworded |
| JR-4 | suggestion | JR-A-4 | P-7 cited the judges for the integration spec | Re-cited at source `:14, :158, :172, :164` (verified by the architect) |
| JR-5 | suggestion | JR-A-5 | S-4.4 placed before S-4.3; zero-rows fixture missing from the gate | Reordered; fixture added to requirements §8 |
| JR-6 | suggestion | JR-B-4 | §5 still said `name` | Renamed to `shortName` |

Severe in re-judgment: **0**. The JR-1..JR-6 resolutions were applied after the re-judgment and were not re-judged again. All of them are documentation or citation corrections with no severe finding behind them.

JUDGMENT: APPROVED ✅ (round 1 + scoped re-judgment: 0 severe; JR-1..JR-6 applied, fixed, not re-judged)
