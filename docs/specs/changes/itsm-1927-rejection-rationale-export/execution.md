# Execution — Rejection justification in the Center results exports (ITSM-1927)

## Document Control

| Field | Value |
|---|---|
| Spec Path | `changes/itsm-1927-rejection-rationale-export` |
| Approval Mode | `gated` |
| Branch | `feature/itsm-1927-rejection-rationale-export` (worktree `D:/PRMS/onecgiar_pr-1927`) |
| Baseline commit | `05737abdd` (spec documents) |
| Leader | Claude Code, Opus 5.5 (T1) |
| Implementer / Reviewer | `akili-implementer` (sonnet, T2) / `akili-reviewer` (opus, T3) |
| Persona drift | `akili doctor --agents`: no drift blocking (tester `context-alignment` custom-edited) |

## Task Execution History

### T-1 — Server: rejection fields on the Center list rows and MDS rows

| Field | Value |
|---|---|
| Final status | PASS (Reviewer PASS + TEST HITL P-5, P-13, S-3.2, dialog check all recorded) |
| Date | 2026-12-16 |
| Attempts | 1 |
| Skills | `nestjs-data`, `nestjs-testing`, `tdd` (as listed; no deviation) |
| Effort | `high` (raised from the `medium` default: shared SQL with 4 readers, where a silent wrong record or row multiplication is the risk) |
| Requirements | RRX-R-3 (S-3.1, S-3.2, S-3.3); RRX-S-1.2 (server guard) |

**Attempt 1**
- Files changed: `onecgiar-pr-server/src/api/results/result.repository.ts`, `result.repository.spec.ts`, `mds-export/mds-export.service.ts`, `mds-export/mds-export.service.spec.ts`, `mds-export/mds-export.types.ts`. 179 insertions, 11 deletions; production about 75 lines including comments.
- Pre-change reds (Implementer):
  - Repository spec: `Tests: 3 failed, 109 passed, 112 total`.
    - `selects the four rejection aliases`: `Expected substring: "rrh.comment AS rejection_comment"`.
    - S-3.1 join shape: `Expected pattern: /LEFT JOIN result_review_history rrh\s+ON rrh\.id = CASE\s+WHEN r\.status_id = 7 THEN \(...`.
    - S-3.3: `Expected pattern: /LEFT JOIN clarisa_initiatives rci\s+ON rci\.id = rrh\.initiative_id/`.
  - MDS spec, first run: a TS2339 compile red. Not counted as behavioural.
  - MDS spec, after adding the types: `Tests: 3 failed, 19 passed, 22 total`.
    - Fields missing from the row.
    - `toBeNull()` → `Received: undefined`.
    - First-seen → `Received: undefined`.
- Falsifiers, run against the post-change code and each reverted byte-identical:
  - (a) `ON rrh.result_id = r.id` → `Tests: 2 failed`, red on `never joins the history on result_id` (`not /rrh\.result_id/`).
  - (b) `?? null` removed → `Tests: 2 failed`, `Received: undefined`.
  - (c) `WHEN 1 = 1` → `Tests: 1 failed`, red on the S-3.1 shape regex.
- Implementer verification:
  - `npx jest src/api/results/result.repository.spec.ts src/api/results/mds-export src/api/results/results.service.spec.ts src/api/results/results.controller.spec.ts --silent --reporters=summary --forceExit --maxWorkers=2` → `Test Suites: 5 passed, 5 total; Tests: 235 passed, 235 total`.
  - `npx eslint "src/api/results/**/*.ts" --quiet` → exit 0.
- Evidence re-run (Leader-inline, same commands): **VERIFIED**. 5/5 suites and 235/235 tests passed; eslint exit 0.
- Reviewer: **PASS**. Summary: meets RRX-R-3 (S-3.1/S-3.2/S-3.3), the server half of RRX-S-1.2, and DD-1..DD-3. The join is 1:1 on a single history id. The guard sits inside the join value. The sub-select is identical to `rejectionsSql`. No new `?`, and `expectCenterResultsParams` is unchanged. `rrh`/`rci` don't collide. `?? null` covers all 4 fields. The first-seen rule and `roleOf` are unchanged. No logging. The tests prove the 3 falsifiers.
- runtime events: none.

spawns: implementer 41 calls, 187194 tokens, ended partial (Not Done listed only the Leader-owned TEST step and assumptions); reviewer not reported by host, ended complete.

