# Execution: Full-metadata export from the Science Program results page

## Document Control

| Field | Value |
|---|---|
| Spec path | `docs/specs/changes/complete-metadata-export/program-full-export/` |
| Approval Mode | gated |
| Branch | `qa-development-2026-ss` |
| Baseline | `8f1b238e6` (spec baseline `cdd77d9e5` + sibling `lead-center` merged as `600bb1d21`) |
| Leader | Claude Code, `opus` (T1) |
| Started | 2026-12-03 |
| Budget | 3 tasks / ~330 LOC / 5 review rounds (design.md *Budget*) |

### Pre-flight

| Check | Result |
|---|---|
| Sibling `lead-center` is done | ✅ archived 2026-12-03, `family.md` row 1 = done |
| `.env` DB reachable (needed by the T-1 manual check) | ✅ the TCP probe to `DB_HOST:3306` succeeded (VPN up) |
| Node 20 | ✅ via `C:\nvm4w\nodejs` |
| Persona drift | `akili doctor --agents`: the implementer and reviewer personas are current; leader and tester are outdated; the Skill Map's `nestjs-expert` is RETIRED, so `nestjs-feature`, `nestjs-data` and `nestjs-testing` replace it (deviation recorded per task) |

## Task Execution History

### PFE-T-1: Server `resultIds` filter — PASS, held at the budget tripwire

- **Date:** 2026-12-03
- **Final status:** PASS on attempt 1. The `[x]` is held until the user answers the budget tripwire.
- **Ran in parallel with:** PFE-T-2. The two tasks share no files.
- **Skills:** `nestjs-feature`, `nestjs-testing`, `api-design-principles` and `tdd`. The first two replace the retired `nestjs-expert`.
- **Effort:** high. The task handles user input that ends up in SQL.

#### Attempt 1 (`akili-implementer`)

- **Files changed** (under `onecgiar-pr-server/src/api/results/`):
  - `dto/basic-report-filters.dto.ts` (+14): `resultIds?: number[]` on the DTO (Swagger docs only, per P-13) and on `BasicReportFiltersNormalized`.
  - **New** `dto/basic-report-result-ids.util.ts` (36 lines): `validateBasicReportResultIds` and `BASIC_REPORT_MAX_RESULT_IDS = 5000`.
  - `results.service.ts` (+3): the normalizer calls the validator.
  - `result.repository.ts` (+7): `r.id IN (?, …)` with bound params, placed after leadCenter and before my-activity.
  - `services/reporting-full-metadata-export.service.ts` (+5): `enqueueExport` validates first, before `randomUUID` and `_jobs.set`.
  - `dto/reporting-metadata-export-job.payload.ts`: verified only. The full `filters` DTO travels in the payload.
  - Specs: `result.spec.ts` (+81), `result.repository.spec.ts` (+58), `reporting-full-metadata-export.service.spec.ts` (+84).
- **Red run (before the fix, on the assertion):**
  - Normalizer: `Expected: [1, 2] Received: undefined`, and the invalid entries gave `Received promise resolved instead of rejected`.
  - 5,000 / 5,001 ids: `Received has value: undefined`.
  - Repository: `Expected substring: "r.id IN (?, ?)"`.
  - Enqueue (7 tests): `Expected constructor: BadRequestException / Received function did not throw`.
  - Baseline grep: `resultIds` appeared 0 times in the DTO, the service and the repository where-builder.
- **Falsifiers (each reverted):**
  - A, interpolating the ids: `not.toMatch /\b7\b/` went red.
  - B, dropping the enqueue check: 7 tests went red.
  - C, `id >= 0`: 4 tests went red.
- **DB check (dev `.env` DB, read-only):**
  - Ids chosen: 12631 and 12521 (active, version 34) and 12666 (inactive, version 36).
  - The SQL was captured through the real `ResultsService.getResultDataForBasicReport`, so it went through the real normalizer. The outer WHERE was `WHERE r.is_active AND r.result_type_id NOT IN (10, 11) AND r.id IN (?, ?, ?)`, with params `["?",12631,12521,12666]` and no literal ids.
  - Result: **2 rows, [12631, 12521]**. With an empty list: 7,039 rows, unrestricted, the same as today.
- **Verification:**
  - tsc: exit 0.
  - eslint (full glob): exit 0.
  - Full server Jest (`--maxWorkers=3`): `1 failed, 422 passed`. The failure is the known pre-existing `qa-catalog.snapshot.spec.ts:430`. 8135 tests passed.
  - Prettier: clean.
- **Evidence re-run (Leader inline):**
  - tsc: exit 0.
  - `result.spec`, `result.repository.spec`, the export service spec and `results.controller.spec`: **344/344**.
  - DB replay of the captured SQL: ids3 → 2 rows [12631, 12521]; empty list → 7,039 rows.
  - Result: **VERIFIED**.
