# Execution — Bilateral center MDS export (CME)

## 1. Document Control

| Field | Value |
|---|---|
| Spec | `bilateral/center-mds-export` (CME) · ITSM-1317 |
| Branch | `feature/itsm-1317-center-mds-export`, cut from `origin/staging` @ `28f118ffd` (2026-12-01). Contains the design baseline `537f19204` |
| Approval Mode | gated |
| Leader | Claude Opus 5.5 (T1) |
| Implementer | `akili-implementer` wrapper (T2) |
| Reviewer | `akili-reviewer` wrapper (T3, different model from the Implementer) |
| Budget (design §2) | 5 tasks · ~900 LOC including tests · 8 review rounds |

### Pre-flight (2026-12-01)

- Branch: the user chose "new branch from staging". The unrelated working-tree change `onecgiar-pr-server/src/api/qa-catalog/definitions/sections/contributors-partners.ts` was stashed on `qa-development-2026-ss` (`stash@{0}`, "wip qa-catalog contributors-partners (pre CME branch)"). The three untracked `docs/specs/bugfix/*` folders stay untracked and are not part of this spec.
- Persona drift (`akili doctor --agents`, akili-specs v2.47.0): `leader.md` primary-instructions and `tester.md` prove-behavior are OUTDATED. `implementer.md` and `reviewer.md` are CURRENT. The user chose to proceed and run `akili doctor --agents --fix` later on `staging` (shared-file discipline). Pending item.
- Baseline drift: 10 files under `src/api/results` changed between `537f19204` and the branch head (mostly `results.service.ts`, `submissions/*`), so design line cites in `results.service.ts` may shift a few lines.

## 2. Task Execution History

### CME-T-1 column map

Source of truth for every line: the entity files under `onecgiar-pr-server/src/api/**/entities`, the repositories that already read the same data, and the QA catalog's storage declarations (`src/api/qa-catalog/definitions/sections/*.ts`, which mirror the tracker form). Version scoping: `result.version_id` only. `result.version_id` is a column of the `result` row, so every `result.id` belongs to exactly one version (P-15 holds; child tables never carry `version_id`). Phase = plain `version.phase_name` joined on `version.id = result.version_id` (P-17). Multi-value cells: the SQL returns one row per element already ordered; the repository joins them with `; ` in JS (no `GROUP_CONCAT`, whose 1024-byte default `group_concat_max_len` would silently truncate a long evidence list). Empty list -> `null`. All queries: `IN (?,?,...)` over the id list, parameterized.

