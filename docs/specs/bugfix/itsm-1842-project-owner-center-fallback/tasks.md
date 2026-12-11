# Tasks — Project owner Center fallback (ITSM-1842)

## 1. Scope

| Field | Value |
|---|---|
| Spec Path | `bugfix/itsm-1842-project-owner-center-fallback` |
| Depth | Lite · Bug Mode |
| Inputs | `requirements.md`, `design.md`, `judgment.md` (APPROVED) |
| Branch / worktree | `bugfix/itsm-1842-project-owner-center-fallback` · `D:\PRMS\onecgiar_pr-itsm-1842` |
| Estimated LOC | ~40 prod + ~90 test |

## 2. Pre-flight

- [ ] Worktree on `origin/staging` (`d7ed0f2d8`) and clean except this spec folder.
- [ ] `node_modules` available in `onecgiar-pr-server` of the worktree (install or link before running Jest).

## 3. Task list

### POC-T-1 — Alias fallback for the owner Center in the three project-list queries (regression-first)

| Field | Value |
|---|---|
| Status | [x] done 2026-12-11 (Reviewer PASS + HITL TEST) |
| Size | S |
| Depends on | — |
| Requirements | POC-FR-1 (SC-1, SC-2, SC-3 incl. every BUT / AND IT MUST), POC-FR-2, NFR Security/Performance/Compatibility/DB |
| Design | §1, §1A P-4/P-5/P-8/P-9/P-11, §5 steps 1–6, §10, POC-DD-1/DD-2 |
| Skills | `nestjs-expert`, `tdd` |
| Review | `full` — SQL in three repositories + param-order contract; the defect class "valid in mocks, invalid in MySQL" is only covered by the HITL TEST check |

**Scope**

- Backend route: `nestjs-expert` · test-first (`tdd`).
- New pure helper in `onecgiar-pr-server/src/api/bilateral/utils/` (beside `project-owner-center.util.ts`) that, given the project alias, the center alias and an optional schema prefix, returns the `LEFT JOIN … clarisa_center <center> ON <project>.organization_code IS NULL AND (<one (acronym = ? AND code = ?) per W3_CENTER_ACRONYM_TO_CLARISA_CENTER_CODE entry, OR-joined; FALSE when empty>)` fragment and its flat params in map order (design §5 step 1–2; POC-FR-2).
- `aow-bilateral.repository.ts` `findBilateralProjectById` (`:1542`) and `findBilateralProjectsByProgramOfficialCode` (`:1578`, schema `${env.DB_NAME}.`), and `clarisa-projects.repository.ts` `findApprovedProjectsByProgramCode` (`:58`): insert the helper's join before the institutions join, change that join to `ci.id = COALESCE(cp.organization_code, cc_alias.institutionId)`, prepend the alias params. SELECT list, WHERE, ORDER BY unchanged (SC-1 BUT). Never put `?` in SQL comments (P-9).
- Tests: helper spec (condition text, params order = map order, empty map → `FALSE`/no params); per query in `aow-bilateral.repository.spec.ts` and `clarisa-projects.repository.spec.ts`: exact substrings `cp.organization_code IS NULL AND (` and `COALESCE(cp.organization_code, cc_alias.institutionId)`, exact params array `[...aliasParams, <existing params>]`; update the three pinned params arrays (P-8: `aow-bilateral.repository.spec.ts:371-374`, `:400-403`; `clarisa-projects.repository.spec.ts:56`); keep the existing CLARISA-id assertions at `aow-bilateral.repository.spec.ts:2320-2337` green.

**Verification**

- `cd onecgiar-pr-server && npx jest src/api/bilateral/utils src/api/results/results-toc-results/repositories/aow-bilateral.repository.spec.ts src/clarisa/clarisa-projects --silent --reporters=summary --maxWorkers=2`
- `npx tsc --noEmit -p onecgiar-pr-server` (compile gate) and `npx eslint` on the touched files `--quiet`.
- HITL (Santiago, **TEST** DB): for each of the 3 queries run the new SELECT with real params and check SC-1 (a CIAT NULL-code project → CIAT (Alliance) `organization_*`), SC-2 (a coded project → its own institution, even with an acronym set), SC-3 (`clarisa_center` rows CENTER-02/03; a NULL-code row with an unmapped/NULL acronym, if any → NULL), row count before = after. The Implementer prepares these three SQL statements (with literal params, labelled **TEST**) in `execution.md`.