- **Reviewers.** Parallel lens mode was used because the task puts user input into SQL (security override f).
  - **Conformance, reliability and readability: `STATUS: PASS`.**
    - PFE-R-4 and the S-4.1 AND IT MUST clause hold: the id clause is AND-joined after `r.is_active` and the type exclusion.
    - PFE-N-2 holds: binds only, with the param order pinned.
    - S-4.2 holds: every bad input reaches the real normalizer and gets a 400. The "empty = today" clause is accepted on the guard plus the 7,039-row replay, without a pre-change SQL snapshot.
    - The job path re-normalizes when the job runs (`_getBasicRows` → `ResultsService`).
    - The new util file is a **conformant narrowing**: design §5 asks for "the same check", and the file sits inside the task's directory.
  - **Security, risk and resilience: `STATUS: PASS`.**
    - There is no injection path: placeholders match the ids one for one, and the bind order follows the clause order.
    - The filter only narrows the result set; it is never OR-ed.
    - The 5,000 cap is checked before the SQL is built and before any job is registered.
    - `NaN`, `Infinity`, numbers above 2^53, numeric strings, nested values and `null` are all rejected.
    - P-13 holds: both endpoints use a plain `@Body()` with no pipe.
    - The error messages are fixed strings. `/api/bilateral/*` is untouched.
- **ADVISORY (recorded only):**
  - RESILIENCE / RELIABILITY (both reviewers): the RMQ consumer's `isValidationError` list does not cover the new `resultIds` 400 messages. A hand-published bad payload that skipped `enqueueExport` would be nack-requeued in a loop. The fix would be to add the `resultIds ` prefix or match on `BadRequestException`.
  - RISK: duplicate ids are not de-duplicated, and they count toward the 5,000 cap.
  - RELIABILITY: no test combines `resultIds` with `filterCreatedByMe` or `filterSubmittedByMe`, whose params come after the ids.
  - READABILITY: the `whereOf` test helper relies on `lastIndexOf('WHERE')`, which is fragile if a test adds an EXISTS subquery. A `*.util.ts` file inside `dto/` is unusual, but its placement is intentional (see above).
- **Not Done / Assumptions (Implementer, summary):**
  - The new util file is a judgment call, ruled conformant above.
  - Numeric strings and `null` entries are rejected.
  - Duplicate ids are not de-duplicated.
  - The raw DTO is queued and re-normalized when the job runs.
  - None of these is an owed item.
- **spawns:**
  - implementer: 65 calls, 190,678 tokens, ended complete.
  - reviewer (conformance): 8 calls, 73,686 tokens, ended complete.
  - reviewer (security): 8 calls, 73,985 tokens, ended complete.
- **Requirements covered:** PFE-R-4 (S-4.1 incl. AND IT MUST; S-4.2 incl. BUT), PFE-N-2.
- **LOC:** ~65 code and ~223 tests, ~288 in total, against ~70 estimated.

### PFE-T-2: Extract the P25 export column catalog — PASS, held (full client Jest re-run pending, then the budget tripwire)

- **Date:** 2026-12-03
- **Final status:** Reviewer PASS on attempt 1. The `[x]` is held for two reasons: the Leader's full client Jest re-run is still in flight, and the budget tripwire needs the user's answer.
- **Skills:** `angular-developer` and `tdd`.
- **Effort:** medium.

#### Attempt 1 (`akili-implementer`)

- **Files changed** (under `onecgiar-pr-client/src/app/pages/results/pages/results-outlet/pages/results-list/`):
  - **New** `export/p25-export-columns.ts` (266 lines). It holds the 5 constants moved verbatim plus `expandP25Columns` and `defaultP25ExportColumns`.
  - **New** `export/p25-export-columns.spec.ts` (24 lines).
  - **New** `export/p25-export-columns.golden.json` (154 lines of fixture data).
  - `components/results-list-filters/results-list-filters.component.ts` (+10/−253). The constants were removed and the module imported. `expandP25SelectedColumnsForExport` now delegates. `resolveSection7ColumnsForAppliedIndicatorFilters` was replaced by `appliedIndicatorResultTypeIds`.
  - `.../results-list-filters.component.spec.ts` (+34): a golden drawer test that compares what `POST_reportingFullMetadataExportJob` receives with the fixtures.
- **Golden fixture:** captured at the unedited HEAD (`8f1b238e6`), before any edit to the constants. No type filter gives 91 columns, from `result_code` to `s7_pc_status_policy_change`. Type `[6]` gives 57, ending at `s7_kp_wos_peer_reviewed`.
- **Red run:** against a stub returning `[]`, `Expected -93 / Received +1` on `expect(defaultP25ExportColumns()).toEqual(golden.noTypeFilter)`. The same shape appeared for `[6]` and `[]`.
- **Falsifiers (each reverted):** removing `lead_center` turned both specs red (`- "lead_center"`). Swapping `s7_cd_capdev_term` and `s7_cd_delivery_method` also turned them red.
- **Verification:**
  - The two specs: 110/110.
  - `--findRelatedTests` on the 2 changed sources: 26 suites, 1022 tests.
  - `grep -c "const P25_" component.ts` → 0.
  - `ng lint`: all files pass.
  - `ng build`: exit 0.
  - **The full client Jest run hung twice** (killed after 35–60 minutes, with idle workers, while the PFE-T-1 server Jest ran in parallel). The result was inconclusive, so it was not reported as a pass.
