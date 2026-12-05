# Execution: Lead Center in the Results Center Excel exports

## Document Control

| Field | Value |
|---|---|
| Spec path | `docs/specs/changes/complete-metadata-export/lead-center/` |
| Approval Mode | gated |
| Branch | `qa-development-2026-ss` |
| Baseline commit | `cdd77d9e5` |
| Leader | Claude Code, `opus` (T1) |
| Started | 2026-12-03 |

## Task Execution History

### REL-T-1: Add `lead_center` to the basic report query — PASS

- **Date:** 2026-12-03
- **Final status:** PASS, on attempt 1. The attempt was blocked first by the environment (the DB was unreachable) and resumed after the user connected the VPN. It used two Implementer spawns and no rework.
- **Starting state:** an earlier session had already written the code and the unit test, with no `execution.md` entry. It also left a byte-identical "before" copy, `src/api/results/zz_before_tmp.repository.ts` (identical to HEAD apart from a UTF-8 BOM), untracked under `src/`. Step 0 classified this as partial work (Implementer ladder rung 4): a fresh worker audits the partial diff and continues.
- **Skills:** `nestjs-data` and `nestjs-testing`. This deviates from the Skill Map, because `akili doctor --agents` reports `nestjs-expert` as RETIRED.
- **Effort:** high. The SQL is correctness-critical and sits in a shared query.

#### Attempt 1 (Implementer `akili-implementer`)

- **Files changed:**
  - `onecgiar-pr-server/src/api/results/result.repository.ts` (+18). This is the scalar subquery `lead_center` right after `centers`, with aliases `rc_lead` / `cc_lead` / `ci_lead`. It applies the rule `is_active = 1 AND (is_leading_result = 1 OR is_primary = 1)`, uses `COALESCE(NULLIF(TRIM(acronym),''), name)`, and ends with `LIMIT 1`.
  - `onecgiar-pr-server/src/api/results/result.repository.spec.ts` (+22). This is a presence test on the captured SQL: it checks the rule, the acronym fallback, `LIMIT 1`, a single `results_center rc_lead`, and no outer JOIN.
  - Deleted the untracked `onecgiar-pr-server/src/api/results/zz_before_tmp.repository.ts` (scratch snapshot).
- **Audit:** the Implementer found the existing code conformant to REL-DD-1, P-2 and P-3, and made no code change. The subquery references only `r.id`, which is the GROUP BY key, so it is safe under ONLY_FULL_GROUP_BY.
- **Verification (Implementer):**
  1. DB run for 6070 / 347 / 17: **NOT RUN**. mysql2 against the `.env` DB failed with `ERR ETIMEDOUT connect ETIMEDOUT`, three tries of about 10 s each. A raw TCP connect to `DB_HOST:3306` timed out too.
  2. Row-count equality before vs after: **NOT RUN** (same blocker).
  3. Acronym fallback: **NOT CHECKED** (same blocker). `n/a` was deliberately not recorded, because the DB was never searched.
  4. `npx tsc --noEmit -p tsconfig.json`: exit 0.
  5. Jest, Consumers suites (`result.repository.spec`, `result.spec`, `results.controller.spec`, `reporting-full-metadata-export.service.spec`): `Test Suites: 4 passed, 4 total; Tests: 314 passed, 314 total`.
  6. Full server Jest: `Test Suites: 1 failed, 422 passed, 423 total; Tests: 1 failed, 6 todo, 8105 passed, 8112 total`. The failure is `src/api/qa-catalog/qa-catalog.snapshot.spec.ts:430` ("committed snapshot is current"). It fails identically at HEAD with the two files stashed, so it is **pre-existing and unrelated**. It is likely the pending QA catalog 2026.39 re-sync.
- **Red run (baseline):**
  - `git show HEAD:…/result.repository.ts | sed -n 1036,1390p | grep -c lead_center` → `0`.
  - SQL captured from the real method with a stubbed `query`: `before … has lead_center false` / `after … has lead_center true`.
  - The DB-side baseline was not produced.
