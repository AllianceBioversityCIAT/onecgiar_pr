# Design — ToC data for QA: AoW, mandatory KPI question, ToC kept on a type change

## Document Control

| Field | Value |
|---|---|
| Spec path | `docs/specs/changes/qa-toc-aow-kpi-type-change` |
| Requirements | [`requirements.md`](./requirements.md) (QTA-R-1 … R-4, Phase 1 gate passed 2026-12-01) |
| Judgment Day | Round 1 findings JD-1 … JD-11 fixed here. See [`judgment.md`](./judgment.md) |
| Depth | Standard (item 3 also runs in Bug Mode) |
| Verified at | `f0b1f2da5` (branch `qa-development-2026-ss`) |
| Architecturally significant | No: no new module, integration, persistence model or endpoint. `software-architect` and `diagram-design` are not loaded |
| UI impact | Copy-only: one boolean `[required]` flag and one warning in an existing modal. Reuses `app-alert-status`; no direction or tokens. `impeccable-bridge` is not loaded |
| Proposal alignment | Aligned. **One deviation**: proposal R-AOW sends null for "level 3". The design sends null when the ToC result has no work package (P-3) and, for a missing phase-year row, a value with a null label (S-1.3b). The proposal text is kept as historical intent |

## 1. Executive Summary

Four small, independent changes, all inside existing modules:

| Item | Where | Shape |
|---|---|---|
| QTA-R-1 AoW | `api/qa-catalog` | New `aow` subfield (single_select + one-hop lookup), new ToC label source `toc_work_packages`, and a small **year filter** added to ToC label sources. Catalog revision 38 → 39 |
| QTA-R-2 KPI mandatory | manual SQL script (option B) + `api/qa-catalog` + client | A manual SQL script (`sql/qta-green-check.sql`, no migration): the deployed PROD function body (incl. INC-169231) plus tagged `QTA-GATE` lines, so NULL always fails for 2026+ non-type-9 results (DD-4). The catalog gets `required_when` on `LEVEL_ASKED_TYPES`. The client drops `!isCP2026()` from `[required]` |
| QTA-R-3 keep ToC | `api/delete-recover-data` | Remove the P25-only `results_toc_result` delete. `_isP25Portfolio` and its constant go too |
| QTA-R-4 warning | client change-type modal | A warning that depends on the selection: same level vs different level |

## 2. Premise Ledger

**Count:** 21 premises. 17 verified, 4 `UNVERIFIED` (1 High: P-11; 3 Low: P-3, P-18, P-21).
**Blast-radius triggers:** `live-path` fires (user actions: change type, open form, QA feed read). `shared-state` fires (`deleteDataByNewResultType` is reached by three callers; the green-check function is read by every completeness consumer). `consumer` fires (catalog revision, `TocSource` / `LabelContext` types, the `CONTRIBUTOR_PARTNER_*` exports).