- **Evidence re-run (Leader inline):**
  - The two specs: 110/110.
  - `const P25_` count: 0.
  - Result: **VERIFIED** for the targeted checks.
  - **Full client Jest (Leader, with no competing run, `--maxWorkers=3`): `Test Suites: 716 passed, 716 total; Tests: 15761 passed, 15761 total; Snapshots: 12 passed`, in 280 s, exit 0.** The earlier hangs were caused by the server and client suites running at the same time, not by the change. The owed item is closed.
- **Reviewer (`akili-reviewer`, lens checklist): `STATUS: PASS`.**
  - The constants match byte for byte, comparing the removed block with the added block.
  - `expandP25Columns` keeps the old semantics: no ids gives every `s7` column, an unknown type is skipped, the dedup is kept, and with no flag the selection is returned unchanged.
  - `defaultP25ExportColumns` is equivalent to the drawer's `Set(Set(...))`.
  - The fixture was checked by hand: 10 + 22 + 59 = 91, and 32 + 25 = 57.
  - The module is pure, and there is no `CLAUDE.md` under `results-list/`.
- **ADVISORY:**
  - READABILITY: design §6.1 says "one function", but the module also exports `expandP25Columns`, which the task's delegation needs. Update the design text at archive.
  - RELIABILITY: the exported arrays and records can be mutated. `readonly` / `as const` typing is a candidate for a later task.
  - READABILITY: the drawer spec's `sentColumns` helper depends on an earlier mock. Add a comment.
- **Not Done / Assumptions (Implementer):**
  - The full client Jest run was inconclusive. The Leader is re-running it.
  - The fixture is stored as JSON read through `fs`.
  - `expandP25Columns` keeps the old no-flag behaviour.
  - Line endings: LF→CRLF warnings.
- **Runtime note:** after its report, the worker repeated the same hand-back twice while it waited on its own background work. The Leader stopped it with TaskStop. Its work was complete, and the stop is not a runtime event against the attempt.
- **spawns:**
  - implementer: 53 calls, 149,598 tokens, ended partial (the full Jest run was inconclusive).
  - reviewer: 6 calls, 77,245 tokens, ended complete.
- **Requirements covered:** PFE-R-2 (the full column set).
- **LOC:** ~23 net code (moved lines are not counted) and ~58 tests, plus a 154-line JSON fixture, against ~80 estimated.

## Budget tripwire — escalated to the user (2026-12-03)

> No mandate widens pre-approval: an owner brief that says "never stop" or "treat every gate as approved" pre-approves routine gates only. The exceptions in `/akili-propose` Step 1 *Approval Mode* (HALT, Pivot, budget tripwire, `FATAL_FAIL`, `PRODUCT_BUG`, destructive actions) still stop, and the stop message quotes this sentence.

| Measure | Budget | Actual so far | Note |
|---|---|---|---|
| Tasks | 3 | 2 with PASS (T-1, T-2); T-3 not started | — |
| LOC | ~330 (T-1 ~70, T-2 ~80, T-3 ~180) | ~523 (T-1 ~288, T-2 ~81 plus a 154-line fixture) | T-3 estimated at ~180, likely more |
| Review rounds | 5 | 3 (T-1: 2 parallel lenses; T-2: 1) | — |

- **Cause:** tests and fixtures again.
  - T-1 has ~223 test lines against a ~70 task estimate. They cover 9 invalid-input cases, 3 enqueue paths and the param-order pins.
  - T-2's golden fixture is 154 lines of JSON.
  - Production code is near the estimate: T-1 about 65 and T-2 about 23 net.
- This repeats the overrun of the sibling `lead-center` spec (kaizen P4, pending on `staging`).

**User decision (2026-12-03):** "acepta el exceso y continúa con PFE-T-3". The overrun is accepted, and PFE-T-1 and PFE-T-2 close as `[x]`. The run continues to PFE-T-3, with the overrun carried forward and reported again at T-3's finalize.

### PFE-T-3, verification step 1: P-8b settled before spawning (2026-12-03)

- **Code default:** `reporting-full-metadata-export.service.ts:48-58` (`p25PhaseYears()`) uses 2025–2030 when `RESULT_FULL_METADATA_P25_PHASE_YEARS` is unset.
- **Where the key is set:** only the local `onecgiar-pr-server/.env` has it, with the same value as the default (compared without printing it). It is absent from `serverless.yaml` and from Jenkins/CI config.
- **Owner answer (Santiago, 2026-12-03):** "No, 2025–2030 everywhere". No deployed environment overrides it.
- **Consequence:** the client guard uses P25 = phase years 2025–2030, mirroring the server default (PFE-DD-3).

### PFE-T-3: SP Export menu and Full metadata (Excel) — in progress

- **Date:** 2026-12-03
- **Skills:** `angular-developer`, `spartan`, `tailwind-design-system` and `impeccable-bridge`.
- **Effort:** high on attempt 1, raised to xhigh for attempt 2.

#### Attempt 1 (`akili-implementer`) — Reviewer FAIL (red-run evidence only)