- **Falsifier:**
  - **DB-level:** not run (blocker).
  - **Unit-level:** with the rule changed to `rc_lead.is_primary = 1` only, the presence test failed (`-t lead_center`: `1 failed, 97 skipped, 3 passed`). After the restore, `101 passed`. The failing assertion text was not captured.
  - The unit test checks the SQL text only. It is not evidence for row values or row counts.
- **Evidence re-run (Leader inline, non-author, 2026-12-03):**
  - `npx tsc --noEmit -p tsconfig.json` → exit 0.
  - The four Consumers suites → `Tests: 314 passed, 314 total`.
  - A TCP probe to `DB_HOST:3306` → unreachable.
  - Result: **VERIFIED** for everything that was runnable. The DB gate is unverifiable from this machine.
- **Reviewer:** not spawned. The task cannot close while its main gate is open (item 0: `Not Done` names a blocker).
- **runtime events:** none.
- **spawns:** implementer: 23 calls, 88,628 tokens, ended partial.
- **Not Done / Assumptions (Implementer, verbatim):**
  > - Steps 1 to 3 and the DB falsifier need a network path to the DB (VPN or a different DB_HOST). I never connected, so I could not do the disqualifier re-check on the `results_center` flags for 6070, 347 and 17.
  > - Scratch helpers live in the session scratchpad: `db.js`, `disc.js` and `capture.ts` (`npx ts-node --transpile-only -P tsconfig.json capture.ts <before|after> <phaseId|none> [primary_only] <out.json>`). `capture.ts before` needs the deleted `zz_before_tmp.repository.ts`, recreated from `git show HEAD:…` and deleted again afterwards. The mysql2 execute step over the captured JSON is still to be written and run once the DB is reachable.
#### Attempt 1, resumed (fresh `akili-implementer`, after the user connected the VPN)

- **Leader pre-check:** a TCP probe to `DB_HOST:3306` succeeded.
- **Files changed:** none. The task files are unchanged since the first spawn. `zz_before_tmp.repository.ts` was recreated for the capture and deleted again. Two stray `before.json` / `after.json` files were moved to the scratchpad. `git status` shows only the two task files plus the untracked spec folders.
- **Scope of the run:** DB `.env`; phase `Reporting 2025` = version 34, the active one (versions 32 and 33 share the name but are inactive); `source='Result'`; endpoint filters. The SQL was captured from the real `getResultDataForBasicReport` with a stubbed `query`.
- **Disqualifier check:** the `results_center` flags match the pinned cases:
  - 6070 (8290): ICARDA has `is_leading_result=1`, `is_primary=0`; IWMI is 0/0.
  - 347 (11009): 7 active centers. CIMMYT has `is_primary=1`, and every `is_leading_result` is NULL.
  - 17 (8319): IITA is 0/0.
- **DB run (main gate):**
  ```
  after34 rows 583 params 3
  after34 [{"result_code":347,"has_key":true,"lead_center":"CIMMYT"},{"result_code":17,"has_key":true,"lead_center":null},{"result_code":6070,"has_key":true,"lead_center":"ICARDA"}]
  after non-null lead_center 154
  ```
- **DB baseline red (HEAD SQL):**
  ```
  before34 [{"result_code":347,"has_key":false},{"result_code":17,"has_key":false},{"result_code":6070,"has_key":false}]
  before keys has lead_center: false
  ```
- **Row count:** before 583 = after 583, and distinct `result_code` is 583 in both.
- **Acronym fallback:** `n/a — no blank-acronym lead in .env DB`. All three searches returned 0 rows: phase 34, any phase, and every `clarisa_center` row.
- **DB falsifier** (the rule reduced to `rc_lead.is_primary = 1`):
  ```
  fals34 [{"result_code":347,"has_key":true,"lead_center":"CIMMYT"},{"result_code":17,"has_key":true,"lead_center":null},{"result_code":6070,"has_key":true,"lead_center":null}]
  ```
  This is red on the behavioural value (6070 → null), not on setup.