**Not Done / Assumptions (Implementer, verbatim summary):**
- The TEST first-step queries (`SHOW INDEX FROM result_review_history`, `EXPLAIN` for P-5/P-13) were not run. They are the Leader's hand-off to the human, and P-5/P-13 stay UNVERIFIED until then.
- The worktree had no `node_modules`. The Implementer created a directory junction `onecgiar-pr-server/node_modules` → `D:/PRMS/onecgiar_pr/onecgiar-pr-server/node_modules`. It is git-ignored.
- The S-3.1 assertion is a whitespace-tolerant regex. The S-3.2 and no-bind-param tests pass pre-change; they are regression guards, not red evidence.
- The endpoint is `/api/results/*`, not `/api/bilateral/*`, so AGENTS.md §6 is not triggered.

**ADVISORY (Reviewer, 4R; never gating):**
- RISK/RESILIENCE: P-13 is the main open risk. `EXPLAIN` should show the DEPENDENT SUBQUERY using a `result_id` index and `eq_ref` on the `rrh` PK, run on a large center.
- READABILITY: the join comment says the sub-select runs "only for rejected rows". Reword it to "intended to" until the EXPLAIN evidence is in.
- RELIABILITY: in the `{ ...row, ...scope }` spread, scope keys overwrite repository keys. That is safe today; a future `MDS_VALUE_KEYS` key with the same name would be silently overwritten.

**HITL pending (Done criteria, Disqualifier: mandatory):** the queries are handed to Santiago as **TEST** queries (`itsm-1927-test-queries.sql`: Q1 `SHOW INDEX`, Q2 `EXPLAIN` for a large center, Q3 `COUNT(*)` = `COUNT(DISTINCT id)` plus one rejected result checked against the dialog). The outputs are to be recorded here. If Q2 shows a full scan or there is no `result_id` index, the Pivot Protocol applies.

**HITL Q1 — P-5 settled (TEST, `<PRTEST>` connection, screenshot from Santiago, 2026-12-16):** `SHOW INDEX FROM result_review_history` returns 4 rows:

| Key_name | Seq | Column | Non_unique | Cardinality | Type |
|---|---|---|---|---|---|
| PRIMARY | 1 | id | 0 | 788 | BTREE |
| FK_8be3ca3d553e37873aa7ac2a89f | 1 | result_id | 1 | 265 | BTREE |
| FK_216724bee94e01f231a62f6bee6 | 1 | created_by | 1 | 19 | BTREE |
| IDX_result_review_history_initiative | 1 | initiative_id | 1 | 1 | BTREE |

→ **P-5 VERIFIED**: `result_id` leads its own BTREE index (the FK index), so the sub-select is an index seek. Note: TEST holds only ~788 history rows, so Q2 `EXPLAIN` must be judged by plan shape (index use, `eq_ref` on `rrh`), not by row estimates. Q2 (P-13) and Q3 (row count) are still pending.

**HITL Q2 first run — inconclusive (TEST):** `@version` was still at its placeholder value. The plan read `no matching row in const table` / `Not optimized, outer query is empty`, so no evidence either way (Disqualifier). Re-run on a real pair, chosen by a TEST discovery query: **CENTER-02 / version 36**, 278 results, 6 rejected. This is the largest pair with the most rejections.

**HITL Q2 — P-13 settled on plan shape (TEST, CENTER-02 / v36, screenshot 2026-12-16):**

| id | select_type | table | type | key | ref | rows | Extra |
|---|---|---|---|---|---|---|---|
| 1 | PRIMARY | r | eq_ref | PRIMARY | rc.result_id | 1 | Using where |
| 1 | PRIMARY | rrh | **eq_ref** | **PRIMARY** | func | 1 | Using where |
| 1 | PRIMARY | rci | eq_ref | PRIMARY | prdb.rrh.initiative_id | 1 | — |
| 8 | **DEPENDENT SUBQUERY** | h2 | **ref** | **FK_8be3ca3d553e37873aa7ac2a89f** | prdb.r.id | 2 | Using where; Using filesort |

Other rows (rt ALL 11; `<derived2>` hash join; the rbpt/cp/rcx/cc/ci CTE rows) belong to the existing query, not to this change.