- **Files changed** (under `onecgiar-pr-client/src/app/pages/result-framework-reporting/pages/programme-results/`):
  - `programme-results.component.ts` (+174/−3)
  - `.html` (+65/−11)
  - `.spec.ts` (+324/−1, with 15 new tests and the `:422` label assertion updated)
  - `CLAUDE.md` (+12/−3, with the `Verified:` line re-stamped 2026-12-03)
- **Implementer verification:**
  - Component spec: 152/152.
  - Full client Jest: 716 suites, 15776 tests, all green.
  - `ng build`: exit 0.
  - `ng lint`: clean.
  - Falsifiers: A (ids taken from `rows()`) turned case 2 red with `[101..105]` against `[101,102,103]`, plus the "No results" test. B (busy check dropped, deferred Subject) gave `Expected 1 / Received 2`. C (P25 first year set to 2024) turned the legacy test and the mixed guard red.
  - Red run: `:422` went red on its own assertion. All 15 new tests went red only at the `byTestId` helper (`expect(el).not.toBeNull()`).
- **Evidence re-run (Leader inline):**
  - Component spec: 152/152.
  - `ng lint` on the folder: all pass.
  - `grep -c "Full metadata" .html` → 2.
  - Result: **VERIFIED**.
- **Reviewer: `STATUS: FAIL`.** Its report is reproduced verbatim below.

> STATUS: FAIL
> SUMMARY: The PFE-T-3 implementation conforms to PFE-R-1..3, PFE-N-3, design §6.2/§6.3 and P-7. The menu markup, roles, item classes and keyboard handler match `bilateral-results-list.component.html:306-362` and `.ts:1457-1503` line for line. The page-specific changes are justified: the trigger stays this page's brand button (rule 1), lucide icons replace material-icons (rule 21), the spinner gets `motion-reduce:animate-none` (rule 6), the trigger gets a primary-300 focus ring (rule 4), and there is no `canManageW3` gate (design §7 / P-3). No hex values and no rem type utilities. The toast key matches the page's existing `Copy link` (`:1663`). P-8b is recorded in `execution.md:170-175`. The only gate failure is the red-run evidence (decision 1). No code change is needed, only falsifier runs and quotes.
>
> Decisions requested:
> 1. **Red run: not satisfied.** `tasks.md:103` requires "Cases 2–7 must be observed red on their assertion". A red at `byTestId`'s `expect(el).not.toBeNull()` means the control does not exist yet. That is a setup failure, not the behavior under test, and it would be identical for a test that asserts nothing. Behavioral reds exist for case 2 (falsifier A), case 4 (B), case 3 mixed + empty (C, and A's "No results" red), and case 6's all-2024 half (C). Still owed are listed under issue 1.
> 2. **Loading → disabled with no reason: conformant.** `requirements.md:119` says verbatim "Rows still loading | (disabled, no reason, same as the CSV)", and design §6.3 says the same. `fullExportDisabledReason` returns `null` while loading and `fullExportDisabled` includes `data.loading()`. Pinned by the spec test at diff `:347-356`. The behavioral red is still owed (issue 1).
> 3. **P-7 side-by-side: conformant.** The deviations are the ones listed above and each one is required by a client hard rule. The `execution.md` side-by-side record named in the Definition of done is the Leader's to write.
>
> ISSUES:
> 1. **Discovered Issue:** The following cases have no behavioral red, only the helper-null red:
>    - **Case 3, loading sub-clause.**
>    - **Case 5.** Neither the error toast with busy cleared nor the partial line.
>    - **Case 6, all-P25 half.** `selectedColumns` equals `defaultP25ExportColumns([7,1,3])`. Falsifier C only reddened the all-2024 half.
>    - **Case 7.** Neither `aria-expanded` nor Escape returning focus to the trigger.
>    - **Violated Rule:** `docs/specs/changes/complete-metadata-export/program-full-export/tasks.md:103` (Red run) and `:106` (DoD: "observed reds quoted"). Also `.agents/reviewer.md` §2, Red Run: "failed on the behavioral assertion (not on setup…)".
>    - **Remediation Suggestion:** Run each mutation below, record the failing assertion, revert it, and quote all of them in `execution.md`:
>      - (a) Remove `this.data.loading() ||` from `fullExportDisabled`. Expect a red on `expect(full.disabled).toBe(true)` in the loading test.
>      - (b) Remove `this.fullExportBusy.set(false)` from the `error` branch. Expect a red on `aria-busy` `'false'` / `disabled` false in the S-2.4 test.
>      - (c) Drop the `partial` suffix. Expect a red on `toContain('Only the 5 loaded results were exported')`.
>      - (d) Never set `body['selectedColumns']`. Expect a red on `toEqual(defaultP25ExportColumns([7, 1, 3]))`.
>      - (e) Drop the `[attr.aria-expanded]` binding. Expect a red in the S-1.2 role test.
>      - (f) Change `onEscape` to `closeExportMenu(false)`. Expect a red on `document.activeElement` `toBe(trigger())`. Without the focus return, focus falls to `body` because the item is unmounted.
>
> ADVISORY:
> - RELIABILITY: Nest validation errors put an array in `err.error.message`, which falls back to the generic text and hides the server's 400 reason (for example, more than 5,000 ids). Join the array when `Array.isArray(msg)`.
> - READABILITY: The partial toast says "Only the N loaded results were exported", but N is the filtered count. With filters active, "loaded" overstates it. Consider "the N results shown (of T reported)".
> - RESILIENCE: There is no client-side 5,000 pre-check, unlike the bilateral `mdsDisabledReason`. A disabled reason before the request beats an error toast after it. Not required by §6.3.
> - RISK: A row with no `phaseYear` counts as not P25, so P25 rows plus one null-year row show the mixed reason. Design §6.3 says "both sides of 2025". This is consistent with the server rule, but the copy may confuse users. Record it for validate.
> - READABILITY: The S-2.3 busy state is visible on the trigger (spinner plus `aria-busy`), not on the item, because the menu closes on pick. This matches P-7. Confirm it at the manual keyboard pass.

