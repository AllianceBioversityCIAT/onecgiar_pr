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
- **spawns:** implementer (original) not reported by host, ended died; implementer (resumed) not reported by host, ended died; implementer (rung-4 fresh) 7 calls, 95278 tokens, ended complete; reviewer 7 calls, 60533 tokens, ended complete.

#### ADVISORY (recorded only)

- `[advisory-grade]` JD-3 sentence present in the note.
- READABILITY: design §7 "Legacy item" says the doc note mentions that `file_url` is hidden by `visible_when` upload either way (JD-14); the note does not. Not in the task work order → not a FAIL. Candidate for `/akili-validate` to flag as a design-vs-doc gap.

- **Requirements covered:** LEV-R-4.
- **Decisions made:** none; no execute-time spec edits.
- **Issues encountered:** two session ends in one attempt (above).
- **Final verification:** VERIFIED re-run as above.
- **Running totals vs budget:** tasks 2 of 3; LOC ≈ 1162 (+6 this task) vs ~380 (tripwire already raised at LEV-T-1 and accepted by the user); review rounds 3 vs 3 budgeted for T-1 + T-2.

### LEV-T-3 — Real-data check (HITL) and CSV cross-check

- **HITL pause (2026-12-09, now closed):** Leader drafted the read-only SQL in `lev-t3-query.sql` (Q1: per active element of the 8 CSV packages — role, link rows reaching an active type-7 evidence per level, the 4 legacy columns; Q2: P-10, any package with > 1 active core row across all packages). The owner ran both on PROD and gave the CSV path; results below. Step 2 (28866 spec) delegated to an Implementer after Q1.

#### HITL — Q1 result (PROD, 2026-12-09, pasted by the owner as a CSV export, 72 records — 77 physical lines, the 28871 core `use_details_of_evidence` cell spans 6 lines)

Source: owner export `_SELECT_r_result_code_r_id_AS_result_id_r_version_id_rbip_result_202612091058.csv` (Downloads; not copied into the repo). Counts and link shape only:

| Package (result_code → result_id, version) | Active elements (core / compl.) | New rows (readiness / use) | Legacy links present |
|---|---|---|---|
| 7949 → 8535 v2, 17649 v5, 26892 v7, 32143 v9 | 1 / 9 per version | 0 / 0 on every element | core: both levels; compl.: v2 (rbip 200–208) 5 with links, 4 blank (202, 203, 207, 208); v5, v7, v9 6 with links, 3 blank (v9, the cross-checked version: 2368, 2372, 2373) — blank → `[]` |
| 28849 → 32205 v9 | 1 / 1 | 0 / 0 | all |
| 28859 → 32215 v9 | 1 / 4 | 0 / 0 | all |
| 28866 → 32222 v9 | 1 (rbip **2448**) / 9 (rbip 2509–2517) | 0 / 0 | all: core = a personal SharePoint share link (both levels); compl. readiness = the same cimmyt.org/blogs URL on all 9; compl. use = tbsnews on 2509, the cimmyt blog on 2510–2517 |
| 28871 → 32227 v9 | 1 / 5 | 0 / 0 | all; core `use_details_of_evidence` multi-line (6 URLs); 2476 readiness details non-blank |
| 28886 → 32242 v9 | 1 / 1 | 0 / 0 | all |
| 28889 → 32245 v9 | 1 / 2 | 0 / 0 | all; core `use_details_of_evidence` = `""` (→ `null`) |
| 28904 → 32260 v9 | 1 / 3 | 0 / 0 | all; core readiness details and 2506 use details non-blank |

- **P-9: VERIFIED with a correction** — every active element of all 8 packages has 0 active new rows for both levels and holds its links in the legacy columns, so the fallback explains ITSM-1833. Correction: in 28866 the core row is rbip **2448**, not 2450 (2450 is not an active element of 28866), and the complementary rows are 2509–2517 (9 elements). The LEV-T-1 fixture's ids are synthetic and unaffected.
- **P-10:** ~~not settled yet — Q2 result pending~~ superseded by the next line (Q2 result received).
- Note for the 28866 pairing falsifier: the 9 complementary readiness links are identical, so only a swap involving rbip 2509's use link (tbsnews) can make the pairing test red.
- **P-10: VERIFIED** — owner ran Q2 on PROD (2026-12-09): 0 rows, no package has more than one active core row. LEV-DD-6 (lowest-PK core row) therefore picks the form's only core row in PROD.

#### HITL — CSV cross-check (2026-12-09)