**P-13 VERIFIED (plan shape):**
- The sub-select is an index seek on `result_id` (about 2 rows per result).
- The outer join is a PK `eq_ref`, and `rci` is `eq_ref`.
- The filesort is over the ≤2 history rows of one result, so it is negligible.
- EXPLAIN cannot show whether the CASE skips the sub-select for status ≠ 7. Either way the per-row cost is bounded by one indexed seek, so the design's "If false" consequence does not arise.

A warning, `Cannot use range access on index 'PRIMARY' due to type or collation conversion`, comes from the `center` CTE compared against a session `@center` variable. That CTE predates this change, and the application binds `?` parameters instead.

**HITL Q3 — S-3.2 row count (TEST, CENTER-02 / v36):** `total_rows = 278`, `distinct_ids = 278`, `rejected_rows = 6`, `with_rejection = 6`. No row multiplication, and every rejected result found its REJECT record (P-4 fallback not hit on this pair).

**HITL Q3b — the 6 rejected rows (TEST):**

| id | result_code | comment (truncated) | SP code / name | rejected_at |
|---|---|---|---|---|
| 11946 | 9478 | this result is not a part of mu goals. | SP09 / Scaling for Impact | 2026-10-09 |
| 12094 | 9626 | test- Webhook Notifications to External Platforms | NULL / NULL | 2026-09-29 |
| 12183 | 9715 | Motivo test David para rechazo, … | SP13 / Genebank | 2026-10-08 |
| 12210 | 9742 | reject | SP13 / Genebank | 2026-10-21 |
| 12211 | 9743 | QA-P2-3157-JUSTIFICATION-TEXT: … | NULL / NULL | 2026-10-02 |
| 12678 | 10210 | Adjust the title of the result | SP13 / Genebank | 2026-12-09 |

Results 9626 and 9743 are live TEST examples of RRX-S-3.3: the comment and date are filled and the SP is null, so `Rejected by` will be empty. **Dialog check (Santiago, 2026-12-16): result 10210 on TEST shows the same comment, SP13 - Genebank and 2026-12-09 — matches.**

Running totals (budget 3 tasks · ~170 LOC · 4 review rounds): 1 of 3 tasks reached review · 179 LOC including tests (production ~75) · 1 review round. **Budget watch:** T-1 alone used 179 of the ~170 LOC budget, mostly in tests (~113). The design's ~60 production LOC estimate is near its limit (~75 so far). This is flagged at this gate.

Decisions: budget overrun (179 LOC vs ~170 for the whole spec) presented at the T-1 gate; Santiago chose to continue ("10210 matches, continue", 2026-12-16). Issues: missing `node_modules` in the worktree (worked around with a junction).

### T-2 — Client: shared rejection helper + CSV columns

| Field | Value |
|---|---|
| Final status | PASS |
| Date | 2026-12-16 |
| Attempts | 1 |
| Skills | `angular-developer`, `tdd` (as listed) |
| Effort | `medium` |
| Requirements | RRX-R-1 (S-1.1, S-1.2, S-1.3); RRX-S-3.3 (label) |

**Attempt 1**
- Files changed (`onecgiar-pr-client/src/app/pages/bilateral/`):
  - `services/bilateral-center-result.interface.ts`: +4 optional fields.
  - `services/bilateral-rejection-export.ts`: new.
  - `services/bilateral-rejection-export.spec.ts`: new.
  - `pages/bilateral-results-list/bilateral-results-list.component.ts`: `exportCsv`.
  - `pages/bilateral-results-list/bilateral-results-list.component.spec.ts`: +4 tests in `rejection columns (RRX-R-1)`.
  - `pages/bilateral-results-list/CLAUDE.md`: export-only paragraph and `Verified` re-stamp.
  - Size: about 152 insertions, 3 deletions. Production about 40 lines (helper 27, `exportCsv` +8, interface +5).
- Red run (helper stub returning `['','','']`; the first suite-level missing-module red was not counted):
  - Helper, rejected row: `- "Evidence link broken", - "SP03 - Breeding for Tomorrow", - "2026-11-10" + "", + "", + ""`.
  - Helper, null SP: expected `["Evidence link broken","","2026-11-10"]`, received `["","",""]`.
  - Component, header `endsWith(...)`: `Expected: true Received: false`.
  - Component, status-6 row: `Expected: true Received: false`.
  - Component, hidden columns: `Expected: "\"Code\",\"Rejection justification\",\"Rejected by\",\"Rejected on\"" Received: "\"Code\""`.
  - Component, quote/newline: expected `"8706","He said ""no"", see / line 2","SP03 - Breeding for Tomorrow","2026-11-10"`, received `"8706"`.