| # | Claim | Class | Citation (as run) | Verified at | If false | Settled by |
|---|---|---|---|---|---|---|
| P-1 | A `single_select` subfield can use `kind: 'lookup'` storage together with a `control_list` | existence | `qa-catalog/definitions/sections/contributors-partners.ts:122-125` (`type: 'single_select'`, `control_list: 'institution_types'`, `storage: { kind: 'lookup'`); same again at `:936-939` | f0b1f2da5 | DD-1 needs a new binding kind. T1 grows (High) | — |
| P-2 | A lookup resolves one hop from a sibling subfield into a ToC table and returns any column | existence | `contributors-partners.ts:258-272` (`hlo_statement`: `source: 'toc.integration_information.toc_results'`, `keys: [{ from: 'toc_result', to: 'id' }]`, `value_column: 'result_description'`) | f0b1f2da5 | DD-1 changes. High | — |
| P-3 | Level-3 (EOI) ToC results have `wp_id` NULL, so the AoW comes out null with no level check | data-env | `UNVERIFIED — confirm at source before relying on it` | — | An EOI contribution would show an AoW. Low impact: it is the true ToC value and the form shows the same thing for any option with a work package (`toc-results.repository.ts:794`). Only S-1.3's wording adjusts | QTA-T-1, first step: read-only `SELECT category, COUNT(*), SUM(wp_id IS NULL) FROM <DB_TOC>.toc_results GROUP BY category` on the local/test ToC schema |
| P-4 | `toc_results.wp_id` joins `toc_work_packages.toc_id`, and `toc_work_packages` has one row per `year` | data-env | `toc-results.repository.ts:549-550` (`LEFT JOIN ${env.DB_TOC}.toc_work_packages wp ON wp.toc_id = tr.wp_id`), `:567-569` (`AND wp.year = ?`); `api/progress-tracker/repositories/pt-porb.repository.ts:103-104` ("`toc_id` alone is not unique … one row per year") | f0b1f2da5 | Label source key and year filter change. High | — |
| P-5 | ToC label sources resolve batch-wide by id. They have no year/qualifier support, and `LabelContext` carries only `run` and `env` | existence | `qa-catalog/values/label-sources.ts:77-92` (`TocSource` = `kind, source, matchColumns, columns, compose, sql`); `values/label.resolver.ts:23-27` (`LabelContext { run; env? }`) | f0b1f2da5 | If a qualifier already existed, DD-2 would be smaller (Low) | — |
| P-6 | One QA details request is one phase year, so the label batch has a single year | location | `qa-catalog/qa-results.service.ts:179` (`resolveLabels(collected.union, { run, env: deps.env })` inside `this.guarded(year, …)`); `:233` (`resolveLookups(fields, base, { run, phaseYear, env })`) | f0b1f2da5 | A per-result year would need per-id keys. DD-2 overturned (High) | — |
| P-7 | Catalog revision is 38, written in five places: the source plus four pins | consumer | `qa-catalog/definitions/versions.ts:9` (`revision: 38`); `grep -rn "revision: 38\|'2026.38'\|\"revision\": 38" src/api/qa-catalog` → `qa-catalog.shape.spec.ts:1029`, `qa-catalog.controller.spec.ts:134`, `qa-catalog.service.spec.ts:173`, `__snapshots__/qa-catalog.snapshot.json:4`. `qa-catalog.snapshot.spec.ts` compares against the snapshot and holds no literal | f0b1f2da5 | Missed pins go red in CI. T1 Consumers grow (Low) | — |
| P-8 | The newest migration redefining `validation_contributor_partner_P25` is TKG `1792100000000`. Its `down` restores `CONTRIBUTOR_PARTNER_WITH_IMPACT`, which `1792000000000-IRS-…:181` exports | location | `grep -ln "validation_contributor_partner_P25" src/migrations/*` → last is `1792100000000-TKG-TocKpiOptionalGreenCheck.ts`; that file `:2` imports `CONTRIBUTOR_PARTNER_WITH_IMPACT`, `:197-202` down. `CONTRIBUTOR_PARTNER_WITH_GATE` is a non-exported `const` (`:16`) | f0b1f2da5 | If a later migration exists, the new `up` must start from it. T2 changes (High) | — |
| P-9 | In the pre-TKG (IRS) body, a NULL `planned_result` for a non-type-9 result falls into the `ELSE` (Yes-rule) branch. It fails only when no complete ToC row exists; **NULL with a complete row passes** (JD-4) | other | TKG migration `:51-57`: the gate is the only NULL-specific branch, otherwise NULL reaches `ELSE`. `1792000000000-IRS-ImpactResultsFoundation.ts:181-` ELSE aggregate `COUNT(temp.valid) = SUM(temp.valid)` gives FALSE with no rows, TRUE with all rows valid | f0b1f2da5 | — (this is why DD-4 adds an explicit NULL gate) | — |
| P-10 | The migration source spec picks "the newest migration" as the newest file whose **text** contains the literal `CREATE FUNCTION \`validation_contributor_partner_P25\``. A migration that only imports the body is invisible to it (JD-1) | consumer | `results-framework-reporting/contributors-partners/contributor-partner-green-check.migration.spec.ts:20-31` (`newestFunctionMigration()`: regex on file contents, then sort by timestamp); `:61-93` tests (a)-(d) assert the TKG gate | f0b1f2da5 | — (DD-4 makes the new migration carry the literal, and T2 rewrites the spec) | — |
| P-11 | **No AVISA (`SGP-02`) 2026 result sits in Editing with `planned_result` NULL or with no `results_toc_result` row.** Their form question is read-only, and the function has no AVISA bypass. Partial evidence (JD-5): results created through `createOwnerResultV2` save `planned_result: false`, AVISA included (`results.service.ts:3355-3389`), so they reach the FALSE branch, not NULL. That branch's narrative rule is existing behavior, not changed here. Legacy and carry-forward paths (`versioning.service.ts:974-993`) are not traced | data-env | `UNVERIFIED — confirm at source before relying on it`. Form: `rd-contributors-and-partners.component.html:48-51`. Function: `grep -n -i avisa src/migrations/1792000000000-IRS-ImpactResultsFoundation.ts` → 0 hits | — | AVISA results with NULL would be **permanently not green** under the new gate. T2 must stop and the user decides on a bypass (Pivot). **High** | QTA-T-2, first step: read-only count on a test/prod replica of 2026 AVISA results in Editing with `planned_result` NULL **or** no rtr row, covering every creation path. Owner: QTA-T-2, result shown at the HITL pause |
| P-12 | `deleteDataByNewResultType` deletes `results_toc_result` unconditionally when P25, and again inside the level-change block | live-path | Dispatch chain: modal `change-result-type-modal.component.ts:205` (body `result_level_id`) → `PATCH api/manage-data/change/result/{id}` → `delete-recover-data.service.ts:405 changeResultType` → `:477 manageChangedResultTypeData` → `:546 deleteDataByNewResultType` → `:697-699` (`if (isP25Portfolio) … _resultsTocResultRepository.fisicalDelete`), `:712-720` (level block incl. `fisicalDelete`) | f0b1f2da5 | — | — |
| P-13 | `deleteDataByNewResultType` / `changeResultType` have three callers. Bilateral center type change does **not** reach it | shared-state | `grep -rn "deleteDataByNewResultType\|manageChangedResultTypeData" --include=*.ts src` → only `delete-recover-data.service.ts:477,546` and `delete-recover-data.service.impact.spec.ts:138-140`. `grep -rln "changeResultType\b" src`: (1) `delete-recover-data.controller.ts` (PRMS modal); (2) `results-knowledge-products.service.ts:1117-1118` (KP sync converts a result to KP — it now also keeps the ToC when the level is unchanged, which is the intended rule); (3) `bilateral/services/bilateral-center.service.ts:718` is its **own** method (no call into DeleteRecoverDataService: `grep -n "_deleteRecoverDataService\|deleteDataByNewResultType" …bilateral-center.service.ts` → 0) | f0b1f2da5 | Another caller changes behavior unseen. T4 Consumers grow (Low) | — |
| P-14 | `_isP25Portfolio` and `P25_PORTFOLIO_ACRONYM` are used only by that delete. `_versionRepository` is also used elsewhere | consumer | `grep -n "isP25Portfolio\|P25_PORTFOLIO" delete-recover-data.service.ts` → `:88, :688, :697, :782, :789`; `_versionRepository` at `:159, :210, :785`; spec mock `delete-recover-data.service.impact.spec.ts:106-107` | f0b1f2da5 | Removing the helper would break another path. Keep it (Low) | — |
| P-15 | With the answer Yes, an HLO that is already mapped stays in the option list even when no indicator fits the new type | live-path | `src/toc/toc-results/toc-results.repository.ts` `_buildPlannedResultTypeIndicatorExistsFilter` (defined `:627`, body `:646-659`: `OR EXISTS (SELECT 1 FROM ${env.DB_NAME}.results_toc_result rtr WHERE rtr.toc_result_id = tr.id AND rtr.results_id = ? …)`), reached from `_buildPlannedIndicatorFilter` `:738`, used by `$_getResultTocByConfigV2` `:775` | f0b1f2da5 | A kept HLO would disappear from the dropdown. S-3.3 would fail and DD-3 needs a re-check (High) | — |
| P-16 | `/api/bilateral/*` does not change. No catalog or delete path change alters what it accepts or returns, and no bilateral payload exposes the green-check function's result | other | The bilateral center owns its own type change (P-13). The catalog lives under `/api/qa-*`. `grep -rn "validation_contributor_partner_P25\|general_validation\|green_check\|greenCheck" src/api/bilateral --include=*.ts` (non-spec) → 1 hit, a comment (`bilateral-projects.service.ts:95`). No DTO in `api/bilateral` changes in any task | f0b1f2da5 | AGENTS.md §6 would require Fetcher + change-log work. Scope grows (High) | — |
| P-17 | The catalog specs pin the control-list count (55), the ToC label-source set, and the ToC subfield-key order of both entries (JD-2) | consumer | `qa-catalog/values/label-sources.spec.ts:61-62` (`expect(lists.length).toBe(55)` + exact list), `:213-219` (ToC sources `eoi_outcomes, toc_melia_studies, toc_results, toc_results_indicators`), `:247-251` (`TOC_LABEL_ONLY_SOURCES` vs `LOOKUP_SOURCES`); `qa-catalog.contributors-partners.spec.ts:190` (`toc.entries` keys, a literal list). `science_programs.toc_entries` is asserted equal to `toc.entries` (`:322-324`), so it follows with no literal edit | f0b1f2da5 | Missed pins go red. T1 Consumers grow (Low) | — |
| P-18 | `toc_work_packages` has a single-column primary key `id` and the columns `toc_id`, `acronym`, `name`, `year` (no entity exists). **Refuted in QTA-T-1 (2026-12-01): the primary key is (`toc_id`, `year`); `id` exists but is not unique; the registry uses `toc_id`, see `execution.md` → "QTA-T-1 — first step"** | data-env | `UNVERIFIED — confirm at source before relying on it`. Repository SQL reads `wp.acronym`, `wp.name`, `wp.toc_id`, `wp.year` (`api/progress-tracker/repositories/pt-porb.repository.ts:136-137, 146-147`); no repo SQL reads `wp.id` on this table | — | `TOC_LABEL_ONLY_SOURCES` primary key or composer columns change (Low) | QTA-T-1, first step: read-only `SHOW KEYS FROM <DB_TOC>.toc_work_packages WHERE Key_name='PRIMARY'` + `SHOW COLUMNS` on the local/test ToC schema |
| P-19 | A ToC label source's `sql` citation must contain the table name and every entry of `columns` as a whole word (JD-3) | consumer | `qa-catalog/values/label-sources.spec.ts:256-265` (`expect(textOf(source.sql,'whole')).toContain(table)`, then a `\bcolumn\b` test per column) | f0b1f2da5 | The citation fails the spec. DD-2 citation changes (Low) | — |
| P-20 | The label statement can take one extra equality filter. The read plan has an `eq` op, and the lookup resolver already resolves a `PHASE_YEAR` qualifier (JD-8) | existence | `qa-catalog/values/read-plan.ts:28-31` (`eq` predicate); `values/label.resolver.ts` ToC group builds `where: [{ op: 'any_in', … }]`; `values/lookup.resolver.ts:219` (`equals === PHASE_YEAR ? ctx.phaseYear : equals`) | f0b1f2da5 | The year filter needs new read-plan support. T1 grows (High) | — |
| P-21 | The legacy validation `tocValidation` (reads `planned_result IS NULL`) does not decide the 2026 P25 Contributors & partners green check; `validation_contributor_partner_P25` does (JD-10) | location | `UNVERIFIED — confirm at source before relying on it`. `api/results/results-validation-module/results-validation-module.repository.ts:275` (`tocValidation`), called at `results-validation-module.service.ts:86, 320, 472`; which path a 2026 P25 result takes is not traced | — | A second NULL rule could disagree with the function. T2 adds that path to its tests (Low) | QTA-T-2, first step: trace the green-check call for a 2026 P25 result and record which validator runs |

