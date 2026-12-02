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
- `external_partners` -> `results_by_institution rbi` (`rbi.result_id`, `rbi.is_active = 1`, `rbi.institution_roles_id = 2`) JOIN `clarisa_institutions ci ON ci.id = rbi.institutions_id`; element `ci.name`; order `ci.name, rbi.id`. The same query also returns role 4 for `policy_implementing_orgs` (below).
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
