# Execution — Project owner Center fallback (ITSM-1842)

## Document Control

| Field | Value |
|---|---|
| Spec Path | `bugfix/itsm-1842-project-owner-center-fallback` |
| Approval Mode | gated |
| Branch / worktree | `bugfix/itsm-1842-project-owner-center-fallback` · `D:\PRMS\onecgiar_pr-itsm-1842` (base `d7ed0f2d8`) |
| Leader | Claude Code `opus` (T1) |
| Implementer / Reviewer | `akili-implementer` wrapper (T2 `sonnet`) / `akili-reviewer` wrapper (T3 `opus`) — author ≠ auditor |
| Started | 2026-12-11 |

Pre-flight: worktree at `d7ed0f2d8`, clean except the spec folder. `onecgiar-pr-server/node_modules` is a junction to `D:\PRMS\onecgiar_pr\onecgiar-pr-server\node_modules` (that `package.json` has 3 extra lines vs. this branch; not used by the touched code). Node is not on the Bash PATH; commands run with `C:\Program Files\nodejs` prepended. `akili doctor --agents` could not run (the CLI shim found no `node`), so persona drift is unchecked.

## Task Execution History

### POC-T-1 — Alias fallback for the owner Center in the three project-list queries

| Field | Value |
|---|---|
| Status | **PASS** (code 2026-12-11 + HITL TEST check 2026-12-11) |
| Date | 2026-12-11 |
| Attempts | 1 |
| Requirements | POC-FR-1 (SC-1, SC-2, SC-3), POC-FR-2, NFR Security / Performance / Compatibility / DB |
| Skills | `nestjs-expert`, `tdd` (task defaults, no deviation) · effort `medium` |

**Attempt 1**

- Files changed:
  - new `onecgiar-pr-server/src/api/bilateral/utils/project-owner-center-sql.util.ts` (`buildOwnerCenterAliasJoin(projectAlias, centerAlias, schemaPrefix = '', aliasMap = W3_CENTER_ACRONYM_TO_CLARISA_CENTER_CODE)` → `{ joinSql, params }`; empty map → `(FALSE)` and `[]`; `@akili-spec` tag)
  - new `onecgiar-pr-server/src/api/bilateral/utils/project-owner-center-sql.util.spec.ts` (4 tests)
  - `onecgiar-pr-server/src/api/results/results-toc-results/repositories/aow-bilateral.repository.ts` (`findBilateralProjectById`, `findBilateralProjectsByProgramOfficialCode` with `${env.DB_NAME}.`)
  - `onecgiar-pr-server/src/api/results/results-toc-results/repositories/aow-bilateral.repository.spec.ts` (2 pinned arrays updated, 2 new ITSM-1842 tests, `OWNER_ALIAS_PARAMS`)
  - `onecgiar-pr-server/src/clarisa/clarisa-projects/clarisa-projects.repository.ts` (`findApprovedProjectsByProgramCode`)
  - `onecgiar-pr-server/src/clarisa/clarisa-projects/clarisa-projects.repository.spec.ts` (pinned array updated, guard / COALESCE / join asserts added)
- Red run (repositories unchanged, assertion-level): `aow-bilateral.repository.spec.ts` + `clarisa-projects.repository.spec.ts` → 5 failed, 108 passed:
  - aow `findBilateralProjectById` and `…ByProgramOfficialCode` ITSM-1842 tests: `Expected substring: "cp.organization_code IS NULL AND ("` (spec `:409`, `:427`)
  - aow "find bilateral projects by toc result id" / "by science program official code": `toHaveBeenCalledWith` params mismatch (`:395`, `:457`)
  - clarisa-projects `binds [...]`: `expect(params).toEqual([` (`:80`)
  - Helper spec: no red claimed (module did not exist; a missing module is not a red).