Hand-off: P-3, P-18 → QTA-T-1 first step. P-11, P-21 → QTA-T-2 first step. `consumer` rows P-7, P-17, P-19 → T1 Consumers. P-10 → T2 Consumers. P-13, P-14 → T4 Consumers. A refuted P-11 goes to the Pivot Protocol, never into a quiet edit.

## 3. Architecture Overview

```
QA app ──GET /api/qa-results details──► qa-results.service
   readValues → resolveLookups(phaseYear)      ← aow value = toc_results.wp_id   (DD-1)
   resolveLabels({ run, env, phaseYear })      ← aow label from toc_work_packages
                                                  WHERE toc_id IN (...) AND year = phaseYear (DD-2)

Submitter ── save Contributors & partners ──► validation_contributor_partner_P25()  (DD-4: QTA-GATE, NULL always fails, 2026+ non-type-9)

Submitter ── change-type modal (warning DD-5) ──PATCH api/manage-data/change/result/{id}──►
   changeResultType → manageChangedResultTypeData → deleteDataByNewResultType
       KPI data: always deleted · results_toc_result: deleted only when level changes (DD-3)
```

## 4. Extended Directory Structure (files touched)

| Path | Change |
|---|---|
| `onecgiar-pr-server/src/api/qa-catalog/definitions/sections/contributors-partners.ts` | `+ aow` subfield in `tocMappingSubfields()`. `toc.planned_result`: `required_when` for non-impact types |
| `…/qa-catalog/values/label-sources.ts` | `+ toc_work_packages` label source; `TocSource.yearColumn?`; `+` entry in `TOC_LABEL_ONLY_SOURCES` |
| `…/qa-catalog/values/label.resolver.ts` | `LabelContext.phaseYear?`; year filter for a ToC source that declares `yearColumn` |
| `…/qa-catalog/qa-results.service.ts` | pass `phaseYear: year` to `resolveLabels` |
| `…/qa-catalog/definitions/versions.ts`, `__snapshots__/qa-catalog.snapshot.json`, revision-pinning specs (P-7), `values/fixtures.ts` | revision 39, snapshot regen, fixtures |
| `…/qa-catalog/values/label-sources.spec.ts`, `…/qa-catalog/qa-catalog.contributors-partners.spec.ts` | 55 → 56 lists, ToC source set `+ toc_work_packages`, `aow` in the `toc.entries` key list `:190` (P-17); flip test S-2.1 (`:127`) for `toc.planned_result` |
| `…/qa-catalog/qa-catalog.required-follows-form.spec.ts` | new case: `toc.planned_result` required for `LEVEL_ASKED_TYPES` (an addition, no existing pin) |
| `docs/specs/changes/qa-toc-aow-kpi-type-change/sql/qta-green-check.sql` (new) | ~~Migration file with its own `CREATE FUNCTION` literal.~~ Superseded by option B: manual script with APPLY (PROD body + `QTA-GATE` lines), commented ROLLBACK (exact PROD body), VERIFY (DD-4) |
| `docs/specs/changes/qa-toc-aow-kpi-type-change/sql/qta-green-check.test-copy.sql`, `sql/qta-green-check.apply-prod.sql` (new) | TEST-copy body (`qta_test_cp2`) for the comparison run; clean APPLY-only script that was run on PRPROD (identical to the APPLY body) |
| ~~`…/migrations/1792100000000-TKG-TocKpiOptionalGreenCheck.ts`: `export` the const.~~ | Superseded by option B: no change to any migration file |
| ~~`…/contributors-partners/contributor-partner-green-check.migration.spec.ts`: rewritten for the QTA migration.~~ | Superseded by option B: the spec stays as it was before this spec; no migration exists to pin |
| `onecgiar-pr-server/src/api/delete-recover-data/delete-recover-data.service.ts` (+ `.impact.spec.ts`) | remove P25 delete + helper; regression tests |
| `onecgiar-pr-client/…/rd-contributors-and-partners/rd-contributors-and-partners.component.html` | `[required]="!isAvisaInitiative()"` |
| `onecgiar-pr-client/…/change-result-type-modal/change-result-type-modal.component.{ts,html,spec.ts}` | ToC warning |

