# Kaizen Entry — changes/itsm-2153-portfolio-overview-adjustments/contribution-requests-export

## Document Control

| Field | Value |
|---|---|
| Spec Path | `changes/itsm-2153-portfolio-overview-adjustments/contribution-requests-export` |
| Date | 2026-12-11 |
| Branch | feature/itsm-2153-contribution-requests-export (spec branch) |
| Archive Run | 1 |
| Approval Mode | gated |

## Metrics

| Signal | Value | Source |
|---|---|---|
| Tasks executed | 2 | tasks.md |
| Reviewer FAIL rework attempts | 0 | execution.md (both PASS on attempt 1) |
| HALTs / FATAL_FAILs | 0 | execution.md |
| Pivots | 0 | execution.md |
| PRODUCT_BUGs | 0 (no test-report.md) | — |
| Judgment-day severe findings | 0 (APPROVED after scoped re-judgment) | judgment.md |
| Validation FAIL / WARN | 0 / 3 | validation-report.md |
| Tasks closed under `REVIEW_WAIVED` / `REVIEW_SKIPPED` | 0 / 0 | execution.md |
| Escaped defects | 0 | validation-report.md |
| Budget tripwire | fired: 448 LOC against ~400 after T-1 (tests 317 against ~180), raised to ~700 by the owner | execution.md, CRX-T-1 running totals |
| HITL side effect | 4 real xlsx files downloaded to the owner's machine during the Leader's Chrome check (repeated with 3 files in sibling child 2) | execution.md HITL result; session record 2026-12-10/11 |

## Lessons

### KZ-CRX-1 — A browser check of an export must capture the file, never download it

- **Root cause:**
  - The Leader verified the export on prtest by clicking the real button in the owner's Chrome, which belongs to a different machine than the session.
  - The download guard was `HTMLAnchorElement.prototype.click` only. `ExportTablesService.saveAsExcelFile` uses FileSaver, which fires `dispatchEvent(new MouseEvent('click'))` on the anchor, so the guard never saw it.
  - The files landed in the owner's Downloads folder twice: 4 files for this child and 3 for child 2.
- **Evidence:**
  - `onecgiar-pr-client/src/app/shared/services/export-tables.service.ts:570-577` (`FileSaver.saveAs`).
  - `execution.md` HITL result ("Incident: …4 files").
  - `w1w2-contributing-projects-detail/execution.md` WCP-T-3 HITL ("3 xlsx files").
- **Target:** Product. In this repo every Excel export goes through FileSaver.
- **Fix that worked:**
  - Before clicking, override `EventTarget.prototype.dispatchEvent` and `HTMLAnchorElement.prototype.click` for anchors with `download` or a `blob:` href.
  - Capture the blob URL and read the workbook in-page (unzip with `DecompressionStream('deflate-raw')`).
  - Used for child 2's W1/W2 file: no download, and sheets, rows and hyperlinks were read back.

## Noted, not a lesson

- Test LOC was again about 1.8× plan. It feeds the existing LOC-under-count pattern (`KZ-REH-1`, recorded in other entries); see P2.
- Two test-quality advisories: the S-1.1 outline assert is missing, and the DD-7 test passes either way. They are below the lesson bar; watch for "test that cannot fail" recurrences.

## Pending Items

### P1

| Field | Value |
|---|---|
| Kind | standardization |
| Target | `onecgiar-pr-client/CLAUDE.md` (frontend ops), near the export/API notes |
| Edit | "Browser verification of an Excel export (Chrome automation, HITL): exports use FileSaver, which dispatches a synthetic click. Before pressing the button, intercept `EventTarget.prototype.dispatchEvent` and `HTMLAnchorElement.prototype.click` for anchors with `download` or a `blob:` href, and read the blob in-page. Never let the file download to the user's machine." |
| Severity | Medium |
| Status | pending |

### P2

| Field | Value |
|---|---|
| Kind | digest-update |
| Target | `KZ-REH-1` (LOC budgets under-count tests) |
| Edit | Add source spec `changes/itsm-2153-portfolio-overview-adjustments/contribution-requests-export`. Tests were 317 LOC against ~180 planned (≈1.8×). The real-library read-back spec (112 LOC) was added at re-judgment after the budget was set. Size test LOC from falsifiers × fixture plus any real-library spec. |
| Severity | Medium |
| Status | pending |