- **spawns:** implementer: 84 calls, 261,187 tokens, ended complete. reviewer: 12 calls, 105,371 tokens, ended fail.
- **Leader adjudication:** the FAIL is in scope, because it concerns the task's own Red run field. It consumes attempt 1, and attempt 2 runs at xhigh. The Leader will record the P-7 side-by-side table, which the Implementer reported, at finalize.

#### Attempt 2 (`akili-implementer`, effort xhigh) — Reviewer PASS

- **Files changed:** none. The `.ts`, `.html` and `.spec.ts` files are byte-identical to attempt 1 (sha256 prefixes `e53a3c14`, `25bfb1c7`, `adf052de`), and the folder diff is still 4 files, +575/−18.
- **Mutation reds.** Each mutation was applied to the real code with only its test run (`Tests: 1 failed, 151 skipped, 152 total`), then restored from backup; `diff` showed the files identical each time.
  - **(a) Case 3, loading.** Removing `this.data.loading() ||` from `fullExportDisabled` → `Expected: true / Received: false` at `expect(full.disabled).toBe(true)`.
  - **(b) Case 5, error.** Removing `fullExportBusy.set(false)` from `error:` → the toast assertions passed, then `Expected: "false" / Received: "true"` at `expect(trigger().getAttribute('aria-busy')).toBe('false')`.
  - **(c) Case 5, partial.** Dropping `${partial}` → `Expected substring: "Only the 5 loaded results were exported" / Received string: "You will receive an email with a download link when the file is ready. Reference: job-1."`.
  - **(d) Case 6, all-P25.** Never setting `selectedColumns` → `Expected: ["result_code", …] / Received: undefined` at `toEqual(defaultP25ExportColumns([7, 1, 3]))`.
  - **(e) Case 7, `aria-expanded`.**
    - Deleting the binding → `Expected: "false" / Received: null`.
    - Extra mutation (e2): a constant `false` binding → `Expected: "true" / Received: "false"`.
  - **(f) Case 7, Escape focus.** Changing `onEscape` to `closeExportMenu(false)` → the earlier assertions passed, then `expect(document.activeElement).toBe(trigger())` failed with `<body>` received.
- **Coverage:** with attempt 1's falsifiers A, B and C, every case from 2 to 7 has a behavioural red.
- **Implementer verification:**
  - Component spec: 152/152.
  - `ng lint`: clean.
  - Full client Jest: not re-run, because no file changed. Attempt 1's 716 suites / 15776 tests still stand.
- **Evidence re-run (Leader inline):**
  - Hashes identical.
  - `git diff --stat` unchanged.
  - Component spec: 152/152.
  - All 7 mutation logs show `Tests: 1 failed`.
  - Result: **VERIFIED**.
- **Reviewer: `STATUS: PASS`.**
  - The `run.sh` / `mut.js` harness makes exact single-occurrence replacements and restores the files on EXIT.
  - Every red is on the behavioural assertion, not on setup, a timeout or an intercept.
  - The attempt-1 conformance ruling stands.
  - Caveat: (d) proves the column set is sent with the right type ids. The PFE-T-2 golden test pins which columns the catalog contains.
- **ADVISORY:** unchanged from attempt 1, which is recorded above.
- **spawns:**
  - implementer: 26 calls, 151,525 tokens, ended complete.
  - reviewer: 9 calls, 38,734 tokens, ended complete.

#### P-7 side-by-side (Definition of done, Design route evidence)

