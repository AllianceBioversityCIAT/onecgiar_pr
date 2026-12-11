# Validation Report — Contribution requests export (ITSM-2153, child 1)

## 1. Document Control

| Field | Value |
|---|---|
| Spec path | `changes/itsm-2153-portfolio-overview-adjustments/contribution-requests-export` |
| Validated | 2026-12-11, at HEAD `e561f09c7` (branch `feature/itsm-2153-contribution-requests-export`) |
| Validator | Claude Opus 5.5 (T3). The Implementer was `akili-implementer` (T2), so author ≠ auditor |
| Inputs | `requirements.md`, `design.md`, `tasks.md`, `execution.md`, `judgment.md`; no `test-report.md` (no `/akili-test` run) |
| AI Agent / Deliverable | no / software |

## 2. Summary

**Verdict: PASS WITH WARNINGS. Archive-ready.**

| Area | Result |
|---|---|
| Tasks | PASS: CRX-T-1 and CRX-T-2 are `[x]`, each with a Reviewer PASS and a non-author evidence re-run |
| Build integrity | PASS |
| Requirement coverage | PASS: every scenario and clause has an owning task and a gate; NFR-3 was measured on prtest |
| Design conformance | PASS |
| Open WARNs | 3 (390 px not checked, two test-quality advisories, rollout items pending) |

## 3. Task Completion

| Task | Status | Evidence |
|---|---|---|
| CRX-T-1 Sheet builders + `exportExcelSheets` | PASS `[x]` | `execution.md`: reds quoted, Reviewer PASS, re-run VERIFIED |
| CRX-T-2 Button, copy, docs | PASS `[x]` | Reviewer PASS. HITL on prtest recorded 2026-12-11: 2 sheets of 13 and 755 rows, links correct, 0.76 s, keyboard OK |

## 4. File Existence

All files named in the tasks exist and appear in the diff `2c539c4bb~1..28a7308ff`:
- `contribution-requests.export.ts` and its spec (new)
- `contribution-requests-block.component.{ts,html,spec.ts}`
- `export-tables.service.ts` (+48, additive only), its spec, and `export-tables.service.sheets.spec.ts` (new)
- `portfolio-overview.copy.ts`
- folder `CLAUDE.md`

No unexpected file was touched; no server or `/api/bilateral/*` file is in the diff.

## 5. Build Integrity

| Check | Result |
|---|---|
| Jest (validator run at HEAD): `--testPathPattern="contribution-requests\|export-tables"` | PASS: `Test Suites: 5 passed, 5 total` / `Tests: 118 passed, 118 total` |
| `ng lint --quiet` and `npm run build` | PASS. They ran on the same client tree in BOC-T-2 (the commits after it are docs only), and in CI run 48789958892 (frontend lint, typecheck and tests green on `performance-refactor` b016e9442, which carries these commits) |
| Environment boot smoke | Replaced by the deployed TEST check (prtest HITL) |

## 6. Requirement Coverage

| Requirement | Scenarios and clauses | Result | Evidence |
|---|---|---|---|
| CRX-R-1 Export button | S-1.1 (visible · BUT not brand · AND focus/keyboard), S-1.2 (no button when not ready · BUT no file), S-1.3 (busy · AND reset on failure · BUT no second file) | PASS | T-2 falsifiers 1–3; template `[disabled]`, `aria-busy`, copy labels (`html:22-33`); keyboard checked at HITL |
| CRX-R-2 Sheet 1 | S-2.1 (rows, order · AND numbers · BUT no totals row), S-2.2 (zero row · BUT no "Not provided") | PASS | T-1 falsifiers 1, 2, 3, 5, 7 |
| CRX-R-3 Sheet 2 | S-3.1 (· AND hyperlink same URL), S-3.2 (· BUT no "Not provided"/null), S-3.3 (header-only) | PASS | T-1 falsifiers 4, 5, 7 plus the link-cell assert; prtest file had working links |
| CRX-R-4 Filter and name | S-4.1, S-4.2 (· BUT no refetch), S-4.3, S-4.4 (· BUT not hidden) | PASS | T-1 falsifier 6; T-2 falsifiers 4, 5; the ignored-filter spec |
| NFR-1 copy | — | PASS | Template reads `copy.exportLabel` / `copy.exporting`; no English literals |
| NFR-2 no logging | — | PASS | `grep console.` on the block's non-spec files: 0 hits; T-1 falsifier 8 |
| NFR-3 speed | — | PASS | 0.76 s on prtest (755 rows on TEST; the PROD figure of ~1,070 was not measured) |
| NFR-4 other callers | — | PASS | Service diff is additive only; existing service spec cases unchanged |
| NFR-5 coverage | — | PASS | CI coverage gate green |