- Falsifiers, run against the post-change code and each reverted:
  - (a) Ignore `isRejected`: 2 red (helper not-rejected; component non-rejected row).
  - (b) Append the columns only when more than one column is visible: 2 red (hidden columns; quote case).
  - (c) Bypass `escape`: 1 red (quote/newline).
  - (d), as amended and run by the Leader: `rejected_at?: number | null` in the production interface → `ng build` `ERROR TS2345: Argument of type 'BilateralCenterResult' is not assignable to parameter of type 'RejectionExportFields'.` The file was restored byte-identical (`cmp`).
  - (d), as originally written: the spec-fixture mutation left `ng build` green, because `tsconfig.app.json` excludes specs. `tsc -p tsconfig.spec.json` did catch it (TS2345 at :544/:553/:562), but that config already reports 8 errors in this spec file (:1300, :1719, :1901, :1908, :1956, :2113, :2115, :2116), so it is not a usable gate.
- Implementer verification:
  - `npx jest src/app/pages/bilateral --silent --reporters=summary --no-coverage --maxWorkers=2` → 71 suites, 2923 tests passed. This includes the `BILATERAL_COLUMNS` pins, `bilateral-results-list.mds-export.spec.ts`, and the `bilateral-result-filter` / `bilateral-overview.aggregate` consumers.
  - `ng lint --quiet` → "All files pass linting."
  - `ng build` → complete.
- Evidence re-run (Leader-inline): **VERIFIED**.
  - The 2 target specs: `Test Suites: 2 passed; Tests: 141 passed, 141 total`.
  - Lint: "All files pass linting."
  - `ng build`: "Application bundle generation complete."
- Reviewer: **PASS**. The `isRejected` early return gates all 3 cells, and null fields become `''`. The label is identical to the dialog's (`reviewEntryProgramLabel` → `scienceProgramLabel`). The columns are appended after the visible ones through the same `escape`, independently of the picker. `BILATERAL_COLUMNS`, the picker, the template and the storage key are untouched. The interface additions are optional only. The `CLAUDE.md` text is accurate. The tests read the real Blob through `FileReader`. Every T-2 test bullet is covered, and there is no T-3 scope.
- runtime events: none.

spawns: implementer 28 calls, 170942 tokens, ended complete; reviewer not reported by host, ended complete.

**ADVISORY (Reviewer, 4R; never gating):**
- RELIABILITY: `exportedLines()` reads `createObjectURL.mock.calls[0]`. Using `mock.calls.at(-1)` would avoid reading a stale Blob if a test exports twice.
- READABILITY: the quote/newline test relies on the fixture's default `"8706"` code. An explicit `result_code` would make it clearer.

**Decisions:**
- Execute-time spec edit: `tasks.md` T-2 Falsifier (d) was amended. Reason: `ng build` cannot see spec fixtures, so the gate now mutates the production interface. No requirement meaning changed. The edit is carried into the Reviewer brief, which found it conformant, and it goes once more into the T-3 Reviewer brief.
- Env: there are git-ignored `node_modules` junctions, and `src/environments/environment*.ts` was copied from the main checkout. Not committed.

Running totals (budget 3 tasks · ~170 LOC · 4 review rounds; overrun approved by Santiago at the T-1 gate):
- Tasks: 2 of 3.
- LOC: about 331 including tests (production about 115).
- Review rounds: 2.

### T-3 — Client: MDS workbook rejection columns

| Field | Value |
|---|---|
| Final status | PASS (Reviewer PASS on attempt 2 + TEST HITL MDS = CSV, recorded below) |
| Date | 2026-12-16 |
| Attempts | 2 (1 FAIL, 1 PASS) |
| Skills | `angular-developer`, `tdd` |
| Effort | attempt 1 `medium`; attempt 2 `high` (bumped one level on rework) |
| Requirements | RRX-R-2 (S-2.1, S-2.2) |

