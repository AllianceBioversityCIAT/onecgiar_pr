# Tasks — QA export: IPSR step 3 legacy evidence fallback (ITSM-1833)

## 1. Scope of this task list

- **Module / feature:** QA details feed (`onecgiar-pr-server/src/api/qa-catalog/`), Bug Mode, Lite
- **Linked spec:** `requirements.md` (LEV-R-1..R-4, LEV-NFR-1..3) + `design.md` r2 (LEV-DD-1..6, P-1..P-13) + `judgment.md` (APPROVED)
- **Owner / driver:** Santiago Sanchez (ticket assignee)
- **Status:** executed 2026-12-09 — all 3 tasks PASS (`execution.md`); validation 2026-12-09 FAIL → remediated and re-validated WARN the same day (`validation-report.md` §13)

## 2. Pre-flight checklist

- [x] `requirements.md` approved (2026-12-09)
- [x] `design.md` r2 approved, judgment-day APPROVED (2026-12-09)
- [x] Branch `bugfix/itsm-1833-qa-ipsr-legacy-evidence` created from an up-to-date `origin/staging` (owner decision 2026-12-09). Bring the spec folder over. Keep the uncommitted `docs/specs/changes/innovation-use-2026-total-and-new-users/` files (`cleanup.sql`, `execution.md`, `prod-run-20261204/`) out of every commit
- [x] No migration (LEV-NFR-2)
- [x] **Baseline observed at the start of LEV-T-1** and quoted in `execution.md`: `npx jest src/api/qa-catalog --silent --reporters=summary --forceExit` on the new branch. The archived ITSM-1833 baseline had one environmental red (`qa-catalog.snapshot.spec.ts`, CRLF working copy). That red may remain here; any other red is a regression

## 3. Task list

### [x] LEV-T-1 — Regression tests first, then the fallback step

