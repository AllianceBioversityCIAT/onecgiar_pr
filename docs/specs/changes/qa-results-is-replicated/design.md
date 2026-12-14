# Design: `is_replicated` on the QA results feed list item

| Field | Value |
|---|---|
| Spec Path | `changes/qa-results-is-replicated` |
| Depth | Lite (re-checked against this design in § 6) |
| Verified at | `b206be7ab` (branch `feat/qa-results-is-replicated`, from `origin/staging`) |
| Skills | nestjs-data (query), nestjs-testing (repository spec). Backend route: Data → nestjs-data; test-first not assigned |

## 1. Summary

One column is added to the list query and one boolean to the item type. The response type is an alias of the repository row, so no separate DTO change is needed. Two existing exact-shape pins gain the key and one test fixture stub gains the field. The contract doc goes to v1.42. Covers `QRI-R-1` to `QRI-R-3`.

## 2. Change

| Where | What | Req |
|---|---|---|
| `qa-results.repository.ts` `findPage` SQL | Also select `r.is_replicated` | QRI-R-1 |
| `qa-results.repository.ts` row mapping | `is_replicated` = true only when the raw value is numerically 1. `0`, `NULL` and absent all give `false` | QRI-R-1 |
| `EligibleResultRow` | Add `is_replicated: boolean` (the response type `QaResultsListItem` aliases it) | QRI-R-1 |
| `count`, `breakdown`, `buildEligibility`, order, params | Untouched | QRI-R-2 |
| `docs/qa-catalog.en.md` | Example item, `items[].is_replicated` row, v1.42 change-log row ("additive only, `catalog_version` unchanged") | QRI-R-3 |

## 3. Design decisions

- **DD-1: map by numeric 1, not by truthiness.** The column is TypeORM `boolean`, which MySQL stores as `tinyint(1)`, so the raw `dataSource.query` returns the number `0`/`1`, or `null` (P-7). `Number(raw) === 1` is true for `1` and false for `0`, `null` and `undefined`. As a defensive extra it also handles a string `"1"`/`"0"`, where a plain `Boolean(raw)` would turn `"0"` into `true`. A Buffer (`bit(1)`) is **not** handled, because `Number(Buffer)` is `NaN`, which gives `false`. The column is not `bit`, so this is out of scope. The repository test stubs `1`, `0`, `null` and `"0"`.
- **DD-2: `catalog_version` stays.** No catalog definition changes. This follows the v1.41 precedent (`docs/qa-catalog.en.md:874`: values changed, no definition changed, no bump). The contrasting case is v1.40 (`:873`), where a catalog key was added and the version was bumped. Only definition changes bump the version.
- **DD-3: no new endpoint field on `details`.** Out of scope (`QRI-R-2`).

No decision reverts delivered behaviour, so no reversion challenge is needed (Step 2.3).

## 4. Premise Ledger

Count: 8 verified, 0 UNVERIFIED. P-7 and P-8 were added after Judgment Day round 1 (J-2, J-3).
Blast-radius triggers: `consumer` fired, because the response shape and an exported type change. `live-path` and `shared-state` do not apply: there is no user action or branch point, and no state is shared. The route has one dispatch: `qa-results.service.ts:79` (`readFeed`) → `:269` (`findPage`).

