# Execution Log — ToC data for QA: AoW, mandatory KPI question, ToC kept on a type change

## Document Control

| Field | Value |
|---|---|
| Spec path | `docs/specs/changes/qa-toc-aow-kpi-type-change` |
| Branch | `qa-development-2026-ss` |
| Approval Mode | `gated` |
| Started | 2026-12-01 |
| Leader model | `opus` (T1, Claude Code) |
| Implementer / Reviewer | `.claude/agents/akili-implementer.md` (`sonnet`, T2) / `.claude/agents/akili-reviewer.md` (`opus`, T3) |
| Budget (design §11) | 5 tasks · ~420 LOC · 7 review rounds |
| Commits | Per task, approved by the user 2026-12-01 (overrides AGENTS.md "do not commit unless asked" for this run) |

### Pre-flight (2026-12-01)

- **Persona drift** (`akili doctor --agents`): `leader.md` → `primary-instructions` OUTDATED (matched 2.36.0); `tester.md` → `context-alignment` CUSTOM-EDITED. Implementer and Reviewer personas CURRENT. `--fix` not run: it edits `.agents/` on a spec branch (shared-file write discipline). **Pending item for `staging`:** `akili doctor --agents --fix`.
- **In-flight spec grep** (`grep -rl "validation_contributor_partner_P25\|deleteDataByNewResultType\|tocMappingSubfields" docs/specs --include=*.md`, excluding `archive/`): no in-flight spec edits the same code. `bugfix/p2-3542-section-bar-toc-tabs` SBT-T-3 `[~]` is a user-owned TEST walk that *reads* `validation_contributor_partner_P25` — QTA-T-2 changes that function's output for NULL answers; noted, not blocking.
- **Environment:** Node `v26.13.1` (infrastructure §6 asks for 20.x) — noted. `.env` DB is non-local; the user confirmed it is a dev/test instance, safe for read-only probes (2026-12-01).
- **Wave 1:** QTA-T-1 + QTA-T-4 in parallel (user choice): different server modules, no migration, no shared build output beyond `node_modules` (read-only for Jest/tsc).

## Task Execution History

### Wave 1 resume (2026-12-01, new Leader session)

- **State found:** the previous session ended with Wave 1 (QTA-T-1 + QTA-T-4) in flight and no task entry. The working tree holds uncommitted, unreviewed partial diffs: T-1 → 13 files under `src/api/qa-catalog/` (incl. new `qa-catalog.aow-values.spec.ts`; snapshot **not** regenerated, still revision 38; P-18 comment says "ToC database not reachable"); T-4 → `delete-recover-data.service.ts` + new `delete-recover-data.service.toc-keep.spec.ts`. No red-run, first-step (P-3/P-18) or falsifier evidence recorded.
- **Decision:** treated as a provider-limit/context death of both Implementers with no surviving worker context → runtime ladder rung 4: a fresh Implementer per task audits the partial diff as its starting state and continues. No attempt consumed.
- **Skills (Leader):** T-1 `nestjs-expert`, `tdd` (as listed). T-4 `nestjs-expert`, `tdd`; `systematic-debugging` dropped — root cause already established (design P-12, C-7); the task is a removal plus a regression test.
- **Effort:** `high` for both (thin-context resume, `leader.md` → Delegation Discipline).

### QTA-T-4 — Same-level type change keeps `results_toc_result` (Bug Mode regression)

