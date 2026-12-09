# Execution — QA export: IPSR step 3 legacy evidence fallback (ITSM-1833)

## 1. Document Control

| Field | Value |
|---|---|
| Spec Path | `bugfix/itsm-1833-qa-ipsr-legacy-evidence` |
| Branch | `bugfix/itsm-1833-qa-ipsr-legacy-evidence`, created 2026-12-09 from `origin/staging` `4db6a0674` (qa-catalog tree identical to design's verified-at `14813b23d`); upstream unset so a bare push cannot reach `staging` |
| Approval Mode | gated |
| Leader | Claude Opus 5.5 (T1) |
| Implementer / Reviewer wrappers | `.claude/agents/akili-implementer.md` (T2) / `akili-reviewer.md` (T3) |
| Persona drift check | `akili doctor --agents` not runnable (CLI fails: `node: not found` in Git Bash); not checked this run |
| Node | Server tests run on Node 20.20.2 (`C:\nvm4w\nodejs`). Node 26 (`C:\Program Files\nodejs`) has an unrelated baseline red in `qa-catalog.module.spec.ts` (`jsonwebtoken` → `buffer-equal-constant-time`: `TypeError: Cannot read properties of undefined (reading 'prototype')`) |

## 2. Task Execution History

### LEV-T-1 — Regression tests first, then the fallback step

- **Final status:** PASS
- **Date:** 2026-12-09
- **Implementer attempts:** 1
- **Skills:** `nestjs`, `nestjs-testing`, `tdd` (as listed in the task; Skill Map's `nestjs-expert` not installed). Effort `xhigh` (payload-contract change, T2 cannot take `max`).
- **Review mode:** parallel lens reviewers (effort `xhigh`): lens 1 reliability + risk, lens 2 readability + resilience, each with baseline spec conformance.

#### Attempt 1

- **Files changed** (all under `onecgiar-pr-server/src/api/qa-catalog/`): new `values/ipsr-legacy-evidence.ts`, new `values/ipsr-legacy-evidence.spec.ts`, new `qa-results.ipsr-legacy-evidence.spec.ts`, `qa-results.service.ts` (+3: import + one `await applyIpsrLegacyEvidence(fields, ids, base.values, { run, keys })` after `resolveLookups`).
- **runtime events:** provider/session end ×1 (the previous Claude Code session ended mid-attempt) → rung 1 tree probe (partial edits found: the 4 files above) → rung 3 resume-by-message (worker context survived). No attempt consumed.
- **Baseline (before any edit):** `npx jest src/api/qa-catalog --silent --reporters=summary --forceExit` (Node 20) → `Test Suites: 58 passed, 58 total` / `Tests: 1330 passed, 1330 total`. `qa-catalog.snapshot.spec.ts` green (no CRLF red this time). Node 26: `1 failed, 57 passed` (env red above).
- **Red run** (module as a do-nothing stub, already wired in `readValues`): `npx jest src/api/qa-catalog/qa-results.ipsr-legacy-evidence.spec.ts src/api/qa-catalog/values/ipsr-legacy-evidence.spec.ts` → `Tests: 25 failed, 13 passed, 38 total`, all on assertions. The 13 green are "unchanged / no statement" guards (discrimination shown by mutations a, f).
  - End to end, verbatim (Implementer report):
    ```
    ● QaResultsService.details: IPSR step 3 legacy evidence (ITSM-1833) › LEV-R-1 core: the form-shaped legacy item replaces the empty use and readiness lists (the 28866 case)
        expect(received).toEqual(expected) // deep equality
        - Expected  - 16
        + Received  +  1
        - Array [
        -   Object {
        -     "climate_related": false,
        -     "description": "p. 4",
        -     "environmental_biodiversity_related": false,
        -     "evidence_source": 0,
        -     "file_name": null,
        -     "file_url": null,
        -     "gender_related": false,
        -     "innovation_use_related": false,
        -     "is_public_file": null,
        -     "link": "https://sp.example/b_parupalli/x",
        -     "nutrition_related": false,
        -     "poverty_related": false,
        -   },
        - ]
        + Array []
          > 231 |     expect(r1[CORE_USE]).toEqual([
    ```
  - Unit, verbatim (same expected/received, `Array []`):
    ```
    ● applyIpsrLegacyEvidence (ITSM-1833) › LEV-R-1: legacy link used when the list is empty › core: one legacy item per empty level, link trimmed, details unchanged, whitespace-only details null (the 28866 case)
        expect(received).toEqual(expected) // deep equality
        - Expected  - 16
        + Received  +  1
        ...
        + Array []
          > 123 |       expect(values.get(1)[CORE_USE]).toEqual([
    ```
  - One e2e test first failed with a `TypeError` (item missing); a `toHaveLength(1)` was added before the key comparison so its red is an assertion. Not counted as evidence.
- **Mutations** (each applied to the post-change module, run on both specs, red, reverted; module restored byte-identical by hash):
  | # | Mutation | Red |
  |---|---|---|
  | a | Drop the empty-array guard and append | 3 tests; e2e `c2510.readiness_evidences` at `:273` gets an extra legacy item (2 items) |
  | b1 | Pair by index among the result's complementary rows | 2 tests; unit expected `blogs/a` got `blogs/b` (unit list deliberately not in PK order); e2e race test expected `blogs/a` got `blogs/late` |
  | b2 | Pair by index among all rows (core first) | 3 tests; e2e 2509 readiness got the core link `https://sp.example/b_parupalli/r` |
  | c | Highest-PK core row | 3 tests; core use got `https://other/core` |
  | d | Trim the description | 1 test; stored `'  p. 4  '` expected unchanged, got `'p. 4'` |
  | e | Swap readiness/use column map | 15 tests; core use got `.../r` + `null`; 2509 readiness got `.../a-use` |
  | f | Query without the trigger check | 3 tests; extra `result_by_innovation_package` statement when no evidence field / no package |
  - Note on (b): the plain e2e fixture alone does not split index order from PK order (complementary rows and items are the same set in the same PK order once core and inactive 2512 drop out). (b) is caught by the unit test's out-of-order list and by a new e2e "late row 2508 created between the two reads" test. Disqualifier met (confirmed by lens-2 Reviewer).
- **tsc falsifier:** misspelled key `evidence_sourse` in the typed return → exit 2, `TS2561 ... 'evidence_sourse' does not exist in type 'LegacyEvidenceItem'. Did you mean to write 'evidence_source'?`; reverted.
- **Implementer final verification:** full folder `60 passed` suites / `1369 passed` tests (baseline + 2 suites / 39 tests), run twice; one run printed the intermittent "A worker process has failed to exit gracefully" (new specs alone with `--detectOpenHandles`: no open handle). `tsc` exit 0; `eslint` exit 0; `git diff origin/staging -- src/api/qa-catalog/definitions/` empty.
- **Evidence re-run (Leader-inline, non-author):** VERIFIED — `npx jest src/api/qa-catalog --silent --reporters=summary --forceExit` → `Test Suites: 60 passed, 60 total` / `Tests: 1369 passed, 1369 total`; `npx tsc --noEmit -p tsconfig.json` exit 0; `npx eslint "src/api/qa-catalog/**/*.ts" --quiet` exit 0; definitions diff 0 lines.
- **Reviewer lens 1 (reliability + risk):** PASS — meets design §7, DD-1..6 and every LEV-R-1..R-3 scenario; red on behavioural assertions; all six mutations traced to at least one red; Implementer assumptions sound.
- **Reviewer lens 2 (readability + resilience):** PASS — exactly the 4 expected files, nothing under `definitions/`; reuses `PlanQuery`, `readStage`, `ELEMENT_ROWS`, `SqlRow` and the `ipsr-shared` constants; `@akili-spec` in all 3 new files; nothing new logged.

- **spawns:** implementer not reported by host for the pre-resume segment, resumed segment 7 calls, 251715 tokens, ended complete; reviewer (lens 1) 8 calls, 89269 tokens, ended complete; reviewer (lens 2) 12 calls, 91196 tokens, ended complete.

#### Not Done / Assumptions (Implementer, verbatim)

- The scope here is LEV-T-1 only. The `ipsr-step-3.ts` and `pending-catalog.ts` header comments and `docs/qa-catalog.en.md` are T-2/T-3 and untouched. P-9 and P-10 (real data, multiple core rows in PROD) remain UNVERIFIED and are unaffected by the fixtures.
- `readStage` is given the requested evidence field keys (fields ∩ the three keys, in catalog order), not always all three. With all three requested the log shows `fields=ipsr_step_3.core.readiness_evidences,ipsr_step_3.core.use_evidences,ipsr_step_3.complementary_components`, which the e2e asserts.
- The brief's `failingOn('result_by_innovation_package')` fails the earlier plans first, so it would not exercise the new stage. The e2e has two tests: that one (generic 500, clean log) and a runner that fails only the new statement (the `ipsr_role_id in` one), where the log carries those `fields=` keys and no URL or driver text.
- The new-row evidences in the e2e fixture are uploads (`is_sharepoint: 1`, link kept in `evidence.link`, so `file_url` equals the link). That makes `0 → Link` the only label pair the legacy item adds: R1 labels are `{ evidence_sources: { '0': 'Link', '1': 'Upload file' } }`, R2 `{}`.
- The step assigns a fresh array (`target[key] = [item]`) instead of pushing, so it never mutates a shared empty-array constant. There is no `ids.length === 0` guard, because `readValues` already returns early in that case.
- The module imports `IPSR_ELEMENT_TABLE`, `ROLE_CORE` and `ROLE_COMPLEMENTARY` from `definitions/sections/ipsr-shared` rather than redefining them.

Leader adjudication: assumptions only, no owed item, no blocker → no continuation. Both Reviewers judged them sound.

#### ADVISORY (4R, recorded only — never rework)

- RESILIENCE (lens 2): exported `applyIpsrLegacyEvidence` called directly with `ids = []` would render `IN ()` (`read-plan.ts:407`); the only caller guards today.
- READABILITY (lens 2): `fillWhenEmpty(item as Record<string, unknown>, …)` repeats a cast `isObject` already did; narrow first.
- READABILITY (lens 2): the three catalog key strings are repeated in the module and both specs (acceptable: `definitions/` must not change here).
- READABILITY (lens 2): 11-line module header is dense; LEV-T-2 could hold the rationale.
- TEST (lens 2): the second failure test checks only `/ fields=/`; the first pins the exact keys.
- TEST (lens 2): the unit helper registers objects in the shared module-level `ELEMENT_ROWS` WeakMap; a comment would help.
- RELIABILITY (lens 1): unit tests register `ELEMENT_ROWS` with `{[PK]: id}` only; the real registration shape (P-4) is covered by the e2e only.
- RISK (lens 1): P-10 still UNVERIFIED; settle at the LEV-T-3 HITL query (already planned).
- RISK (lens 1): with several active core rows, a non-empty union of their new rows suppresses the lowest-PK row's legacy link (accepted, JD-3) — LEV-T-2's doc note already must state the per-list core rule and the JD-13 divergence.

- **Requirements covered:** LEV-R-1 (all scenarios), LEV-R-2 (all scenarios), LEV-R-3 (shape/version, labels, mixed batch, no read without evidence fields, read failure), LEV-NFR-1, LEV-NFR-2 (no migration, read only), LEV-NFR-3.
- **Decisions made:** none beyond the spec. No execute-time spec edits.
- **Issues encountered:** session end mid-attempt (runtime event above); node not on PATH in either shell, Node 26 env red → runs pinned to Node 20; intermittent jest worker-exit warning (no open handle found).
- **Final verification:** VERIFIED re-run, 60 suites / 1369 tests green, tsc 0, eslint 0, definitions diff empty.
- **Running totals vs budget (design §12):** tasks 1 of 3; LOC ≈ 1156 (196 code incl. service +3, 960 tests) against ~380 total budgeted (≈100 code, ≈250 tests); review rounds 2 (lens 1 + lens 2) against T-1's 2. **Budget tripwire fired on LOC** — see §3.

## 3. Budget Tripwire: LEV-T-1

- **Delta:** LOC ≈ 1156 vs ~380 for the whole spec (≈ 3×). Code 196 vs ≈100 (~2×); tests 960 vs ≈250 (~3.8×, though ≈250 already included the LEV-T-3 28866 spec). Tasks and review rounds are on budget.
- **Cause (Leader read):** tests dominate. The task's falsifier list (8 readings + query shape + 2 failure paths + labels) and six mutations are each pinned at both unit and e2e level; the e2e uses the real catalog with a 9-row fixture plus a 50-package statement-count case and a race test added to make mutation (b) diverge. The code is ~2× from the typed 12-key item, the per-level column map and explicit narrowing; reviewers found no excess scope.
- **Status:** stopped for the user. Not auto-approved.
- **User decision (2026-12-09):** "continua" — accept the LEV-T-1 size as is and continue with LEV-T-2; no test trimming.

### LEV-T-2 — Contract doc and code comments

- **Final status:** PASS
- **Date:** 2026-12-09
- **Implementer attempts:** 1
- **Skills:** `cognitive-doc-design` (as listed). Effort `medium`.
- **Review mode:** lens checklist (single Reviewer).

#### Attempt 1

- **Files changed:** `onecgiar-pr-server/docs/qa-catalog.en.md` (Step 3 note at `:242` + change-log row v1.41), `onecgiar-pr-server/src/api/qa-catalog/definitions/sections/ipsr-step-3.ts` (header comment `:39-44`), `onecgiar-pr-server/src/api/qa-catalog/definitions/pending-catalog.ts` (comment `:28`).
- **runtime events:** session end ×2 → first: rung 1 tree probe (partial edits in the 3 files) + rung 3 resume-by-message; second (resumed worker died, tree unchanged — no progress): rung 4 fresh worker audited the partial diff and continued. No attempt consumed.
- **Grep baselines (Leader, at HEAD):** `evidence lists are empty while the function passes` = 1; `ITSM-1833` = 1.
- **Implementer verification (rung-4 worker):** kept the partial edits unchanged after checking them against `values/ipsr-legacy-evidence.ts`. Old sentence 0 hits; `ITSM-1833` 2; `git diff -U0 definitions/` comment lines only (3 −/3 +); jest qa-catalog `60 passed` suites / `1369 passed` tests (Node 20); `versions.ts` diff empty. Phrase sweep: `:858` "stay pending" still true (PENDING as fields); other "legacy" hits (201, 209, 279, 814, 844, 855) unrelated.
- **Evidence re-run (Leader-inline, non-author):** VERIFIED — old sentence 0, `ITSM-1833` 2, `versions.ts` diff 0 lines, definitions `-U0` diff shows only `//` / ` *` comment lines, `Test Suites: 60 passed, 60 total` / `Tests: 1369 passed, 1369 total`.
- **Reviewer:** PASS — every claim in the doc note checked against the shipped module; change-log row has "NOT bumped" + reason (stays 2026.40, definitions/hash unchanged, unlike 2026.38), effective for loads after deploy; v1.41 follows v1.40; corrected cite `innovation-pathway-step-three.service.ts:1072-1091` verified to hold the legacy `list.push` block; REASON string untouched.
- **spawns:** implementer (original) not reported by host, ended died; implementer (resumed) not reported by host, ended died; implementer (rung-4 fresh) 7 calls, 95278 tokens, ended complete; reviewer not reported by host yet at write time, ended complete.

#### ADVISORY (recorded only)

- `[advisory-grade]` JD-3 sentence present in the note.
- READABILITY: design §7 "Legacy item" says the doc note mentions that `file_url` is hidden by `visible_when` upload either way (JD-14); the note does not. Not in the task work order → not a FAIL. Candidate for `/akili-validate` to flag as a design-vs-doc gap.

- **Requirements covered:** LEV-R-4.
- **Decisions made:** none; no execute-time spec edits.
- **Issues encountered:** two session ends in one attempt (above).
- **Final verification:** VERIFIED re-run as above.
- **Running totals vs budget:** tasks 2 of 3; LOC ≈ 1162 (+6 this task) vs ~380 (tripwire already raised at LEV-T-1 and accepted by the user); review rounds 3 vs 3 budgeted for T-1 + T-2.
