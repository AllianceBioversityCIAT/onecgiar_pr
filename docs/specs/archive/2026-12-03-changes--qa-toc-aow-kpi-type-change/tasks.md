# Tasks — ToC data for QA: AoW, mandatory KPI question, ToC kept on a type change

## 1. Scope

| Field | Value |
|---|---|
| Linked spec | [`requirements.md`](./requirements.md) · [`design.md`](./design.md) (Judgment Day: [`judgment.md`](./judgment.md), APPROVED) |
| Branch | `qa-development-2026-ss` |
| Owner | Santiago Sánchez |
| Status | done: all 5 tasks `[x]`, validated 2026-12-03 (`validation-report.md`, PASS with warnings) |
| Budget (design §11) | 5 tasks · ~420 LOC · 7 review rounds → **revised by the user 2026-12-01 to ~850 LOC** (tripwire after T-1). Exceeding any of them → Leader stops and escalates |

## 2. Pre-flight

- [x] `requirements.md` approved (Phase 1 gate, 2026-12-01)
- [x] `design.md` approved, Judgment Day APPROVED
- [x] `UNVERIFIED` premises P-3, P-18 (T1) and P-11, P-21 (T2) settled as each task's first step (`execution.md`: P-3 confirmed, P-18 refuted and adjusted, P-11 holds on PROD, P-21 confirmed)
- [x] No in-flight spec touches `delete-recover-data`, `qa-catalog` contributors-partners, or `validation_contributor_partner_P25` (`grep -rl "validation_contributor_partner_P25\|deleteDataByNewResultType\|tocMappingSubfields" docs/specs --include=*.md`, excluding `archive/`, before T1)

## 3. Task list

### QTA-T-1 — AoW subfield in the QA catalog, year-scoped label

- **Status:** `[x]`
- **Type:** server
- **Size:** M
- **Description:** Add the `aow` subfield to `tocMappingSubfields()`. Add the `toc_work_packages` ToC label source with an optional `yearColumn`, and give `LabelContext` an optional `phaseYear`, passed by `qa-results.service.ts`. Bump catalog revision 38 → 39, regenerate the snapshot, and update every pinned spec.
- **Implements:** QTA-R-1: S-1.1, S-1.2, S-1.3, S-1.3b (incl. its BUT: no other-year fallback, no entry failure), S-1.4 (incl. AND IT MUST: additive, no existing subfield changed)
- **Design refs:** §7.1, QTA-DD-1, QTA-DD-2, P-1, P-2, P-4 … P-7, P-17 … P-20
- **Files (expected):** `onecgiar-pr-server/src/api/qa-catalog/definitions/sections/contributors-partners.ts`, `values/label-sources.ts`, `values/label.resolver.ts`, `qa-results.service.ts`, `definitions/versions.ts`, `__snapshots__/qa-catalog.snapshot.json`, `values/fixtures.ts`, plus the specs listed in Consumers
- **Scope:**
  - **First step (settles P-3, P-18):** read-only on the local/test ToC schema: `SELECT category, COUNT(*), SUM(wp_id IS NULL) FROM <DB_TOC>.toc_results GROUP BY category` and `SHOW KEYS FROM <DB_TOC>.toc_work_packages WHERE Key_name='PRIMARY'` + `SHOW COLUMNS FROM <DB_TOC>.toc_work_packages`. Record the output in `execution.md`. A refuted P-18 (primary key ≠ `id`, or no `name`) adjusts the registry entry. A refuted P-3 only rewords S-1.3. Anything else goes to Pivot.
  - Backend route: `nestjs-expert` · `test-first` (`tdd`) · stack: `nestjs-expert`
- **Tests:**
  - Label resolver unit test: fixture with one `toc_id` holding rows for 2025 (`AOW01`/`Old name`) and 2026 (`aow02 `/`Seeds`). With `phaseYear: 2026` the label is `AOW02 — Seeds`; with `phaseYear: 2027` it is `null`.
  - Existing ToC sources produce byte-identical statements (no `yearColumn`, no `phaseYear`).
  - Value test (fixtures): `aow` = `wp_id` in both `toc.entries` and `science_programs.toc_entries`; `null` when `toc_result` is null or `wp_id` is NULL.
  - Composer: only acronym → `AOW02`; only name → `Seeds`; both empty → `null`.