## 7. Linting & Code Quality

- Lint is clean (see §5).
- **Advisory (4R, carried from `execution.md`):**
  - **Test quality:** the coverage map asks S-1.1 for a `variant=outline` assert, but the test checks `ml-auto` and `focus-visible` only. The template itself is correct.
  - **Test quality:** the test "mounting the block never resolves the export service" passes with eager or lazy injection. DD-7 is proven by the F6 observation instead.
  - **Reliability:** `exportToExcel` has `finally` but no `catch`. This is safe because the service resolves on failure.
  - **Look:** `formatWorksheet` paints body text black, so link cells do not look like links. This matches the other exports.
  - **Edge case:** two sheet names that sanitise to the same string would make exceljs throw. Today's names are fixed.

## 8. Design Conformance

- The implementation follows design DD-1..DD-7: pure builders, a single `exportExcelSheets` addition, lazy `Injector`, an outline button and screen-equal rows.
- No unexplained drift. Both tasks passed review on attempt 1; the budget tripwire (448 LOC against ~400 after T-1) was raised to ~700 by the owner and is recorded in `execution.md`.
- Judgment Day: APPROVED.
- **Cross-document figures:** requirements NFR-3 says "1,070 pending rows (PROD-size)"; the HITL measured 755 on TEST. These are consistent: one is the PROD target, the other a TEST measurement, and both are labelled. No contradicting figures across the documents.
- **Proposal alignment:** P1 asked for "easily exportable" data; both visible tables export. In scope.

## 9. Test Evidence Summary

| Kind | Evidence |
|---|---|
| Unit / component | 118 tests green at HEAD (5 suites) |
| Real-library check | `export-tables.service.sheets.spec.ts` reads back a real exceljs workbook (sheets, numbers, hyperlinks) |
| Manual (HITL) | prtest 2026-12-10: real file, 2 sheets, links, 0.76 s, keyboard |
| Not run | 390 px layout, and a PROD-size timing of ~1,070 rows |

## 10. Agent Guide / Constitution Impact

- The folder `portfolio-overview/CLAUDE.md` was updated in CRX-T-2 and re-stamped by later children, so it is not stale.
- No `## Constitution Impact` note; no module boundary moved.

## 11. Remediation

| # | Level | Item | Action |
|---|---|---|---|
| W-1 | WARN | 390 px layout not checked (the window would not resize) | Accept; check on the next phone-width pass, or fold it into the PROD check |
| W-2 | WARN | Two test-quality advisories (§7) | Accept as kaizen; optional follow-up test tweak |
| W-3 | WARN | Rollout items in `tasks.md` §6 still open: staging → master PR (with the `/api/bilateral/*` unchanged note), CI on master, and the ticket follow-up after PROD | Release steps, not code. The ticket reply was posted 2026-12-11 with "release tomorrow" |

No FAIL.

## 12. Archive Readiness Recommendation

**Ready to archive.** All tasks are `[x]`, no FAIL findings remain, and the three WARNs are accepted or are release steps.

```text
/akili-archive changes/itsm-2153-portfolio-overview-adjustments/contribution-requests-export
```
