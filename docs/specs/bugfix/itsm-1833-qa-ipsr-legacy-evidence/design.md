# Design — QA export: IPSR step 3 legacy evidence fallback (ITSM-1833)

## 1. Document Control

| Field | Value |
|---|---|
| Spec Path | `bugfix/itsm-1833-qa-ipsr-legacy-evidence` |
| Depth | Lite · Bug Mode |
| Requirements | `requirements.md` (LEV-R-1..R-4, LEV-NFR-1..3), approved 2026-12-09 |
| Verified at | `14813b23d` |
| Stack skills | `nestjs`, `nestjs-testing`, `tdd`. The Skill Map's `nestjs-expert` is not an installed skill (JD-10). Backend route: lead `nestjs`. This is read-only value post-processing inside an existing service: no new endpoint, persistence or contract |
| Owner decisions (2026-12-09) | No `catalog_version` bump (definitions and hash unchanged); base branch `staging` (recommended, accepted with "Continue") |
| Judgment | `judgment.md`: round 1 applied, scoped re-judgment → `JUDGMENT: APPROVED ✅` (+ editorial citation fixes) |
| Status | approved r2 — 2026-12-09 (Santiago, "Continue" after judgment) |

## 2. Executive Summary

A new pure module, `values/ipsr-legacy-evidence.ts`, adds one step at the end of `QaResultsService.readValues()`. It runs after `resolveLookups` and before projection. The step reads the four legacy columns of the batch's active core and complementary elements in **one** `PlanQuery`, through the counted runner, wrapped in `readStage`. It then fills only evidence lists that are empty arrays and whose element has a non-blank legacy link.

- **Complementary items** are matched to their row through the existing `ELEMENT_ROWS` WeakMap.
- **The core** is matched by result id to the lowest-PK active role-1 row, the single core row the form uses.

Catalog definitions are not touched, so the snapshot, the hash and `catalog_version` stay the same.

## 3. Architecture Overview

```text
details() ─ guarded(readValues)                                   qa-results.service.ts:145-153
   readValues()                                                   :220-239
     readBaseValues → resolvePathFields → resolveElementPaths → resolveLookups
     └─► NEW applyIpsrLegacyEvidence(fields, ids, base.values, { run, keys })
              (only if an evidence-bearing field is in `fields`)
              readStage([evidence keys], 1 PlanQuery on result_by_innovation_package)
              fill empty core lists          (result id → lowest-PK active role-1 row)
              fill empty complementary lists (ELEMENT_ROWS(item)[pk])
   → project(f, normalize(...)) / collectLabels()                 :155-169 (unchanged)
```

## 4. Extended Directory Structure

| Path | Change |
|---|---|
| `onecgiar-pr-server/src/api/qa-catalog/values/ipsr-legacy-evidence.ts` | **new**: the fallback step (constants, query, merge) |
| `onecgiar-pr-server/src/api/qa-catalog/values/ipsr-legacy-evidence.spec.ts` | **new**: unit tests for LEV cases a–e, pairing, core row choice, description rule, query shape |
| `onecgiar-pr-server/src/api/qa-catalog/qa-results.service.ts` | one call in `readValues()` |
| `onecgiar-pr-server/src/api/qa-catalog/qa-results.ipsr-legacy-evidence.spec.ts` | **new**: end to end through `details()` with the real catalog: 28866-shaped fixture, mixed IPSR/non-IPSR batch, statement count, failure |
| `onecgiar-pr-server/src/api/qa-catalog/qa-results.ipsr-legacy-evidence.28866.spec.ts` | **new** (LEV-T-3): end to end over the shape of the PROD 28866 rows (core 2448 + complementary 2509–2517, token-free placeholder links); added to this table 2026-12-09 after validation |
| `onecgiar-pr-server/src/api/qa-catalog/definitions/sections/ipsr-step-3.ts` | header comment only (`:39-44`): state the fallback, and correct its stale form cite `:1030-1050` → `innovation-pathway-step-three.service.ts:1072-1091` in the comment only (the REASON string keeps its text) |
| `onecgiar-pr-server/src/api/qa-catalog/definitions/pending-catalog.ts` | comment only (`:28`). The `LEGACY_STEP3_EVIDENCE_REASON` string (`:33-34`) is **not** changed: a spec asserts it verbatim (`qa-catalog.ipsr-step-3.spec.ts:810`, JD-10) |
| `onecgiar-pr-server/docs/qa-catalog.en.md` | `:242` last sentence + one change-log row |