- Implementer verification: `npx jest src/api/bilateral/utils src/api/results/results-toc-results/repositories/aow-bilateral.repository.spec.ts src/clarisa/clarisa-projects src/api/results/results-framework-reporting/results-framework-reporting.service.spec.ts --silent --reporters=summary --maxWorkers=2` → `Test Suites: 6 passed, 6 total` · `Tests: 133 passed, 133 total`. `npx tsc --noEmit -p .` (in `onecgiar-pr-server`) → no output. `npx eslint` on the touched files → no output. Consumer `results-framework-reporting.service.spec.ts` green and untouched.
- Falsifiers (post-change code, each applied then restored):
  - (a) both repositories reverted to `HEAD` → the same 5 failures as the red run. (The first attempt at (a) printed only `Tests: 10 passed` because of a harness slip; it is not evidence. The clean rerun is the one recorded here.)
  - (b) `COALESCE(cc_alias.institutionId, cp.organization_code)` → 3 failed: `Expected substring: "ci.id = COALESCE(cp.organization_code, cc_alias.institutionId)"` (aow `:410`, `:428`; clarisa-projects `:87`).
  - (c) Implementer run: guard changed to `IS NOT NULL OR (` → aow `:409`, `:427` + 3 helper tests red; it reported clarisa-projects as not red. **Leader re-run with the full Verification command** (`sed` on the helper, then restored byte-identical): `Tests: 6 failed, 127 passed, 133 total`. Failures: aow by-id and by-program, **ClarisaProjectsRepository › findApprovedProjectsByProgramCode** (`Expected substring: "cp.organization_code IS NULL AND ("`), and the 3 helper tests. The Implementer's note was an evidence slip (its Jest run left out `src/clarisa/clarisa-projects`), not a coverage gap.
  - (d) alias params moved after the existing ones → 5 failed (aow `:395`, `:414`, `:434`, `:459`; clarisa-projects `:80`). Applied fully to the aow by-id query; in the other two queries the mutation also dropped the alias params, so for those it is partial.
  - (e) helper `params: 5` → `project-owner-center-sql.util.ts(42,5): error TS2322: Type 'number' is not assignable to type 'string[]'.`
- Evidence re-run (Leader-inline, non-author): same jest command → `Test Suites: 6 passed, 6 total` · `Tests: 133 passed, 133 total`; `tsc` exit 0; eslint exit 0. **VERIFIED.**
- Reviewer verdict: **PASS** (lens checklist). Summary: the helper, the three queries (join before the institutions join, `COALESCE(cp.organization_code, cc_alias.institutionId)`, alias params first, `${env.DB_NAME}.` only on the by-program query), unchanged SELECT / WHERE / ORDER BY, no `?` before WHERE or in comments (P-9), and per-query exact guard / COALESCE / params asserts all match tasks.md, design §5 and POC-FR-2. It confirmed `clarisa-projects.repository.spec.ts:86` asserts the exact guard and asked for (c) to be re-run (done above).
- runtime events: none.
- spawns: implementer 33 calls, 149555 tokens, ended complete; reviewer 7 calls, 63455 tokens, ended complete.

**ADVISORY (4R, non-gating)**

- RELIABILITY: falsifier (d) was partial on 2 of 3 queries (recorded above).
- READABILITY: `OWNER_ALIAS_PARAMS` (20 literals) is pinned in two spec files; a one-line pointer to `w3-center-alias.constants.ts:77-92` in each copy would help.
- RISK: 20 extra bound params and a 10-way OR per query; P-5 rules out duplicates, and the HITL row count is the real check.
- RESILIENCE: `clarisa_center` not filtered by `is_active`, as intended by P-11.

**Decisions made**

- Helper takes `aliasMap` as an optional argument that defaults to the constant, so the empty-map case is testable without mocking the module (Leader brief, `[advisory-grade]` means; POC-FR-2 still met because the default is the constant).
- Helper file name `project-owner-center-sql.util.ts` (design §2 names the folder only).

**Budget (design §13)**

| Metric | Expected | Actual |
|---|---|---|
| Tasks | 1 | 1 |
| LOC | ~40 prod + ~90 test (~130) | 71 prod (44 helper + 14 aow + 13 clarisa, incl. doc comments) + 147 test (51 + 61 + 35) ≈ 218 added, 8 removed |
| Review rounds | 1–2 | 1 |

**Tripwire: LOC ≈ 1.7× the estimate.** Cause: the helper's doc comments and multi-line return, the 20-literal `OWNER_ALIAS_PARAMS` pinned in two specs, and Prettier splitting the params arrays across lines. No scope was added. Escalated to the user at the gate.

**Issues encountered**

- The Implementer's falsifier (c) note was wrong (narrow Jest run); corrected by the Leader re-run.
- `git diff` LF→CRLF warnings on the two new files (Windows autocrlf); harmless.

**HITL — TEST DB check (owed before `[x]`)**

