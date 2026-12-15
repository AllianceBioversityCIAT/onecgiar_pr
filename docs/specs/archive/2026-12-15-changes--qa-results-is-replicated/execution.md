# Execution: `is_replicated` on the QA results feed list item

## Document Control

| Field | Value |
|---|---|
| Spec Path | `changes/qa-results-is-replicated` |
| Branch | `feat/qa-results-is-replicated` (worktree `D:\PRMS\onecgiar_pr-replicated`) |
| Approval Mode | `gated` |
| Leader | Claude Opus 5.5 (T1) |
| Started | 2026-12-14 |

## Task Execution History

### T-1: Send `is_replicated` on each list item and document it

- **Final status:** PASS (attempt 2)
- **Date:** 2026-12-14
- **Implementer attempts:** 2 (plus one earlier worker that died without a report; its diff became attempt 1's starting state via runtime ladder rung 4)
- **Requirements covered:** QRI-R-1, QRI-R-2, QRI-R-3
- **Skills assigned:** nestjs-data, nestjs-testing (from tasks.md; no deviation)

#### Attempt 1

- **runtime events:** idle-without-report ×1 (a prior worker died before reporting; its uncommitted diff was in the tree) → rung 4 (fresh worker audited the partial diff and continued)
- **Files changed:** `onecgiar-pr-server/src/api/qa-catalog/qa-results.repository.ts`, `qa-results.repository.spec.ts`, `qa-results.service.spec.ts`, `onecgiar-pr-server/docs/qa-catalog.en.md`
- **Red run:** observed. `qa-results.repository.ts` was reset to HEAD with a type-compatible `is_replicated: undefined as unknown as boolean` line added, because plain HEAD fails to compile with TS2741 under ts-jest. Output:
  ```
  × selects r.is_replicated in the page SQL
  × maps 1 / 0 / null / "0" to true / false / false / false
    Expected substring: "r.is_replicated"
    Expected: true
    Received: undefined
  Tests:       2 failed, 32 skipped, 34 total
  ```
- **Falsifier (1)** `Boolean(row.is_replicated)`: `× maps 1 / 0 / null / "0" …  Expected: false  Received: true`. Red.
- **Falsifier (2)** SELECT column dropped: `× selects r.is_replicated in the page SQL  Expected substring: "r.is_replicated"`. Red.
- **Falsifier (3)** stub field removed: `qa-results.service.spec.ts:30:16 - error TS2741: Property 'is_replicated' is missing in type … but required in type 'FakeRow'.` The suite fails. The "`npm run build` stays green" half was **not re-run under the mutation**. It is inferred from P-8 (`tsconfig.build.json` excludes specs), not observed.
- **Implementer verification:**
  - `npx jest src/api/qa-catalog`: 60/61 suites and 1372/1373 tests pass. The single failure is `qa-catalog.snapshot.spec.ts` › "committed snapshot is current", a CRLF/LF artefact. Its files are untouched vs HEAD and `core.autocrlf=true`, so it predates this diff and is unrelated.
  - `npm run build`: exit 0.
  - `npm run lint` (`--fix`): exit 0. It auto-edited an unrelated spec, which was reverted. It **also silently deleted an unrelated `eslint-disable` comment in `qa-results.repository.ts`**, which caused the FAIL below.
  - doc grep: 2 hits.
- **Evidence re-run (Leader inline):** VERIFIED. qa-results suites 7/7 and 104/104 pass; `npm run build` exit 0; `npx eslint "src/api/qa-catalog/**/*.ts" --quiet` exit 0; doc grep 2 hits; snapshot spec fails with its files untouched vs HEAD.
- **Reviewer verdict:** FAIL. Full report:
  > 1. **Discovered Issue:** The diff removes `// eslint-disable-next-line @typescript-eslint/no-explicit-any` above `query(sql: string, parameters?: any[]): Promise<any>;` in `QaQueryExecutor` (diff line 108). This is out of task scope. The rule is `'off'` in `onecgiar-pr-server/eslint.config.mjs:49`, so lint is unaffected, but it is an unrelated edit to a shared exported interface.
  > **Violated Rule:** tasks.md T-1 Scope (only `findPage` select/mapping + `EligibleResultRow`); Coverage row QRI-R-2 "no edit outside `findPage` select/mapping"; reviewer contract (Stability & Integrity: unrelated comments preserved).
  > **Remediation Suggestion:** Restore the removed line verbatim directly above `query(...)` in `QaQueryExecutor`. Re-run only the qa-results suites and the scoped eslint. No other change.
- **ADVISORY (attempt 1 Reviewer):**
  - RELIABILITY: falsifier (3)'s build half was inferred from P-8, not observed (recorded above).
  - READABILITY: in the mapping, `is_replicated` sits between `result_code` and `program`; the doc example lists it last. Cosmetic, since JSON key order has no meaning. Not acted on.
  - PROCESS: the task names `npm run lint` (which runs `--fix`). The verification of record is the scoped `npx eslint "src/api/qa-catalog/**/*.ts" --quiet`, which covers every changed file and does not mutate the tree.
  - Santi's TEST spot-check (Done-when) is still open, as a pre-merge HITL check.

#### Attempt 2 (effort bumped medium → high)

- **Files changed:** `onecgiar-pr-server/src/api/qa-catalog/qa-results.repository.ts`. The removed `// eslint-disable-next-line @typescript-eslint/no-explicit-any` line is restored above `query(...)` in `QaQueryExecutor`.
- **Implementer verification:** qa-results suites 7/7 and 104/104 pass; scoped eslint exit 0; `git diff HEAD … | grep eslint-disable` is empty; `git status` shows only the 4 T-1 files. No `--fix` was run.
- **Evidence re-run (Leader inline):** VERIFIED. 104/104 tests pass; scoped eslint exit 0; `npm run build` exit 0; diff stat is 4 files, +46 / −1 (the −1 is the doc example's `submitted_at` line, which gains a comma).
- **Reviewer verdict:** PASS. "The prior FAIL is resolved, the diff has no other out-of-scope edits, and conformance with QRI-R-1..R-3, design.md § 2 / DD-1 / DD-2 / § 5 still holds." No advisories.

- **spawns:** implementer (died, prior session) not reported by host, ended died; implementer 28 calls, 104155 tokens, ended complete; reviewer 8 calls, 44239 tokens, ended fail; implementer 5 calls, 87860 tokens, ended complete; reviewer not reported by host, ended complete
- **Decisions made:** The verification of record for lint is the scoped non-fixing eslint, because `npm run lint` runs `--fix` and mutated unrelated code. The snapshot-spec CRLF failure is classed as pre-existing and environmental; CI (Linux) is expected to pass it, not yet observed. No spec documents were edited.
- **Issues encountered:** a prior worker died without a report; `npm run lint --fix` side effects; a Windows CRLF snapshot mismatch.
- **Budget:** 1 task / 1 planned → actual 1 task, ~47 LOC changed (budget ≈ 70), **2 review rounds vs 1 planned**. One round over, caused by the lint `--fix` side effect, not by the spec. Below a material overrun; reported at the gate.
- **Open (pre-merge, HITL):** Santi's TEST spot-check, one replicated and one new result per type. This needs the branch deployed to TEST first.
- **TEST evidence (2026-12-15, deploy `c4697b8a4` to prtest via run 49447024427, green):**
  - **false path: observed.** QA on qatest loaded 4 new results from prtest into timeline 57. All 4 arrived with `is_replicated = false`: result_code 10206, 10207, 10208 (innovation_development) and 10209 (innovation_use), SP02. Reported by the QA coordination session.
  - **true path: not observable on TEST.** Santi ran the feed-scope query on the **PRTEST DB** (active, Submitted, source `Result`, phase 2026, modules 1/2, lead program). Every one of the 149 results reads false, across the 10 result types: replicated_true = 0 per type (types 1:11, 2:9, 4:3, 5:51, 6:7, 7:57, 8:2, 9:4, 10:1, 11:3). TEST holds no Submitted replicated 2026 result, so the true branch is covered by the unit tests (`1` → `true`, red-run and falsifier verified) and is open for a live check.
  - **true path: observed with a forced value (2026-12-15).** Santi set `is_replicated = 1` on result_id 11142 / result_code 8674 (SP03, capacity sharing) in the **PRTEST DB** as a temporary test value. He then called `GET https://prtest-back.ciat.cgiar.org/api/qa/results?phase_year=2026&program_codes=SP03&page_size=200` with the QA key (not recorded). The item came back as `8674 capacity_sharing is_replicated: True`, a boolean. This proves the deployed select-and-map path end to end on TEST. It does not prove that the Reporting replication flow sets the column, which is pre-existing behaviour (`result.repository.ts:144`). A first attempt on 10188 (id 12656) was dropped because QA's loader skips results already in a timeline. Revert owed on the PRTEST DB: 8674 and 10188 back to `0` (8674 possibly kept until QA's timeline 58 round-2 load).
- **Final verification:** PASS. `npx jest src/api/qa-catalog/qa-results` 104/104, `npm run build` 0, scoped eslint 0, doc grep 2.