- **Type:** server + tests
- **Description:**
  1. Write `values/ipsr-legacy-evidence.spec.ts` (unit) and `qa-results.ipsr-legacy-evidence.spec.ts` (end to end through `QaResultsService.details()` with `CODE_CATALOG`, `entityTableKeys()`, `fixtureRunner` and a stubbed `classify`). Observe both **red on the behavioural assertion** before writing any production code.
  2. Create `values/ipsr-legacy-evidence.ts` following design §7: trigger, one `PlanQuery` inside `readStage`, core = lowest-PK active role-1 row, complementary items matched via `ELEMENT_ROWS`, only empty arrays filled, the 12-key legacy item, the description rule.
  3. Call it from `readValues()` after `resolveLookups` (`qa-results.service.ts:220-239`), passing the eligible ids, `run` and `keys`.
  - Backend route: lead `nestjs` · test-first (`tdd`) · stack `nestjs`, `nestjs-testing` (Skill Map's `nestjs-expert` is not installed)
- **Implements:** every scenario in the traceability table in §4 except LEV-R-4
- **Files (expected):** new `values/ipsr-legacy-evidence.ts`, new `values/ipsr-legacy-evidence.spec.ts`, new `qa-results.ipsr-legacy-evidence.spec.ts`, `qa-results.service.ts`
- **Depends on:** — · **Blocks:** LEV-T-3
- **Estimate:** M (~100 code + ~210 tests)
- **Review:** `full` — it changes the values of a payload consumed by an external app (QA)
- **Fixture (shared by both specs):** one package result R1 (type innovation_package) with:
  - **Core row 2450:** 0 link rows; `use_evidence_link = '  https://sp.example/owner/x  '`, `use_details_of_evidence = 'p. 4'`; `readinees_evidence_link = 'https://sp.example/owner/r'`, `readiness_details_of_evidence = '   '`. *(Strings renamed 2026-12-09 to `sp.example/owner/…` (personal identifier removed), validation remediation.)*
  - **Second active core row 2600:** legacy link `https://other/core` (must be ignored).
  - **Complementary 2509:** legacy readiness `https://cimmyt.org/blogs/a` and legacy use `https://cimmyt.org/blogs/a-use`, no link rows.
  - **Complementary 2510:** active link rows (readiness: 1 active evidence of type 7, `https://new/e1`), legacy readiness `https://new/e1` (dual write), legacy use `https://cimmyt.org/blogs/b-use`.
  - **Complementary 2511:** legacy columns NULL or whitespace, no link rows.
  - **Inactive complementary 2512:** legacy link set.
  - **Complementary 2513:** legacy readiness `https://cimmyt.org/blogs/c`, active link rows for use (`https://new/e2`). This is the reverse of 2510 for the levels-independent scenario.
  - A **non-IPSR result R2** (policy_change) in the same batch.
- **Verification:**
  - **Falsifier:** the expected readings, from the requirements scenarios:
    - **Core use:** 1 item `{evidence_source:0, link:'https://sp.example/owner/x', description:'p. 4', tags false, is_public_file/file_name/file_url null}`.
    - **Core readiness:** 1 item with `description: null` (whitespace-only details).
    - **2509:** readiness `[a]` and use `[a-use]`, each with its own link.
    - **2510:** readiness deep-equals the output of the pre-change code (1 item, `https://new/e1`, NOT 2); use `[b-use]`.
    - **2511:** `[]` / `[]`.
    - **2513:** readiness `[c]`; use unchanged (`https://new/e2`).
    - **2512:** absent from `complementary_components`.
    - **R2:** values deep-equal its pre-change values.
    - **Query shape:** exactly **1** statement on `result_by_innovation_package` with `ipsr_role_id in [1,2]`, `is_active eq 1`. **0** extra statements when `field_keys` holds no step 3 evidence field, or when the batch holds no IPSR result.
    - **Failure:** `failingOn('result_by_innovation_package')` → `InternalServerErrorException('The QA results could not be read')`, and the error log contains `fields=` and no URL.

    Mutations, each executed against the post-change code and each expected red:
    - (a) Drop the "empty array only" guard → 2510 readiness has 2 items.
    - (b) Pair complementary items by array index instead of `ELEMENT_ROWS` → 2509 gets another element's link. The fixture orders rows so that index ≠ PK order after filtering out 2512.
    - (c) Take the highest-PK core row → core shows `https://other/core`.
    - (d) Trim the description → a padded details value differs. Add the details `'  p. 4  '` for this case.
    - (e) Swap the readiness/use column map → links swap.
    - (f) Issue the query without the trigger check → the 0-statement assertion goes red.
  - **Red run:** `predicted — greenfield artifact (observed in LEV-T-1)`. Command: `npx jest src/api/qa-catalog/qa-results.ipsr-legacy-evidence.spec.ts src/api/qa-catalog/values/ipsr-legacy-evidence.spec.ts`.
    - **End to end:** predicted red at the core use assertion, expected 1 item and received `[]`. This is the ITSM-1833 symptom that QA's stored copy shows for 28866 (`ipsr_step_3.core.use_evidences: []`, user-stated 2026-12-09).
    - **Unit spec:** before the module exists, it can only fail with "cannot find module", which is **not** the red. Write the module first as a stub that returns its input unchanged; the red is then the assertion.
    - Both reds are quoted verbatim in `execution.md` before step 2.
  - **Disqualifier:**
    - A red from setup, an import error, an unmatched fixture table or a timeout is not evidence.
    - A green on a fixture where index order equals PK order is not evidence for pairing: mutation (b) must diverge.
    - A green on a fixture with a single core row is not evidence for DD-6: mutation (c) must diverge.
    - If `ELEMENT_ROWS.get(item)` is `undefined` for the relation items at the new step (P-4 / P-12 false), stop → Pivot.
  - **Consumers:**
    - `qa-results.service.ts` `readValues` (the only caller).
    - `qa-catalog.ipsr-step-3.spec.ts`, `qa-catalog.level-numbers.read-plan.spec.ts`, `qa-catalog.level-numbers.spec.ts` (pin `ipsr_step_3`; expected unaffected, they do not run `details()`).
    - `qa-results.details.spec.ts:458,777` and `qa-results.golden-bindings.spec.ts:76` (run `details()`, no IPSR fixture; expected unaffected: statement counts unchanged).
    - `qa-catalog.snapshot.spec.ts` (definitions untouched).
    - External QA app (values only).
- **Definition of done:**
  - [x] Both reds observed on the assertion and quoted, then green
  - [x] Mutations (a)–(f) executed against the post-change code → red, then reverted (each recorded in `execution.md`)
  - [x] `git diff origin/staging -- src/api/qa-catalog/definitions/` is empty (LEV-R-3: no definition, hash or version change)
  - [x] `npx jest src/api/qa-catalog --silent --reporters=summary --forceExit` = the baseline in §2, apart from the new tests
  - [x] `npx tsc --noEmit -p tsconfig.json` clean. Falsifier: give the legacy item a misspelled key in a typed return → tsc red
  - [x] `npx eslint "src/api/qa-catalog/**/*.ts" --quiet` clean
  - [x] No file under `docs/specs/changes/innovation-use-2026-total-and-new-users/` staged
- **Skills:** `nestjs`, `nestjs-testing`, `tdd`

### [x] LEV-T-2 — Contract doc and code comments

- **Type:** docs + comments
- **Description:**
  1. `onecgiar-pr-server/docs/qa-catalog.en.md:242`: replace the last sentence ("…so for those packages the evidence lists are empty while the function passes"). Say that the details feed now returns one Link item built from the legacy columns when the list has no item. State the per-list core rule, the lowest-PK core row, `file_url: null` (unlike a new-row Link item), the description rule, and the accepted divergence (inactive evidence behind a link row).
  2. Add a change-log row dated 2026-12-09 (ITSM-1833, spec path). It says: values change for legacy-only packages; keys, types and shape are unchanged; **`catalog_version` is not bumped** because the definitions and hash do not change, unlike 2026.38; it takes effect for loads after deploy (the packages already in QA are not reloaded).
  3. `definitions/sections/ipsr-step-3.ts:39-44` header comment: state the fallback and correct the form cite `:1030-1050` → `innovation-pathway-step-three.service.ts:1072-1091`. Comment only.
  4. `definitions/pending-catalog.ts:28` comment: the columns stay PENDING as fields and are used as a value fallback. Do **not** change `LEGACY_STEP3_EVIDENCE_REASON` (`:33-34`), which `qa-catalog.ipsr-step-3.spec.ts:810` asserts verbatim.
- **Implements:** LEV-R-4 (fallback note + change-log row that states no bump and why)
- **Files (expected):** `onecgiar-pr-server/docs/qa-catalog.en.md`, `definitions/sections/ipsr-step-3.ts`, `definitions/pending-catalog.ts`
- **Depends on:** LEV-T-1 (the doc describes shipped behaviour) · **Blocks:** —
- **Estimate:** XS (~30 LOC)
- **Review:** `checklist` — prose plus comments, but the doc is the contract QA reads
- **Verification:**
  - **Falsifier:**
    - `grep -n "evidence lists are empty while the function passes" onecgiar-pr-server/docs/qa-catalog.en.md` → 0 hits after the change. Baseline: 1 hit at `:242`, already observed by both judges.
    - `grep -c "ITSM-1833" docs/qa-catalog.en.md` increases by exactly 1.
    - `git diff -U0 -- src/api/qa-catalog/definitions/` touches only comment lines. Falsifier: edit a non-comment line → the snapshot / hash test goes red.
  - **Red run:** n/a — docs task. The grep baseline (1 hit) is the observed pre-state.
  - **Disqualifier:** a change-log row that omits "not bumped" or the reason fails LEV-R-4. A change to the REASON string, even with a green suite after updating the spec, is out of scope → revert.
  - **Consumers:** QA app team (reads the change log); `qa-catalog.ipsr-step-3.spec.ts:810` (REASON assertion, must stay untouched and green); `qa-catalog.snapshot.spec.ts`.
- **Definition of done:**
  - [x] Greps as stated
  - [x] `npx jest src/api/qa-catalog --silent --reporters=summary --forceExit` = the baseline + the LEV-T-1 tests
  - [x] `git diff origin/staging -- src/api/qa-catalog/definitions/versions.ts` empty
- **Skills:** `cognitive-doc-design`

### [x] LEV-T-3 — Real-data check (HITL) and CSV cross-check

- **Type:** verification (read only)
- **Description:**
  1. **HITL pause.** Santiago runs, read-only on TEST and/or PROD, the query that settles P-9 and P-10. For 28859, 28866, 28886 and 28904, and for the other CSV packages (7949, 28849, 28871, 28889), the query returns per active element the `result_by_innovation_package_id`, role, count of active `result_ip_step_three_evidence` rows per level, the 4 legacy columns, and the count of active core rows per package. The agent drafts the SQL. The owner runs it. The agent records only what the owner pastes back, with no credentials and no environment values.
  2. Build `qa-results.ipsr-legacy-evidence.28866.spec.ts` from the returned 28866 rows, then run `details()` over it. Expected: core readiness and use = the core's SharePoint link (core rbip 2448 — corrected 2026-12-09 from 2450); the 9 complementary elements 2509–2517 = their own legacy links (readiness: the same cimmyt.org/blogs link on all 9; use: a distinct news link on 2509, the blog link on 2510–2517). The committed spec uses token-free placeholders with that shape (validation S-1).
  3. Cross-check the expected output of all 8 packages against `IPSR-2026-Step3-evidence-December-batch.csv` (the owner provides the path). Record a match/mismatch table in `execution.md`, for `/akili-validate`.
- **Implements:** settles P-9 and P-10; LEV-R-1 "ITSM-1833 case" and complementary pairing on real data; defect class "Real data differs from fixture"
- **Files (expected):** new `qa-results.ipsr-legacy-evidence.28866.spec.ts`; `execution.md` entries
- **Depends on:** LEV-T-1 · **Blocks:** `/akili-validate` PASS
- **Estimate:** S (~40 LOC test + tables)
- **Review:** `checklist` — expected values come from the owner's data, not from the code
- **Verification:**
  - **Falsifier:**
    - P-10 is refuted (a package with ≥ 2 active core rows) → Pivot on LEV-DD-6, not a silent edit.
    - P-9 is refuted (28866 has active link rows) → the fallback does not explain ITSM-1833 for that package → stop and report.
    - In the 28866 spec, swapping two complementary rows' links in the fixture must make it red (pairing).
  - **Red run:** the 28866 spec run against the code from before LEV-T-1 (`git stash` the step, or run on `origin/staging`) → red on the core assertion (`[]`). Observed and quoted.
  - **Disqualifier:** a fixture whose rows were not pasted by the owner from a real query is not evidence for P-9. If no environment can be reached, P-9/P-10 stay `UNVERIFIED`, the class stays open, and `/akili-validate` cannot PASS (requirements §7).
  - **Consumers:** none (new test, read-only queries).
- **Definition of done:**
  - [x] Query results recorded (counts and links only), P-9 and P-10 marked verified or refuted in `design.md` with the date
  - [x] 28866 spec red before / green after, quoted
  - [x] CSV cross-check table for the 8 packages in `execution.md`
- **Skills:** `nestjs-testing`, `systematic-debugging` (if a mismatch appears)

## 4. Traceability

| Requirement clause | Owned by |
|---|---|
| LEV-R-1 · legacy only → 1 item, `AND IT MUST` source 0 / tags false / file fields null | LEV-T-1 falsifier (core use) + mutation (e) |
| LEV-R-1 · blank details → `null`; non-blank unchanged | LEV-T-1 (core readiness whitespace) + mutation (d) |
| LEV-R-1 · complementary each its own row, `BUT` never another element's or the core's link | LEV-T-1 (2509/2510) + mutation (b); LEV-T-3 step 2 on real rows |
| LEV-R-1 · core = the form's single core row; per-list rule | LEV-T-1 (row 2600 ignored) + mutation (c); P-10 in LEV-T-3 |
| LEV-R-2 · new rows → identical, `BUT` no extra legacy item | LEV-T-1 (2510 readiness) + mutation (a) |
| LEV-R-2 · neither source → `[]` | LEV-T-1 (2511) |
| LEV-R-2 · levels independent (both directions) | LEV-T-1 (2510: readiness new / use legacy; core: both legacy) + mutation (e). Reverse direction: 2513 (legacy readiness / new-row use) |
| LEV-R-3 · shape, catalog, version unchanged | LEV-T-1 DoD (definitions diff empty), LEV-T-2 DoD (`versions.ts` diff empty), snapshot test |
| LEV-R-3 · label difference limited to `evidence_sources 0 → Link` | LEV-T-1 end to end: assert `labels` of R1 (only `evidence_sources` added) |
| LEV-R-3 · `BUT` not for non-IPSR (mixed batch), no read without evidence fields | LEV-T-1 (R2 unchanged; 0 statements) + mutation (f) |
| LEV-R-3 · read failure → generic 500, no SQL/ids/values in log | LEV-T-1 failure case |
| LEV-R-4 · doc note + change-log row stating no bump and why | LEV-T-2 |
| LEV-NFR-1 · ≤ 1 extra statement | LEV-T-1 query-shape assertion |
| LEV-NFR-2 · read only, no migration | LEV-T-1 files list; `npm run migration:check:ci` at validation |
| LEV-NFR-3 · parameterized, nothing new logged | LEV-T-1 (uses `PlanQuery`; failure log check) |
