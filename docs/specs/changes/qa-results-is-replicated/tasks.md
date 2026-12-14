# Tasks: `is_replicated` on the QA results feed list item

| Field | Value |
|---|---|
| Spec Path | `changes/qa-results-is-replicated` |
| Depth | Lite · 1 task · ≈ 70 LOC · 1 review round |
| Branch | `feat/qa-results-is-replicated` (worktree `D:\PRMS\onecgiar_pr-replicated`) |

## Coverage

| Clause | Task |
|---|---|
| QRI-R-1: boolean on every item; `1` → `true`, `0`/`NULL` → `false`; never `null`/absent | T-1 |
| Scenario: `AND IT MUST` be a JSON boolean, never `1`/`0`/`"1"`/`null` | T-1 (strict `toBe` on the mapped values) |
| Scenario: `BUT` order and the other fields must NOT change | T-1 (existing QRF order/paging tests unedited, shape pins gain only the key) |
| QRI-R-2: count, breakdown, filters, errors, `catalog_version`, `details` unchanged | T-1 (no edit outside `findPage` select/mapping; existing suites pass) |
| QRI-R-3: doc row, example, v1.42 log entry | T-1 |

## T-1: Send `is_replicated` on each list item and document it

- **Status:** [ ]
- **Size:** S
- **Depends on:** none
- **Requirements:** QRI-R-1, QRI-R-2, QRI-R-3 (all clauses above)
- **Design refs:** design.md § 2, DD-1, DD-2, § 4 (P-5, P-7, P-8), § 5
- **Scope:**
  - `onecgiar-pr-server/src/api/qa-catalog/qa-results.repository.ts`: select `r.is_replicated` in `findPage`, map it with `Number(raw) === 1`, add `is_replicated: boolean` to `EligibleResultRow`. Leave `count`, `breakdown`, `buildEligibility` and the order alone.
  - `qa-results.repository.spec.ts`: a new mapping test, and the `:145-160` pin plus its stubs (`:127-143`, carrying `1`/`0`).
  - `qa-results.service.spec.ts`: the `row()` stub (`:21-37`) and the `:135-141` pin.
  - `onecgiar-pr-server/docs/qa-catalog.en.md`: the example at `:394-402`, the table at `:414-418`, and a v1.42 row after `:874`.
  - Backend route: Data → nestjs-data; tests → nestjs-testing. Test-first is not assigned.
- **Tests:** Repository: rows with `is_replicated` `1`, `0`, `null` and `"0"` map to `true`, `false`, `false` and `false`, asserted with `toBe`. The SQL text passed to `dataSource.query` contains `r.is_replicated`. The existing order, paging, params, count and breakdown tests pass unedited.
- **Verification:** run from `onecgiar-pr-server`: `npx jest src/api/qa-catalog`, then `npm run build`, then `npm run lint`. After that, `grep -n "items\[\].is_replicated\|v1.42" docs/qa-catalog.en.md` should return 2 or more hits.
- **Falsifier:**
  - (1) Replace the mapping with `Boolean(row.is_replicated)`. The `"0"` case should then read `true` and the test goes red.
  - (2) Drop `r.is_replicated` from the SELECT. The SQL-text assertion goes red, and the `1` row on the pin reads `false`.
  - (3) Leave the `row()` stub without the field. jest should fail with TS2741 in `qa-results.service.spec.ts`, while `npm run build` stays green, which is P-8.
- **Red run:** predicted, because the mapping test does not exist yet (greenfield artifact, observed in T-1). Before the production edit, write the new test and run it against the current code. The expected red is `expected true, received undefined` on the `1` row. Quote it verbatim in `execution.md`.
- **Disqualifier:**
  - The mapping test uses only `1` and `0`. Both `Boolean()` and `Number()===1` agree on those, so that fixture is inert.
  - Any existing assertion in the QRF suites is edited other than to add `is_replicated` to the two shape pins.
  - The verification ran only `npm run build`, which cannot see spec type drift.
- **Consumers:** `qa-results.repository.spec.ts:145-160`; `qa-results.service.spec.ts:21-37`, `:135-141`. External: QA `reporting-results-feed.client.ts:191-204` (ignores the new key, no change).
- **Review:** checklist. Small diff, but it changes a shared response contract, so it is not skip-eligible.
- **Done when:**
  - The red run and falsifiers (1) to (3) are observed and quoted.
  - `npx jest src/api/qa-catalog`, `npm run build` and `npm run lint` are all green.
  - The doc carries the row, the example and v1.42 with "additive only, `catalog_version` unchanged".
  - Santi's TEST spot-check (one replicated and one new result per type) is recorded before the merge.
- **Skills:** nestjs-data, nestjs-testing