- **tsc:** exit 0.
- **Evidence re-run (Leader inline, non-author):**
  - Re-executed the captured `before34`, `after34` and `fals34` against the DB. The output is identical to the above: 583/583/583 rows, ICARDA / CIMMYT / NULL, falsifier 6070 → null.
  - Confirmed that the `after34` SQL contains the rule and the `before34` SQL has no `lead_center`.
  - Result: **VERIFIED**.
- **Reviewer (`akili-reviewer`, lens checklist): `STATUS: PASS`.**
  - The subquery matches the P2-3458 exemplar (`result.repository.ts:1702-1714`) clause for clause.
  - It has its own aliases, correlates only on `r.id`, is ONLY_FULL_GROUP_BY-safe, and does not multiply rows.
  - S-1.1 to S-1.3 are covered by the DB run. The acronym n/a is accepted, with the real-file check at validate.
  - REL-N-4: `getResultDataForBasicReport` has only two callers, `results.controller.ts:629` (`/api/results/*`) and `reporting-full-metadata-export.service.ts:488`. No `/api/bilateral/*` route reaches it, so the bilateral payloads are unchanged.
- **ADVISORY (4R, recorded only):**
  - RELIABILITY: `LIMIT 1` has no `ORDER BY`. A result with two lead-flagged centers gets a non-deterministic pick. The exemplar behaves the same way, and REL-N-3 requires one shared definition, so any fix goes to both sites under a follow-up ticket.
  - READABILITY: the lead rule now exists as text at `result.repository.ts` `:1186`, `:1702`, `:~3309` (`lead_centers` CTE) and `:4189`, and at `aow-bilateral.repository.ts:1163`. A shared SQL fragment would make REL-N-3 enforceable. This is a kaizen candidate only.
  - RISK: the `get/reporting/list` response gains an additive field. The IPSR list Excel uses fixed `wscols`, so it ignores the field (P-8).
- **spawns:** implementer (resume): 12 calls, 73,750 tokens, ended complete; reviewer: 7 calls, 68,586 tokens, ended complete.
- **Requirements covered:** REL-R-1 (S-1.1, S-1.2, S-1.3 incl. BUT and AND), REL-R-3 (S-3.1, data side), REL-N-1, REL-N-3, REL-N-4.
- **Decisions made:**
  - Skills: `nestjs-data` and `nestjs-testing` replace the retired `nestjs-expert`.
  - Phase id 34 stands for `Reporting 2025`.
  - Not committed: AGENTS.md says not to commit unless the user asks.
- **Issues encountered:**
  - The DB was unreachable without the VPN; this was an environment block, not a FAIL.
  - A full-server Jest failure (`qa-catalog.snapshot.spec.ts:430`) is pre-existing and unrelated.
- **Running totals (budget: 3 tasks / ~140 LOC / 4 review rounds):** 1 task closed, +40 LOC, 1 review round. Within budget.
- **Gate:** gated mode. The run stops for the user before REL-T-2 and REL-T-3.

### REL-T-2: Copy `lead_center` into P25 rows and label the header — PASS, held at the budget tripwire

- **Date:** 2026-12-03
- **Final status:** PASS on attempt 1. The `[x]` is held until the user answers the budget tripwire (see the end of this file).
- **Ran in parallel with:** REL-T-3. The two tasks have disjoint files.
- **Skills:** `nestjs-testing` and `tdd`, which replace the retired `nestjs-expert`.
- **Effort:** medium.

#### Attempt 1 (`akili-implementer`)