## 5. Data Model

No table or column changes. One DB **function** is redefined by a manual SQL script, not a migration (option B, DD-4). The repo migrations do not match PROD for this function. The ToC schema is only read.

## 6. API Design

No new endpoint. The QA details response is additive: every ToC entry object gets an `aow` key, and `labels.toc_work_packages` gets the `{ id: label }` pairs. `catalog_version` moves `2026.38` → `2026.39`. `/api/bilateral/*` stays unchanged (P-16).

## 7. Backend Module Design

### 7.1 QA catalog — AoW (QTA-R-1)

- **Subfield `aow`** goes right after `level` in `tocMappingSubfields()`, label `Area of Work`, `type: 'single_select'`, `control_list: 'toc_work_packages'`, `visible_when: notNull('toc_result')`. Storage: `lookup` on `toc.integration_information.toc_results`, keys `toc_result → id`, `value_column: 'wp_id'` (P-1, P-2). Because `tocMappingSubfields()` feeds both entries, it shows up in `toc.entries` and in `contributors.science_programs.toc_entries` without further edits.
- **Label source `toc_work_packages`**: `kind: 'toc'`, `matchColumns: ['toc_id']`, `columns: ['toc_id', 'acronym', 'name', 'year']`, `yearColumn: 'year'`, compose `ACRONYM — Name` (acronym upper-cased and trimmed, em dash, single spaces). If one of the two is empty, the other alone; if both are empty, `null`. Its `sql` citation is `api/progress-tracker/repositories/pt-porb.repository.ts` lines `136-137,146-147`. Those lines hold `wp.acronym`, `wp.name`, `toc_work_packages wp ON wp.toc_id = tr.wp_id` and `wp.year`, which is what P-19 requires. It is registered in `TOC_LABEL_ONLY_SOURCES` (table `toc_work_packages`, key column `toc_id`: P-18 refuted in T-1, the real primary key is (`toc_id`, `year`), unique per `toc_id` once the year filter applies), because no lookup reads it.
- **Year filter**: `TocSource` gets an optional `yearColumn`, and `LabelContext` an optional `phaseYear`. When both are present, the ToC statement adds an `eq` term `yearColumn = phaseYear` (P-20), so a `toc_id` with no row for that year resolves to `null` (S-1.3b). When either is absent, the statement is exactly today's (existing sources declare no `yearColumn`). `qa-results.service.ts` passes `phaseYear: year` (P-6). If several rows match after the filter, the existing tie-break applies (lowest primary key).
- **Pinned specs** updated in the same task (P-7, P-17, P-19): revision pins, the 55 → 56 list count and list, the ToC source set, and both subfield-key orders.
- Backend route: `nestjs-expert` · `tdd`.