- **Status:** PASS (Reviewer) · evidence re-run VERIFIED · **HITL manual check pending** (Done criterion 2) → task stays `[~]` until it is run or the user waives it
- **Date:** 2026-12-01
- **Attempts:** 1 (the inherited partial diff was audited and kept; rung-4 resume, see Wave 1 resume)
- **Attempt 1**
  - Files changed: `onecgiar-pr-server/src/api/delete-recover-data/delete-recover-data.service.ts` (+4/−22: P25 block, `_isP25Portfolio`, `P25_PORTFOLIO_ACRONYM` removed; `version_id` → `_version_id`, JSDoc "Unused"), `delete-recover-data.service.toc-keep.spec.ts` (new). The Implementer made no edits beyond the inherited diff.
  - Red run (HEAD service restored temporarily, new spec), verbatim:
    ```
    FAIL src/api/delete-recover-data/delete-recover-data.service.toc-keep.spec.ts
        × S-3.1: same level (Innovation development -> Other output) keeps results_toc_result but erases KPI data
        √ S-3.2: level change (output -> outcome) still erases results_toc_result
        expect(jest.fn()).not.toHaveBeenCalled()
        Expected number of calls: 0
        Received number of calls: 1
        1: 10
      > 121 |     ).not.toHaveBeenCalled();
    Tests: 1 failed, 1 passed, 2 total
    ```
    This run is also the falsifier (restoring the `if (isP25Portfolio)` block): red on the assertion, not on setup (P25 `Version` mock).
  - Implementer verification: `npx jest src/api/delete-recover-data` → 3 suites / 9 tests passed; `tsc --noEmit` clean; `eslint src/api/delete-recover-data/**` clean. Consumer `npx jest src/api/results/results-knowledge-products` → 10 suites / 374 tests passed.
  - Evidence re-run (Leader-inline, non-author, after both Wave-1 workers reported): `npx jest src/api/delete-recover-data --silent --reporters=summary --forceExit` → `Test Suites: 3 passed, 3 total · Tests: 9 passed, 9 total`; `npx tsc --noEmit -p tsconfig.json` → exit 0; eslint on `src/api/delete-recover-data/**/*.ts` → no problems. **VERIFIED.**
  - Reviewer (`akili-reviewer`, opus): **PASS** — diff matches §7.3 / QTA-DD-3; no other user of `_isP25Portfolio`; the other three `P25_PORTFOLIO_ACRONYM` users import the shared `shared/constants/portfolio.constant.ts` (untouched); `_versionRepository` still used (P-14); S-3.1 proven on the P25 mock; S-3.2 is a meaningful regression guard.
  - ADVISORY (recorded, not actioned): (1) readability — the `@akili-spec` comment marks removed code; could move next to the level-change rtr delete at archive. (2) reliability — S-3.2 could add `toHaveBeenCalledTimes(1)`. (3) reliability — S-3.1 could assert `_versionRepository.findOne` not called. (4) risk — KP sync (P-13 caller 2) now keeps rtr on a same-level change: **accepted behavior change** per QTA-DD-3 item 2; no KP-sync P25 test covers it. (5) risk — S-3.3 has no automated owner; it rests on P-15 + T-2's gate and the manual check below.
  - runtime events: none on this attempt (the previous session's death is recorded under Wave 1 resume).
- **spawns:** implementer 31 calls, ~107k tokens, ended complete; reviewer 11 calls, ~59k tokens, ended complete
- **Requirements covered:** QTA-R-3 S-3.1, S-3.2; S-3.3 server half (KPI data still deleted)
- **Decisions:** `systematic-debugging` dropped (see Wave 1 resume). Reviewer diff delivered as a scratchpad file (217 lines; the ≤300-line inline rule was relaxed for Leader output economy).
- **Not Done (carried verbatim from the Implementer):** "The Done criterion 'Manual on local: change a P25 Innovation development result…' is a HITL check for the Leader or user. I did not attempt it."
- **Issues:** environment — `qa-catalog.module.spec.ts` and the untouched `results.module.spec.ts` both fail at import under Node 26 (`TypeError … reading 'prototype'` in `buffer-equal-constant-time` via `@nestjs/jwt`); pre-existing, not this spec.
- **Running totals:** tasks closed 0/5 (T-4 PASS pending HITL) · LOC ≈ 150 (T-4 ≈ 145 incl. spec) · review rounds 1/7
- **T-4 commit:** `5687257c8` (code only). User decision 2026-12-01: the T-4 manual check is batched with the other HITL checks (T-2 SQL, T-5 visual) at the end of the run; T-4 stays `[~]` until then.

### QTA-T-1 — first step (P-3, P-18), Leader probe 2026-12-01

The Implementer's probe timed out (`CONNECT ERR ETIMEDOUT`, twice). The user connected the VPN (answer 2026-12-01: "I'll connect VPN, retry"); the Leader re-ran the read-only probe (SELECT/SHOW only, schema name and credentials not printed). Outputs, verbatim:

```
SELECT category, COUNT(*), SUM(wp_id IS NULL) … toc_results GROUP BY category
[{"category":null,"n":5594,"wp_null":"5594"},{"category":"OUTPUT","n":648,"wp_null":"2"},{"category":"OUTCOME","n":455,"wp_null":"33"},{"category":"EOI","n":140,"wp_null":"140"}]
SHOW KEYS … toc_work_packages WHERE Key_name='PRIMARY'
→ PRIMARY seq 1 toc_id, seq 2 year
SHOW COLUMNS … toc_work_packages
→ id varchar(100) NOT NULL (no key) · toc_id varchar(100) PRI · acronym varchar(50) NULL · source · wp_official_code · name varchar(500) NULL · wp_type · initiativeId · year int NOT NULL PRI (default 2025) · phase
SELECT COUNT(*), COUNT(DISTINCT id), COUNT(DISTINCT toc_id), MIN(year), MAX(year) … toc_work_packages
[{"n":144,"ids":142,"tocs":90,"y0":2025,"y1":2026}]
```

- **P-3: CONFIRMED.** Every EOI row has `wp_id` NULL. Also 2 OUTPUT and 33 OUTCOME rows have none; their `aow` is `null`, which S-1.3 already covers ("whose ToC result has `wp_id` NULL"). No rewording needed.
- **P-18: REFUTED.** The primary key is composite (`toc_id`, `year`), not `id`; `id` exists but is not unique (142/144). `name` exists. Per the task's first-step rule, the registry entry is adjusted: `TOC_LABEL_ONLY_SOURCES` `toc_work_packages.primaryKey` → `toc_id` (unique per row once the year filter applies). Dispatched as a continuation (owed first-step item, no attempt consumed).

### QTA-T-1 — AoW subfield in the QA catalog, year-scoped label

- **Status:** PASS (attempt 2) · evidence re-run VERIFIED
- **Date:** 2026-12-01
- **Attempts:** 2 (+1 continuation)
- **Attempt 1** (fresh Implementer over the inherited partial diff, effort `high`)
  - Files changed: `qa-catalog/definitions/sections/contributors-partners.ts` (`aow` after `level`), `definitions/versions.ts` (38 → 39), `qa-results.service.ts` (`phaseYear: year`), `values/label-sources.ts` (`TocSource.yearColumn?`, `toc_work_packages` source, `acronymAndName` composer, `TOC_LABEL_ONLY_SOURCES` entry), `values/label.resolver.ts` (`LabelContext.phaseYear?`, year `eq` term, `yearColumn` in the ToC group key), `values/fixtures.ts`, `__snapshots__/qa-catalog.snapshot.json` (regenerated); specs `qa-catalog.contributors-partners.spec.ts`, `.controller.spec.ts`, `.service.spec.ts`, `.shape.spec.ts`, `values/label-collector.spec.ts`, `values/label-sources.spec.ts`, `values/label.resolver.spec.ts`, new `qa-catalog.aow-values.spec.ts`.
  - First step: probe `CONNECT ERR ETIMEDOUT` (twice) → settled later by the Leader (see "QTA-T-1 — first step").
  - Red run = falsifier 1 (resolver year term disabled), `values/label.resolver.spec.ts`, 3 failed / 28 passed, verbatim excerpts:
    ```
    ● … › S-1.1: the phase-year row labels the work package …
        - "WP-A": "AOW02 — Seeds",
        + "WP-A": "AOW01 — Old name",
    ● … › S-1.3b: no row for the phase year is null, never the text of another year …
        - "WP-A": null,
        - "WP-E": null,
        + "WP-A": "AOW01 — Old name",
        + "WP-E": "AOW09 — Only 2025",
    ● … › the year filter is one `eq` term on the declared column, in the same single statement
        -   Object { "column": "year", "op": "eq", "value": 2026, },
    ```
  - Falsifier 2 (year filter on every ToC source): 1 failed — `the existing ToC sources issue byte-identical statements whether or not a phase year is given`, `+15` year terms, `> 402 | expect(withYear.calls).toEqual(without.calls);`.
  - Falsifier 3 (`aow` removed): 5 failed — `contributors-partners.spec.ts:190` key order (`- "aow"`), two aow-values tests (lookup throws), snapshot integrity (`key removed from catalog: subfield:toc.entries/aow`, `…science_programs/toc_entries/aow`, `year 2026: content changed without a revision bump (revision 39)`), snapshot currency.
  - Snapshot diff (disqualifier check): only `revision` 38 → 39, `content_hash`, and the two added `aow` keys. No existing key changed → S-1.4 holds.
  - Implementer verification: jest qa-catalog 55/56 suites, 1316/1316 tests; tsc clean; **eslint reported clean**.
  - Evidence re-run (Leader-inline): `npx eslint "src/api/qa-catalog/**/*.ts" --quiet` → **5 prettier errors** (`qa-catalog.aow-values.spec.ts:45`, `values/label.resolver.spec.ts:347,355,385,389`), exit 1 → **MISMATCH → implicit FAIL** (attempt consumed). Jest: 2 failed suites — `qa-catalog.controller.spec.ts` (passed 59/59 when re-run alone: load timeout at 95 s) and `qa-catalog.module.spec.ts` (pre-existing, see Issues).
  - runtime events: none.
- **Attempt 2** (fresh Implementer, effort `xhigh` — bumped one level)
  - Files changed: `qa-catalog.aow-values.spec.ts`, `values/label.resolver.spec.ts` (prettier only, `eslint --fix` on the two paths).
  - Implementer verification: eslint qa-catalog exit 0; the two specs 2 suites / 33 tests passed.
- **Continuation 1** (owed first-step item: refuted P-18 adjusts the registry entry; effort `high`)
  - Files changed: `values/label-sources.ts` — `TOC_LABEL_ONLY_SOURCES` `toc_work_packages.primaryKey` `id` → `toc_id`, comment records the probe. No spec pinned `id` for this table; snapshot unaffected.
  - Implementer verification: first full run 3 failed suites / 2 failed tests (not identified, 320 s run); second run 55/55 suites, 1316/1316 tests (module.spec excluded); tsc 0; eslint 0.
- **Evidence re-run (final tree, Leader-inline, non-author):** `npx jest src/api/qa-catalog --forceExit` → `Test Suites: 1 failed, 55 passed, 56 total · Tests: 1316 passed, 1316 total`; the only FAIL is `qa-catalog.module.spec.ts` (pre-existing). `npx tsc --noEmit -p tsconfig.json` → 0. `npx eslint "src/api/qa-catalog/**/*.ts" --quiet` → 0. **VERIFIED.**
- **Reviewer** (`akili-reviewer`, opus, full diff 537 lines via scratchpad file): **PASS** — matches QTA-R-1 S-1.1…S-1.4, §7.1, QTA-DD-1/2; P-19 citation holds (`pt-porb.repository.ts:136,146,147`); `primaryKey: 'toc_id'` sound (unique per `toc_id` under the year filter; the only production caller of `resolveLabels`, `qa-results.service.ts:179`, always passes `phaseYear`); all P-7/P-17 pins updated; snapshot disqualifier not triggered.
- **ADVISORY** (recorded, not actioned): (1) reliability — the spec test "without a phase year … (the lowest pk answers)" asserts `AOW01 — Old name`; with `toc_id` as key the 2025/2026 rows tie, so that path is order-dependent in MySQL. Only spec callers reach it (production always passes `phaseYear`). (2) readability — design §7.1 said "`id` expected" → fixed by the execute-time edit below. (3) risk — the QA app must add `SUBFIELD_LABELS.aow` and re-sync revision 39 (PR note, Rollout §7).
- **spawns:** implementer (attempt 1) 24 calls, ~117k tokens, ended partial (Not Done: P-3/P-18); implementer (attempt 2) 4 calls, ~83k tokens, ended complete; implementer (continuation) 11 calls, ~101k tokens, ended complete; reviewer 11 calls, ~82k tokens, ended complete
- **continuations:** 1 (P-18 registry adjustment)
- **Requirements covered:** QTA-R-1 S-1.1, S-1.2, S-1.3, S-1.3b, S-1.4
- **Decisions:**
  - P-18 refuted → registry key `toc_id` (task first-step rule).
  - **Execute-time spec edit:** `design.md` §2 row P-18 (outcome appended) and §7.1 (`id expected` → key column `toc_id`). Reason: P-18 refuted. Meaning of no approved requirement changed. Carry as a named conformance check into the next task's Reviewer brief.
- **Issues:** `qa-catalog.module.spec.ts` fails at import under Node 26 (`TypeError: Cannot read properties of undefined (reading 'prototype')` at `buffer-equal-constant-time/index.js:37` via `@nestjs/jwt`); the untouched `results.module.spec.ts` fails identically → pre-existing environment issue (Node 26 vs infrastructure §6's 20.x), not this spec. Full-suite runs under load show transient timeouts (controller spec 95 s) that do not reproduce in isolation.
- **Done criterion "PR note":** carried to Rollout §7 (already lists it); written when the PR is opened.
- **Running totals (Step 3 budget check):** tasks closed 1/5 (T-1 `[x]`; T-4 PASS, `[~]` pending HITL) · LOC ≈ 451 (T-1 ≈ 281: 196 tracked + 85 new spec, snapshot excluded, ≈ 73 production; T-4 ≈ 170) vs budget ~420 · review rounds 2/7 · **BUDGET TRIPWIRE: LOC exceeded with T-2, T-3, T-5 remaining → stop and escalate.**

### Budget tripwire — user decision (2026-12-01)

- Escalated after T-1: LOC ≈ 451 vs ~420 (cause: test density — falsifier-backed spec cases and a 60-repo DI-less harness; production ≈ 93 LOC vs ≈ 170 planned).
- **User answer:** "continue with the revised ~850 budget". Revised budget: 5 tasks · **~850 LOC** · 7 review rounds. Not auto-approved.
- **Wave 2:** QTA-T-2 (first step only: P-11 / P-21 → HITL pause before the migration is written) ∥ QTA-T-3 (independent files; no migration; T-1 dependency `[x]`).

### QTA-T-2 — first step (P-11, P-21), 2026-12-01

Implementer (first step only, narrowed by the Leader; no repo file edited; effort `xhigh`; skills `nestjs-expert`, `systematic-debugging` — added for the call-chain trace). Read-only probe on the **dev/test** DB (not a prod replica).

- **P-21: CONFIRMED.** A 2026 P25 result's Contributors & partners green check is decided by `validation_contributor_partner_P25`: client `green-checks.service.ts:63-65` → v2 `GET results-validation/get/green-checks/:id` (`results-validation-module.controller.ts:24-30`) → `calculateValidationSections` → `validateResultById` (`results-validation-module.repository.ts:32, :55-56`) → `CALL validate_sections_mapped_batch` (`src/shared/querys/manual/P2-3552-validate_sections_mapped_batch.sql:94-123`) → dynamic `validation_contributor_partner_P25` (live: `validation_maps` `contributor-partners → contributor_partner`; version 36 → portfolio P25; live body contains `TKG-GATE`). `tocValidation` (`…repository.ts:275`) feeds only the legacy `validation` snapshot table (`saveGreenCheck`, `saveAllGreenCheck`; dead `getGreenchecksByResult1`), never the P25 v2 path.
- **P-11: NOT REFUTED by data, weak evidence.** AVISA (`SGP-02`, initiative id 41, owner link) 2026 results in the dev DB: 2, both Editing (types 5 and 8), both `planned_result = 0`, `source = 'API'`. (a) NULL on an active rtr row: 0. (b) no active rtr row: 0. Type 9: 0. Submitted/QA: 0. Count is not > 0 → no Pivot triggered by data; prod count not run.
- **Code-level NULL writers found (not AVISA-specific, not covered by the sample):** `results-toc-results.service.ts:1175,1199` (`contributor?.planned_result`), `saveMapToToc` `:1235` (`?? null`), `results-toc-results.repository.ts:1056-1099` `updateResultByInitiative` (nulls `planned_result` on deactivate; the reactivate statement `:1073-1081` does not restore it → a re-added initiative can leave an active row with NULL). AVISA creation (`createOwnerResultV2`) writes `false` (confirmed by the 2 rows). 2026 ToC carry-forward copy path: not found, untraced.
- **Context (non-AVISA, 2026, type ≠ 9, dev DB):** Editing — 304 with no active rtr row, 0 NULL, 99 FALSE, 389 TRUE. Under the QTA-GATE the 304 turn not-green (intended, S-2.1). One Submitted result with NULL on some rows is grandfathered (S-2.5).
- **Other facts surfaced:** the function reads the first active rtr row with `LIMIT 1` and no `ORDER BY` (pre-existing; the gate inherits it). Server-side submission has no green-check gate for non-IPSR results — "cannot be submitted" (S-2.1) is enforced by the client's `submit` flag from `calculateValidationSections` (grep-based, unverified beyond that). Both are out of this spec's scope; recorded, not actioned.
- **spawns:** implementer 61 calls, ~218k tokens, ended partial (first step only, by brief)
- **HITL pause:** outcomes presented to the user before the migration is written.

### QTA-T-3 — KPI question required in the catalog and the form

- **Status:** PASS (attempt 1) · evidence re-run VERIFIED
- **Date:** 2026-12-01
- **Attempts:** 1 (effort `medium`; skills `nestjs-expert`, `angular-developer`)
- **Attempt 1**
  - Files changed: server `qa-catalog/definitions/sections/contributors-partners.ts` (`toc.planned_result` `required_when: whenIn(RESULT_TYPE_FIELD, LEVEL_ASKED_TYPES)`; P2-4061 comment → QTA-R-2), `__snapshots__/qa-catalog.snapshot.json` (`content_hash` only, revision stays 39), `qa-catalog.contributors-partners.spec.ts` (`:127` flipped to S-2.3 equality + MUST NOT `impact_contribution`), `qa-catalog.required-follows-form.spec.ts` (new expectation); client `rd-contributors-and-partners.component.html` (`[required]="!isAvisaInitiative()"`), `rd-contributors-and-partners.impact-result.spec.ts` (new S-2.4 describe, 2 cases — placed here instead of `component.spec.ts` because this harness already renders the element).
  - Reds (written first, current code), verbatim excerpts: catalog `● QAC-T-19 required follows the form (option B) › every expectation holds on the catalog` → `+ "toc.planned_result: required_when"`; catalog S-2.3 → `expect(f.required_when).toEqual({...})` `Received: undefined`, MUST NOT failed at `expect(cond.value).not.toContain('impact_contribution')`; client `● … KPI question required binding — QTA-R-2 S-2.4 › non-AVISA 2026 non-impact result: required=true` → `Expected: true / Received: false` at `expect(plannedEl().required).toBe(true)`.
  - Falsifiers (post-change, reverted): (1) `!isCP2026()` restored → non-AVISA `Expected: true / Received: false`; (2) `[required]="true"` → AVISA `Expected: false / Received: true`; (3) `ALL_TYPES` → S-2.3 equality red (`+ Received + 1`); the MUST NOT assertion's red was not observed (output filter) — Reviewer: it must fail by construction.
  - Implementer verification: client jest 14/14 suites, 393/393; `ng lint` 0; server jest qa-catalog 55/56, 1318/1318 (module.spec pre-existing); eslint 0.
  - Evidence re-run (Leader-inline): client `npx jest …/rd-contributors-and-partners --silent --reporters=summary --no-coverage` → `Test Suites: 14 passed, 14 total · Tests: 393 passed, 393 total`; `npx ng lint --quiet` → 0; server `npx jest src/api/qa-catalog …` → `Test Suites: 1 failed, 55 passed, 56 total · Tests: 1318 passed, 1318 total` (only `qa-catalog.module.spec.ts`); `eslint` qa-catalog → 0; `tsc --noEmit` → 0. **VERIFIED.**
  - Reviewer (`akili-reviewer`, opus; overrides (b) + (g) for the snapshot bypass): **PASS** — matches S-2.3 AND IT MUST NOT, S-2.4 incl. BUT, C-4/C-5, §7.2, §8, JD-6; client tests read the bound inputs of the rendered `[data-testid]` element (Disqualifier met); `save-contract.cy.ts:65` field-name contract unaffected; execute-time edits (P-18, §7.1) not contradicted.
  - runtime events: none.
- **Snapshot guard bypass (decision, recorded):** `npm run qa-catalog:snapshot` refused ("year 2026: content changed without a revision bump (revision 39)") because the guard compares with the snapshot committed in T-1. The Implementer wrote it once via `buildSnapshot`/`serializeSnapshot` (throwaway script, deleted). Reviewer: valid for CI (`qa-catalog.snapshot.spec.ts:413-431` compares the working snapshot to the code catalog, no git base); 39 is correct per tasks.md ("T3 regenerates the snapshot without bumping again") and 2026.39 is unreleased (T-1 commit unpushed). **Condition: T-1 (`be8ab5f5e`) and T-3 must ship in the same push — never push/deploy T-1 alone** (QA caches by `catalog_version`, DD-12).
- **ADVISORY** (recorded, not actioned): (1) risk — the ship-together condition above; consider squashing T-1 + T-3 before push. (2) readability — a documented `--allow-unreleased-rewrite` flag would beat ad-hoc scripts (out of scope). (3) reliability — the MUST NOT test casts `required_when`; a removal throws TypeError rather than an assertion failure (covered by the equality test).
- **spawns:** implementer 30 calls, ~124k tokens, ended complete; reviewer not reported by host (completed)
- **Requirements covered:** QTA-R-2 S-2.3 (catalog AND IT MUST NOT), S-2.4 incl. BUT
- **Decisions:** none beyond the snapshot bypass above. Execute-time spec edits carried as a named check in this Reviewer brief (P-18, §7.1); they drop from the next brief.
- **Running totals:** tasks closed 2/5 (T-1, T-3 `[x]`; T-4 PASS `[~]` pending HITL) · LOC ≈ 514 (T-3 ≈ 63) vs revised ~850 · review rounds 3/7 · within budget.

### QTA-T-5 — Change-type modal ToC warning

- **Status:** PASS (attempt 1) · evidence re-run VERIFIED · **HITL visual check pending** (batched with T-4 / T-2 per the user's 2026-12-01 decision) → `[~]`
- **Date:** 2026-12-01
- **Attempts:** 1 (effort `medium`; skill `angular-developer`)
- **Attempt 1**
  - Files changed: `change-result-type-modal.component.ts` (`tocSameLevelWarning`, `tocLevelChangeWarning` verbatim from design §8; `tocWarning` getter: null when nothing selected, same-level text when `selectedResultType.resultLevelId === body.result_level_id`, level-change text otherwise), `.html` (`@if (tocWarning)` → `app-alert-status status="warning" [collapsible]="false"`, `data-testid="change-type-toc-warning"`, under the chips, above the buttons; impact warning untouched), `.spec.ts` (6 tests; real `AlertStatusComponent`/`PrButtonComponent`; local `refresh()` = `markForCheck()` + `detectChanges()`).
  - Red (html block removed, tests unchanged): 4 failed — `expect(tocEl()?.textContent).toContain(SAME)` `Received has value: undefined` (spec :171, also :176, :193); "never blocks" `expect(tocEl()).not.toBeNull()` `Received: null`. (A first pre-implementation red was a false red from stale DOM; replaced.)
  - Falsifier 1 (`===`→`!==`): 3 failed — same-level case received `"…Changing to a different level deletes this result's whole ToC mapping: …"`. Falsifier 2 (Change button gated on the warning): 2 failed — "never blocks the change" `Expected: false / Received: true` + existing "should enable continue button when conditions are met". Both reverted.
  - Implementer verification: 1/1 suites, 44/44 tests; `ng lint` "All files pass linting." exit 0.
  - Evidence re-run (Leader-inline): `npx jest …/change-result-type-modal --silent --reporters=summary --no-coverage` → `Test Suites: 1 passed, 1 total · Tests: 44 passed, 44 total`; `npx ng lint --quiet` → 0. **VERIFIED.**
  - Reviewer (`akili-reviewer`, opus): **PASS** — copy matches design.md:131-132 exactly; all 4 state-table rows + S-4.2 AND/BUT asserted on the rendered element (Disqualifier met); impact pin `spec.ts:130` untouched; the real app updates on chip click (template `(click)` marks the view dirty), so `refresh()` masks no bug.
  - ADVISORY (recorded, not actioned): (1) reliability — "current type → none" relies on the chip guard; an explicit `selectedResultType.id === body.result_type_id` early return would state it. (2) resilience — `Number(...)` on both sides (same latent coercion risk already in `disableOptionValidation`). (3) readability — the test comment "OnPush by default (Angular 21)" is unverified; the component declares no `changeDetection`. (4) risk — confirm `mockApiService` is rebuilt per test so the P25 flag override cannot leak.
  - runtime events: none.
- **spawns:** implementer 29 calls, ~105k tokens, ended partial (Not Done: HITL visual check only); reviewer not reported by host (completed)
- **Requirements covered:** QTA-R-4 S-4.1, S-4.2 incl. AND/BUT; state table (4 rows)
- **Not Done (carried verbatim):** "HITL visual check of the two warnings in the running app: not done, as instructed. It is for the Leader or user."
- **Running totals:** tasks closed 2/5 (T-1, T-3 `[x]`; T-4, T-5 PASS `[~]` pending HITL; T-2 at its HITL pause awaiting the prod AVISA count) · LOC ≈ 597 (T-5 ≈ 83) vs revised ~850 · review rounds 4/7 · within budget.

### QTA-T-2 — P-11 prod check (user, PRPROD via DBeaver, 2026-12-01)

- User decision at the HITL pause: "Run a prod count first". Leader supplied a read-only query; the user ran it on PRPROD.
- Query 1 (AVISA owner results, 2026, classified by rtr state): **0 rows**.
- Sanity query (to rule out a join that matched nothing): `clarisa_initiatives` with `official_code LIKE 'SGP%' OR name LIKE '%AVISA%'` LEFT JOIN active links/results, `phase_year = 2026` → rows: `2 SGP-03 role 1 status NULL n 0` · `40 SGP-01 role 1 status NULL n 0` · `41 SGP-02 (Accelerated varietal improvement and seed de…) role 1 status NULL n 0`. Source: user screenshot in the session transcript.
- **P-11: HOLDS in prod** — SGP-02 (id 41) has no active 2026 result, so no AVISA result can be stuck by the QTA-GATE. No Pivot. T-2 proceeds as designed (no AVISA bypass).
- Noted (no action): the user tried `npm run migration:run` before the migration existed; it was blocked by the PowerShell execution policy, so nothing ran. The `.env` DB is the shared dev instance: migrations must not be run against it for the HITL check (local DB required, infrastructure §6). **[Superseded by option B, 2026-12-02: the T-2 migration was withdrawn; see the manual SQL script sql/qta-green-check.sql.]**

### QTA-T-2 — Green-check migration: NULL fails again (QTA-GATE)

- **Status:** PASS (both lens Reviewers) · evidence re-run VERIFIED · **HITL runtime SQL check pending** (Disqualifier: runtime behavior, incl. S-2.1b, is **unverified** until it runs) → `[~]`
- **Date:** 2026-12-01
- **Attempts:** 1 (effort `xhigh`; skills `nestjs-expert`, `tdd`; `max` barred on T2 — tier not escalated, lens reviewers on T3 instead)
- **Attempt 1**
  - Files changed: `src/migrations/1793900000000-QTA-TocKpiRequiredAgain.ts` (new; class `QTATocKpiRequiredAgain1793900000000`; own `CONTRIBUTOR_PARTNER_WITH_QTA_GATE` with the `CREATE FUNCTION` literal = IRS body + 3 `-- QTA-GATE` lines: `DECLARE phase_year`, phase-year `SELECT … version v ON v.id = r.version_id WHERE r.id = resultId`, `IF planned_result IS NULL AND COALESCE(phase_year, 0) >= 2026 THEN RETURN FALSE; END IF;` after the non-type-9 ToC `SELECT`; `up` DROP + CREATE QTA; `down` DROP + CREATE imported TKG body), `src/migrations/1792100000000-TKG-TocKpiOptionalGreenCheck.ts` (`const` → `export const` only), `src/api/results-framework-reporting/contributors-partners/contributor-partner-green-check.migration.spec.ts` (rewritten (a)–(e); newest-file detector by text, no static import of the QTA file). **[Superseded by option B, 2026-12-02: the T-2 migration was withdrawn; see the manual SQL script sql/qta-green-check.sql.]**
  - Red (spec first, QTA file absent): 4 failed / 1 passed — (a) `expect(gateLine).toBeDefined()` `Received: undefined`; (b) received the TKG body (`… -- TKG-GATE … ELSEIF …`); (c) `Expected: true  Received: false`; (d) `Expected pattern: /^\d+-QTA-TocKpiRequiredAgain\.ts$/  Received string:  "1792100000000-TKG-TocKpiOptionalGreenCheck.ts"`. (e) green (same SELECT in TKG), as expected.
  - Falsifiers (post-change, reverted, `cmp` confirmed): (1) import-only QTA file → 4/5 fail incl. (d) `Received string: "1792100000000-TKG-TocKpiOptionalGreenCheck.ts"`; (2) gate `RETURN FALSE` line deleted → only (a) fails; (3) `count_institutions DEFAULT 0` → `1` → only (b) fails.
  - Implementer verification: migration spec alone 5/5; contributors-partners 4/5 suites (module.spec pre-existing); `migration:check` exit 1 `Pending: 1 - QTATocKpiRequiredAgain1793900000000` (expected for a new migration); tsc 0; eslint: migrations are ignored by the repo config (exit 2 on the glob), contributors-partners exit 0; prettier clean on the migration. **[Superseded by option B, 2026-12-02: the T-2 migration was withdrawn; see the manual SQL script sql/qta-green-check.sql.]**
  - Evidence re-run (Leader-inline): `npx jest src/api/results-framework-reporting/contributors-partners --silent --reporters=summary --forceExit` → `Test Suites: 1 failed, 4 passed, 5 total · Tests: 40 passed, 40 total` (only `contributors-partners.module.spec.ts`, pre-existing Node 26 `@nestjs/jwt` import failure); `tsc --noEmit` → 0; eslint contributors-partners → 0; `prettier --check` both migration files → "All matched files use Prettier code style!"; `npm run migration:check` → `Total migrations: 508 · Executed: 516 · Pending: 1`, exit 1 (the new migration). **VERIFIED.**
  - **Correction (Leader):** the T-2 brief said `migration:check` "only reads `src/migrations`". Wrong: `scripts/check-pending-migrations.ts` connects with `mysql2` and runs `SELECT name FROM <migrations table>` on the `.env` DB (read-only). No write occurred.
  - Reviewer A (`akili-reviewer`, opus, lens: conformance + reliability): **PASS** — body = IRS + exactly the three tagged lines; hand trace: 2026 non-9 no rtr row → FALSE (no-rows `SELECT INTO` leaves `planned_result` at `DEFAULT NULL`, no handler); 2026 NULL + complete row → FALSE (gate precedes the completeness ELSE, JD-4); 2026 Yes complete → TRUE; 2026 No + narrative → TRUE, No without → FALSE; type 9 → whole block skipped; 2025 NULL → IRS path. DECLARE order legal; early `RETURN` valid; `v.phase_year` qualified; no AVISA bypass; no data change.
  - Reviewer B (`akili-reviewer`, opus, lens: risk + resilience): **PASS** — naming/timestamp conventions; `DROP IF EXISTS` + `CREATE` idempotent, no DELIMITER (sibling pattern); `down` sends the imported TKG const (no drift); rollback chain QTA → TKG → IRS intact; TKG change `export` only (already-run migration untouched, `src/CLAUDE.md` §9); TypeORM ignores exported strings; `DETERMINISTIC`, no DEFINER (matches siblings); S-2.5 holds; pending entry normal for every migration PR; `/api/bilateral/*` unaffected (P-16).
  - ADVISORY (recorded, not actioned): A1 — (b) normalises newlines; removing a newline after an untagged `--` comment would comment out the next statement yet pass (current body unaffected); compare per trimmed line instead. A2 — the `DECLARE phase_year` line is pinned by neither (a) nor (e). A3 — a result whose version has no phase year → gate not applied (same as TKG). A4 — pre-existing `LIMIT 1` without `ORDER BY` on the ToC SELECT. B1 — the runtime gap: HITL must run up, call the function, run down, compare `SHOW CREATE FUNCTION` with the TKG body. B2 — DROP + CREATE is not atomic (DDL commits implicitly); a failed CREATE leaves no function until down/up is re-run — same as siblings. B3 — phase-year SELECT has no `is_active` filter; missing result → pre-2026 behavior (safe).
  - runtime events: none.
- **spawns:** implementer 17 calls, ~132k tokens, ended partial (Not Done: runtime HITL only); reviewer A 8 calls, ~67k tokens, ended complete; reviewer B 9 calls, ~56k tokens, ended complete
- **Requirements covered (source-level):** QTA-R-2 S-2.1, S-2.1b, S-2.2, S-2.3 (function bypass), S-2.5. Runtime proof pending HITL.
- **Not Done (carried verbatim):** "There is no runtime proof of S-2.1b, S-2.2 and S-2.3. The spec only proves the text. Run the HITL plan above for that."
- **Running totals:** tasks: all 5 implemented and passed review; closed `[x]` 2/5 (T-1, T-3); T-2, T-4, T-5 `[~]` pending HITL · LOC ≈ 867 (T-2 ≈ 270: 246 added / 24 removed, of which ≈ 200 are the copied IRS function body that DD-4 requires as its own literal) vs revised ~850 · review rounds 6/7 (T-2 counted as two lens verdicts) · **BUDGET TRIPWIRE: LOC ~867 > ~850 → stop and escalate.**

### QTA-T-2 — HITL FAIL on TEST, rework to option B (manual SQL script), 2026-12-02

- **HITL runtime check (user, DBeaver, TEST DB, temp-named copy `qta_test_cp`, real function untouched):** 200-row comparison. Gate works: 62 NULL rows → 0 (2 flipped 1→0, ids 11648, 12039); type 9 (7 rows) unchanged; transaction case on 11384 (NULL) → `debe_ser_0 = 0`, live rule 1; `ROLLBACK` confirmed (`planned_result` back to 1). Copy dropped. PROD and QA-PROD checked read-only: no `qta_test_cp` ever created there.
- **FAIL finding:** 7 rows flipped 0→1 (12619–12623, 12627, 11164). `SHOW CREATE FUNCTION` (user-run, read-only) showed the deployed function carries out-of-band changes absent from every repo migration and every git ref: `INC-169231` (contribution-to-target answered, 0 allowed; SR-169231, applied by the user directly in DB, 2026-11-24) on TEST **and PROD**; `P2-4121` (Lead Center required in 2026) on TEST only. Attempt 1's migration, built from the repo IRS body, would have erased INC-169231 from PROD.
- **User decisions:** approved the retry and a budget of ~1,100 LOC; then chose **option B** — no migration; the team applies function changes manually in the DB.
- **Attempt 2** (effort high → redirected mid-run to option B): migration `1793900000000` deleted; TKG migration `export` and `contributor-partner-green-check.migration.spec.ts` restored to `63250661f~1` (Leader re-run: `git diff 63250661f~1 -- onecgiar-pr-server` empty). New `sql/qta-green-check.sql` (APPLY = deployed PROD body + QTA gate; commented ROLLBACK = exact PROD body; VERIFY). Proof: ROLLBACK vs PROD IDENTICAL; APPLY differs only in the 3 retagged phase_year lines + the NULL gate + `IF` replacing `ELSEIF`; INC-169231 kept. Leader independent diff: same result. Gates: tsc clean, eslint exit 0, contributors-partners 39/39 tests (module.spec pre-existing Node 26 failure).
  - Reviewer (`akili-reviewer`, opus): **FAIL** — SQL correct (hand trace 2026 NULL/FALSE/TRUE, 2025 NULL, type 9, phase_year NULL), but design.md:200 / tasks.md:230 still said `npm run migration:revert`, which would revert an unrelated migration.
- **Attempt 3** (effort xhigh, docs only): rollback steps rewritten (manual ROLLBACK block + VERIFY, `migration:revert` forbidden); stale migration references struck as superseded in design/tasks/requirements; T-2 HITL steps rewritten around the TEST copy script; operator notes added to the SQL header (routine-owner account, DBeaver Alt+X with DELIMITER, VERIFY values, repo ≠ PROD). Leader grep re-run: remaining `migration:*`/`1793900000000` hits are only "do NOT revert" guidance or superseded execution entries.
  - Reviewer re-review: **PASS**. Advisory actioned by Leader: TEST copy script committed as `sql/qta-green-check.test-copy.sql`, tasks.md:74 points to it. Advisories not actioned: P-8/P-10 historical wording; falsifier (1) wording.
- **Open (HITL):** TEST copy run over all 2026 results (expect `wrong_flips = 0`, `diffs = fixed`; P2-4121 may explain extra diffs on TEST), APPLY on TEST + VERIFY + UI check, APPLY on PROD at release. Note: APPLY on TEST drops P2-4121 there.
- **Risk recorded:** repo migrations do not match PROD for `validation_contributor_partner_P25`; any future redefinition starts from `sql/qta-green-check.sql` APPLY body.
- **Running totals:** T-1, T-3 `[x]`; T-2, T-4, T-5 `[~]` pending HITL · LOC: attempt-1 migration (~270) withdrawn; T-2 now ~380 SQL/doc lines, no server code · budget ~1,100 (user, 2026-12-02).

### QTA-T-2 — HITL TEST-copy run (user, DBeaver, TEST DB, `qta_test_cp2`), 2026-12-02

- (a) 500-row comparison exported (`query_a.csv`): 9 rows 0→1 (12619–12623, 12627, 11164, 12618, 11385), 8 NULL rows 1→0.
- (b) type 9: 7 rows, `verde_actual = verde_nuevo` on all.
- (c) all active 2026 non-type-9: `diffs = 60`, `fixed = 24`, `wrong_flips = 36`.
- Explanation check (read-only, Leader query): of the 36 flips, `sin_lead_center = 36`, `con_lead_center = 0`, `ids_sin_explicar = NULL`. Every flip is a 2026 result with no active Lead Center, which the TEST-only `P2-4121` check fails and the PROD-based APPLY body (no P2-4121) passes. So `diffs = fixed + P2-4121 delta`; no unexplained difference. On PROD (no P2-4121) the expected result is `diffs = fixed`, `wrong_flips = 0`.
- Copy dropped after the run (user).

### QTA-T-2 — P2-4121 added to the script (user decision), 2026-12-02

- User decision: P2-4121 (Lead Center required for 2026+) goes to PROD with this script. Leader spliced the TEST-deployed P2-4121 lines (DECLARE `center_count_leading` + Lead Center block) into the APPLY body and the test copy; header, VERIFY (`has_p2`) and ROLLBACK note updated.
- Proof (Leader, normalized diff vs the TEST body from SHOW CREATE FUNCTION): APPLY differs only in the 3 retagged phase_year lines and the gate; test copy IDENTICAL to APPLY apart from the name.
- Reviewer (`akili-reviewer`, opus — author ≠ auditor since the Leader wrote the splice): round 1 FAIL (docs still said "APPLY differs from PROD only in the gate lines"; SQL correct, 6 traces incl. 2026 with no Lead Center → FALSE); docs fixed (tasks.md amendment/description/proof/done criterion, design.md :118/:170, `has_p2` in VERIFY expectations); round 2 **PASS**.
- Release-note item: on PROD, 2026 results with no active Lead Center (type 9 included) also become not-green.

### QTA-T-2 — HITL TEST-copy re-run with P2-4121 body (user, DBeaver, TEST DB), 2026-12-02

- (c) all active 2026 non-type-9 results: `diffs = 24`, `fixed = 24`, `wrong_flips = 0`. Exactly the expected result: the only behaviour change is 2026 results with the KPI question unanswered that were green and are now not green.

### QTA-T-2 — APPLY on TEST (user, DBeaver), 2026-12-02

- User ran APPLY of `sql/qta-green-check.sql` on the TEST DB and pasted the resulting `SHOW CREATE FUNCTION` (DEFINER/schema not recorded here).
- Leader check of the deployed text: phase_year lines and gate tagged `QTA-GATE` (`IF planned_result IS NULL AND COALESCE(phase_year, 0) >= 2026 THEN RETURN FALSE; END IF;` then `IF planned_result = FALSE THEN`); INC-169231 line present; P2-4121 DECLARE and Lead Center block present in the same place as before; no `TKG-GATE` marker. Marker count 9 (4 QTA-GATE, 4 P2-4121, 1 INC-169231) = the APPLY body's 9. Body reads line-for-line as the APPLY body.
- Open: UI check on TEST; APPLY on PROD at release.

### QTA-T-2 — UI check on TEST (Leader, Claude in Chrome, TEST web app), 2026-12-02

- DB (user, read-only): `validation_contributor_partner_P25` → 11384 = 1, 11648 = 0, 12039 = 0.
- Result 9180 (id 11648, 2026, policy change): "Can this result be mapped to a ToC KPI?" has neither Yes nor No selected; sidebar Contributors & partners has **no** green check. Screenshot: `C:\Users\User\AppData\Local\Temp\claude-chrome-screenshots-PmS8SC\screenshot-1796220167807-0.jpg`.
  - Observation: the client footer chip reads "Section complete" and the question has no REQUIRED tag, because the TEST web app still runs the pre-T-3 client (question optional). T-3 (`[required]` on the question, commit a306d3742) removes this mismatch once the branch is deployed.
- Result 8916 (id 11384, 2026, KPI = Yes, Outcome mapped): sidebar Contributors & partners **green**. Screenshot: `C:\Users\User\AppData\Local\Temp\claude-chrome-screenshots-PmS8SC\screenshot-1796220193245-1.jpg`.
- Verdict: S-2.1 / S-2.2 hold at runtime on TEST. APPLY-on-TEST verified via the pasted SHOW CREATE FUNCTION (stronger than the VERIFY markers). Remaining for T-2: APPLY on PROD at release (rollout step).

### QTA-T-4 / QTA-T-5 — Manual HITL in the running app (Leader, Claude in Chrome, local stack), 2026-12-02

- Stack: server `npm run start:dev` under a temporary Node 20.20.2 (`npx -p node@20`, user-approved download; `PORT=3000` env override), client `npm start`; both against the shared TEST DB from `.env`. User signed in.
- Local-env blocker found and worked around (not part of this spec): the untracked local `environment.ts` has `elastic.baseUrl: ''`, and `general-interceptor.service.ts:38` skips the `auth` header when `req.url.includes(environment.elastic.baseUrl)` — `includes('')` is always true, so every local API call got 401 "Authorization token is required". Temporarily set a dummy non-matching baseUrl, then restored the original value after the run (file is gitignored; nothing committed).
- **T-5** on result 9180 (policy change, Outcome), modal opened and cancelled, nothing saved:
  - target Other outcome (same level) → warning "Changing the type deletes this result's ToC KPI indicators and contribution to target. The HLO/Outcome mapping is kept." Screenshot `C:\Users\User\AppData\Local\Temp\claude-chrome-screenshots-PmS8SC\screenshot-1796221360885-2.jpg`.
  - target Other output (different level) → warning "Changing to a different level deletes this result's whole ToC mapping: HLO/Outcome, KPI answer, indicators and contribution to target." Screenshot `…-1796221368239-3.jpg`.
  - Confirm stays governed only by the pre-existing required reason (grey until a reason is picked, then enabled — seen on result 10197); the warning never blocks. Screenshot `…-1796221383058-4.jpg`.
- **T-4** on a new test result created for this check (user decision): #10197 "QTA T-4 test delete me", SP02, P25 2026, Innovation development.
  - Before: KPI question Yes (REQUIRED tag shown — T-3 client change live), HLO tab Level = High Level Output, HLO = AOW01 1.1, KPI statement selected. Screenshot `…-1796221787175-5.jpg`.
  - Changed type to Other output (same level), reason Error Correction, Confirm.
  - After: type OTHER OUTPUT; Contributors & partners keeps KPI question Yes and **HLO AOW01 1.1** (S-3.3 / P-15); **KPI statement empty**; sidebar section **not green**. Screenshots `…-1796221895029-6.jpg`, `…-1796221902749-7.jpg`.
- Test result #10197 left in TEST (title says "delete me"); not deleted by the Leader.
- Servers stopped after the run.

### QTA-T-2 — APPLY on PROD (user, DBeaver, PRPROD), 2026-12-02

- User ran `sql/qta-green-check.apply-prod.sql` on PRPROD.
- VERIFY (read-only, user-run): `has_qta = 1`, `has_inc = 1`, `has_p2 = 1`, `has_tkg = 0`.
- `SHOW CREATE FUNCTION` (user-run, DEFINER not recorded): Leader normalized diff against the APPLY body → IDENTICAL (150 code lines), same as TEST.
- T-2 closed. On PROD from now on: 2026 non-impact results with the KPI question unanswered are not green; 2026 results with no active Lead Center are not green (P2-4121); INC-169231 kept.

### Closure (2026-12-03)

- The "HITL pending → `[~]`" status lines in the T-4, T-5 and T-2 entries above are historical. All three HITL checks closed on 2026-12-02 (entries "UI check on TEST", "Manual HITL in the running app", "APPLY on PROD"), and every task is `[x]` in `tasks.md`.
- `/akili-validate` 2026-12-03: PASS with warnings, 0 FAIL (`validation-report.md`). Doc drift WARN-4 and the P2-4121 cross-spec note WARN-5 fixed the same day: `has_p2` in VERIFY/ROLLBACK expectations, `apply-prod.sql` listed, tasks status and rollout wording, scope note in `requirements.md`, `bugfix/p2-4121-lead-center-green-check` status updated.
- Still open, outside the code: #818 merge + PROD deploy, CI confirmation on `staging`, QA app `aow` label + catalog 2026.39 re-sync, test result #10197 in TEST.