- **Files changed:**
  - `onecgiar-pr-server/src/api/results/services/reporting-full-metadata-export.service.ts` (+13/−1). It adds a `results_id → lead_center` map built from `validRows` in `_fillRowsForP25`. Each normalized row gets `lead_center` from the map, or `''`, before `pickColumns`. It also adds `lead_center: 'Lead Center'` to `P25_EXCEL_COLUMN_HEADER_LABELS`.
  - `.../reporting-full-metadata-export.service.spec.ts` (+163). It adds `describe('Lead Center column (REL-R-2, REL-R-3)')` with 4 cases. Worksheet rows are captured through a spy on `ExcelJS.Workbook.prototype.addWorksheet`.
- **Red run:**
  - Baseline: `grep -c lead_center service.ts` → 0.
  - Case 1, before the fix, on the assertion: expected `Title 1: CIP, Title 2: IRRI`; received `'' / ''`.
  - Case 2, before the fix: expected `Title 1: CIP`; received `''`.
  - Cases 3 and 4 were green before the fix, as the task predicts. The legacy path already dumps the basic row, and `titleCaseSnakeColumn` already gives `Lead Center`.
- **Falsifier:** with the map keyed by `result_code`, cases 1 and 2 went red with `Title 1: IRRI, Title 2: CIP`, because the last write wins and the unmatched row inherits the other version's lead. The change was then reverted.
- **Verification:**
  - Export spec: 16/16 pass.
  - tsc: exit 0.
  - Full server Jest (`--maxWorkers=3`): `1 failed, 422 passed` suites; `1 failed, 6 todo, 8109 passed` tests. The failure is the known pre-existing `qa-catalog.snapshot.spec.ts`.
  - A first full run hit an out-of-memory error while REL-T-3's Jest ran at the same time. That was an environment problem, not a FAIL.
- **Evidence re-run (Leader inline):**
  - tsc exit 0.
  - Export spec + `result.repository.spec`: 117/117.
  - The spec diff is additions only, and the service diff is 14 lines.
  - Result: **VERIFIED**.
- **Reviewer (`akili-reviewer`, lens checklist): `STATUS: PASS`.**
  - REL-DD-2 holds: the merge is by `results_id` from `validRows`, with no new query (REL-N-2).
  - S-2.2 holds: `normalizeRequestedP25Columns` drops the injected key when it is not selected.
  - P-7 holds: `lead_center` is not an `s7_*` column.
  - The REL-DD-3 entry is present.
  - The fixture meets the Disqualifier: it uses a shared code 9001, different ids and different leads.
  - The spec diff has no reformatting.
  - Appendix A leaves P-5 to P-7 unchanged.
- **ADVISORY (recorded only):**
  - RELIABILITY: case 3 sends `{}` and not an explicit `selectedColumns` without `lead_center`. A fixture like `['title']` would match the user action better.
  - RELIABILITY: case 2 does not assert `job.status === 'completed'`.
  - READABILITY: the map is typed `Map<number, unknown>`. A null lead becomes `''` (S-1.3), which is correct.
- **Not Done / Assumptions (Implementer, verbatim summary):** the `P25_EXCEL_COLUMN_HEADER_LABELS` entry is not pinned by any test. The map is not exported, and `titleCaseSnakeColumn` gives the same text. The Reviewer ruled that a note is enough: the task's Falsifier field anticipates it, and no verification case requires it. It is not an owed item.
- **spawns:** implementer: 43 calls, 138,022 tokens, ended complete. reviewer: 9 calls, 68,852 tokens, ended complete.
- **Requirements covered:** REL-R-2 (S-2.1 incl. the BUT clause, S-2.2), REL-R-3 (S-3.1, sheet side), REL-N-2.
- **Running totals:** 2 tasks with PASS. LOC: about 217 (REL-T-1 +40, REL-T-2 +177) against a budget of about 140. **Tripwire exceeded.** Review rounds: 2 of 4.

### REL-T-3: Client summary column and picker option — PASS, held at the budget tripwire

- **Date:** 2026-12-03
- **Final status:** PASS on attempt 1, after 2 continuations. The `[x]` is held until the user answers the budget tripwire.
- **Skills:** `angular-developer`.
- **Effort:** medium.
- **continuations:** 2.
  1. Case 4 was owed because design P-1 had no full column list.
  2. Case 4 was rebased onto the expanded export list.