### 7.2 Green check — KPI mandatory (QTA-R-2)

> **Amendment (2026-12-02):** Delivered as a manual SQL script (user decision 2026-12-02, option B); base = deployed PROD body incl. INC-169231. Script: `sql/qta-green-check.sql` (APPLY / commented ROLLBACK / VERIFY); no migration file, no TKG `export`, no migration source spec. The migration and migration-spec bullets below are superseded.

- ~~New migration `<ts>-QTA-TocKpiRequiredAgain.ts` with `CONTRIBUTOR_PARTNER_WITH_QTA_GATE`.~~ Superseded by option B (2026-12-02): manual SQL script, no migration. Delivered: `sql/qta-green-check.sql`. Its APPLY body is the deployed PROD body (incl. the INC-169231 hotfix line) with ONLY the QTA change. Lines tagged `-- QTA-GATE`:
  - `DECLARE phase_year INT` and the phase-year `SELECT` (the same statements the TKG body used, same text, retagged);
  - right after the non-type-9 ToC `SELECT`: `IF planned_result IS NULL AND COALESCE(phase_year, 0) >= 2026 THEN RETURN FALSE; END IF;`, followed by a plain `IF planned_result = FALSE THEN` (it replaces the TKG pass-on-NULL branch and its `ELSEIF`).

  Every other line equals the PROD body. ROLLBACK (commented block in the script) restores the exact PROD body. VERIFY expects `has_qta=1, has_inc=1, has_p2=1, has_tkg=0` after APPLY.
