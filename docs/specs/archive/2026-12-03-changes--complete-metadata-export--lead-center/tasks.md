# Tasks: Lead Center in the Results Center Excel exports

> **Answer first:** Three tasks. T-1 (server query) comes first; T-2 (P25 merge) and T-3 (client) depend on it but not on each other. Estimate ~140 LOC including tests, one PR.

## 1. Scope of this task list

- **Module / feature:** results → Results Center exports
- **Linked spec:** `requirements.md` + `design.md` (this folder)
- **Owner / driver:** Santiago Sanchez
- **Status:** done — REL-T-1, REL-T-2, REL-T-3 `[x]` PASS 2026-12-03 (budget overrun accepted; see execution.md)
- **Baseline commit:** `cdd77d9e5`

## 2. Pre-flight checklist

- [ ] Branch from the integration line in use (`qa-development-2026-ss` today); never open a PR into `staging` (memory: staging → master only)
- [ ] The server `.env` DB is reachable (needed for the T-1 SQL check)
- [ ] Sample results pinned on the `.env` DB, phase `Reporting 2025`, `source='Result'` (query run 2026-12-03):

| Case | result_code | results_id | Active centers |
|---|---|---|---|
| Lead only through `is_leading_result` | 6070 | 8290 | 2 |
| Lead only through `is_primary` | 347 | 11009 | 7 |
| Centers, none lead-flagged | 17 | 8319 | 1 |

## 3. Task list

### REL-T-1: Add `lead_center` to the basic report query

- **Type:** server
- **Description:** In `getResultDataForBasicReport`, add a scalar subquery `lead_center` right after the `centers` column. It uses the P2-3458 rule (design P-2) with its own aliases (P-3): `is_leading_result = 1 OR is_primary = 1`, acronym else name, `LIMIT 1`, NULL when there is no lead.
- **Implements:** REL-R-1 (S-1.1, S-1.2, S-1.3 incl. the BUT clause and the "exactly one row" AND clause), REL-R-3 (S-3.1, data side), REL-N-1, REL-N-3, REL-N-4
- **Design refs:** REL-DD-1, §5, §8, P-2, P-3, P-4
- **Files:** `onecgiar-pr-server/src/api/results/result.repository.ts`; a repository/service spec for the presence check
- **Scope:** `Backend route: read query on the existing results repository — nestjs-expert; test-first: no (SQL is not evaluable in Jest; the gate is the DB run)`
- **Depends on:** — · **Blocks:** REL-T-2, REL-T-3
- **Estimate:** S
- **Review:** `full` (correctness-critical SQL in a shared query; the main gate is manual)
- **Skills:** `nestjs-expert`
- **Verification:**
  1. **DB run (main gate):** run the patched SELECT, with the same filters as the endpoint and phase `Reporting 2025`, against the `.env` DB through a scratch script that reads the SQL from the repository method (do not hand-copy it). Expect `lead_center` for 6070 = its `is_leading_result` center, 347 = its `is_primary` center, 17 = NULL.
  2. **Row count:** count the rows of the same query before and after the change, same filters. The counts must be equal (S-1.3 AND clause).
  3. Acronym fallback: look in the DB for a lead center with a blank acronym. If one exists, check that its name appears. If none exists, record `n/a — no blank-acronym lead in .env DB`.
  4. `npx tsc --noEmit -p tsconfig.json` (server) and `npx jest --silent --reporters=summary --forceExit` green.
- **Falsifier:** replace the rule with `rc.is_primary = 1` only. Then 6070 returns NULL instead of its center, and the check goes red. Replacing the scalar subquery with a JOIN to `results_center` multiplies 347 (7 centers) and breaks the row-count equality.
- **Red run:** baseline observed 2026-12-03: `sed -n 1036,1390p result.repository.ts | grep -c lead_center` → `0`. The DB run on the pre-change query has no `lead_center` key for 6070. Quote it in `execution.md` before the fix.
- **Disqualifier:** if the before and after runs use different filters or a different phase, or if the DB rows for 6070/347/17 changed between the two runs (re-check their `results_center` flags first), the comparison is not evidence. Report that and re-pin the samples.
- **Consumers:** `results-list-filters.component.ts` (summary `wscols`), `ipsr-list-filters.component.ts:197-222` (fixed `wscols`, so the new key is ignored), `reporting-full-metadata-export.service.ts` (both paths). Tests: `result.spec.ts`, `results.controller.spec.ts`, `reporting-full-metadata-export.service.spec.ts` (mock rows only, no column list).
- **Definition of done:** the three sample values match. Row counts are equal. tsc and Jest are green. The DB output is quoted in `execution.md`. The PR text says that `/api/bilateral/*` is unchanged (REL-N-4).