| Verification field | Value |
|---|---|
| Falsifier | (a) Revert the repository changes → the new per-query tests go red on the missing guard/COALESCE substrings and on the params arrays. (b) Mutation: swap to `COALESCE(cc_alias.institutionId, cp.organization_code)` → the exact-substring assert goes red (SC-2). (c) Mutation: drop `cp.organization_code IS NULL AND` → guard assert goes red. (d) Mutation: append alias params after the existing ones → exact-params assert goes red (P-9). (e) Assign a non-array to the helper's params type → `tsc` red. Each executed against the post-change code and quoted in `execution.md` |
| Red run | Baseline observed 2026-12-09 at `d7ed0f2d8`: `grep -c "COALESCE(cp.organization_code, cc_alias.institutionId)\|cp.organization_code IS NULL AND ("` → `aow-bilateral.repository.ts:0`, `clarisa-projects.repository.ts:0`. The new tests are greenfield: `predicted — greenfield artifact (observed in POC-T-1)`; the Implementer writes them first, runs them on unchanged repositories and quotes the assertion-level red (an "expected substring … not found"/params mismatch, not a setup error) in `execution.md` before the fix |
| Disqualifier | A red caused by setup, a missing module or a mock not being called is not a red. A green that only checks `toContain('COALESCE')` or `toContain('clarisa_center')` is not evidence (passes mutation b). Mock-only greens never prove MySQL validity: without the HITL TEST check, SC-1..3 in the real DB stay unproven and the task is reported as such, not as done |
| Consumers | Tests: `aow-bilateral.repository.spec.ts:369/395/2325-2326`, `clarisa-projects.repository.spec.ts:44-73`, `results-framework-reporting.service.spec.ts:4852-4924` (mocks the repositories; should stay green untouched), `lab-report-form.tabs.cy.ts:189` (stub, untouched). Runtime readers (design P-7): `rd-contributors-and-partners.component.ts:1410/1440/1473`, `aow-hlo-create-modal.component.html:416`, `lab-report-form.component.ts:1045`, `entity-aow.service.ts:340`, dedup `results-framework-reporting.service.ts:1620-1632` |

**Done criteria**

- [ ] Assertion-level red quoted before the fix; falsifiers (a)–(e) executed and quoted after.
- [ ] Targeted Jest + `tsc` + eslint green.
- [ ] Response shape unchanged (no new SELECT column); `organization_code` still the raw column.
- [ ] HITL TEST check results recorded in `execution.md` (SC-1, SC-2, SC-3, row counts × 3 queries).
- [ ] PR text: `/api/bilateral/*` unchanged (AGENTS.md §6); derived-Center lock not part of this fix (P-12).

## 4. Dependency graph

`POC-T-1` (single task).

## 5. Coverage (scenario/clause → task)

| Clause | Owner |
|---|---|
| SC-1 THEN (CENTER-03 institution) / AND IT MUST (`organization_code` NULL) / BUT (fields, count, order) | POC-T-1 (unit asserts + HITL row count) |
| SC-2 THEN / BUT (no alias when coded) | POC-T-1 (guard + COALESCE-order asserts, HITL SC-2) |
| SC-3 THEN / BUT (no guessing) | POC-T-1 (helper only maps map keys; HITL SC-3) |
| POC-FR-2 | POC-T-1 (helper reads the constant; helper spec) |
| NFRs | POC-T-1 (bound params, single join, shape, per-alias comparisons) |

## 6. Rollout

Commit on the bugfix branch → cherry-pick to `staging` (team flow; no PR into staging) → next release PR `staging → master`. After PROD deploy: check result 31983's CIAT (Alliance) pill, then reply on ITSM-1842.

## 8. Roll-back

Revert the single commit; no data or migration involved.