- **Verification:**
  - **Command:** `cd onecgiar-pr-server && npx jest src/api/qa-catalog --silent --reporters=summary --forceExit && npx tsc --noEmit -p tsconfig.json`
  - **Falsifier:** (1) drop the year `eq` term in the resolver → the 2027 case returns `Old name`/`Seeds` instead of `null` → red. (2) apply the year filter to every ToC source → the byte-identical-statement test goes red. (3) remove `aow` from `tocMappingSubfields()` → `contributors-partners.spec.ts:190` and the snapshot go red. Fixture rows on which the readings diverge: the 2025 vs 2026 rows of the same `toc_id`.
  - **Red run:** `predicted — greenfield artifact (observed in QTA-T-1)`. The year-filter test does not exist yet. T1 quotes its observed red, verbatim, in `execution.md` before closing.
  - **Disqualifier:** the snapshot regenerated with no diff other than `aow`, the `toc_work_packages` list and the revision means the gate is valid. Any other snapshot diff (an existing subfield's value or label) means S-1.4 is broken: stop, do not commit.
  - **Consumers:** `qa-catalog.shape.spec.ts:1029`, `qa-catalog.controller.spec.ts:134`, `qa-catalog.service.spec.ts:173`, `__snapshots__/qa-catalog.snapshot.json:4` (P-7); `values/label-sources.spec.ts:61-62` (55 → 56), `:213-219` (ToC source set), `:247-251`, `:256-265` (citation columns, P-19); `qa-catalog.contributors-partners.spec.ts:190` (P-17); `values/projection.spec.ts`, `values/label-sources.spec.ts`, `qa-catalog.ipsr-common.spec.ts` (read ToC subfields). Downstream: QA app `review.mapper.ts` `SUBFIELD_LABELS` + re-sync (out of scope, noted in the PR).
- **Review:** `full`, because it changes a shared catalog contract and a resolver type
- **Done criteria:**
  - [x] First-step outputs for P-3/P-18 recorded in `execution.md`
  - [x] All tests above green. Observed red quoted. Each falsifier run against the post-change code, and red observed
  - [x] `npx eslint "src/api/qa-catalog/**/*.ts" --quiet` clean; `tsc --noEmit` clean
  - [ ] PR note: QA must add the `aow` label and re-sync revision 39
- **Skills:** `nestjs-expert`, `tdd`

### QTA-T-2 — Green-check function: NULL fails again (QTA-GATE), manual SQL script

- **Status:** `[x]`
- **Type:** db (manual SQL script, no migration)
- **Size:** M
- **Amendment (2026-12-02):** Delivered as a manual SQL script (user decision 2026-12-02, option B); base = deployed PROD body incl. INC-169231. Script: `sql/qta-green-check.sql` (APPLY / commented ROLLBACK / VERIFY). There is no migration file, no TKG `export` and no migration source spec: the team applies function changes by hand, TEST first, then PROD at release, never via CI. The repo's migrations do NOT match PROD for this function, so any future redefinition starts from the APPLY body of that script.
- **Amendment (2026-12-02, P2-4121):** by user decision, P2-4121 (Lead Center required for 2026+) ships to PROD with this script. APPLY base = the body deployed on TEST (= PROD + P2-4121 + INC-169231). APPLY differs from the TEST body only in the gate lines; vs PROD it also adds the P2-4121 lines (DECLARE `center_count_leading` + the Lead Center block). ROLLBACK equals the PROD body (no P2-4121). On PROD, 2026 results with no active Lead Center (type 9 included) also become not-green.
- **Description:** `sql/qta-green-check.sql` recreates `validation_contributor_partner_P25` as the TEST body (PROD + P2-4121, see amendment) with ONLY the QTA change: the TKG pass-on-NULL branch becomes `IF planned_result IS NULL AND COALESCE(phase_year, 0) >= 2026 THEN RETURN FALSE; END IF; -- QTA-GATE` followed by `IF planned_result = FALSE THEN`. The INC-169231 line and every other line stay identical; the phase_year lines are retagged `QTA-GATE`.
- **Implements:** QTA-R-2: S-2.1, S-2.1b (incl. BUT: not passed by complete rows), S-2.2 (incl. BUT), S-2.3 (function bypass for type 9), S-2.5 (incl. AND IT MUST NOT: no reopen, no bulk re-validation, no backfill)
- **Design refs:** §7.2, QTA-DD-4, P-8 … P-11, P-21
- **Files:** `docs/specs/changes/qa-toc-aow-kpi-type-change/sql/qta-green-check.sql` (new), `sql/qta-green-check.test-copy.sql` (new, TEST comparison copy), `sql/qta-green-check.apply-prod.sql` (new, clean APPLY-only script run on PRPROD). No file under `onecgiar-pr-server/` changes for this task.
- **Scope:**
  - **First step (settles P-11, P-21):**
    - Read-only count on a test/prod replica of 2026 AVISA (`SGP-02`) results in Editing whose `results_toc_result` row has `planned_result IS NULL`, or that have no active row, covering all creation paths.
    - Trace which validator decides the 2026 P25 Contributors & partners green check (`validation_contributor_partner_P25` vs `tocValidation`).
    - Record both in `execution.md` and show them at the HITL pause. **A count > 0, or `tocValidation` deciding, means STOP → Pivot to the user. Never add an AVISA bypass silently.**
  - The script contains no data change: it only redefines the function (S-2.5).
  - Operator notes live in the script header (account that owns the routines, DBeaver Execute Script with DELIMITER support, expected VERIFY output).
- **Tests:** none in the repo. The migration source spec is withdrawn (option B); `contributor-partner-green-check.migration.spec.ts` stays as it was before this spec (TKG pins). Evidence is the proof run plus the manual SQL below.
- **Verification:**
  - **Proof (agent, no DB):** a scratchpad node one-off normalizes whitespace and compares the APPLY body with the TEST body: the only differing lines are the gate lines (the three phase_year lines retagged, the NULL gate, and the `IF` replacing `ELSEIF`). Vs PROD it also adds the P2-4121 lines. The ROLLBACK block equals the PROD body exactly.
  - **Manual (HITL, no automated DB gate, requirements §7), on TEST:**
    1. Create the TEST copy: run `sql/qta-green-check.test-copy.sql` (creates `qta_test_cp2` = the QTA body under another name; it never touches the real function).
    2. Run comparison (a) (2026 non-type-9 results, `verde_actual` vs `verde_nuevo`) and (b) (type 9: no change).
    3. Run summary (c). Expect `wrong_flips = 0` AND `diffs = fixed`.
    4. Drop the copy (the script's last statement).
    5. Run APPLY of `sql/qta-green-check.sql` on TEST, then VERIFY: `has_qta=1, has_inc=1, has_p2=1, has_tkg=0`.
    6. UI check on TEST: a 2026 non-impact result with the KPI question unanswered is not green; Yes / No and type 9 behave as before.
    7. At release, run APPLY on PROD, then VERIFY (same expectation).
    8. Quote the outputs in `execution.md`.
  - **Falsifier:** (1) in the proof, drop the `RETURN FALSE` gate line → the comparison (c) shows `fixed = 0` while NULL results stay green. (2) change any non-gate line → the proof lists it as an extra differing line.
  - **Disqualifier:** if the manual SQL check is not run on TEST, report the runtime behavior as **unverified**, never as passed. The proof alone does not show S-2.1b.
  - **Consumers:** none in code. `CONTRIBUTOR_PARTNER_WITH_IMPACT` / TKG migration files are untouched.
- **Review:** `lenses`, because it is a correctness-critical change that reverses a decided rule
- **Done criteria:**
  - [x] P-11/P-21 outcomes recorded and shown at the HITL pause before the script was written
  - [x] Script exists; APPLY differs from the TEST body only in the gate lines (vs PROD it also adds the P2-4121 lines); ROLLBACK block is the exact PROD body (proof output quoted)
  - [x] TEST copy comparison run: `wrong_flips = 0` and `diffs = fixed` (or explicitly reported unverified)
  - [x] APPLY on TEST and VERIFY quoted (`has_qta=1, has_inc=1, has_p2=1, has_tkg=0`); UI check done
  - [x] APPLY on PROD at release and VERIFY quoted
- **Skills:** `nestjs-expert`, `tdd`

### QTA-T-3 — KPI question required in the catalog and the form

- **Status:** `[x]`
- **Type:** server + client
- **Size:** S
- **Depends on:** QTA-T-1 (same catalog revision 39 and snapshot; T3 regenerates the snapshot without bumping again)
- **Description:** `toc.planned_result` gets `required_when: whenIn(RESULT_TYPE_FIELD, LEVEL_ASKED_TYPES)`, and the P2-4061 comment is replaced. Client: `[required]="!isAvisaInitiative()"`.
- **Implements:** QTA-R-2: S-2.3 (AND IT MUST NOT: catalog not required for type 9), S-2.4 (incl. BUT: AVISA stays read-only and not required)
- **Design refs:** §7.2 (catalog bullet), §8 (Contributors & partners), JD-6
- **Files (expected):** `onecgiar-pr-server/src/api/qa-catalog/definitions/sections/contributors-partners.ts`, `__snapshots__/qa-catalog.snapshot.json`, `qa-catalog.contributors-partners.spec.ts` (flip test `:127` "S-2.1 … optional"), `qa-catalog.required-follows-form.spec.ts` (new case); client `rd-contributors-and-partners.component.html`, `rd-contributors-and-partners.component.spec.ts`
- **Scope:** Backend route: `nestjs-expert` · stack: `nestjs-expert`. Design route: none (copy/flag only) · stack: `angular-developer`.
- **Tests:**
  - Catalog: `toc.planned_result.required_when` equals `whenIn('$result_type', LEVEL_ASKED_TYPES)` and does not include `impact_contribution`.
  - Client: with `isAvisaInitiative()=false` and a 2026 non-impact result, the `cp-field-result_toc_result.planned_result` element has `required=true`. With AVISA, it is `required=false` and `readOnly=true`.
- **Verification:**
  - **Command:** `cd onecgiar-pr-server && npx jest src/api/qa-catalog --silent --reporters=summary --forceExit` · `cd onecgiar-pr-client && npx jest src/app/pages/results/pages/result-detail/pages/rd-contributors-and-partners --silent --reporters=summary --no-coverage`
  - **Falsifier:** (1) leave `!isCP2026()` in the template → the 2026 non-AVISA case reads `required=false` → red. (2) drop `!isAvisaInitiative()` → the AVISA case reads `required=true` → red. (3) use `ALL_TYPES` instead of `LEVEL_ASKED_TYPES` → the "excludes impact" assertion is red.
  - **Red run:** `predicted — greenfield artifact (observed in QTA-T-3)`. The client test and the flipped catalog assertion are written first against current code: the template has `required` false in 2026, and the definition has no `required_when`. Quote both reds verbatim in `execution.md` before editing.
  - **Disqualifier:** a client test that only reads the component property, not the rendered `app-pr-yes-or-not` input binding, does not prove S-2.4. Read the bound input of the rendered element.
  - **Consumers:** client `rd-contributors-and-partners.impact-result.spec.ts:143,174` (testid presence), `cypress/e2e/result-detail/save-contract.cy.ts:65` (field-name contract, payload unchanged), `rd-contributors-and-partners/CLAUDE.md:685` (doc mention); catalog `qa-catalog.contributors-partners.spec.ts:127`, `qa-catalog.required-follows-form.spec.ts`
- **Review:** `checklist`, because it is a one-line flag on each side with pinned tests
- **Done criteria:**
  - [x] Both suites green, red quoted, falsifiers run
  - [x] `npx ng lint --quiet` (client) clean
- **Skills:** `nestjs-expert`, `angular-developer`

### QTA-T-4 — Same-level type change keeps `results_toc_result` (Bug Mode regression)

- **Status:** `[x]`
- **Type:** server
- **Size:** S
- **Description:** Remove the P25-only `results_toc_result` delete, plus `_isP25Portfolio` and `P25_PORTFOLIO_ACRONYM`, from `deleteDataByNewResultType`. Add the regression tests.
- **Implements:** QTA-R-3: S-3.1 (incl. BUT: must NOT delete rtr), S-3.2. S-3.3's server half: KPI data still deleted, so the green check blocks until a KPI is re-picked; the dropdown half rests on P-15 and is checked manually.
- **Design refs:** §7.3, QTA-DD-3, P-12 … P-15
- **Files (expected):** `onecgiar-pr-server/src/api/delete-recover-data/delete-recover-data.service.ts`, `delete-recover-data.service.impact.spec.ts` (or a sibling `*.toc-keep.spec.ts`)
- **Scope:** Backend route: `nestjs-expert` · `test-first` (`tdd`) · stack: `nestjs-expert`
- **Tests (regression):**
  - Version mock returns `obj_portfolio: { acronym: 'P25' }`. Same-level change (Innovation development → Other output) → `_resultsTocResultRepository.fisicalDelete` **not** called; `_resultsTocResultIndicatorsRepository.fisicalDelete` and `_resultsTocTargetIndicatorRepository.fisicalDelete` called with the id.
  - Level change (output → outcome) → `_resultsTocResultRepository.fisicalDelete` called.
- **Verification:**
  - **Command:** `cd onecgiar-pr-server && npx jest src/api/delete-recover-data --silent --reporters=summary --forceExit && npx tsc --noEmit -p tsconfig.json`
  - **Falsifier:** restore the `if (isP25Portfolio)` block → the same-level test reads `fisicalDelete` called once → red. The fixture's P25 portfolio mock is what makes correct and buggy code diverge. The existing mock (`obj_portfolio: null`, `.impact.spec.ts:106-107`) would leave them identical, so the new test must use the P25 mock.
  - **Red run:** `predicted — greenfield artifact (observed in QTA-T-4)`. The test is new. Written first against current code, it must fail **on the `not.toHaveBeenCalled` assertion**, not on setup. Quote it verbatim in `execution.md`.
  - **Disqualifier:** a red caused by a missing mock or a thrown setup error is not the reproduction. Fix the harness until the red is the assertion.
  - **Consumers:** callers of `changeResultType`: `delete-recover-data.controller.ts` (+ `.controller.spec.ts`), `results-knowledge-products.service.ts:1117-1118` (KP sync; intended to keep the ToC too); `.impact.spec.ts:106-107` (version mock). Bilateral center is not a consumer (own method, P-13).
- **Review:** `full`, because it reverses delivered behavior on a shared path
- **Done criteria:**
  - [x] Red quoted on the assertion; green after; falsifier run
  - [x] Manual on local: change a P25 Innovation development result with a Yes mapping to Other output. The HLO is still selected in Contributors & partners (S-3.3, P-15), the KPI is empty, and the section is not green
- **Skills:** `nestjs-expert`, `tdd`, `systematic-debugging`

### QTA-T-5 — Change-type modal ToC warning

- **Status:** `[x]`
- **Type:** client
- **Size:** S
- **Description:** Add `tocSameLevelWarning` and `tocLevelChangeWarning` constants and a getter that picks the warning from `selectedResultType.resultLevelId` vs `body.result_level_id`. Render it with `app-alert-status status="warning"` and `data-testid="change-type-toc-warning"`.
- **Implements:** QTA-R-4: S-4.1, S-4.2 (incl. AND: the impact warning still shows; BUT: never blocks the change); the state table rows (same level / different level / nothing selected / current type)
- **Design refs:** §8 (change-type modal), QTA-DD-5
- **Files (expected):** `onecgiar-pr-client/src/app/pages/results/pages/result-detail/pages/rd-general-information/components/change-result-type-modal/change-result-type-modal.component.{ts,html,spec.ts}`
- **Scope:** Design route: none (copy in an existing component, existing `app-alert-status`) · stack: `angular-developer`
- **Tests:** four cases from the state table, asserted on the **rendered** `[data-testid="change-type-toc-warning"]` text:
  - same level → same-level text
  - other level → level-change text
  - nothing selected → element absent
  - current type → element absent
  
  Plus: P25 impact result with an other-level selection → both the impact and the ToC warnings are present; the Change button stays enabled when a warning shows.
- **Verification:**
  - **Command:** `cd onecgiar-pr-client && npx jest src/app/pages/results/pages/result-detail/pages/rd-general-information/components/change-result-type-modal --silent --reporters=summary --no-coverage && npx ng lint --quiet`
  - **Falsifier:** (1) invert the level comparison → the same-level case renders the level-change text → red. (2) gate the Change button on the warning → the "stays enabled" assertion is red.
  - **Red run:** `predicted — greenfield artifact (observed in QTA-T-5)`. The testid does not exist. Quote the "element not found" assertion red in `execution.md`.
  - **Disqualifier:** asserting the getter's return value alone does not prove the warning is visible. The test must query the rendered element.
  - **Consumers:** `change-result-type-modal.component.spec.ts:130` (impact copy pin, unchanged)
- **Review:** `checklist`
- **Done criteria:**
  - [x] Tests green, red quoted, falsifiers run
  - [x] HITL visual check of the two warnings in the running app (no layout gate in jsdom; requirements §7)
- **Skills:** `angular-developer`

## 4. Dependency graph

```
QTA-T-1 ──► QTA-T-3          (shared catalog revision 39 / snapshot)
QTA-T-2                      (independent; first step may Pivot)
QTA-T-4                      (independent)
QTA-T-5                      (independent; same rule as T-4, no code dependency)
```

Parallel-safe: T-2, T-4 and T-5 alongside T-1. No cycles.

## 5. Coverage (scenario and clause granularity)

| Clause | Task |
|---|---|
| S-1.1 incl. AND IT MUST both entries | T-1 |
| S-1.2 | T-1 |
| S-1.3 | T-1 |
| S-1.3b incl. BUT no other-year fallback / no entry failure | T-1 |
| S-1.4 incl. AND IT MUST additive | T-1 |
| S-2.1 | T-2 |
| S-2.1b incl. BUT | T-2 |
| S-2.2 incl. BUT | T-2 |
| S-2.3 (function bypass) | T-2 |
| S-2.3 AND IT MUST NOT (catalog type 9) | T-3 |
| S-2.4 incl. BUT AVISA | T-3 |
| S-2.5 incl. AND IT MUST NOT | T-2 (the SQL script has no data change; no bulk step anywhere) |
| S-3.1 incl. BUT | T-4 |
| S-3.2 | T-4 |
| S-3.3 | T-4 (server + manual dropdown check) |
| S-4.1 | T-5 |
| S-4.2 incl. AND impact warning, BUT never blocks | T-5 |
| R-4 state table (4 rows) | T-5 |

## 6. Test plan

| Test | Type | Covers | Location |
|---|---|---|---|
| QTA-TEST-1 | unit (server) | S-1.x | `onecgiar-pr-server/src/api/qa-catalog/values/*.spec.ts`, `qa-catalog.*.spec.ts` |
| QTA-TEST-2 | ~~source spec (server)~~ superseded by option B | S-2.1, S-2.1b, S-2.2, S-2.3 | ~~`…/contributor-partner-green-check.migration.spec.ts`~~ no migration spec; proof script + QTA-TEST-3 |
| QTA-TEST-3 | manual SQL (HITL) | S-2.1, S-2.1b, S-2.2 runtime | TEST DB: `qta_test_cp2` copy comparison, then APPLY + VERIFY of `sql/qta-green-check.sql`; `execution.md` |
| QTA-TEST-4 | unit (server + client) | S-2.3, S-2.4 | `qa-catalog.contributors-partners.spec.ts`, `rd-contributors-and-partners.component.spec.ts` |
| QTA-TEST-5 | regression unit (server) | S-3.1, S-3.2 | `delete-recover-data.service.*.spec.ts` |
| QTA-TEST-6 | unit (client) | S-4.x | `change-result-type-modal.component.spec.ts` |

## 7. Rollout

- [x] Merged into `staging` without a PR (team flow; `5f7bae094`, `6e897f26e`). It reaches `master` through the release PR `staging` → `master` (#818). Release note: `/api/bilateral/*` unchanged (AGENTS.md §6); QA must re-sync catalog 2026.39 and label `aow`; P2-4061 reversed by user decision 2026-12-01; P2-4121 Lead Center rule also live on PROD (SQL applied 2026-12-02).
- [ ] #818 merged and deployed to PROD (until then PROD blocks a NULL KPI answer in the green check while the PROD form does not mark the question required)
- [ ] CI green: lint, Jest (both packages), SonarCloud. `migration:check:ci` does NOT cover this change (option B: the function is changed by a manual SQL script, no migration file).

## 8. Rollback

1. Revert the PR.
2. Run the commented ROLLBACK block of `sql/qta-green-check.sql` by hand (TEST, then PROD), then run VERIFY and expect `has_qta=0, has_inc=1, has_p2=0, has_tkg=1` (the ROLLBACK also removes the P2-4121 Lead Center rule). Do NOT run `migration:revert` for this change: there is no migration and it would revert an unrelated one.
3. The catalog returns to 2026.38 with the revert; tell QA to re-sync.