- ~~Migration spec rewritten (T2): (a) to (e).~~ Superseded by option B (2026-12-02): manual SQL script, no migration. No migration spec. Evidence: a scratchpad proof that APPLY differs from the TEST body only in the gate lines (vs PROD it also adds P2-4121) and that ROLLBACK equals PROD, the TEST-copy comparison (`qta_test_cp2`: expect `wrong_flips = 0` and `diffs = fixed`), then APPLY and VERIFY on TEST, UI check, APPLY on PROD at release.
- If P-11 is refuted (AVISA results stuck), stop. Adding an AVISA bypass is a new design decision for the user (Pivot), not a silent edit.
- Catalog: `toc.planned_result` keeps `required: false` and gets `required_when: whenIn(RESULT_TYPE_FIELD, LEVEL_ASKED_TYPES)`. That is the same-file constant "every result type except impact contribution" (`contributors-partners.ts:217-226`), already used by `level` at `:237` (JD-6). The comment citing P2-4061 is replaced by a QTA-R-2 one. `qa-catalog.required-follows-form.spec.ts` gains the case.
- Backend route: `nestjs-expert` · `tdd`.

### 7.3 Type change — keep ToC (QTA-R-3)

- In `deleteDataByNewResultType`: remove the `isP25Portfolio` lookup and the `if (isP25Portfolio)` block. The level-change block keeps its `results_toc_result` delete. Remove `_isP25Portfolio` and `P25_PORTFOLIO_ACRONYM` (P-14). Keep `version_id` as an optional parameter (callers still pass it), but mark it unused in the JSDoc.
- The first six KPI-data `fisicalDelete` calls stay (DD-2 a).
- Backend route: `nestjs-expert` · `tdd` (Bug Mode regression).