### REL-T-2: Copy `lead_center` into P25 rows and label the header

- **Type:** server
- **Description:** In `_fillRowsForP25`, build a `results_id → lead_center` map from the basic rows. On each normalized view row, set `lead_center` from the map, or `''` when there is no match, before `pickColumns`. Add `lead_center: 'Lead Center'` to `P25_EXCEL_COLUMN_HEADER_LABELS`. The legacy path needs no code; cover it with a test.
- **Implements:** REL-R-2 (S-2.1 incl. the BUT clause, S-2.2), REL-R-3 (S-3.1, sheet side), REL-N-2
- **Design refs:** REL-DD-2, REL-DD-3, §5, P-5, P-6, P-7
- **Files:** `onecgiar-pr-server/src/api/results/services/reporting-full-metadata-export.service.ts` + `.spec.ts`
- **Scope:** `Backend route: export service on the existing results module — nestjs-expert; test-first: yes`
- **Depends on:** REL-T-1 · **Blocks:** —
- **Estimate:** S
- **Review:** `checklist` (small in-memory merge, fully unit-testable)
- **Skills:** `nestjs-expert`, `tdd`
- **Verification:** new Jest cases in the export service spec. Capture the worksheet rows through the existing ExcelJS mock or spy:
  1. Two view rows share `result_code` 9001 and have `results_id` 1 and 2. The basic rows map 1 → `CIP` and 2 → `IRRI`. Each sheet row gets its own value.
  2. A view row whose `results_id` is not in the basic rows gets `''`, never the value of the row with the same code.
  3. `selectedColumns` without `lead_center`: no `Lead Center` header.
  4. Legacy path, with a basic row (phase_year 2024) carrying `lead_center: 'CIP'`: the sheet has the header `Lead Center` and the value `CIP`.
  Then run `npx tsc --noEmit -p tsconfig.json` and `npx jest --silent --reporters=summary --forceExit`.
- **Falsifier:** key the map by `result_code` instead of `results_id`. Case 1 then writes one value to both rows (fixture: same code, different ids, different leads), so the assertion goes red. Dropping the label entry has no visible effect, because `titleCaseSnakeColumn` gives the same text; that case is pinned only by the explicit label assertion, so note it.
- **Red run:** baseline observed: `grep -c lead_center reporting-full-metadata-export.service.ts` → `0`. Cases 1 and 2 must be observed red on the assertion (expected `CIP`, received `''`) before the fix, quoted in `execution.md`. A red from the mock setup does not count.
- **Disqualifier:** a green from a fixture where both rows have the same lead, or where `result_code` values are unique, is not evidence for the merge key.
- **Consumers:** `reporting-full-metadata-export.service.spec.ts` (existing P25 test at `:350-393` mocks `getP25ExcelRowsByResultCodes`; it must stay green).
- **Definition of done:** the four cases are green, with the observed reds of cases 1 and 2 quoted, and tsc and Jest are green.

### REL-T-3: Client summary column and picker option