Run by Santiago on the **TEST** database. Replace `<TOC_DB>`, `<MAIN_DB>`, `<PHASE_UUID>`, `<TOC_RESULT_ID>`. `SP09` / 2026 is an assumption: use any program code that has a CIAT project with NULL `organization_code`.

```sql
-- TEST · 0) Find candidates (SC-1 / SC-3)
SELECT cp.id, cp.short_name, cp.source_center_acronym, cpm.program_code, cpm.status
FROM clarisa_projects cp
LEFT JOIN clarisa_project_mappings cpm ON cpm.project_id = cp.id
WHERE cp.organization_code IS NULL AND cp.phase = 2026;

-- TEST · centre reference (clarisa_center has no acronym column)
SELECT cc.code, ci.acronym, cc.institutionId
FROM clarisa_center cc LEFT JOIN clarisa_institutions ci ON ci.id = cc.institutionId
WHERE cc.code IN ('CENTER-02','CENTER-03');

-- TEST · 1) findApprovedProjectsByProgramCode (NEW)
SELECT DISTINCT cp.id AS project_id, cp.full_name AS project_name, cp.organization_code, cp.source_center_acronym,
  ci.id AS organization_id, ci.name AS organization_name, ci.acronym AS organization_acronym, ci.website_link AS organization_website_link
FROM clarisa_projects cp
INNER JOIN clarisa_project_mappings cpm ON cpm.project_id = cp.id
LEFT JOIN clarisa_center cc_alias ON cp.organization_code IS NULL AND (
  (cp.source_center_acronym='CIAT' AND cc_alias.code='CENTER-03') OR (cp.source_center_acronym='BIOVERSITY' AND cc_alias.code='CENTER-02')
  OR (cp.source_center_acronym='ICARDA' AND cc_alias.code='CENTER-07') OR (cp.source_center_acronym='AfricaRice' AND cc_alias.code='CENTER-01')
  OR (cp.source_center_acronym='CIMMYT' AND cc_alias.code='CENTER-05') OR (cp.source_center_acronym='CIP' AND cc_alias.code='CENTER-06')
  OR (cp.source_center_acronym='IFPRI' AND cc_alias.code='CENTER-10') OR (cp.source_center_acronym='IITA' AND cc_alias.code='CENTER-11')
  OR (cp.source_center_acronym='WorldFish' AND cc_alias.code='CENTER-15') OR (cp.source_center_acronym='SO' AND cc_alias.code='CENTER-17'))
LEFT JOIN clarisa_institutions ci ON ci.id = COALESCE(cp.organization_code, cc_alias.institutionId)
WHERE UPPER(TRIM(cpm.program_code)) = UPPER(TRIM('SP09')) AND cpm.allocation > 0
  AND BINARY TRIM(cpm.status) IN ('Confirmed') AND cp.phase = 2026 AND (cp.is_active IS NULL OR cp.is_active <> 0)
ORDER BY cp.full_name ASC;
-- Row count: run it again with the cc_alias join removed and "ci.id = cp.organization_code"; COUNT must be equal.

-- TEST · 2) findBilateralProjectsByProgramOfficialCode (NEW)
SELECT tr.id AS toc_result_id, tr.official_code, cp.id AS project_id, trp.name AS project_name, cp.organization_code,
  cp.source_center_acronym, ci.id AS organization_id, ci.name AS organization_name, ci.acronym AS organization_acronym
FROM <TOC_DB>.toc_results tr
JOIN <TOC_DB>.toc_result_projects trp ON trp.toc_result_id_toc = tr.related_node_id
LEFT JOIN <MAIN_DB>.clarisa_projects cp ON cp.short_name = trp.code
LEFT JOIN <MAIN_DB>.clarisa_center cc_alias ON cp.organization_code IS NULL AND (
  (cp.source_center_acronym='CIAT' AND cc_alias.code='CENTER-03') OR (cp.source_center_acronym='BIOVERSITY' AND cc_alias.code='CENTER-02')
  OR (cp.source_center_acronym='ICARDA' AND cc_alias.code='CENTER-07') OR (cp.source_center_acronym='AfricaRice' AND cc_alias.code='CENTER-01')
  OR (cp.source_center_acronym='CIMMYT' AND cc_alias.code='CENTER-05') OR (cp.source_center_acronym='CIP' AND cc_alias.code='CENTER-06')
  OR (cp.source_center_acronym='IFPRI' AND cc_alias.code='CENTER-10') OR (cp.source_center_acronym='IITA' AND cc_alias.code='CENTER-11')
  OR (cp.source_center_acronym='WorldFish' AND cc_alias.code='CENTER-15') OR (cp.source_center_acronym='SO' AND cc_alias.code='CENTER-17'))
LEFT JOIN <MAIN_DB>.clarisa_institutions ci ON ci.id = COALESCE(cp.organization_code, cc_alias.institutionId)
WHERE UPPER(TRIM(tr.official_code)) = UPPER(TRIM('SP09')) AND tr.phase = '<PHASE_UUID>'
ORDER BY trp.name ASC, tr.id ASC;
-- Row count: same removal as above; COUNT must be equal.

-- TEST · 3) findBilateralProjectById (NEW)
-- Same SELECT and joins as 2), with WHERE tr.id = <TOC_RESULT_ID> AND tr.phase = '<PHASE_UUID>' and no ORDER BY.
-- Row count: same removal; COUNT must be equal.
```

