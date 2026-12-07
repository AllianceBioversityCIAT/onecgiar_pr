# Tasks — Zero contribution passes the green check

## Document Control

| Field | Value |
|---|---|
| Spec Path | `bugfix/inc-169231-zero-contribution-green-check` |
| Depth | Lite · Bug Mode |
| Date | 2026-11-24 |

## Pre-flight

- Branch: `qa-development-2026-ss`. No commit without the user's go-ahead.
- Tests: `--maxWorkers=2`, scoped with `--testPathPattern`, one Jest run at a time on the machine.
- DB steps (TEST/PROD) are handed to the user; agents never run migrations against shared databases.

## Task list

### ZCG-T-1 — Migration plus regression spec (red → green)

| Field | Value |
|---|---|
| Status | `[x]` |
| Size | S |
| Depends on | — |
| Requirements | ZCG-R-1 (clause, NULL negative, all types), ZCG-R-2 (parity + `down`), ZCG-NFR-1, ZCG-NFR-2 |
| Design | §1, §3, §4, DD-1, DD-2, DD-3; P-5, P-6, P-7 |
| Skills | `nestjs-expert`, `tdd` |
| Review | `full` — the change redefines a live DB function that gates submission |

**Scope**
- Backend route: `nestjs-expert` (TypeORM migration) · test-first · stack: project conventions.
- First step (P-7): edit the QA catalog comment at `qa-catalog/definitions/sections/contributors-partners.ts:353` from "> 0" to "a non-NULL value, 0 included (INC-169231)". Then run `qa-catalog.snapshot.spec.ts` and `qa-catalog.contributors-partners.spec.ts`. If either goes red because of a content-hash change, stop and report it; a `catalog_version` bump is out of Lite scope.
- Write the new spec first: `api/results-framework-reporting/contributors-partners/contributor-partner-zero-contribution.migration.spec.ts`. It asserts on the newest migration's text:
  - (a) `up` has the `IS NOT NULL` clause and contains neither `contributing_indicator > 0` nor `result_type_id = 5 AND`;
  - (b) `up` with its `ZCG-ZERO` line restored equals the TKG body;
  - (c) `down` equals the TKG body plus the type-5 clause (the PROD body, P-1).
- Re-pin `contributor-partner-green-check.migration.spec.ts` to the TKG file by name instead of "newest" (P-5).
- Export `CONTRIBUTOR_PARTNER_WITH_GATE` from the TKG migration. Add `1793600000000-ZCG-ZeroContributionGreenCheck.ts`, which derives both bodies from it and throws unless the anchor occurs exactly once (DD-1).

**Verification**
- `npx jest --maxWorkers=2 --silent --reporters=summary --forceExit --testPathPattern "contributor-partner-(green-check|zero-contribution)|qa-catalog\.(snapshot|contributors-partners)"`
- `npx tsc --noEmit -p tsconfig.json`
- `npx eslint <touched files> --quiet`

| Field | Value |
|---|---|
| Falsifier | (1) Replace the new clause with the TKG one (`> 0`): assertion (a) goes red. (2) Drop the type-5 clause from `down`: (c) goes red. (3) Change one other character in the derived body (for example `>= 2026` → `>= 2025`): (b) goes red. (4) Assign a non-string to the exported constant: `tsc` goes red |
| Red run | Baseline observed 2026-11-24 at `9ec67b4f2`: the newest function migration is TKG, and `grep -c "contributing_indicator > 0" migrations/1792100000000-TKG-TocKpiOptionalGreenCheck.ts` → `1`, `grep -c "contributing_indicator IS NOT NULL" …` → `0`. So assertion (a), run before the migration exists, fails on its clause assertion. The Implementer quotes the actual Jest red (the assertion message, not a setup error) in `execution.md` before writing the migration |
| Disqualifier | A red caused by the spec not finding any migration, or by a `require` error, is not the assertion-level red. A green that leaves the TKG spec still reading "newest" does not satisfy NFR-2. These are text assertions: they prove nothing about MySQL acceptance or real rows (that is T-2) |
| Consumers | `contributor-partner-green-check.migration.spec.ts` (re-pinned); `qa-catalog.snapshot.spec.ts`, `qa-catalog.contributors-partners.spec.ts` (comment edit). Comments only: `bilateral-projects.service.ts:95` and client `rd-contributors-and-partners/CLAUDE.md` (no change) |

**Done:** the observed red is quoted; all listed specs are green; `tsc` and lint are clean; P-7 is settled and recorded.

### ZCG-T-2 — Real-data check on TEST, then PROD (user-run)

| Field | Value |
|---|---|
| Status | `[x]` (closed 2026-12-04; steps 1–3 superseded, step 4 PASS — see execution.md) |
| Size | S |
| Depends on | ZCG-T-1 |
| Requirements | ZCG-R-1 (INC case on real rows), ZCG-R-3 |
| Design | DD-3, §7 |
| Skills | — |
| Review | `checklist` — data verification, no code |

**Scope** (the agent writes the SQL inline in chat, stating the environment and that it is read-only; the user runs it):
1. On TEST, before the migration: snapshot `id, result_type_id, validation_contributor_partner_P25(id)` for every active result of phase year 2026 into a backup table.
2. The user runs `migration:run` on TEST.
3. Run the same query and diff it: list the 0→1 and the 1→0 rows. Every 1→0 row gets its cause (expected: type-5 tabs that relied on the bypass, DD-3). A non-empty 1→0 list stops the work for a user decision before PROD.
4. After the PROD deploy: `validation_contributor_partner_P25(34799)` returns 1 (31443), unless the partners block is still red, which the agent reports separately (proposal, residual risk).

| Field | Value |
|---|---|
| Falsifier | A TEST result with contribution 0 whose value stays 0 after the migration (with planned_result = 1 and narrative/partners OK) means the fix did not land |
| Red run | Observed in PROD 2026-11-24: `validation_contributor_partner_P25(34799)` → `0` with `contributing_indicator = 0` |
| Disqualifier | A diff taken against a TEST database where other migrations were applied in between is not attributable to this one. Re-snapshot if anything else ran |
| Consumers | n/a |

**Done:** the TEST diff is recorded in `execution.md` (counts of 0→1 and 1→0, with the 1→0 rows explained or escalated), and the PROD value for 34799 is recorded.

## Dependency graph

ZCG-T-1 → ZCG-T-2

## Coverage

| Clause | Task |
|---|---|
| R-1 THEN (INC case passes) | T-1 (a), T-2 step 4 |
| R-1 AND IT MUST (all types, type 5 included) | T-1 (a): no type-5 special case; T-2 diff |
| R-1 BUT (NULL still fails) | T-1 (a): the `IS NOT NULL` clause; T-2 step 3 (no NULL row flips to 1) |
| R-2 THEN/AND (parity, `down` = PROD) | T-1 (b), (c) |
| R-2 BUT (nothing else changes) | T-1 (b) |
| R-3 THEN / AND IT MUST | T-2 steps 1–3 |
| NFR-1 | T-1 (c) |
| NFR-2 | T-1 (TKG spec re-pin) |