- **Type:** client
- **Description:** In `buildAndDownloadExcelReport`, insert `{ header: 'Lead Center', key: 'lead_center', width: 20 }` right after `centers`. In `P25_OPTIONAL_EXPORT_SECTIONS` ("Contributors and partners"), replace `result_lead` with `lead_center` at the same position. In `P25_COLUMN_LABEL_OVERRIDES`, remove `result_lead` and add `lead_center: 'Lead Center'`.
- **Implements:** REL-R-1 (column presence and position), REL-R-4 (S-4.1 incl. the BUT and AND IT MUST clauses), REL-R-2 (picker side)
- **Design refs:** §6, REL-DD-4, P-8, P-9
- **Files:** `onecgiar-pr-client/src/app/pages/results/pages/results-outlet/pages/results-list/components/results-list-filters/results-list-filters.component.ts` + `.spec.ts`
- **Scope:** `Design route: none — no visual change (one label in an existing checkbox list); platform: web`
- **Depends on:** REL-T-1 (contract) · **Blocks:** —
- **Estimate:** S
- **Review:** `checklist`
- **Skills:** `angular-developer`
- **Verification:** new Jest cases in the component spec:
  1. `wscols` passed to `exportExcelMultipleSheets` has `lead_center` at index `centers + 1`, with header `Lead Center`.
  2. `p25OptionalSections` flattened contains `lead_center` and not `result_lead`.
  3. Opening the drawer selects `lead_center` by default.
  4. AND IT MUST: every optional column offered is either a column of the P25 view or `lead_center`. Check this with a test listing the view columns from design P-1 (snapshot at `cdd77d9e5`). This turns S-4.1's clause into a check, not a hope.
  Then run `npx jest --silent --reporters=summary --no-coverage` and `npx ng build`.
- **Falsifier:** leave `result_lead` in the list. Cases 2 and 4 go red, because `result_lead` is not in the view list. Insert the column at the end of `wscols`: case 1 goes red on the index.
- **Red run:** baseline observed: `grep -c lead_center results-list-filters.component.ts` → `0`. Cases 1, 2 and 4 must be observed red on the assertion before the change, quoted in `execution.md`.
- **Disqualifier:** case 4 is only as good as its view-column list. If that list is copied from the client constants instead of from the `SHOW COLUMNS` result in design P-1, it proves nothing. Mark the case inconclusive.
- **Consumers:** `results-list-filters.component.spec.ts:383-388` (checks `wscols` is an array and computes `pdf_link`'s index, so it stays green). No Cypress test pins the export columns. The command `grep -rln "result_lead\|lead_center\|Center(s)'" onecgiar-pr-client/cypress onecgiar-pr-client/src --include=*.cy.ts` (run 2026-12-03) returns 3 files, all for other payloads that happen to share the key `lead_center`: `cypress/e2e/results-list.cy.ts:20` (results-list table column `['lead_center', 'Center']`, from the list query, not the Excel), `bilateral-review.cy.ts` and `bilateral-review-table.cy.ts` (bilateral review rows). None of them is touched by this change. Run `results-list.cy.ts` once anyway, because it shares the page.
- **Definition of done:** the four cases are green with their observed reds quoted. The client Jest and `ng build` are green. A manual download of both Excel files on local shows the column (human check, carried to `/akili-validate`).

## 4. Dependency graph

```
REL-T-1 ──┬──> REL-T-2
          └──> REL-T-3
```
T-2 and T-3 can run in parallel after T-1.

## 5. Test plan

| Scenario | Task / check |
|---|---|
| S-1.1 / S-1.2 / S-1.3 (values, BUT, one row) | T-1 DB run + row count |
| S-1.x column in file | T-3 case 1 |
| S-2.1 (+ BUT other version) | T-2 cases 1, 2 |
| S-2.2 | T-2 case 3 |
| S-3.1 | T-1 (data) + T-2 case 4 (sheet) |
| S-4.1 (+ BUT, AND IT MUST) | T-3 cases 2, 3, 4 |
| Real files | manual download at `/akili-validate` |

## 6. Rollout & verification
Ship client and server together (same PR). No migration and no feature flag. On dev, download both exports for P25 and for one earlier phase.

## 7. Cleanup & follow-ups
Design G-1 (view `[Primary]` marker), G-2 (the P25 view pulls the other phase's row by `result_code`), G-3 (ITSM-1739 OQ-1, now siblings 2 and 3 of `../family.md`). Reply on ITSM-1739 after release.

## 8. Roll-back plan
Revert the commit(s). The change is additive, with no data or schema change.