**Attempt 1**
- Files changed (`onecgiar-pr-client/src/app/pages/bilateral/pages/bilateral-results-list/`):
  - `mds-export/mds-export.types.ts`: +4 optional fields, no `status_id`.
  - `mds-export/mds-field-catalog.ts`: 3 Summary entries after `status`, and the 3 keys in `MDS_IDENTITY_KEYS`.
  - `mds-export/mds-workbook.ts`: `cellValue` cases via `rejectionExportCells(row, isRejectedStatusName(row.status))`, local `EXCEL_CELL_LIMIT = 32767`, and `''` → `null`.
  - `mds-export/mds-workbook.spec.ts`
  - `CLAUDE.md`
  - Size: 62+/4-.
- Baseline red (catalog entries added before `EXPECTED_HEADERS` was updated):
  - `headers equal the design 8.2 fixture on every sheet (b)` → `- Expected - 0, + Received + 3`, which received `+ "Rejection justification"`, `+ "Rejected by"` and `+ "Rejected on"` after `"Status"`.
  - The Summary column shift also turned two existing assertions red. `getCell(24)` gave `Expected: "A; B; C", Received: null`. These were rewritten as `EXPECTED_HEADERS['Summary'].indexOf('Countries'/'Evidence') + 1`, which the Reviewer judged a faithful adjustment.
- New-test reds:
  - Filled cells: `Expected: "Missing evidence", Received: "API"`.
  - Approved row: `Expected: true, Received: false`.
  - Truncation: `Expected: 32767, Received: 3`.
- Falsifiers on the post-change code, each reverted:
  - (a) Keys outside `MDS_IDENTITY_KEYS` → `Received: null`, and the truncation test throws `TypeError`.
  - (b) Gate `return true` → the Approved test goes red.
  - (c) Slice removed → `Expected: 32767, Received: 40000`.
- Verification: mds-export + `bilateral-results-list.mds-export.spec.ts` → 2 suites, 23 tests passed. Lint: "All files pass linting." `ng build`: complete.
- Evidence re-run (Leader-inline): **VERIFIED** (23/23, build complete).
- Reviewer: **FAIL**, verbatim issue:
  > The test names cite the wrong scenarios in `mds-workbook.spec.ts`. `'leaves them empty for an Approved row carrying an older rejection (S-2.2)'` is tagged S-2.2, but the non-rejected case belongs to S-2.1. The truncation test `'cuts a 40,000-character comment to the Excel cell limit'` cites no scenario, although truncation is S-2.2. Violated Rule: `requirements.md` §RRX-R-2 (RRX-S-2.1 "AND a non-rejected row leaves them empty"; RRX-S-2.2 truncation) and the `tasks.md` Coverage table. Remediation: rename the Approved test's tag to `(S-2.1)` and add `(S-2.2)` to the truncation test name; no assertion changes.
- The Reviewer confirmed everything else conformant:
  - catalog placement and identity keys (server `MDS_VALUE_KEYS` untouched);
  - `cellValue` reuses the helper;
  - gate, limit and `null` handling;
  - types;
  - the Disqualifier (the truncation test reads the built workbook cell);
  - scope.

**Attempt 2**
- Files changed: `mds-export/mds-workbook.spec.ts`, where two test names were retagged (`:180` → `(S-2.1)`, `:185` → `+ (S-2.2)`), and `CLAUDE.md`, where the `Verified:` stamp gained `+ MDS Summary rejection columns (RRX-R-2)`. The stamp was an `[advisory-grade]` item. No assertion or production change.
- Verification: 2 suites, 23 tests passed; lint exit 0.
- Evidence re-run (Leader-inline): **VERIFIED**.
- Reviewer: **PASS**. The tags now match RRX-S-2.1/S-2.2. Production files are byte-identical to attempt 1, so the attempt-1 findings still hold, and the doc changes are accurate.
- runtime events: none.

spawns:
- implementer attempt 1: 14 calls, 117912 tokens, ended partial (Not Done = assumptions only, no owed items);
- reviewer attempt 1: not reported by host, ended fail;
- implementer attempt 2: 9 calls, 118511 tokens, ended complete;
- reviewer attempt 2: not reported by host, ended complete.

**ADVISORY (Reviewer, attempt 1; never gating):** `cellValue` calls `rejectionExportCells` 3 times per row. This is harmless at the 5,000-row cap.