## 5. Data Model

No change. The step reads only these `result_by_innovation_package` columns: `result_by_innovation_package_id` (PK, `ipsr.entity.ts:24`), `result_innovation_package_id`, `ipsr_role_id`, `is_active`, `readinees_evidence_link`, `readiness_details_of_evidence`, `use_evidence_link` and `use_details_of_evidence`.

## 6. API Design

`POST /api/qa/results/details`: the response shape is unchanged. Values change only for empty step 3 evidence lists of elements that have a legacy link (LEV-R-1). `GET /api/qa/catalog` is unchanged.

## 7. Backend Module Design

| Concern | Decision |
|---|---|
| Trigger | The step runs when `fields` (the narrowed `toRead`, `qa-results.service.ts:133-143`) contains `ipsr_step_3.core.readiness_evidences`, `ipsr_step_3.core.use_evidences` or `ipsr_step_3.complementary_components`. Otherwise it issues no statement (LEV-R-3, NFR-1) |
| Query | One `PlanQuery` on table `result_by_innovation_package`. It selects the 8 columns of §5, where `result_innovation_package_id in <eligible batch ids>`, `is_active eq 1` and `ipsr_role_id in [1, 2]`, ordered by PK. It goes through the `run` passed to `readValues` (counted, generic-500 boundary) inside `readStage([the three keys], …)`, so a failure logs `fields=` like every other stage (JD-6) |
| Non-IPSR ids | They are sent in the same `in` list. They match no row, because `result_innovation_package_id` holds only package result ids. Their `own[coreKey]` may be `[]` (`resolvePathFields` is not type-filtered), so it stays `[]`, and projection drops keys that do not apply to their type (`:158-160`). A mixed-batch test covers this (JD-5) |
| Core match | Among role-1 rows with `result_innovation_package_id` = result id, take the **lowest PK**. This follows the form, which loads one core row with `findOne` (`innovation-pathway-step-three.service.ts:487-497`). That `findOne` has no `order`, so the lowest PK is the deterministic stand-in, and P-10 checks that PROD has no package with two active core rows. The list is filled only when `own[coreKey]` is an empty array. The rule is per **list**: with several core rows the path list is their union, and a non-empty union is never touched (JD-3) |
| Complementary match | For each object in `own['ipsr_step_3.complementary_components']` (array): `ELEMENT_ROWS.get(object)` gives the row, `row[pk]` its id (pk from `keys.primaryKey(table)`, as at `path.resolver.ts:420,431-432`), and that id is looked up in the rows just read. No hit leaves the object untouched |
| Emptiness | Only an **array of length 0** is filled. `undefined` or `null` is left as is |
| Legacy item | The glossary shape, with these 12 keys: `evidence_source`, `link`, `is_public_file`, `file_name`, `file_url`, six tags and `description`. These are exactly the evidence item subfields (`ipsr-step-3.ts:217-303`), so `project()` keeps them all. `link` is the trimmed string. `description` is the **stored value unchanged** when it contains a non-whitespace character, and `null` when the stored value is null, empty or whitespace only (JD-4). `file_url` is `null`, whereas a new-row Link item exports `file_url` = its link (the column `link` is shared, `ipsr-step-3.ts:255-262`); it is hidden by `visible_when` upload either way, and the contract doc note says so (JD-14) |
| Level mapping | readiness → `readinees_evidence_link` / `readiness_details_of_evidence`; use → `use_evidence_link` / `use_details_of_evidence`. The `readinees` misspelling is load-bearing |
| Errors | `readStage` turns a failure into a `PlanReadError`. `details()` already wraps `readValues` in `guarded`, which returns the generic 500 (LEV-R-3) |
| Accepted divergence | The feed calls a list "empty" when no active link row reaches an active type-7 evidence. The form decides over its own evidence query. Where a link row points to an inactive evidence, the feed may show the legacy link while the form shows something else. This is accepted and recorded in the doc note (JD-13) |

## 8. Frontend / UX Component Architecture

n/a — backend only.

## 9. Shared Contracts or Package Extensions