## 8. Frontend / UX Component Architecture

- **Contributors & partners**: `[required]="!isAvisaInitiative()"`. `isCP2026` stays because it still drives the label and tooltip (`.ts:492`). Page mode: existing form; environment class `ENV-n/a` (no visual direction change).
- **Change-type modal**: two new readonly copy constants next to `impactTypeChangeWarning`:
  - `tocSameLevelWarning`: "Changing the type deletes this result's ToC KPI indicators and contribution to target. The HLO/Outcome mapping is kept."
  - `tocLevelChangeWarning`: "Changing to a different level deletes this result's whole ToC mapping: HLO/Outcome, KPI answer, indicators and contribution to target."
  - A getter returns which warning applies from `selectedResultType.resultLevelId` vs `body.result_level_id`. It returns none when nothing is selected, or when the selection is the current type.
  - The template renders it with `app-alert-status status="warning"` and `data-testid="change-type-toc-warning"`, under the level/type chips, above the Change button. The impact warning stays where it is.
- Design route: none (copy-only, existing component). Stack skill: `angular-developer`.

## 9. Shared Contracts

- QA catalog contract: additive subfield + revision bump. The QA app adds a label for `aow` and re-syncs (out of scope, `onecgiar_qa`).
- The `TocSource` / `LabelContext` type extensions are optional fields, so existing callers compile unchanged.

## 10. Design Decisions

### QTA-DD-1 — AoW value = `toc_results.wp_id` through a one-hop lookup
- **Context:** The AoW needs two hops. Lookups do one (P-2), but the second hop is only needed for the **label**.
- **Decision:** Value = `wp_id` (the stable work-package id across years). The label comes from the label pipeline.
- **Rejected:** (a) a text `lookup` with a new composite two-hop source: new resolver code, and no stable id for QA. (b) Value = `toc_work_packages.id` (year-specific): needs two hops in the value path.
- **Consequence:** a `wp_id` with no phase-year row gives value ≠ null and label = null (S-1.3b).

### QTA-DD-2 — Year-scoped ToC labels through an optional `yearColumn`
- **Context:** `toc_work_packages` has one row per year (P-4). ToC labels resolve batch-wide by id with no qualifier (P-5). A request is one year (P-6).
- **Decision:** add optional `yearColumn` to `TocSource` and optional `phaseYear` to `LabelContext`, and filter only when both are set.
- **Rejected:** "latest year" (`MAX(wp.year)`, the `aow-bilateral` precedent), because it violates S-1.3b's "no fallback to another year". Composing the label in the lookup step instead: it would bypass the label contract QA reads (`labels.<list>`), even though the lookup resolver already has a `PHASE_YEAR` qualifier (P-20). DD-2 mirrors that qualifier on the label side.
- **Consequence:** one optional branch in the ToC label statement. Existing sources are byte-for-byte unchanged (falsifier in T1).

### QTA-DD-3 — Same-level type change keeps `results_toc_result` (reverts `93204b87a` for P25)
- **Context:** C-7. The user decided DD-2 (a) at the specify gate.
- **Decision:** delete the P25-only branch. P25 then behaves like every other portfolio already does.
- **Reversion challenge (Step 2.3) — "what does removing this break?":**
  1. A kept Yes-mapping whose HLO has no indicator fitting the new type: does it vanish from the dropdown? No. The already-mapped HLO is always included (P-15), and the green check blocks until a KPI is picked again (S-3.3).
  2. KP sync conversion (P-13 caller 2) now keeps the ToC at the same level. That is intended by the same rule.
  3. Contributing initiatives' `results_toc_result` rows are also kept at the same level. That matches non-P25 behavior today.
  
  **No unaddressed breakage found.**

