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