None. `ELEMENT_ROWS`, `PlanQuery` and `readStage` are reused unchanged.

## 10. Design Decisions

| DD | Decision | Requirement | Alternatives rejected |
|---|---|---|---|
| LEV-DD-1 | Post-read step in `readValues()`, in its own module | LEV-R-1..3 | A new declarative binding kind would change `types.ts`, the shape validator, the snapshot and the hash for one case (proposal option B). A backfill is forbidden (option C) |
| LEV-DD-2 | Match complementary items through `ELEMENT_ROWS` before projection | LEV-R-1 pairing | Adding the element id to the item changes the public shape. Matching by position breaks when filters differ |
| LEV-DD-3 | One `PlanQuery` through the counted runner inside `readStage` | NFR-1, NFR-3 | Raw SQL via `dataSource.query` would bypass the runner: no count, no test seam, no schema handling, no `fields=` in the log |
| LEV-DD-4 | Fill only empty arrays, never merge | LEV-R-2 | "Add the link if it is not already in the list": the dual-written first link may differ by trimming or case, which gives duplicates |
| LEV-DD-5 | No `catalog_version` bump. The change-log row says plainly that the values of legacy-only packages change with no revision bump, unlike 2026.38, which changed a binding inside the definitions (JD-7) | LEV-R-3/R-4 | Bump as in 2026.38: the owner asked not to bump when the shape does not change, and here the definitions and hash do not change |
| LEV-DD-6 | Core: the lowest-PK active core row only, as the form does | LEV-R-1 | One item per core row: the export would show evidence the form never shows (JD-3) |

Reversion challenge (Step 2.3): not triggered. Nothing that has been delivered is removed or inverted; the step only adds values where a list was empty.

## 11. Premise Ledger

Count: 13 rows — 13 verified (P-9 and P-10 settled 2026-12-09 at the LEV-T-3 HITL; P-9 with a correction).
Blast-radius triggers fired:
- `live-path`: the design names a user action, QA's details call (P-3).
- `consumer`: the design changes response values (P-8).
- `shared-state`: the new step reads the shared `ELEMENT_ROWS` map and the shared `own` value objects (P-4, P-12).