Expected: SC-1 a CIAT NULL-code row shows the CIAT (Alliance) institution (`clarisa_center` CENTER-03's `institutionId`) and `organization_code` stays NULL; SC-2 a coded row keeps its own institution even if `source_center_acronym` is set; SC-3 a NULL-code row with a NULL or unmapped acronym keeps NULL `organization_*` (PROD has none today, P-6; TEST may have none either, then record "no SC-3 row on TEST"); row counts old = new for all three.

HITL result (2026-12-11, run by Santiago on **TEST**, DBeaver connection `PRTEST`, schemas `prdb` + `Integration_information`; the Leader handed over two simplified read-only SELECTs that use the same alias join + `COALESCE`, screenshots in the session):

- **A — CLARISA side, all phase-2026 projects, grouped** (same join as `findApprovedProjectsByProgramCode`): 14 groups. `sin_codigo = 1` → one group only, `CIAT` → `CIAT (Alliance)`, 145 rows / 145 projects (**SC-1 PASS**). 13 coded groups (AfricaRice 21, BIOVERSITY 53 → Bioversity (Alliance), CIMMYT 56, CIP 57, ICARDA 64, ICRISAT 111, IFPRI 126, IITA 87, ILRI 84, IRRI 97, IWMI 63, SO 2, WorldFish 25) each resolve to their own institution, including the acronyms not in the alias map (**SC-2 PASS**). `filas = proyectos` in every group → no duplication. No NULL-code row with a NULL or unmapped acronym exists on TEST → **SC-3: no row on TEST** (covered by the unit tests; same as PROD, P-6).
- **B — ToC side, `toc_result_projects` × `clarisa_projects`, cross-schema** (same join as the two `aow-bilateral` queries, with `prdb.` prefix): `filas_antes = 5,159`, `filas_despues = 5,159` (**row count unchanged**); `ciat_resueltos = 611` ToC-project rows now resolve to CIAT (Alliance) through the alias.
- MySQL accepted the join syntax in both the unqualified and the schema-qualified forms (defect class "valid in mocks, invalid in MySQL").

The checks ran as aggregate SELECTs, not as the three exact repository statements; together they cover the join and `COALESCE` logic of all three queries.

Final status: **PASS** — code (Reviewer PASS, evidence VERIFIED) + HITL TEST check recorded.

## Budget Tripwire Decision: POC-T-1

LOC ≈ 218 added vs. ~130 estimated (1.7×), same scope. Escalated at the gate; **approved by Santiago 2026-12-11 ("ok tamaño")**. Not auto-approved.

## Summary

| Field | Value |
|---|---|
| Tasks | 1/1 `[x]` (POC-T-1 PASS) |
| Review rounds | 1 (Reviewer PASS, attempt 1) |
| Evidence re-run | VERIFIED |
| HITL | TEST check SC-1, SC-2, row counts PASS; SC-3 no row on TEST |
| Follow-ups | design §13 (move `result.repository.ts` builders onto the helper; proposal OQ-2 `projectOwnerCenter` lock); Reviewer advisories (pointer comment on the pinned `OWNER_ALIAS_PARAMS`) |
| Next | cherry-pick to `staging` → release PR `staging → master` → after PROD, check result 31983 and reply on ITSM-1842; then `/akili-archive` |