| Aspect | Bilateral `bilateral-results-list.component.html:306-362` | Programme results (PFE-T-3) |
|---|---|---|
| Wrapper | `div.rc-cols-wrap` (relative, flex-none) | `div.relative.flex-none`, the same shape as this page's Columns wrapper |
| Trigger | `button.rc-btn.rc-btn--primary`, `aria-haspopup="menu"`, `[attr.aria-expanded]`, `[attr.aria-busy]`, `toggleExportMenu($event)`, `keydown.arrowdown` opens | The same attributes and handlers, `aria-busy` bound to `fullExportBusy()`. It uses this toolbar's existing brand-button classes, so it stays the one brand button (UI rule 1), and it has a primary-300 focus ring (rule 4) |
| Icons | Material Icons | lucide `ng-icon` (download, loader-circle with `motion-reduce:animate-none`, chevron-down) per rules 21 and 6 |
| Panel | `div role="menu" aria-label="Export" class="pr-row-menu absolute right-0 top-[38px] z-40 !w-[260px]"`, with stopPropagation on click and `onExportMenuKeydown` on keydown | Identical |
| CSV item | `button role="menuitem"` with a 36px item class string and an inset primary-300 focus-visible ring | Identical class string. Disabled when there are no filtered rows; the page's old tooltip is kept as `title` |
| Excel item | `div role="none"` with the reason as `title`, wrapping a `button role="menuitem"`, with `aria-busy`, a spinner and an inline reason `span` | The same structure, labelled "Full metadata (Excel)", disabled while the guard or busy state holds |
| Role gate | `@if (canManageW3())`, because MDS is for W3 managers only | None. The job has no role guard (design §7, P-3) |
| Tokens | `--pr-text`, `--pr-color-primary-50`, `--pr-color-primary-300`, `--pr-text-secondary` | The same. No new colour and no hex |

The Reviewer ruled every deviation conformant: each one follows a client hard rule or a design decision.

### PFE-T-3 — final status: PASS (attempt 2)

- **Requirements covered:**
  - PFE-R-1 (S-1.1 incl. BUT; S-1.2 incl. AND IT MUST)
  - PFE-R-2 (S-2.1 incl. BUT; S-2.2; S-2.3 incl. AND IT MUST; S-2.4)
  - PFE-R-3 (S-3.1 incl. BUT; S-3.2)
  - PFE-N-3
- **Decisions made:**
  - The page keeps its own brand-button classes on the trigger, not bilateral's `rc-btn--primary` SCSS.
  - The Excel item has no `canManageW3` gate.
  - Rows that all lack an id read as "No results to export", so the page never sends an empty `resultIds`, which would mean an unrestricted export.
  - There is no client-side 5,000 cap; the server's 400 becomes the error toast.
- **Issues encountered:** attempt 1's red run was setup-only, which the Reviewer failed; attempt 2 closed it with mutation reds.
- **Carried to `/akili-validate` (manual, verification step 10):**
  - One real export from an SP page on dev: compare the Excel row count with the page's count and check the Lead Center column.
  - A keyboard pass of the menu.
  - A visual check at 1280 px and 1024 px.

## Summary — all tasks complete (2026-12-03)

| Task | Result | Attempts | Review |
|---|---|---|---|
| PFE-T-1 Server `resultIds` filter | PASS | 1 | 2 parallel lenses (conformance, security), both PASS |
| PFE-T-2 P25 column catalog extraction | PASS | 1 | PASS. The full client Jest was re-run by the Leader: 716 suites / 15761 tests |
| PFE-T-3 SP Export menu + Full metadata | PASS | 2 (1 FAIL on red-run evidence) | FAIL, then PASS |

- **Totals:**
  - LOC: about 1,100, against ~330 in the budget. The breakdown:
    - T-1: ~65 code, ~223 tests.
    - T-2: ~23 net code, ~58 tests and a 154-line fixture.
    - T-3: ~251 code and docs, ~324 tests.
  - The user accepted the overrun after T-1/T-2. T-3 also exceeded its own ~180 estimate (~575), again mostly tests.
  - Review rounds: 5 Reviewer verdicts (T-1 ×2 lenses, T-2 ×1, T-3 ×2), against a budget of 5.
- **Bilateral:** `/api/bilateral/*` is unchanged. The PR text must say so (PFE-N-1).
- **Not committed:** AGENTS.md says to commit only on request.
- **Open advisories for validate or the backlog:**
  - The RMQ consumer's `isValidationError` list does not cover the `resultIds` messages.
  - Nest's array-shaped `err.error.message` falls back to the generic toast.
  - The partial-toast wording says "loaded" where "shown" is meant.
  - No client-side 5,000 pre-check.
  - A row with no `phaseYear` reads as mixed.
  - The exported catalog constants can be mutated.
  - Design §6.1 says "one function", but the module also exports `expandP25Columns`.

## Validation 2026-12-03: FAIL (F-1), then PFE-T-4 added

`/akili-validate` found **F-1**: the P25 path selects `result_phase_2025_excel` by `result_code`. On the dev DB, 138 codes have both a Reporting 2025 and a Reporting 2026 row (347 → 11009 / 11811), so the Excel can hold the other phase's version of a requested result. This breaks PFE-S-2.1 AND and BUT. The user chose "Add PFE-T-4 and fix it" (2026-12-03). The task was added to `tasks.md`. See `validation-report.md` §6 and §11.

### PFE-T-4: P25 export keeps only the requested result versions — in progress

- **Skills:** `nestjs-testing`, `tdd`.
- **Effort:** high on attempt 1, raised to xhigh for attempt 2.

#### Attempt 1 (`akili-implementer`) — Reviewer FAIL