| # | Claim | Class | Citation (as run) | Verified at | If false | Settled by |
|---|---|---|---|---|---|---|
| P-1 | The evidence lists read only the new link table | location | `ipsr-step-3.ts:389-404`, `:436-451`, `:756-768`, `:792-804`; `evidenceSteps` `:175-191` | 14813b23d | High — no bug in the reader; scope void | — |
| P-2 | No fallback exists on any branch | existence | `git log --all --oneline -S "readinees_evidence_link" -- onecgiar-pr-server/src/api/qa-catalog` → `374c63558`, `277df403a` only (catalogue commits) | 14813b23d | High — spec unnecessary | — |
| P-3 | The details call reaches `readValues` and then `project` | live-path | `qa-results.service.ts` `details()`: `guarded(readValues)` `:145-153` → `readValues` `:220-239` (readBaseValues → resolvePathFields → resolveElementPaths → resolveLookups) → `project(f, normalize(...))` `:160` inside `:155-169` | 14813b23d | High — step placed off the path | — |
| P-4 | Each complementary item object is registered in `ELEMENT_ROWS` with its row, and that row holds the PK | shared-state | `ELEMENT_ROWS` is defined at `values/read-plan.ts:84` and used by 3 files: `relation.resolver.ts:35,67`, `column.resolver.ts:27` (wrapped scalars only), and `path.resolver.ts:431` (`row[pk]`). The PK is always selected: `planColumns` starts from `new Set([plan.primaryKey, plan.keyColumn])`, `read-plan.ts:348-349`. For `complementary_components` the PK is also the relation `value_column` (`ipsr-step-3.ts:706`) | 14813b23d | High — DD-2 fails | — |
| P-5 | An element with no new rows gets `[]`, not `undefined`, before projection | location | core: `resolveGroup` `path.resolver.ts:291-292` (`list` → `elements.map(object)` over zero elements), `:388` when the result has no row; complementary: `:475-478` `emptyValue(sub.type)`; `value-typing.ts:175-177` `emptyValue('list')` = `[]` | 14813b23d | Low — emptiness check adjusts | — |
| P-6 | `project()` keeps only subfield keys, so the legacy item needs exactly those 12 keys and no id leaks | location | `values/projection.ts:13-23`; subfields `ipsr-step-3.ts:217-303` | 14813b23d | Low — item keys adjust | — |
| P-7 | `PlanQuery` supports `in` and `eq`; `run` in `details()` counts statements; `readStage` exists | location | `read-plan.ts:28-44`, `:142-150`; counting wrapper `qa-results.service.ts:112-117` | 14813b23d | Low — query built differently | — |
| P-8 | Consumers of the changed values: the QA app (external), the three tests that pin `ipsr_step_3`, and the contract doc. Tests that iterate the whole catalog were checked and are unaffected | consumer | `grep -rln "ipsr_step_3" --include=*.spec.ts src/api/qa-catalog` → `qa-catalog.ipsr-step-3.spec.ts`, `qa-catalog.level-numbers.read-plan.spec.ts`, `qa-catalog.level-numbers.spec.ts`; doc `docs/qa-catalog.en.md:242`. Checked, unaffected: `qa-results.golden-bindings.spec.ts` (runs `details()` at `:76` but holds no IPSR fixture: `grep -n "ipsr\|innovation_package" qa-results.golden-bindings.spec.ts` → 0 hits, so the step never triggers), `qa-catalog.snapshot.spec.ts` (definitions unchanged), `qa-results.details.spec.ts:458,777` statement logs (non-IPSR fixtures) | 14813b23d | Low — more tests to update | — |
| P-9 | In PROD, 28859/28866/28886/28904 have 0 active new rows. In 28866, rbip 2509-2517 (9 complementary elements) hold the cimmyt links and the core (rbip 2448; originally stated as 2450, see Citation) holds a personal SharePoint link | data-env | **VERIFIED 2026-12-09 with a correction** (PROD Q1 of `lev-t3-query.sql`, execution.md LEV-T-3): all 8 CSV packages have 0 active new rows on every element; in 28866 the core is rbip 2448 (not 2450) and the complementary rows are 2509-2517. Was: (user-stated). The repo holds no copy of this data (`grep -rn "28866\|2509"` matches docs only) | — | High — the fixture's expected values are wrong; the fix may not explain ITSM-1833 | Read-only TEST/PROD query at the LEV-T-3 HITL pause (Santiago). The fixture only exercises the logic and does not settle this row (JD-11) |
| P-10 | No package has more than one active core row (`ipsr_role_id = 1`, `is_active = 1`) | data-env | **VERIFIED 2026-12-09** (PROD Q2 of `lev-t3-query.sql`: 0 rows) | — | High — DD-6's "lowest PK" may pick a row other than the form's unordered `findOne` | Same read-only query at the LEV-T-3 HITL pause (Santiago) |
| P-11 | `fields` passed to `readValues` is the narrowed top-level `toRead`, and `field_keys` cannot name a subfield, so `complementary_components` always carries both evidence subfields | location | `qa-results.service.ts:133-143` (`toRead`); `assertKnownFieldKeys` → 400 for a key that is not top-level (`:241-252`) | 14813b23d | Low — trigger adjusts | — |
| P-12 | The value objects, element objects included, are not copied between `resolveElementPaths` and the new step | shared-state | `qa-results.service.ts:233-234` (`Object.assign` into the same `base.values` objects); `lookup.resolver.ts:302` writes in place (`site.container[...] =`); `normalize` runs only at projection (`:160`) | 14813b23d | High — `ELEMENT_ROWS` misses; DD-2 fails | — |
| P-13 | `entityTableKeys().primaryKey('result_by_innovation_package')` is `result_by_innovation_package_id` | location | `ipsr/entities/ipsr.entity.ts:24` (`@PrimaryGeneratedColumn` on `result_by_innovation_package_id`) | 14813b23d | Low — PK lookup adjusts | — |

## 12. Budget (Step 2.4)

| Expected tasks | Expected LOC | Expected review rounds |
|---|---|---|
| 3 | ~380 (≈100 code, ≈250 tests incl. the LEV-T-3 28866 spec, ≈30 docs/comments) — re-estimated at Phase 3 from 340 | 4 (T-1: 2, T-2: 1, T-3: 1) |

This matches Lite + Bug Mode.
