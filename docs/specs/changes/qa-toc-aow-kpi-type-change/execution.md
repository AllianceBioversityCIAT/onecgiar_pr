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