**HITL pending (Done criterion):** on **TEST**, export MDS for CENTER-02 / v36. The Summary row of result 10210 must show `Adjust the title of the result` / `SP13 - Genebank` / `2026-12-09`, matching the CSV. This also settles P-15 in the field. It needs this branch running against TEST, either deployed or locally.

Running totals:
- Tasks: 3 of 3 implemented (T-1, T-2 closed; T-3 awaiting HITL).
- LOC: about 397 including tests (production about 140).
- Review rounds: 4 (T-1 PASS; T-2 PASS; T-3 FAIL, then PASS). That is equal to the 4 budgeted. The LOC overrun was approved at the T-1 gate.

**HITL — T-3 closed (TEST, run by the Leader in Santiago's Chrome at his request "prueba tu apenas reinicie", 2026-12-16):**
- Deploy: `feature/itsm-1927-rejection-rationale-export` was merged into `performance-refactor` as `992ec638a` and pushed. Before the push, the merged tree passed the touched specs: server 159/159, client 164/164, `tsc -p tsconfig.app.json` exit 0. The TEST frontend `main.js` ETag changed at 16:01:54Z (`6b22ae74-c34aa` → `6b22b4c2-c34aa`), and a loaded chunk contained `Rejection justification`.
- How the exports were captured: in `https://prtest.ciat.cgiar.org/bilateral/CENTER-02/results`, `URL.createObjectURL` and anchor `click` were wrapped in-page so the exported Blob was read in memory. The wrappers were restored afterwards.
- **CSV (Export > List):** `bilateral-results-CENTER-02.csv`, 202 lines. The header ends with `Rejection justification | Rejected by | Rejected on`. Row 10210 ends with `Adjust the title of the result | SP13 - Genebank | 2026-12-09`. 6 rows are `Rejected`. The backend fields are live, so T-1 is deployed.
- **MDS (Export > MDS):** 6 sheets (Summary + 5 type sheets). On Summary, the headers after `Status` are `Rejection justification`, `Rejected by`, `Rejected on`, and there are 165 data rows. Row 10210 reads `Rejected | Adjust the title of the result | SP13 - Genebank | 2026-12-09`, the same as the CSV and the dialog. All 6 of the 6 rejected rows are filled. **0** non-rejected rows carry any rejection cell (RRX-S-1.2 / S-2.1). This also settles P-15 in the field: the server status name is `Rejected`.

T-3 Final status → **PASS** (Reviewer PASS on attempt 2 + TEST HITL).

## Summary

All 3 tasks are PASS on 2026-12-16: T-1 `cf43852c4`, T-2 `9a9207a9b`, T-3 `a8996d38b`. The work is deployed to TEST via `performance-refactor` `992ec638a` and verified end to end on CENTER-02 / v36.

| Measure | Budget | Actual |
|---|---|---|
| Tasks | 3 | 3 |
| LOC (incl. tests) | ~170 | ~397 (production ~140) |
| Review rounds | 4 | 4 (T-3 needed 1 rework, for test-name scenario tags only) |

The LOC overrun was approved by Santiago at the T-1 gate.

Execute-time spec edit: T-2 Falsifier (d) was amended, because `ng build` excludes spec fixtures.

Premises settled on TEST: P-5 (index on `result_id`), P-13 (index seek and `eq_ref` plan), P-15 (status name `Rejected`).

Next: `/akili-validate`, then `/akili-archive`. Merge to `staging` on Santiago's OK (no PR into staging). The release PR note must say: "Not an `/api/bilateral/*` change … Fetcher untouched". Reply on ITSM-1927 after the PROD deploy.

**HITL re-check after the TEST restart (2026-12-16, at Santiago's request "ya reinicio prtest puedes probar?"):**
- Environment: frontend ETag `6b22b4c2-c34aa`, the same build as the first check; backend returns 200.
- How it was run: the same in-memory capture in Chrome, on CENTER-02 → Results.
- CSV: 202 lines. The header ends with `Rejection justification | Rejected by | Rejected on`. Row 10210 reads `Adjust the title of the result | SP13 - Genebank | 2026-12-09`. 6/6 rejected rows are filled.
- MDS Summary: the columns after `Status` are `Rejection justification | Rejected by | Rejected on`. Row 10210 matches the CSV. 6/6 rejected rows are filled. No non-rejected row has rejection cells.
- Verdict: results identical to the first check. PASS stands.