Settled premises:
- **P-19** the form writes `result_country_subnational` (join `result_country_subnational.result_country_id = result_country.result_country_id`, `is_active > 0`, `geo_scope_role_id`; read by `result-countries.repository.ts:141-144` and the validation function `results-validation-module.repository.ts:583-587`; written by `bilateral-resubmission.service.ts` and `result-countries-sub-national.service.ts`). `result_countries_sub_national` is a legacy table and is NOT read.
- **P-16** ToC owner-initiative rule: the `results_by_inititiative` row with `initiative_role_id = 1 AND is_active = 1`, then `results_toc_result` with `results_id = result.id AND initiative_id = that inititiative_id AND is_active = 1` (the QA catalog's `SUBMITTER_ROW_STEP` + `tocRowsOfInitiative`). Names: `${DB_TOC}.toc_results` on `tr.id = rtr.toc_result_id`; indicator text from `${DB_TOC}.toc_results_indicators` matched on `related_node_id` OR `id` against `results_toc_result_indicators.toc_results_indicator_id` (a text column, P2-2932), resolved by a correlated sub-select (active first, lowest id) so a non-unique `related_node_id` cannot multiply rows. Level name: main-schema `toc_level` on `toc_level_id`.
- KP names (extra cross-schema reads, already used by existing repositories on the same connection): `${DB_TOC}.toc_results_melias.title` for `toc_melia_study_id` (text `melia_id`, lowest `id`); `${DB_OST}.melia_studies_activities` for `ost_melia_study_id`, text `(anticipated_year_completion) - result_title` (the form's own label, `ost-melia-studies.repository.ts:13-17`).
- Geography filter: regions, countries and sub-national take the MAIN scope only (`geo_scope_role_id = 1`); role 2 is the extra scope, which is not an MDS field.
- Role (Lead/Contributor) is NOT computed here: it depends on the center and on the list's null rule, so the service (CME-T-2) takes it from the scope rows. The repository takes `ids` only.

Identity (`result r JOIN version v ON v.id = r.version_id`, `JOIN result_type rt ON rt.id = r.result_type_id`, `JOIN result_status rs ON rs.result_status_id = r.status_id`; no is_active filter, the list returns every status):
- `code` -> `result.result_code` · `title` -> `result.title` · `phase` -> `version.phase_name` · `type` -> `result_type.name` (+ `result.result_type_id`) · `status` -> `result_status.status_name` · `origin` -> `result.source` · `version_id` -> `result.version_id` · `role` -> service (see above).

Scalars (same query):
- `description` -> `result.description`.
- `lead_contact_person` -> `result.lead_contact_person`.
- `annual_update` -> `result.is_discontinued` (1 -> `Yes`, 0 -> `No`, NULL -> blank); the form's answer to the annual-update question.
- `geo_scope` -> `result.geographic_scope_id` mapped to the client text (1 Global, 2 Regional, 3 and 4 Country, 5 Sub-national, 50 `This is yet to be determined`), as the form shows (`label-sources.ts` GEO_SCOPES).

Multi-value groups (one query each; every table below has `is_active` unless noted):
- `annual_update_reasons` -> `results_investment_discontinued_options rido` (`rido.result_id`, `rido.is_active = 1`) JOIN `investment_discontinued_option ido` on `ido.investment_discontinued_option_id = rido.investment_discontinued_option_id`; element `ido.option`, plus `: rido.description` when the description is not blank; order `ido.option, rido.id`.
- `annual_update_targets` -> `result_innovation_merge_split ms` (`ms.origin_result_id`, `ms.is_active = 1`) JOIN `result t ON t.id = ms.target_result_id`; element `t.result_code`; order `t.result_code, ms.id`.
- `lead_center` -> `results_center rc` (`rc.result_id`, `rc.is_active = 1`, `rc.is_leading_result = 1`) LEFT JOIN `clarisa_center cc ON cc.code = rc.center_id` LEFT JOIN `clarisa_institutions ci ON ci.id = cc.institutionId`; element `acronym - name` (the form's chip text); order element text, `rc.id`. If a result ever has two lead rows both are shown (never a silent pick).
- `contributing_centers` -> same join, `COALESCE(rc.is_leading_result, 0) = 0`, `rc.is_active = 1`; order by element text, `rc.id`. One query returns lead and contributing rows with an `is_lead` flag.
- `lead_project` -> `results_by_projects rbp` (`rbp.result_id`, `rbp.is_active = 1`, `rbp.is_lead = 1`) JOIN `clarisa_projects cp ON cp.id = rbp.project_id`; element `COALESCE(NULLIF(cp.full_name,''), cp.short_name)`; order `rbp.id`.
- `external_partners` -> `results_by_institution rbi` (`rbi.result_id`, `rbi.is_active = 1`, `rbi.institution_roles_id IN (2, 8)`: routed per result type in code, role 8 only for a Knowledge Product and role 2 only for every other type, as `syncExternalPartners` writes it) JOIN `clarisa_institutions ci ON ci.id = rbi.institutions_id`; element `ci.name`; order `ci.name, rbi.id`. The same query also returns role 4 for `policy_implementing_orgs` (the query reads roles 2, 4, 8) (below).
- `toc_planned` -> owner-initiative `results_toc_result.planned_result` (any row 1 -> `Yes`; else any row 0 -> `No`; else blank).
- `toc_level` -> `toc_level.name` on `rtr.toc_level_id`, one element per owner `rtr` row with a level; order `rtr.result_toc_result_id`.
- `toc_result` -> `${DB_TOC}.toc_results.result_title` on `tr.id = rtr.toc_result_id`, one element per owner `rtr` row with a ToC result; order `rtr.result_toc_result_id`. Every active mapping, never `[0]`.
- `toc_indicator` -> indicator text (see P-16) for each `results_toc_result_indicators rtri` (`rtri.results_toc_results_id = rtr.result_toc_result_id`, `rtri.is_active = 1`, `rtri.is_not_aplicable = 0`); one element per `rtri` row; order `rtr.result_toc_result_id, rtri.result_toc_result_indicator_id`.
- `toc_contribution` -> `result_indicators_targets.contributing_indicator` (`rit.result_toc_result_indicator_id = rtri.result_toc_result_indicator_id`, `rit.is_active = 1`), one element per `rit` row with a value; order `..., rit.indicators_targets` (its primary key). The four ToC keys come from ONE query with one row per rtr x rtri x rit tuple; the repository de-duplicates the elements by row id.
- `regions` -> `result_region rr` (`rr.result_id`, `rr.is_active = 1`, `rr.geo_scope_role_id = 1`) JOIN `clarisa_regions cr ON cr.um49Code = rr.region_id`; element `cr.name`; order `cr.name`.
- `countries` -> `result_country rc` (`rc.result_id`, `rc.is_active = 1`, `rc.geo_scope_role_id = 1`) JOIN `clarisa_countries cc ON cc.id = rc.country_id`; element `cc.name`; order `cc.name`.
- `sub_national` -> `result_country_subnational rcs` (`rcs.is_active > 0`, `rcs.geo_scope_role_id = 1`) JOIN `result_country rc` (same `rc` filters) JOIN `clarisa_countries` JOIN `clarisa_subnational_scopes css ON css.code = rcs.clarisa_subnational_scope_code`; element `Country: COALESCE(NULLIF(css.name,''), css.local_name, css.romanization_system_name)`; order country name, area.
- `evidence` -> `evidence e` (`e.result_id`, `e.evidence_type_id = 1`, `e.is_supplementary = 0`, `e.is_active = 1`, `e.link` not blank); element `e.link` (an upload's link is its repository URL); order `e.id`.

Knowledge product (`results_knowledge_product rkp`, `rkp.results_id`, `rkp.is_active = 1`):
- `kp_handle` -> `rkp.handle` · `kp_is_melia` -> `rkp.is_melia` (Yes/No) · `kp_melia_planned` -> `rkp.melia_previous_submitted` (Yes/No) · `kp_melia_type` -> `clarisa_melia_study_type.name` on `rkp.melia_type_id` · `kp_melia_study_toc` -> `${DB_TOC}.toc_results_melias.title` (note above) · `kp_melia_study_ost` -> `${DB_OST}.melia_studies_activities` text (note above).

Innovation development (`results_innovations_dev rid`, `rid.results_id`, `rid.is_active = 1`):
- `innodev_typology` -> `clarisa_innovation_type.name` on `clarisa_innovation_type.code = rid.innovation_nature_id` (that catalog is keyed by `code`, `label-sources.ts:325`) · `innodev_readiness` -> `clarisa_innovation_readiness_level.name` on `id = rid.innovation_readiness_level_id` · `innodev_short_title` -> `rid.short_title`.

Innovation use:
- `innouse_current_use` -> `results_innovations_use.use_expansion_narrative` (`results_id`, `is_active = 1`).
- `innouse_actors` -> `result_actors ra` (`ra.result_id`, `ra.section_id = 1` current use, `ra.is_active = 1`) LEFT JOIN `actor_type at ON at.actor_type_id = ra.actor_type_id`; element `at.name` (+ ` (other_actor_type)` when set) + `: ra.how_many` when not null; order `at.name, ra.result_actors_id`.
- `innouse_measures` -> `result_ip_measure rim` (`rim.result_id`, `rim.section_id = 1`, `rim.is_active = 1`, unit not blank); element `unit_of_measure: quantity`; order `unit_of_measure, result_ip_measure_id`.
- `innouse_investment` -> `results_by_projects rbp` (`result_id`, `is_active = 1`) JOIN `clarisa_projects` LEFT JOIN `non_pooled_projetct_budget nppb ON nppb.result_project_id = rbp.id AND nppb.is_active = 1`; element `project: kind_cash`, or `project: yet to be determined` when `nppb.is_determined = 1`, or the project name alone with no budget row; order project name, `rbp.id`. (The table name is spelled `non_pooled_projetct_budget`.)

Policy change (`results_policy_changes rpc`, `rpc.result_id`, `rpc.is_active = 1`):
- `policy_type` -> `clarisa_policy_type.name` on `rpc.policy_type_id` · `policy_stage` -> `clarisa_policy_stage.name` on `rpc.policy_stage_id`.
- `policy_implementing_orgs` -> `results_by_institution` with `institution_roles_id = 4`, `is_active = 1` JOIN `clarisa_institutions.name` (same query as `external_partners`); order name.

Capacity sharing (`results_capacity_developments rcd`, `rcd.result_id`, `rcd.is_active = 1`):
- `capdev_female` -> `female_using` · `capdev_male` -> `male_using` · `capdev_non_binary` -> `non_binary_using` · `capdev_unknown` -> `has_unkown_using` (misspelt column, load-bearing); numbers stay numbers, a real `0` stays `0`.
- `capdev_delivery_method` -> `capdevs_delivery_methods.name` on `capdev_delivery_method_id`.
- `capdev_length` -> `capdevs_term.name` on `capdev_term_id`, normalised as the form loads it: a stored 1 or 2 is length 4 (Long-term) plus a degree, so it joins on `4` (`capacity-sharing.ts` STORAGE note).

Every §8.2 key is placed; no key is a blocker. Query budget per call: identity 1 + centers 1 + lead project 1 + partners 1 + ToC 1 + regions 1 + countries 1 + sub-national 1 + evidence 1 + annual-update reasons 1 + merge/split 1 = 11 always; plus KP 1, innovation dev 1, innovation use 4 (narrative, actors, measures, investment), policy 1, capacity sharing 1, each only when that type is present among the ids. Maximum 19, minimum 11 (0 when `ids` is empty). Independent of N.

### CME-T-3 — MDS field catalog and workbook builder (client)

| Field | Value |
|---|---|
| Final status | **PASS** (attempt 2) |
| Date | 2026-12-01 |
| Implementer attempts | 1 (attempt 2 was a Leader byte-identical relocation, no new Implementer spawn — see below) |
| Requirements covered | CME-R-3, CME-R-4, CME-R-5 (client side) |
| Skills | `angular-developer` (task's `impeccable-bridge` dropped: no UI in this task) · effort medium |
| spawns | implementer 20 calls, 133119 tokens, ended partial (Not Done / Assumptions: assumptions only, no owed item, no blocker); reviewer (att. 1) 17 calls, 82126 tokens, ended fail; reviewer (att. 2) not reported by host, ended complete |

**Attempt 1**
- Files changed (new): `onecgiar-pr-client/src/app/pages/bilateral/pages/bilateral-results-list/mds-export/{mds-export.types.ts, mds-field-catalog.ts, mds-workbook.ts, mds-workbook.spec.ts}` (280 lines).
- Implementer verification: initial red `Test suite failed to run. Cannot find module './mds-workbook'`; mutation (a) "build every type sheet" red (`Expected - 0 / Received + 3`; 6 sheets, not 7: the catalog has Summary + 5 type sheets, tasks.md's "7" was a miscount); mutation (c) `value || ''` red (`Expected: 0 / Received: ""`); both reverted; green 5/5; `ng lint` exit 0; `npm run build` exit 0.
- Evidence re-run (Leader, inline): jest 5/5 → VERIFIED (taken in the main checkout).
- Reviewer: **FAIL** — the files were untracked in the main checkout `D:\PRMS\onecgiar_pr`, not in the spec worktree. Code itself judged conformant.
- Not Done / Assumptions (verbatim summary of the Implementer field): `buildMdsWorkbook` is async (`Promise<Workbook>`, lazy `await import('exceljs')` like `ExportTablesService`) — CME-T-4 must await it; identity cells read from `result_code, title, phase_name, result_type, status, role, source`, other keys from `values` (server row writer in CME-T-2 must match); type sheets lead with Code, Title, Phase; Capacity sharing headers use an ASCII hyphen; `†` omitted; spec mocks `uuid` (exceljs's uuid is ESM-only under Jest); heuristic column widths; client has no `ResultTypeEnum`, ids live in `MDS_TYPE_SHEET_BY_RESULT_TYPE_ID`.

**Leader adjudication of the attempt-1 FAIL (environment, not code).** Mid-run, the main checkout was switched by GitHub Desktop to `bugfix/itsm-1529-contribution-decision-auth` and back to `qa-development-2026-ss`; the untracked files went into the GitHub Desktop stash (`4ff980ef4`, `stash@{0}`), and the CME branch now lives in worktree `D:\PRMS\onecgiar_pr-cme`. The Leader restored the four files byte-identical from that stash commit into the worktree (`git show 4ff980ef4:<path>`; the stash itself was not modified). Worktree setup: client `node_modules` linked as a junction to the main checkout's (client `package.json`/lock identical between the branches); gitignored `environment.ts` / `environment.prod.ts` copied from the main checkout (not printed, not committed).

**Attempt 2**
- Files changed: none (relocation only).
- Evidence re-run (Leader, worktree): jest 5/5; `ng lint --quiet` "All files pass linting."; `npm run build` exit 0 → VERIFIED.
- Reviewer: **PASS** — catalog order and keys match §8.2; conditional fields always columns; empty type sheets skipped; `?? null` keeps 0; header fixture static (not tautological); mutation reds are behavioural.
- Leader rulings: ASCII hyphen in Capacity sharing headers accepted (§8.2 `—`, `·`, `†` read as table notation); type sheets in catalog order (CME-R-4's scenario counts sheets, not order); type 10 (Innovation use IPSR) on Summary only; async workbook accepted.

**ADVISORY (not gating):** spec file lacks the `// @akili-spec` header line; `MdsSheetName` lives in 3 places (union, `MDS_SHEET_ORDER`, type map) — a drift test would close it; `ExcelJSModule.default` CJS-interop must be proven by a real browser download (CME-T-4/T-5); `cellValue` maps `origin` via `default:` implicitly; `bilateral-results-list/CLAUDE.md` should mention `mds-export/` when T-4 wires it.

**Pending (worker-reported, for CME-T-2):** the server `MdsExportRow` must expose identity fields `result_code, title, phase_name, result_type, status, role, source` and put every other catalog key in `values`.

Running totals: tasks closed 1/5 · LOC ~280 / ~900 · review rounds 2 / 8.

### CME-T-1 — Column map and batched MDS repository (server)

| Field | Value |
|---|---|
| Final status | **PASS** (attempt 2) |
| Date | 2026-12-01 |
| Implementer attempts | 2 |
| Requirements covered | CME-R-3, CME-R-4, CME-R-5 (server side), NFR Performance (bounded queries) |
| Skills | `nestjs-data`, `nestjs-testing` · effort high (attempt 1) → xhigh (attempt 2, bump after FAIL) |
| spawns | implementer (att. 1) 79 calls, 242148 tokens, ended partial (assumptions only, no owed item, no blocker); reviewer (att. 1) 37 calls, 122583 tokens, ended fail; implementer (att. 2, resumed by message) 7 calls, ended complete; reviewer (att. 2, resumed) not reported by host, ended complete |

**Attempt 1**
- Files changed (new): `onecgiar-pr-server/src/api/results/mds-export/{mds-export.repository.ts, mds-export.repository.spec.ts, mds-export.types.ts}`; column map appended above (`### CME-T-1 column map`).
- Implementer verification: red `error TS2307: Cannot find module './mds-export.repository'`; green 22/22; eslint exit 0; server `npm run build` green. Mutations: "keep only the first element of each list" (GROUP_CONCAT-drop equivalent) → 4 red; "first ToC mapping only" → 1 red; reverted. Query count fixed 11–19 (11 always + 1 each KP / InnoDev / Policy / CapDev + 4 InnoUse when present), equal for 3 vs 30 ids.
- Evidence re-run (Leader, worktree): jest 22/22, eslint exit 0 → VERIFIED.
- Reviewer: **FAIL** — `institutionsSql()` read roles (2, 4) and mapped only 2 to `external_partners`; the bilateral form writes KP external partners as role 8 (`KNOWLEDGE_PRODUCT_ADDITIONAL_CONTRIBUTORS`, `bilateral-center.service.ts:2060-2066, 2100`; submit gate `:2784-2787`). Violated CME-R-3, CME-R-5, requirements §8 "Wrong value". Column map line wrong too.
- Not Done / Assumptions (Implementer, summarised verbatim): SQL only text-checked against a mocked runner (CME-T-5 must run it on real tables); `DB_TOC` and `DB_OST` read via `process.env` at query time; only the mds-export folder suite was run, not the full server suite; no blockers, every §8.2 key placed.
- Implementer judgment calls (recorded): P-19 → `result_country_subnational` (legacy `result_countries_sub_national` not read); multi-values ordered in SQL and joined in JS (avoids `group_concat_max_len` truncation); `role` not computed in the repository (CME-T-2 owns it from the scope rows); KP MELIA OST study reads `${DB_OST}.melia_studies_activities` (second cross-schema, precedent `ost-melia-studies.repository.ts`), TOC study title from `${DB_TOC}.toc_results_melias`; geography main scope only (`geo_scope_role_id = 1`); ToC owner initiative `initiative_role_id = 1`; `toc_planned` Yes/No/blank; `annual_update` from `is_discontinued`; Innovation use actors/measures `section_id = 1`; `capdev_length` stored 1/2 joined as 4; single-row type groups take the first active row by id.
- Environment: the main checkout changed branch mid-run (GitHub Desktop); the Implementer continued in worktree `D:\PRMS\onecgiar_pr-cme`, which is where the branch now lives.

**Attempt 2**
- Files changed: `mds-export.repository.ts` (`institution_roles_id IN (2, 4, 8)`; roles 2 and 8 → `external_partners`, 4 → `policy_implementing_orgs`), `mds-export.repository.spec.ts` (+2 cases), column map line `external_partners`.
- Implementer verification: red before fix `Expected: "Partner A; Partner B" / Received: "Partner A"` and the SQL substring check on `IN (2, 4)` (2 failed, 22 passed); green 24/24; eslint exit 0; build green. Advisory-grade investment de-duplication not applied.
- Evidence re-run (Leader, worktree): jest 24/24, eslint exit 0 → VERIFIED.
- Reviewer: **PASS** — issue 1 resolved; routing matches the form's writer and the submit gate; column map and code agree.

**ADVISORY (not gating; carried to CME-T-5):** correlated ToC/MELIA sub-selects with `CONVERT … COLLATE` cannot use an index — time it in T-5, fall back to a separate `IN (...)` resolution if slow; up to 14 statements run concurrently via `Promise.all` on the shared pool; `innouse_investment` can list a project twice when it has several active budget rows; `toc_level` / `toc_result` skip nulls, so element N may not align across cells; geo scopes 3 and 4 both export as "Country" — confirm on a multi-national result.

**Forward pointers for CME-T-2:** compute `role` from the scope rows with the list's null rule; the row must expose `result_code, title, phase_name, result_type, status, role, source` with every other catalog key in `values` (CME-T-3 contract).

Running totals: tasks closed 2/5 · LOC ~1,700 (T-3 280 + T-1 ~1,410, tests included) against ~900 · review rounds 4 / 8. **Budget tripwire fired on LOC** — see the block below.

## Budget tripwire: CME-T-1 finalize (2026-12-01)

- Budget (design §2): 5 tasks · ~900 LOC including tests · 8 review rounds.
- Actual after 2 of 5 tasks: ~1,700 LOC (about 1.9×), 4 review rounds.
- Cause: the server repository is 745 lines plus a 564-line spec (22→24 cases). The 19 set-based statements across ~20 tables, two cross-schema reads (`DB_TOC`, `DB_OST`) and JS-side multi-value joins (to avoid `group_concat_max_len` truncation) cost more than the ~500 server LOC the design estimated for T-1 + T-2 together. Projection for the remaining T-2 + T-4: ~700–900 more, about 2,400–2,600 in total.
- Stopped for the user per `/akili-execute` Step 2.4. Not auto-approved.
- **Decision (2026-12-02, Santi):** "Raise budget, continue". New budget: 5 tasks · ~2,600 LOC · 10 review rounds (design §2 and tasks §1 amended). Run the remaining tasks (T-2, T-4), then merge into `performance-refactor` and push; CME-T-5 (TEST, HITL) left to the user. Earlier user instruction (2026-12-01): "continua hasta que termines esta spec, una vez termines subes a performance-refactor con push" — routine continue gates auto-pass from here; exceptions still stop.

### CME-T-2 — Authorized MDS export endpoint with per-version row scoping (server)

| Field | Value |
|---|---|
| Final status | **PASS** (attempt 1) |
| Date | 2026-12-02 |
| Implementer attempts | 1 (three spawns: two died with the host session, one fresh worker finished) |
| Requirements covered | CME-R-2, CME-R-5, CME-R-6, NFR Security / Validation |
| Skills | `nestjs-feature`, `nestjs-auth`, `nestjs-testing`, `tdd` (Leader added `tdd`, as the task recommends) · effort xhigh (authz + new API surface) |
| spawns | implementer (spawn 1) not reported by host, ended died; implementer (spawn 1, resumed by message) not reported by host, ended died; implementer (fresh, rung 4) 20 calls, 111319 tokens, ended complete; reviewer 24 calls, 64103 tokens, ended complete |
| runtime events | provider/host death ×2 (the Leader's session ended twice with the worker running) → tree probed (partial diff: DTO, service, spec, route, module) → rung 3 resume-by-message (died again) → **rung 4** fresh worker audited the partial diff and finished it |

**Attempt 1**
- Files changed: `onecgiar-pr-server/src/api/results/mds-export/{mds-export.dto.ts, mds-export.service.ts, mds-export.service.spec.ts}` (new); `mds-export/mds-export.types.ts`, `results.controller.ts` (new `POST bilateral-center-results/mds-export`, `@UserToken()`, route `ValidationPipe({ whitelist, forbidNonWhitelisted, transform })`, `@HttpCode(200)`, Swagger summary "centerId = code or acronym"), `results.controller.spec.ts` (provider mock), `results.module.ts` (providers `MdsExportService`, `MdsExportRepository`).
- Implementer verification: no greenfield red (the spec existed from the dead spawns); mutation (d) "use `versionIds[0]` only" → 4 red, (c) `Expected - 1 / Received + 0`; mutation (e) "skip the intersection" → 3 red, (c) `Expected - 0 / Received + 1` (99 leaks); reverted, file diffed against backup. Green: 3 suites / 82 tests; eslint clean; `npm run build` exit 0.
- Full server suite: 23 suites failed / 397 passed; 2 tests failed / 7,716 passed. 21 suites crash at boot with `TypeError: Cannot read properties of undefined (reading 'prototype')` in `buffer-equal-constant-time` via `@nestjs/jwt`; plus `qa-catalog.snapshot.spec.ts` and `primary-program-request.load-order.spec.ts`.
- **Leader baseline (deferral probe):** the same `results.module.spec.ts` + `qa-catalog` suites run in the main checkout (branch `bugfix/itsm-1529-contribution-decision-auth`, no CME code, same `node_modules`, Node v26.13.1) fail with the identical `reading 'prototype'` crash and the same snapshot failure → pre-existing / environmental (Node 26 vs the dependency), not caused by CME. DoD "server `npm test` green" is met for every suite this task can affect; the module wiring is covered by `npm run build` + `results.controller.spec`, since `results.module.spec` / `results.routes.spec` cannot boot in this environment.
- Evidence re-run (Leader, worktree): `npx jest src/api/results/mds-export src/api/results/results.controller --silent` → 3 suites, 82 tests passed → VERIFIED.
- Reviewer: **PASS** — authz order resolve → `isUserAdmin` → `validationCenterPermissions(user.id, resolvedCode)` → 403 before any read, fails closed (`!== 1` on a 0/1 CASE); JWT middleware covers the route; scope is the union per version ∩ requested ids and the output walks `scopedIds`, so even a leaky repository cannot leak; role rule matches the client's `isContributingRow`; DTO and pipe exactly as §6; one log line, no PII; `/api/bilateral/*` untouched.
- Not Done / Assumptions (Implementer, verbatim summary): no controller-level test of the new route (pipe behaviour tested in the service spec); `validationCenterPermissions` must return exactly `1`; a scoped result with no repository row counts toward `excludedCount`.
- Controller route-list grep: `results.controller.spec.ts` has no route list; `results.routes.spec.ts` could not run (boot crash).

**ADVISORY (not gating):** the (f) tests build their own `ValidationPipe` — removing the route's `@Body(new ValidationPipe(...))` would not turn any test red; add a `ROUTE_ARGS_METADATA` assertion or a Supertest case (both now harder because of the boot crash); no controller test calls `exportBilateralCenterMds`; server treats any non-zero `is_leading_result` as Lead (client requires `=== 1`; equal for tinyint 0/1); test (a)'s mock resolves `CC-CIP` whatever `centerId` is; center-resolution SQL is inline in the service (repository would be more idiomatic); up to 10 concurrent scope CTEs — time in T-5.

**Forward pointer for CME-T-4:** `POST results/bilateral-center-results/mds-export`, body `{ centerId, versionIds, scope?, resultIds }`, response (envelope) `{ rows, excludedCount }`.

Running totals: tasks closed 3/5 · LOC ~2,170 (T-2 ~480) / ~2,600 · review rounds 5 / 10.

### CME-T-4 — Export menu and MDS export wiring on the center list (client)

| Field | Value |
|---|---|
| Final status | **PASS** (attempt 2) |
| Date | 2026-12-02 |
| Implementer attempts | 2 |
| Requirements covered | CME-R-1, CME-R-2 (client), CME-R-6 (hidden option), CME-R-7, NFR Accessibility |
| Skills | `angular-developer`, `impeccable-bridge` (menu polish) · effort high (attempt 1) → xhigh (attempt 2) |
| spawns | implementer (att. 1) not reported by host, ended died; implementer (att. 1, resumed by message) 6 calls, 154100 tokens, ended partial (assumptions only); reviewer (att. 1) 9 calls, 59456 tokens, ended fail; implementer (att. 2, resumed) 4 calls, 160445 tokens, ended partial (assumptions only); reviewer (att. 2, resumed) not reported by host, ended complete |
| runtime events | host death ×1 (the Leader's session ended with the worker running) → tree probed (partial diff: html +62, ts +143, spec +243, api +8) → **rung 3** resume-by-message recovered the attempt |

**Attempt 1**
- Files changed: `onecgiar-pr-client/src/app/shared/services/api/bilateral-api.service.ts` (`POST_bilateralCenterMdsExport`), `pages/bilateral/pages/bilateral-results-list/bilateral-results-list.component.{html,ts,spec.ts}`, `bilateral-results-list/CLAUDE.md` (Export menu + `mds-export/` section).
- Implementer verification: no clean greenfield red (spec and code landed together; the only red was a wrong acronym fixture in two file-name specs); mutation (b) `versionIds: [this.selectedPhaseIds()[0]]` → 1 red `Expected - 1 / Received + 0`; mutation (d) `totalCount()` → 1 red `Expected: true / Received: false`; reverted. Green 3 suites / 179 tests; `ng lint` clean; `npm run build` OK; Cypress `grep -rln "Export CSV\|rc-btn--primary" cypress` → 0 files.
- Evidence re-run (Leader, worktree): 179/179; spec diff 0 deleted lines (existing `exportCsv` specs unedited) → VERIFIED.
- Reviewer: **FAIL** — (1) the Export button kept `[disabled]="totalCount() === 0"`, so the 0-row reason "There are no results to export" was unreachable and spec (d) opened the menu in code (CME-R-7 Empty scope, design §8.3); (2) hard-coded colour fallback `text-[var(--pr-text-secondary,#5f5b6b)]` (`docs/ux-ui/design.md` §7).
- Not Done / Assumptions (Implementer, summarised verbatim): disabled reason shown as a visible second line plus `title` on a `role="none"` wrapper (no `prTooltip`, which adds role/tabindex); menu is an inline absolute `.pr-row-menu`, not a CDK overlay, Tab also closes it; spec mocks `file-saver` and `buildMdsWorkbook` (real download and ExcelJS interop → T-5); file-name acronym sanitised (`Bioversity (Alliance)` → `Bioversity-Alliance`); phase part = plain `phase_name`, fallback "Reporting <year>"; local date.

**Attempt 2**
- Leader decision (brief): either keep the button disabled and expose the reason by wrapper/`aria-describedby`, or open the menu at 0 rows with CSV still blocked; the CSV path and its specs must not change. The Implementer chose the second.
- Files changed: Export button no longer `[disabled]`; the List (CSV) item carries `[disabled]="totalCount() === 0"` (same condition, CSV still blocked at 0 rows; `exportCsv()` untouched; the item calls `exportCsvFromMenu()` = close menu + `exportCsv()`); hex fallback removed; advisory-grade items applied: CRK-R-1 JSDoc back above `totalCount`, ArrowUp from index -1 → last item, `aria-busy` + spinning `progress_activity` icon on the Export button while `mdsExporting()`.
- Implementer verification: reworked spec "(d) a user can open the menu at 0 rows and sees why MDS (Excel) is disabled" (real `exportButton().click()`) red against attempt-1 code `Expected: false / Received: true`, then green; 179/179; lint clean; build OK; spec diff +245 / −0.
- Evidence re-run (Leader, worktree): 179/179; `#5f5b6b` count 0; spec deletions 0 → VERIFIED.
- Reviewer: **PASS** — both issues resolved; CSV output, file name, "no new endpoint" and 0-row block equivalent to before (CME-R-1); mutation traces still hold.
- Copy: "There are no results to export" · "Too many results to export (maximum 5,000). Narrow the filters" · info toast "N results changed since the list loaded and were left out" (singular form for 1) · error toast "The MDS export could not be generated. Please try again".

**ADVISORY (not gating):** at 0 rows both items are disabled and skipped by the arrow keys, so a keyboard / screen-reader user cannot reach the reason text (APG-allowed; `aria-disabled` focusable items or `aria-describedby` on the button would fix it); a user without `canManageW3()` at 0 rows sees one disabled CSV item with no reason; disabled items are skipped, so the ">5,000" reason is not keyboard-reachable either; the item class string is duplicated (Sonar risk); picking MDS closes the menu, the busy state is now on the button. Process: no clean greenfield red before implementation in attempt 1 — the evidence is the two mutation reds plus the attempt-2 red on spec (d).

**Manual checks owed to CME-T-5:** real `.xlsx` download in the browser (ExcelJS interop), keyboard-only use of the menu, menu look at 1440 px and 390 px (design route evidence sentence).

Running totals: tasks closed 4/5 · LOC ~2,630 (T-4 ~459) against ~2,600 (+1 %, within "about"; recorded, not a stop) · review rounds 7 / 10.

### CME-T-5 — Real-data check on TEST (HITL) · pending (user)

Not executed by the Leader: it needs both PRs deployed to TEST and three real accounts (a CIP center user, an admin, another center's user). The task stays `[ ]`. Checklist to run and record here (tasks.md CME-T-5):
1. Export with one phase, then two phases: Summary row count = list count each time.
2. One result per type: every cell equals the detail page (watch External partners on KP — role 8, fixed in T-1 attempt 2; geo scopes 3/4 both "Country"; ToC level/result alignment when a mapping has nulls; Innovation use investment duplicates).
3. Time 3 runs on CIP's full list, target ≤ 15 s for 500 results; report the spread if runs vary > 30 % (watch the correlated `CONVERT … COLLATE` ToC/MELIA sub-selects and up to 10 parallel scope CTEs).
4. Other center's user: no MDS option; a forced POST gets 403.
5. Keyboard-only menu use (arrows, Enter, Escape, focus return); note the 0-row reason is not keyboard-reachable (advisory).
6. CSV unchanged; real `.xlsx` opens in Excel (ExcelJS interop); menu look at 1440 px and 390 px.
Then draft the ITSM-1317 reply for Nicoleta.

## 3. Summary (2026-12-02)

| Task | Result | Attempts | Commit |
|---|---|---|---|
| CME-T-1 column map + batched repository | PASS | 2 | `db61603a0` |
| CME-T-2 authorized endpoint | PASS | 1 (3 spawns: 2 host deaths, rung 4) | `c22698d4b` |
| CME-T-3 catalog + workbook | PASS | 2 (att. 2 = relocation only) | `be1146352` |
| CME-T-4 Export menu + wiring | PASS | 2 | this commit |
| CME-T-5 TEST real-data check | **pending — user (HITL)** | — | — |

- Budget: ~2,630 LOC (raised budget ~2,600) · 7 / 10 review rounds · 4 / 5 tasks.
- Environment notes: the branch lives in worktree `D:\PRMS\onecgiar_pr-cme` (main checkout switched by GitHub Desktop mid-run); client `node_modules` junction + copied gitignored `environment*.ts`; full server suite has 21 boot-crash suites + the qa-catalog snapshot failing identically without CME code (Node 26.13.1).
- Pending items: `akili doctor --agents --fix` on `staging` (leader.md / tester.md drift); the user's stashes (`stash@{0}` GitHub Desktop on `bugfix/itsm-1529-…` holds copies of the 4 client `mds-export` files — delete them if popped there; `stash@{1}` the qa-catalog change); follow-ups from design §11 (list endpoint center check bug, `docs/context-ai/mds.md` refresh, PPU access).
- Delivery: per the user's instruction (2026-12-01/02), the branch is merged into `performance-refactor` and pushed.

### CME-T-3 follow-up — CI fix: mock `exceljs` in the workbook spec (client)

| Field | Value |
|---|---|
| Final status | **PASS** (attempt 1) |
| Date | 2026-12-02 |
| Trigger | GitHub Actions `reporting-tool-dev-cicd` (run 46885747903), job "frontend checks", step "Unit tests with coverage" (Node 20) failed on `3c27d244f` and `2f4684832`; green on `28f118ffd` (before CME). Local Node 26.13.1: full client coverage green (714 suites / 15,724 tests); CME specs green under `TZ=UTC`. CI log not available (no `gh`); Node 20 local reproduction not permitted |
| Hypothesis | `UNVERIFIED`: `mds-workbook.spec.ts` was the only client spec loading the REAL `exceljs` (lazy `import('exceljs')`) with a hand-written `uuid` mock — Node-20 or heap sensitive. Confirmation is the next green CI run |
| User decision | 2026-12-02: "hazlo ya usa akili" |
| Skills | `angular-developer` · effort medium |
| spawns | implementer 14 calls, 111283 tokens, ended partial (assumptions only); reviewer not reported by host, ended complete |

- Files changed: `onecgiar-pr-client/src/app/pages/bilateral/pages/bilateral-results-list/mds-export/mds-workbook.spec.ts` only (+51/−2): `jest.mock('exceljs')` with a minimal fake `Workbook` (`{ __esModule: true, default: { Workbook }, Workbook }`, the `export-tables.service.spec.ts` shape), `uuid` mock dropped; all 5 tests, assertions and the static §8.2 header fixture unchanged. Production code unchanged.
- Implementer verification: mutation "build every type sheet" → (a) red (1 failed / 4 passed); mutation `|| ''` → (c) red; both reverted (`cmp` clean). Scoped 150/150; lint clean; full `npm run test:coverage -- --ci --silent` exit 0, 714 suites / 15,724 tests (Node 26).
- Evidence re-run (Leader): scoped 150/150; `git diff --stat` = the spec only → VERIFIED.
- Reviewer: **PASS** — the fake matches what `mds-workbook.ts` calls (lazy default import, `addWorksheet(name, { views })`, `addRow`, `font`, `getColumn().width`); no assertion trivially true; CME-R-3..5 still covered.
- ADVISORY: the fake does not enforce real exceljs sheet-name rules (≤ 31 chars, no `[]:*?/\`, unique) — a future catalog rename would only fail at runtime; a one-line assertion over `MDS_SHEET_ORDER` would cover it.
- **Confirmed:** CI run 46901410114 (`reporting-tool-dev-cicd`, `8f9a6e548`, Node 20) concluded **success** on 2026-12-02 — the hypothesis held.

### CME-T-5 — run on TEST (prtest), in progress (2026-12-02)

Run by the Leader through Claude in Chrome on `https://prtest.ciat.cgiar.org`, signed in by the user as admin (the Leader never types credentials). User instruction: "hazlo tu usando claude in chrome".

**Finding F-1 — MDS (Excel) returns 400 (blocker).** On `/bilateral/CIP/results` (phase Reporting 2026 - P25, "Showing 81 of 127"), Export ▸ MDS (Excel) sent `POST /api/results/bilateral-center-results/mds-export` with `{ centerId: "CENTER-06", versionIds: [36], resultIds: ["12245", …] }` (81 ids, all **strings**) → HTTP 400 (twice, ~120–150 ms). Cause: the list rows' `id` arrives as a string; the client sent it as-is and the DTO's `@IsInt({ each: true })` rejected it. The unit tests used numeric ids, so no automated gate could see it — exactly the defect class requirements §8 reserves for this manual check. Observed alongside: after the 400 the Export button was not stuck (`aria-busy="false"`, not disabled) — CME-R-7 "BUT not stuck busy" holds; the error toast had already gone when checked (not confirmed).

**F-1 fix** (Implementer → Reviewer, attempt 1, PASS):
- Files: `onecgiar-pr-client/…/bilateral-results-list.component.ts` (`resultIds` = deduped `Number(r.id)` minus `NaN`; `versionIds` through `Number`), `…component.spec.ts` (+ case b2), `onecgiar-pr-server/src/api/results/mds-export/mds-export.dto.ts` (`@Type(() => Number)` on `versionIds` and `resultIds`, `@IsInt`/bounds kept), `mds-export.service.spec.ts` (+2 pipe cases).
- Reds: client (b2) `toEqual([1, 3])` received `"1","3"`; server pipe with `['36']` / `['1','3']` threw `BadRequestException`. `['abc']` → 400 is a regression guard (green before and after).
- Green: server 84/84, client 151/151; eslint, `ng lint`, server build clean. Leader re-run: 84/84, 151/151 → VERIFIED.
- Reviewer PASS: the 400 is resolved on both sides; ids are numbers end-to-end into `roleById` and the repository map; coercion rejects `""` (Min 1), `null`, `"1.5"`, `"abc"`, non-arrays.
- ADVISORY: `@Type(() => Number)` also accepts `true`, `" 12 "`, hex and exponent strings as ids — harmless because every id is intersected with the center-authorized scope (CME-R-6), but stricter than design §6's "ints" would be a `/^\d+$/` transform; the client filter drops only `NaN` (a `null`/`""` id would become `0` and fail the whole export on `Min(1)`); the DTO comment should name the reason for `@Type`.
- Remaining T-5 checks resume after this fix is deployed to TEST.

### CI fix 2 — Jest worker heap OOM on the bilateral results list spec (client)

| Field | Value |
|---|---|
| Final status | **PASS** (attempt 1) |
| Date | 2026-12-02 |
| Trigger | `reporting-tool-dev-cicd` run 46923682373 (`d19eb802e`, Node 20): `FATAL ERROR: Reached heap limit … JavaScript heap out of memory` (~2038 MB), then `bilateral-results-list.component.spec.ts — Test suite failed to run — worker … SIGTERM`; 713 suites / 15,587 tests passed, coverage above thresholds. Log pasted by the user. The F-1 fix was not deployed (deploy skipped) |
| Skills | `angular-developer` · effort medium |
| spawns | implementer 17 calls, 129113 tokens, ended partial (one declared deviation); reviewer 6 calls, 68536 tokens, ended complete |

- Files changed: NEW `onecgiar-pr-client/…/bilateral-results-list/bilateral-results-list.mds-export.spec.ts` (the CME describe block, 14 tests, its mocks and a copy of the TestBed setup); `bilateral-results-list.component.spec.ts` (CME block removed — `git diff 28f118ffd` on it is now empty); folder `CLAUDE.md` (+1 line, `Verified:` re-stamped by the Leader).
- Declared deviation (accepted by the Reviewer): the test "(d) … above 5,000 rows" built 5,001 rows under 2 result codes (~2,500 rendered children per group, ~1.8 GB on its own). Fixture reshaped to 5,001 rows over 4,000 result codes; rows > 5,000 and groups (`totalCount()` = `groupedResults().length`) < 5,000, so the "check `totalCount()` instead" mutation still turns (d) red, and the test asserts both counts. A verbatim move could not fix the OOM.
- Heap (`-w 1 --logHeapUsage`): old file 2,472 MB → 776 MB; new file 1,890 MB (verbatim) → 296 MB (reshaped); coverage runs similar. Leader re-run of the folder: 3 suites / 151 tests, heap 767 → 965 → 966 MB → VERIFIED.
- Counts: 146 tests before = 132 + 14 after. Mutation `versionIds: [this.selectedPhaseIds()[0]]` → (b) red in the new file; reverted. Lint clean.
- ADVISORY: the main list spec still sits at ~776 MB with one worker — watch further growth in that file.

**T-5 resumed after deploy of `b5f0f2983` (CI run #168 green), 2026-12-02** — admin on `/bilateral/CIP/results`, phase Reporting 2026 (version 36), list "Showing 81 of 127 results".
- MDS (Excel) → `POST …/mds-export` **200** (XHR), **19,850 ms**; file `bilateral-mds-CIP-Reporting-2026-2026-12-02.xlsx` (28 KB) downloaded and opened in Excel by the user. Busy state cleared afterwards (`aria-busy="false"`).
- Workbook read with exceljs: sheets `Summary` (81 rows × 26 cols), `Knowledge product` 3, `Innovation development` 6, `Innovation use` 49, `Policy change` 3, `Capacity sharing` 8 — Other output / Other outcome rows only on Summary; no empty type sheet; header bold + frozen on every sheet; 0 `null`/`undefined`/`N/A` placeholders. Statuses: Editing 61, Pending Review 18, Submitted 1, Discontinued 1 (every status included — CME-R-2). Phase column "Reporting 2026" (plain `phase_name`). File name token = phase name.
- **F-2 (performance):** 19.85 s for 81 results, against the NFR "500 results ≤ 15 s". One run only so far; the advisory on correlated `CONVERT … COLLATE` ToC/MELIA sub-selects and the 10 parallel scope CTEs (T-1/T-2 reviews) are the first suspects. Not yet profiled.
- **F-3 (wrong value, KP external partners):** result 9540 (KP). Detail page, Contributors & partners → External partners: **GAU** (one chip). Export Summary → External partners: **"Ganadería Sostenible; Georg-August-Universität Göttingen"**. Cause (from code, `mds-export.repository.ts` `institutionsSql()` / `applyInstitutions`): roles 2 **and** 8 are routed to `external_partners` for every type; the KP form shows role 8 only, so a role-2 row the form does not show leaks into the cell. The rule must be per type — role 8 for KP, role 2 otherwise — which is what the column map line already says ("2, or 8 for a Knowledge Product") but the code does not do. Defect class requirements §8 "Wrong value"; the T-1 attempt-2 fix over-corrected.
- Spot checks that matched the detail page (9540): title, description, Lead Contact Person, lead center, lead project code. ToC for 9540: export "Mapped to planned ToC indicator: No" with blank level/result; the page shows the default linkage inherited from the lead project ("Keep default linkage") — consistent with the export reading only result-owned ToC rows; noted, not a finding.
- **F-3 fix** (Implementer → Reviewer, attempt 1, PASS): `applyInstitutions` routes `external_partners` by type — role 8 for `ResultTypeEnum.KNOWLEDGE_PRODUCT`, role 2 otherwise; role 4 stays `policy_implementing_orgs`; SQL unchanged (one statement, `IN (2,4,8)`). Red against the old code: KP `Expected "Partner B" / Received "Partner A; Partner B"`, non-KP `Expected "Partner A" / Received "Partner A; Partner B"`. The T-1 attempt-2 case was corrected from `'Partner A; Partner B'` to `'Partner B'` and renamed (the old expectation encoded the wrong rule), plus a new non-KP case. Server 44/44, eslint and build clean; Leader re-run 44/44 → VERIFIED. ADVISORY: the writer picks role 8 when a `results_knowledge_product` row exists, the export when the type is KP — they agree only if every KP-typed result has an rkp row; the submit gate counts roles 2 and 8 for non-KP results (do not "align" the export with it).
- **F-3 confirmed fixed on TEST** (after `539737f63` deployed): re-export as admin, version 36 → 200, **716 ms**, 81 rows, `excludedCount` 0; KP 9540 `external_partners` = "Georg-August-Universität Göttingen" — matches the form (GAU).
- **F-2 update:** the second run took 716 ms vs 19,850 ms on the first. The first was most likely a cold start (Lambda / DB caches), not the query itself; to settle it, T-5 step 3 (3 timed runs, report the spread) is still owed.

**T-5 status at pause (2026-12-02):** done — export works (F-1 fixed), rows = list (81, every status), sheet set and headers, no placeholders, file name, busy state cleared after an error, KP 9540 general info + contributors match (F-3 fixed). Owed — one result per remaining type vs its detail page (Innovation dev 9508, Innovation use 8427, Policy 9507, CapDev 9777 sampled, not yet compared), 3 timed runs (F-2), two phases + filter (CME-R-2), CSV unchanged, keyboard menu, 0 rows, and permissions with a CIP role-9 user and another center's user (needs the user to switch accounts). Session usage limit reached; resume with "sigue con T-5".

**T-5 continued (2026-12-02, admin, prtest, via Claude in Chrome; state read with `window.ng.getComponent`, export responses captured by an in-page XHR observer):**
- **Step 3 — timing (F-2 closed):** 3 runs on CIP's list (version 36, 81 results): 549 / 503 / 531 ms (spread < 10 %), all 200, 81 rows, 0 excluded. The 19.85 s first run was a cold start. CIP has 81 results in this phase, not 500; two phases (251 results) took 2,583 ms. NFR met on the available data.
- **Step 2 — one result per type vs its detail page:**
  - Policy change 9507 — lead project, ToC level/result/indicator/contribution, geography (Regional, Central Asia), evidence link, policy type "Policy or strategy", stage "Stage 1", implementing org "Indian Agricultural Research Institute" (the form's "ORGANIZATION (1)"): all match. Contributing centers: the form shows "Bioversity (Alliance)" plus a locked "IRRI" chip, the export only Bioversity — IRRI is the **derived, unsaved** owner of contributing project R-A-2012-35 (BCT-T-6: `hydrateLeadAndSelection` unions it without persisting); the export reads what is stored. Not a defect.
  - Innovation development 9508 — lead project, ToC (Work package Output, OP 1.1.2), typology "Technological innovation", readiness "Proof of Concept" (level 3), evidence (a SharePoint file; the form shows the file name with the same link): match.
  - Innovation use 8427 — no actors / measures / investment / current use in the form, blank in the export; country India: match. External partners: export "General Directorate Of Agriculture"; the form shows no chip. The detail API (`GET /api/results/bilateral/8427`) returns an active role-2 row (institution 6698), so the export is right and the form hides it (known `pr-multi-select.writeValue` behaviour when the id is missing from `institutionsWithoutCentersPartners`). **Observation O-1 for the form, not a CME defect.**
  - Capacity sharing 9777 — type section empty in the form, blank in the export: match. Knowledge product 9540 — checked earlier (F-3).
- **Step 1 / CME-R-2 — two phases:** versions [34, 36] → list 251 flat rows (170 + 81), export 251 rows (Reporting 2025: 170, Reporting 2026: 81), 0 excluded; file name `bilateral-mds-CIP-multi-phase-2026-12-02.xlsx` (read from `mdsFileName()`; Chrome held repeat automatic downloads, a browser permission left to the user).
- **Filter:** type = Policy change (with both phases) → list 3, export 3, only Policy change.
- **0 rows** (search with no match): MDS (Excel) disabled, visible reason and `title` "There are no results to export"; List (CSV) disabled too (as before).
- **CSV unchanged:** List (CSV) → `exportCsv()` called once, 0 calls to `mds-export`, 0 new API requests.
- **Keyboard** (synthetic `keydown` events in the page): ArrowDown on the button opens the menu and focuses List (CSV), ArrowDown → MDS (Excel), Escape closes and returns focus to the button. A physical-keyboard pass is still worth doing.
- **> 5,000 rows:** not reachable with real data (CIP max 251); covered by the CME-T-4 unit test (d).
- **Owed — permissions (CME-R-6):** a CIP role-9 user must see and use MDS (Excel); another center's user must not see it, and a forced POST must get 403. Needs the user to sign in with those accounts.

**T-5 step 4 — permissions (CME-R-6), 2026-12-02.** The user's account lost its admin role and is now a CIP Center User only (`isAdmin: false`); every check ran with that session in Chrome (no credentials typed by the Leader).
- CIP user on `/bilateral/CIP/results`: `canManageW3()` true, menu = List (CSV) + MDS (Excel); export 200, 81 rows, 524 ms.
- CIP user on another center's list `/bilateral/IITA/results` (CENTER-11, 119 of 190 shown): `canManageW3()` false, menu = **List (CSV) only**, no MDS item in the DOM — "Option hidden" scenario.
- Forced `POST …/mds-export` as the CIP user with `centerId: "CENTER-11"` → **403** "You are not allowed to export this center.", no rows — "Other center (forced request)" scenario.
- Forced `POST` with `centerId: "CENTER-06"` (CIP) and 5 IITA result ids → 200, **0 rows**, `excludedCount` 5 — "Result outside the center … MUST NOT leak" scenario.

### CME-T-5 — Real-data check on TEST (HITL)

| Field | Value |
|---|---|
| Final status | **PASS** (manual check; findings fixed in-loop) |
| Date | 2026-12-01 → 2026-12-02 |
| Run by | the Leader through Claude in Chrome on prtest, the user signed in (admin, then CIP-only) |
| Requirements covered | CME-R-1..R-7 on real data, NFR Performance; settles P-20 and the T-1 SQL on real tables |
| Findings | F-1 400 on string ids → fixed `d19eb802e`; F-2 19.85 s first run → cold start, 3 runs 503–549 ms, closed; F-3 KP external partners mixed roles → fixed `539737f63`; CI: real exceljs in a spec → `8f9a6e548`, Jest heap OOM on the list spec → `b5f0f2983` |
| Observations (not CME defects) | O-1 the bilateral form hides a stored external partner whose institution is missing from its catalog (8427); IRRI chip on 9507 is a derived, unsaved contributing center; Chrome holds repeat automatic downloads (browser permission) |
| Checks 1–6 | 1 rows = list for one and two phases + filter — PASS · 2 one result per type vs detail page (9540, 9507, 9508, 8427, 9777) — PASS after F-3 · 3 timing — PASS · 4 permissions — PASS · 5 keyboard (synthetic events) — PASS · 6 CSV unchanged — PASS |
| Review | `checklist`; the code fixes each had their own Implementer → Reviewer PASS above. No conformance Reviewer for the manual evidence itself (it is the user-witnessed HITL record) |

Running totals: tasks closed 5/5 · LOC ~2,700 incl. T-5 fixes and CI fixes (budget ~2,600, +4 %, within "about"; recorded) · review rounds 13 / 10 — **over the raised budget by 3 rounds**, all from post-merge T-5 / CI fixes (F-1, F-3, 2 CI fixes, each one round + 1 earlier re-review). Recorded for the user at closure.

Pending for the user: a physical-keyboard pass of the Export menu (synthetic events only); reply to ITSM-1317 (draft below); `/akili-archive`.

**Draft reply for ITSM-1317 (Nicoleta Trifa, CIP):**
> Hi Nicoleta, the center bilateral list now has an Export menu with two options: "List (CSV)" (the same file as before) and "MDS (Excel)". The Excel file has a Summary sheet with every MDS field of every result the list shows — all statuses, lead and contributing, every selected phase, with your filters applied — plus one sheet per result type with that type's MDS fields. The option is available to CIP center users and admins. It is live on TEST now; please try it at https://prtest.ciat.cgiar.org/bilateral/CIP/results and let us know if any column is missing or reads differently from the result's page.