### QTA-DD-4 — IRS body plus an explicit `QTA-GATE` NULL fail (user decision 2026-12-01, JD-4)
- **Amendment (2026-12-02):** Delivered as a manual SQL script (user decision 2026-12-02, option B); base = deployed PROD body incl. INC-169231. Script: `sql/qta-green-check.sql` (APPLY / commented ROLLBACK / VERIFY); no migration file, no TKG `export`, no migration source spec.
- **Amendment (2026-12-02, P2-4121):** user decision — P2-4121 (Lead Center required for 2026+) ships to PROD with this script. APPLY base = TEST body (PROD + P2-4121 + INC-169231); ROLLBACK = PROD body.
- **Context:** TKG added a pass-on-NULL gate as tagged lines on top of the IRS body. Restoring IRS verbatim would block NULL only when no complete ToC row exists (P-9), which falls short of QTA-R-2.
- **Decision:** the new function body is the deployed PROD body plus tagged `QTA-GATE` lines that `RETURN FALSE` when `planned_result IS NULL` for phase year ≥ 2026 on non-type-9 results. Same tagged-diff pattern as TKG, so a diff against PROD shows that only those lines differ. ~~Delivered as a migration.~~ Superseded by option B (2026-12-02): manual SQL script, no migration.
- **Rejected:** verbatim IRS restore (JD-4: NULL with a complete row passes). Starting from the repo TKG or IRS body: it would delete the INC-169231 hotfix applied out-of-band on PROD (HITL finding 2026-12-02). A fully hand-written body (drift risk). Editing the TKG migration in place (it has already run in deployed environments). A new migration (option B: the team applies function changes by hand).
- **Reversion challenge — "what does removing this break?":**
  1. 2026 results in Editing with a NULL answer turn not-green. Intended (QTA-R-2). Submitted results keep their status (S-2.5); the function is evaluated on save/recompute, and this spec does no bulk recompute. If a submitted result is unsubmitted and saved later, it is evaluated under the new rule. That is accepted, not a backfill.
  2. **AVISA results with a read-only question could be blocked for good if any hold NULL.** V2 creation writes FALSE (P-11 evidence), but other paths are untraced → P-11 (`UNVERIFIED`, High), settled before T2 builds anything.
  3. A second, legacy NULL rule (`tocValidation`) could disagree → P-21, settled at the start of T2.

### QTA-DD-5 — Warning picked from the selection, not from the server
- **Decision:** the client derives the warning from current vs selected level, which is the same rule the server applies (DD-3). No new endpoint.
- **Rejected:** a server "preview" endpoint: a new API for one sentence.

## 11. Budget (Step 2.4)

| Metric | Estimate |
|---|---|
| Tasks | 5 |
| LOC | ~420 (≈170 prod, ≈250 tests/fixtures/pinned specs), snapshot JSON regen excluded |
| Review rounds | 7 (1 per task, +1 margin for T1, +1 for T2 SQL script; T2 is no longer a migration) |

Depth check: Standard fits (5 tasks, two packages, one manual SQL script and no migration). These numbers are a tripwire for `/akili-execute`.

## 12. Risks & Rollback

| Risk | Mitigation |
|---|---|
| P-11 refuted: AVISA blocked | Settled first in T2, then Pivot to the user |
| QA app shows the raw key `aow` until it adds the label | Known; tracked on the QA side (proposal §6) |
| Green-check runtime behavior has no automated DB gate | Manual SQL check at the HITL pause (requirements §7) |

Rollback: revert the PR(s). The DB function is NOT covered by the revert (option B, no migration): run the commented ROLLBACK block of `sql/qta-green-check.sql` by hand (TEST, then PROD), then run VERIFY and expect `has_qta=0, has_inc=1, has_p2=0, has_tkg=1`. The ROLLBACK also removes the P2-4121 Lead Center rule, which shipped in the same body. Do NOT run `migration:revert` for this change: it would revert an unrelated migration. The catalog returns to revision 38 with the revert.

## Cross-references

`docs/prd.md` AC-2, AC-6 · `docs/trd/trd.md` delete-recover-data and QA catalog modules · `docs/ux-ui/design.md` result-detail and change-type modal · `docs/specs/quality-assurance/qa-field-catalog` (QAC-R-5, QAC-R-13) · `docs/specs/quality-assurance/qa-results-feed`.