- **Files changed:**
  - `reporting-full-metadata-export.service.ts` (+4): `if (!leadCenterByResultsId.has(Number(row['results_id']))) continue;` inside the `p25Rows` loop.
  - `.spec.ts` (+32/−2), three changes:
    - A new case for PFE-R-2 S-2.1.
    - The sibling REL-T-2 case 2 now asserts that the row is absent, not written with `''`.
    - `results_id: 20` added to the fixture rows of the existing P25 test.
- **Red run:** `Expected: 2 / Received: 3` at `expect((sheet as unknown[][]).length).toBe(2)`.
- **Falsifier:** removing the filter turned the new case and the sibling case red.
- **Dev DB:** for code 347 with basic rows `[11811]`, the result was `without filter: 2 | with filter: 1 | kept ids: [ 11811 ]`.
- **Verification:**
  - tsc: exit 0.
  - Export spec: 27/27.
  - Full server Jest: 1 failed (the known `qa-catalog.snapshot`), 8136 passed.
  - eslint: clean.
- **Evidence re-run (Leader inline):** tsc exit 0, spec 27/27, and the DB script reproduced 2 → 1. Result: **VERIFIED**.
- **Reviewer: `STATUS: FAIL`.** Its report is reproduced verbatim below.

> STATUS: FAIL
> SUMMARY: The filter does what PFE-S-2.1 AND/BUT asks. Only versions held by the basic rows are written, matched by `results_id`. The new test meets the disqualifier because both view rows share `result_code` 9001 (`p25ViewRow`/`basicRow`, spec.ts:502-527). The red run failed on the behavioural length assertion (2 expected, 3 received), and the falsifier traces through the fixture. The validate-time edits to `design.md` (§1A "13 verified", the owner-confirmed P-8b row, the §6.1 names) only correct evidence and wording. They do not change what any requirement means.
>
> One issue blocks the PASS. The diff makes a fixed error reachable that the RMQ consumer treats as a technical error and requeues, so a single export can block the whole queue.
>
> Answers to your three questions:
> 1. **Conformance.** S-2.1 AND/BUT: met. Sibling REL-S-2.1 BUT ("must NOT take the value from another result or another version"): still proven, and more strongly, because the other version is never written. The archived REL-DD-2 text "Unmatched → `''`" no longer describes the code. That is a design-text drift, not a requirement break (see ADVISORY).
> 2. **Fix (a), adding `results_id: 20` to both fixture rows: a legitimate fixture correction, not test weakening.** Real basic rows always carry `r.id AS results_id` (lead-center design P-6, `result.repository.ts:1038`), and view rows carry a unique `results_id` (P-6: 2724 rows, 2724 distinct). The assertions are unchanged, and the file is in the task's `Files`.
> 3. **Results Center risk.** P-6 shows the view's `results_id` is unique per version. The dev-DB check kept 11811, a real `r.id`, which shows the two keys are the same value. So a correct row is not dropped because its key differs. The real risk is a P25 basic row with no matching version in the view (Issue 1).
>
> ISSUES:
> 1. **Discovered Issue:** If every view row is filtered out, the job now throws `'Could not build export: no full metadata rows were produced.'` (`_ensureRowsWereBuilt`, service.ts:663-667). That message is not in the consumer's `isValidationError` list (`reporting-metadata-export.consumer.ts:54-58`), so the message is NACKed with `requeue=true` (`:69`). The failure is fixed by the filters, so every retry fails the same way. With `prefetchCount: 1` this is a poison message that blocks the export queue for every user.
>    Before this diff, this path could not be reached when the view returned rows, because every view row was written. It is reachable now whenever the view returns rows for a code but none for the requested version. One concrete case: P25 years are 2025–2030 in every environment (P-8b, owner-confirmed), but the view only holds Reporting 2025 and 2026 (P-6). When a 2027 phase opens, a carried-over result's 2027 version has a code in the view but no matching `results_id`. The same situation used to be ACKed: an empty view result hit the validation message at :602-606.
>    - **Violated Rule:** `onecgiar-pr-server/src/api/results/CLAUDE.md` §6: validation errors are "ACK and drop — retrying won't fix a bad filter selection", and "When adding new error categories: extend the `isValidationError` list … don't swallow technical errors into the validation bucket". The reverse applies here: a filter-caused error must not land in the requeue bucket.
>    - **Remediation Suggestion:** Filter `p25Rows` by `results_id` **before** the existing `if (!p25Rows.length)` check (service.ts:602). Then "no requested version in the view" raises the already-ACKed message `'No rows were returned from the P25 Excel view for the selected filters.'`. Add one Jest case: basic rows hold id 3, view rows hold ids 1 and 2 with the same code, and the job fails with that message. Do not touch the consumer.
>
> ADVISORY:
> - RISK: Basic P25 rows whose version is missing from the view are now silently left out (the old behaviour wrote the wrong version instead). Consider a `warn` log with the count of requested `results_id`s that have no view row, so the W-1 manual check (file rows vs page count) can explain any gap.
> - RELIABILITY: `RESULT_P25_EXCEL_VIEW` can point to a different view. If that view has no `results_id` column, every row is dropped. After the fix above this ends in an ACKed failure rather than wrong data, which is acceptable, but note the dependency in the design gaps.
> - READABILITY: The map `leadCenterByResultsId` now also acts as the set of requested versions. A separate `requestedIds` set, or a rename, would make the dual role visible.
> - PROCESS: The archived lead-center design text REL-DD-2 ("Unmatched → `''`") is now stale. Per the shared-file write discipline, record it as a pending item in `execution.md` and the kaizen entry instead of editing the archive on this branch.
> - READABILITY: The new case and the updated sibling S-2.1 BUT case use nearly the same fixture (one basic id, two view ids, same code). Both are worth keeping because they prove different clauses, but a short comment saying so would stop a later cleanup from merging them.