| # | Claim | Class | Citation (as run) | Verified at | If false | Settled by |
|---|---|---|---|---|---|---|
| P-1 | `result.is_replicated` is a nullable boolean column with default `false` | data-env | `src/api/results/entities/result.entity.ts:472-478` | b206be7ab | DD-1 mapping changes (High) | — |
| P-2 | The list query reads `result` as alias `r`, defined once in the shared FROM used by page, count and breakdown | location | `src/api/qa-catalog/qa-results.repository.ts:294` (`FROM result r`); used at `:119-125` (`r.id`, `r.result_code`) | b206be7ab | The column reference changes (Low) | — |
| P-3 | The response item type is an alias of the repository row, so one type edit covers both | existence | `src/api/qa-catalog/dto/qa-results-response.dto.ts:12` (`export type QaResultsListItem = EligibleResultRow`) | b206be7ab | A second type must be edited (Low) | — |
| P-4 | The list route reaches `findPage` only through `readFeed` | location | `qa-results.service.ts:79`, `:269` | b206be7ab | Another call site must map the field (Low) | — |
| P-5 | Consumers of the item shape, all in specs: (a) `qa-results.repository.spec.ts:145-160` pins the exact item list with `toEqual`; (b) `qa-results.service.spec.ts:21-37`, where the `row()` stub is typed `FakeRow extends EligibleResultRow` and must gain `is_replicated`; (c) `qa-results.service.spec.ts:135-141`, which pins `res.items[0]` with `toEqual` and must gain the key. No non-spec code builds the type. No e2e suite or snapshot reads the route | consumer | `grep -rn "submitted_at" src/api/qa-catalog --include=*.spec.ts` → `qa-results.service.spec.ts:35,140`, `qa-results.repository.spec.ts:83,115,124,151,158`; `grep -rn "EligibleResultRow\|QaResultsListItem" src` → repository, DTO, `qa-results.service.spec.ts` only; `grep -rln "api/qa/results" test` → no hit; `grep -rl submitted_at src/api/qa-catalog/__snapshots__` → no hit | b206be7ab | More files to update (Low) | — |
| P-6 | External consumer: the QA platform reads the list through a lenient adapter that maps named keys only and ignores unknown keys | consumer | `onecgiar_qa/server/src/ingestion/reporting-results-feed.client.ts:191-204`, re-run with `git show a5045fd2:<path>` | a5045fd2 (QA `origin/staging`) | A QA deploy is needed before this one (High) | — |
| P-7 | The column is TypeORM `boolean` (MySQL `tinyint(1)`). Raw queries return a number, because no `typeCast` override exists | data-env | `result.entity.ts:475` (`type: 'boolean'`); `src/config/orm.config.ts:8` (`type: 'mysql'`, no `extra`/`typeCast` option: `grep -n "extra\|bigNumber\|typeCast" src/config/orm.config.ts` → no hit); `grep -rn "typeCast" src` → no hit. `bigNumberStrings` (comments at `aow-bilateral.repository.ts:1257`) affects BIGINT only, not `tinyint` | b206be7ab | DD-1 mapping must change (High) | — |
| P-8 | `npm run build` does not compile specs, while ts-jest type-checks them | data-env | `tsconfig.build.json:3` (`exclude` `**/*spec.ts`); `package.json:152-154` (ts-jest transform); `grep -n "isolatedModules\|diagnostics" package.json tsconfig*.json` → no hit | b206be7ab | Stub drift passes the compile gate unseen; jest is the gate (Low) | — |

## 5. Test plan

| Gate | Check |
|---|---|
| Mapping | New repository test: rows with `is_replicated` `1`, `0`, `null`, `"0"` → `true`, `false`, `false`, `false` with `toBe`. The SQL text contains `r.is_replicated` |
| Shape pins | The only allowed edits to existing assertions add the key to exact-shape pins: `qa-results.repository.spec.ts:145-160` (its row stubs carry `is_replicated` `1`/`0`, so the select-to-map path is exercised) and `qa-results.service.spec.ts:135-141` |
| Stubs | `qa-results.service.spec.ts:21-37` `row()` gains `is_replicated` (required, P-8). It is a fixture edit, not an assertion edit |
| Compile | `npm run build` covers production code only (P-8). Spec type drift is caught by jest (ts-jest) |
| Regression | `npx jest src/api/qa-catalog` passes |
| Doc | `qa-catalog.en.md`: example item `:394-402`, `items[]` table `:414-418`, v1.42 row after `:874` |

## 6. Budget

1 task · ≈ 70 LOC (≈ 10 production, ≈ 45 test, ≈ 15 doc) · 1 review round. This matches Lite.