#### Attempt 1 (`akili-implementer`, same worker resumed by message for both continuations)

- **Files changed:**
  - `onecgiar-pr-client/src/app/pages/results/pages/results-outlet/pages/results-list/components/results-list-filters/results-list-filters.component.ts` (+4/−2, 3 hunks):
    - The `wscols` entry `{ header: 'Lead Center', key: 'lead_center', width: 20 }` goes right after `centers`.
    - In `P25_OPTIONAL_EXPORT_SECTIONS`, `result_lead` is replaced by `lead_center` at the same position.
    - In `P25_COLUMN_LABEL_OVERRIDES`, `result_lead` is removed and `lead_center: 'Lead Center'` is added.
  - `.../results-list-filters.component.spec.ts` (+140): 4 cases. Case 4 holds `P25_VIEW_COLUMNS`, the 99 columns from design Appendix A.
- **Execute-time spec edit (Leader, 2026-12-03):** design.md gained "Appendix A: P-1 column snapshot". It is the `SHOW COLUMNS FROM result_phase_2025_excel` output from the `.env` DB: 99 columns, with neither `result_lead` nor `lead_center`. The P-1 row now says "(full list: Appendix A)".
  - **Reason:** case 4's Disqualifier requires the view list to come from P-1's `SHOW COLUMNS`, and P-1 recorded only the absence of `result_lead`.
  - This adds evidence only. The meaning of P-1 and of every requirement is unchanged.
- **Continuation 1 result:** case 4 went red on `section_5_metadata`. The Implementer correctly reported it as a blocker and did not change any list.
- **Leader adjudication:** this was not a defect and not a Pivot.
  - `section_5_metadata` is a client-only flag. `expandP25SelectedColumnsForExport` (component.ts:1058-1065) replaces it with `s7_*` view columns before the request.
  - S-4.1's "no column the export cannot fill" therefore applies to the expanded export list.
  - Case 4 was rebased onto that list. It calls the real private method with no indicator filter, which gives the maximal `s7_*` set, and adds an assertion that `section_5_metadata` is absent.
- **Red run (before the change, on the assertion):**
  - Baseline: `grep -c lead_center component.ts` → 0.
  - Case 1: `Expected: 23 / Received: -1`.
  - Cases 2 and 3: `toContain("lead_center")` failed.
  - Case 4: with `result_lead` present, red on `["result_lead"]`.
- **Falsifiers (each reverted):**
  - Leaving `result_lead` in the list: case 2 red (`not "result_lead"`) and case 4 red (`["result_lead"]`).
  - Appending the column at the end of `wscols`: case 1 red (`Expected: 23 / Received: 28`).
- **Verification:**
  - Component spec: 105/105 pass.
  - Full client Jest: 715 suites, 15756 tests, all green.
  - `ng build`: green. The component .ts has not changed since.
- **Evidence re-run (Leader inline):**
  - Component spec: 105/105.
  - The component diff is exactly 3 hunks.
  - Result: **VERIFIED**.
- **Reviewer (`akili-reviewer`, lens checklist): `STATUS: PASS`.**
  - REL-R-1: the position is found relative to `centers` (P-8).
  - S-4.1: THEN, BUT and AND IT MUST are all covered.
  - The Leader's case-4 ruling is upheld: the expanded list is what `confirmP25ColumnsAndExport` sends (:1036), and the run with no filter is the strictest case.
  - `P25_VIEW_COLUMNS` matches Appendix A exactly, 99 entries in order.
  - P-9 holds.
  - There is no folder `CLAUDE.md` below `results-list/`.
  - There is no template or token change.
- **ADVISORY:** none.
- **Not Done / Assumptions (Implementer):**
  - Cypress `results-list.cy.ts` was not run, because the local stack was down. This is an assumption, not an owed item.
  - The manual Excel download is carried to `/akili-validate`.