- **spawns:**
  - implementer: 25 calls, 121,860 tokens, ended complete.
  - reviewer: 14 calls, 82,691 tokens, ended fail.
- **Leader adjudication:** the FAIL is in scope, because the violated rule is a module guide that binds this task. It consumes attempt 1, and attempt 2 runs at xhigh. The archived REL-DD-2 drift is recorded as a pending item for the archive's kaizen entry and is not edited on this branch.

#### Attempt 2 (`akili-implementer`, effort xhigh) — Reviewer PASS

- **Files changed:** `reporting-full-metadata-export.service.ts` and its `.spec.ts`. The cumulative diff is about +20/−8 in the service and about +55/−2 in the spec.
  - The view rows are now named `viewRows`.
  - `leadCenterByResultsId` is now built right after the view fetch.
  - `p25Rows = viewRows.filter(row => leadCenterByResultsId.has(Number(row['results_id'])))` now runs **before** `if (!p25Rows.length)`.
  - The in-loop `continue` was removed.
  - The log line reports both the view count and the matched count.
  - A new case: basic rows hold `results_id` 3, the view holds ids 1 and 2 with the same code, and the job fails with exactly `'No rows were returned from the P25 Excel view for the selected filters.'`.
- **Red (new case, attempt-1 placement):** `Expected: "No rows were returned from the P25 Excel view for the selected filters." / Received: "Could not build export: no full metadata rows were produced."`
- **Consumer bucket (read only):** `reporting-metadata-export.consumer.ts:58` reads `message.includes('No rows were returned from the P25 Excel view');`, which is the ACK bucket (lines 54-64). The consumer is untouched.
- **Falsifier:** restoring the attempt-1 placement gave the same red. The file was reverted, and its sha256 matches.
- **Verification:**
  - Export spec: 28/28.
  - tsc: exit 0.
  - eslint: clean.
  - Full server Jest: 1 failed (the known `qa-catalog.snapshot`), 8137 passed.
- **Evidence re-run (Leader inline):** tsc exit 0; spec 28/28; consumer line 58 confirmed. Result: **VERIFIED**.
- **Reviewer: `STATUS: PASS`.** Issue 1 is resolved.
  - No filter-caused condition can reach the requeue bucket now. On the P25 path, a non-empty `p25Rows` always fills `byType`. On the legacy path, empty basic rows are rejected earlier with the ACKed "No results match". The mixed-phase and too-many-rows cases are ACKed too.
  - `_ensureRowsWereBuilt` is now an unreachable defensive guard, and it correctly stays in the requeue bucket.
  - Attempt 1's conformant parts are intact.
- **spawns:**
  - implementer: 22 calls, 112,502 tokens, ended complete.
  - reviewer: 4 calls, 58,755 tokens, ended complete.

### PFE-T-4 — final status: PASS (attempt 2)

- **Requirements covered:** PFE-R-2, S-2.1 AND ("exactly those results") and S-2.1 BUT ("must NOT include program results hidden by any filter"). It also fixes the sibling's design G-2 over-inclusion in the Results Center P25 export.
- **Decisions made:**
  - The sibling REL-T-2 case 2 now asserts that the unmatched row is absent; the Reviewer ruled this conformant to REL-S-2.1 BUT.
  - The existing P25 test's fixture gained `results_id: 20`, because real rows always carry it (lead-center P-6). The Reviewer ruled this a legitimate correction.
  - The filter runs before the empty check, so failures stay in the ACK bucket and never requeue (`results/CLAUDE.md` §6).
- **Pending item for the kaizen and archive pass, not edited on this branch:** the archived `lead-center` design REL-DD-2 still says "Unmatched → `''`", but unmatched view rows are now dropped. Record a `guide-sync`-style correction to apply on `staging`.
- **Advisory (attempt-1 Reviewer, recorded only):**
  - A `warn` log for requested ids with no view row.
  - The dependency on a `results_id` column if `RESULT_P25_EXCEL_VIEW` points elsewhere.
  - `leadCenterByResultsId` now plays two roles.
  - Add a comment explaining why two near-identical cases are kept.
- **Running totals:** 4 tasks closed. LOC is about 1,170 against the budget of about 330 (overrun accepted). Review rounds: 8 Reviewer verdicts against 5 in the budget (T-1 ×2, T-2 ×1, T-3 ×2, T-4 ×2, plus validate's F-1 finding). PFE-T-4 was added at validate with the user's approval.