Inputs: owner's expected-evidence file `IPSR-2026-Step3-evidence-December-batch.csv` (Documents; 84 element-level rows, phase 9) against the PROD Q1 export, version 9 rows only. Expected export value per element-level = the trimmed legacy link (1 Link item), or `[]` when the legacy link is blank (LEV-R-1 / LEV-R-2; all elements have 0 new rows, so the fallback decides every list). Element mapping: "Core innovation" → the role-1 row; "#n" → the n-th role-2 row by PK. Link comparison ignores scheme, `www.` and trailing `/` or `?`. Script: Leader-inline, `xcheck.js` in the session scratchpad (not committed).

| Package | CSV rows | Match | Mismatch | Mismatch cause |
|---|---|---|---|---|
| 7949 | 20 (core + #1..#9) | 20 | 0 | — (#4, #8, #9 "No evidence (level 0)" ↔ blank legacy → `[]`) |
| 28849 | 4 | 4 | 0 | — |
| 28859 | 10 | 10 | 0 | — |
| 28866 | 20 (core 2448 + #1..#9 = 2509–2517) | 20 | 0 | — |
| 28871 | 12 | 8 | 4 | #4 (2477) and #5 (2478), both levels: CSV omits the SharePoint query string (`?d=…&csf=1&web=1&e=…`) |
| 28886 | 4 | 2 | 2 | core (2486), both levels: CSV omits the SharePoint query string (`?d=…` / `?e=…`) |
| 28889 | 6 | 2 | 4 | core (2489) and #2 (2492), both levels: CSV omits the SharePoint query string (`?e=…`) |
| 28904 | 8 | 8 | 0 | — |
| **Total** | **84** | **74** | **10** | all 10: same document path, CSV drops the `?…` share-token suffix |

- **Verdict:** 84/84 element-levels point at the same document; 74 match exactly (after scheme/`www.` normalisation) and the 10 others differ only by the SharePoint share-link query string, which the CSV author stripped. The export returns the link exactly as stored (trimmed), which is what the Reporting form shows — correct per LEV-R-1; no code change indicated.
- No Q1 version-9 element-level is missing from the CSV, and no CSV row lacks a Q1 element.
- For `/akili-validate`: real data matches the fixture-tested behaviour; the "Real data differs from fixture" defect class is closed once the 28866 spec (step 2) is green.

#### LEV-T-3 closing record

- **Final status:** PASS
- **Date:** 2026-12-09
- **Attempts:** 2 (attempt 1 FAIL on Leader-authored execution.md evidence only; attempt 2 PASS).
- **Skills:** `nestjs-testing` (step 2). `systematic-debugging` not needed (no unexplained mismatch). Effort `medium`.
- **Step 1 (HITL):** owner ran `lev-t3-query.sql` Q1 + Q2 on PROD. P-9 VERIFIED with correction (28866 core = rbip 2448), P-10 VERIFIED (0 rows); `design.md` §11 rows and Count line amended (execute-time spec edit: records the HITL outcome only, no requirement meaning changed).
- **Step 2:** new `onecgiar-pr-server/src/api/qa-catalog/qa-results.ipsr-legacy-evidence.28866.spec.ts` (2 tests) from the 10 owner-exported 28866 rows. Red run (call to `applyIpsrLegacyEvidence` commented out, then restored; content diff empty): core assertion `expect(values[CORE_READINESS]).toEqual([legacyItem(CORE_LINK)])` red with `+ Array []`. Pairing falsifier: swap of 2509 (tbsnews) / 2517 use links → red at `expect(components.map((c) => c.use_evidences)).toEqual(`, reverted. Green 2/2.
- **Step 3:** CSV cross-check table above — 84 element-levels, 74 exact, 10 differ only by the SharePoint `?…` query string the CSV author stripped; 0 code defects.
- **Evidence re-run (Leader-inline, non-author):** VERIFIED — `Test Suites: 61 passed, 61 total` / `Tests: 1371 passed, 1371 total`; tsc exit 0; eslint exit 0. Issue found and cleared during the re-run: eslint reported `ipsr-step-3.ts 44:143 Insert ␍` — a mixed-EOL line left in the **working copy** by the LEV-T-2 edit; committed blob has 0 CR (autocrlf normalises), content diff vs HEAD empty; file deleted and re-checked-out, eslint clean. Committed LEV-T-2 content unaffected.
- **Attempt 1 Reviewer — FAIL (verbatim issue):**
  > 1. Discovered Issue: The LEV-T-3 part of execution.md does not match its source on three points and contradicts itself on one. (a) Line 155 says "77 rows". The Q1 export has 72 records: 77 physical lines, but the 28871 core row's `use_details_of_evidence` spans 6 lines (export lines 59–64). Per package: 40+2+5+10+6+2+3+4 = 72. (b) Line 161, 7949 row, says "compl.: 6 of 9 per version both levels, 3 blank". That holds for v5, v7 and v9. In v2 (rbip 200–208), 4 elements are blank (202, 203, 207, 208) and 5 have links. (c) Line 171 still says "P-10: not settled yet — Q2 result pending". Line 173 says "P-10: VERIFIED". Validate would read two opposite verdicts. (d) Line 153 still reads "Status: `[~]` — HITL pause … Waiting for the owner to run it … No Implementer spawned yet", which the later entries show is no longer true.
  > Violated Rule: `tasks.md` LEV-T-3, Definition of done, "Query results recorded (counts and links only), P-9 and P-10 marked verified or refuted" … requirements §7, defect class "Real data differs from fixture".
  > Remediation: correct the count, the 7949 cell, strike the stale P-10 line, update the status line. No code or test change.
- **Attempt 2:** Leader corrected execution.md lines 153, 155, 161, 171 (Leader's own audit file; no code change). **Reviewer — PASS:** each line re-checked against the owner's export; everything passed in attempt 1 unchanged; evidence ready for `/akili-validate`.
- **spawns:** implementer (step 2) 12 calls, 97498 tokens, ended complete; reviewer attempt 1 10 calls, 68699 tokens, ended complete; reviewer attempt 2 (resumed) not reported by host, ended complete.
- **ADVISORY (recorded only):** reverse the 28866 fixture order to prove `details()` orders components by PK; note "2450 → 2448" in the P-9 statement column; tell the owner the 10 query-string mismatches come from the CSV, not the export.
- **Requirements covered:** LEV-R-1 (ITSM-1833 case + complementary pairing on real rows), defect class "Real data differs from fixture", P-9, P-10.
- **Running totals vs budget:** tasks 3 of 3; LOC ≈ 1162 + ~170 (28866 spec) + 40 (query) vs ~380 (tripwire accepted at LEV-T-1); review rounds 5 vs 4 budgeted (+1 from the T-3 rework on the evidence log).

## 4. Summary

All three tasks PASS (2026-12-09). `POST /api/qa/results/details` now exports the IPSR step 3 legacy evidence link when an element's list has no active evidence rows (LEV-R-1/R-2), with the shape, catalog and `catalog_version` unchanged (LEV-R-3), documented in `qa-catalog.en.md` v1.41 (LEV-R-4). PROD data (8 December-batch packages) confirms the cause and matches the expected-evidence CSV (84/84 same documents). Budget: LOC ≈ 3.6× (tests, accepted by the owner), review rounds 5 vs 4. Commits: `0ac6f41a5` (T-1), `ea82c4ac9` (T-2), T-3 below. Next: `/akili-validate bugfix/itsm-1833-qa-ipsr-legacy-evidence`, then PR (not pushed yet), ITSM-1833 reply after deploy.

## 5. Validation remediation (2026-12-09)

`/akili-validate` returned FAIL (S-1: real PROD SharePoint share link with token in the 28866 spec) + 9 WARN. User: "arregla todo".
- **Implementer:** 28866 spec links → token-free placeholders (same distinctness), `PROD_ROWS` → `SHAPED_ROWS`; e2e comment `:115`; synthetic fixture strings `sp.example/b_parupalli/…` → `sp.example/owner/…` in both LEV-T-1 specs (the verbatim red output quoted in §2 LEV-T-1 keeps the old string as a historical record); doc note `file_url` sentence (shared `link` column; hidden by `visible_when` upload, JD-14). Runs: 28866 green 2/2; red with the fallback call disabled (core `Array []`, complementary 9× `Array []`), restored; 2509↔2517 swap red, reverted.
- **Leader (spec edits, record PROD facts only):** requirements §4 `:40` verified, LEV-R-1 `:61/:73`; design §4 table (+28866 spec) and §11 P-9 claim; tasks §1 status, checkboxes, LEV-T-3 step 2, LEV-T-1 strings `:34/:44`; proposal `:50/:86/:144` dated correction notes; execution `:164`.
- **Evidence re-run (Leader):** VERIFIED — 61 suites / 1371 tests, tsc 0, eslint 0, `git grep -E "b_parupalli|cgiar-my\.sharepoint|\?e=" -- src/api/qa-catalog` 0 hits.
- **Reviewer:** PASS — S-1, F-1..F-4, D-1, D-2, R-5, file-tree WARN closed; spec edits change no requirement meaning; one WARN (tasks.md LEV-T-1 strings) applied by the Leader afterwards.
- **History:** commit `54b94bc7a` amended so the token never reaches a pushed commit (branch never pushed).
- **spawns:** implementer 15 calls, 101190 tokens, ended complete; reviewer 9 calls, 78398 tokens, ended complete.