- **spawns:**
  - implementer (initial + 2 continuations): 55 calls, 140,798 tokens, ended complete.
  - reviewer: 10 calls, 74,300 tokens, ended complete.
- **Requirements covered:** REL-R-1 (column presence and position), REL-R-2 (picker side), REL-R-4 (S-4.1 incl. BUT and AND IT MUST).

## Budget tripwire — escalated to the user (2026-12-03)

> No mandate widens pre-approval: an owner brief that says "never stop" or "treat every gate as approved" pre-approves routine gates only. The exceptions in `/akili-propose` Step 1 *Approval Mode* (HALT, Pivot, budget tripwire, `FATAL_FAIL`, `PRODUCT_BUG`, destructive actions) still stop, and the stop message quotes this sentence.

| Measure | Budget (design.md) | Actual | Delta |
|---|---|---|---|
| Tasks | 3 | 3, all with PASS | 0 |
| LOC, code | ~31 (server ~25, client ~6) | ~36 (REL-T-1 18, REL-T-2 14, REL-T-3 4) | +5 |
| LOC, tests | ~105 (server ~60, client ~45) | ~325 (REL-T-1 22, REL-T-2 163, REL-T-3 140) | +220 |
| LOC, total | ~140 | ~361 | **+221 (about 2.6×)** |
| Review rounds | 4 | 3 | −1 |

- **Cause:** test fixtures.
  - REL-T-2 needed a full export-job harness, with an ExcelJS spy and basic and view rows, to prove the `results_id` merge against the Disqualifier.
  - REL-T-3's case 4 inlines the 99-column view snapshot, about 100 lines of data.
  - The production code is on budget.
- **Status:** REL-T-2 and REL-T-3 both have a PASS. Their `[x]` waits for the user's decision.

**User decision (2026-12-03):** the user delegated the choice to the Leader ("haz lo que mejor recomiendes"). The Leader recommended **accepting the overrun as-is**, and the delegation stands as approval.
- The production code is on budget: ~36 lines against ~31 planned.
- The whole overrun is test fixtures, and each of them proves something specific: REL-T-2's harness covers the Disqualifier, and REL-T-3's 99-column list is the source of truth for S-4.1.
- Trimming them would cost another review round and change no behaviour.

REL-T-2 and REL-T-3 are now closed as `[x]`.
- **Lesson for kaizen:** for export changes, the test estimate should include the fixture harness and any inlined schema snapshot.

## Summary — all tasks complete (2026-12-03)

| Task | Result | Attempts | Review |
|---|---|---|---|
| REL-T-1 `lead_center` in the basic report query | PASS | 1 (blocked once: DB unreachable until the VPN was connected) | Reviewer PASS + DB gate |
| REL-T-2 P25 merge by `results_id` + header label | PASS | 1 | Reviewer PASS |
| REL-T-3 summary column + picker `lead_center` | PASS | 1 (2 continuations) | Reviewer PASS |

- **Totals:**
  - LOC: ~361 (code ~36, tests ~325) against ~140. The overrun was accepted by the user.
  - Review rounds: 3 of 4.
- **Carried to `/akili-validate`:**
  - Manual download of both Excel files, for P25 and for one earlier phase.
  - Cypress `results-list.cy.ts`.
  - The acronym fallback, since the dev DB has no blank-acronym lead.
- **For the PR text:**
  - `/api/bilateral/*` is unchanged (REL-N-4).
  - Client and server ship together.
- **Not committed:** AGENTS.md says to commit only on request.
- **Kaizen candidates (from advisories):**
  - `LIMIT 1` without `ORDER BY` in the lead rule, at both sites.
  - The lead rule is duplicated in 5 places.
  - The test estimate for export changes should include fixtures.
- **Session environment notes:**
  - Node 20 is needed through `C:\nvm4w\nodejs`.
  - The `.env` DB needs the VPN.
  - Parallel server and client Jest runs can run out of memory.
