# Execution — Portfolio overview: breakdown of the selected W3/Bilateral results (PSB)

## 1. Document Control

| Field | Value |
|---|---|
| Spec path | `changes/portfolio-selection-breakdown` |
| Ticket | INC-169538 |
| Approval Mode | gated |
| Branch | `qa-development-2026-ss` (base `0a7eeeb69`) |
| Leader | Claude Code session, model `claude-opus-5-5` (T1) |
| Implementer / Reviewer | `.claude/agents/akili-implementer.md` (T2) / `.claude/agents/akili-reviewer.md` (T3), wrapper-bound models |
| Started | 2026-11-30 |
| Budget (design §12A) | 7 tasks · ~1,250 LOC · 9 review rounds |

**Pre-run notes (2026-11-30):**
- `akili doctor --agents`: `leader.md` `primary-instructions` OUTDATED (matched 2.36.0); `tester.md` `context-alignment` CUSTOM-EDITED; implementer and reviewer CURRENT. Not fixed in-run: `.agents/` is a shared file and this is a spec branch (shared-file write discipline). Pending item for the apply-capable branch (`staging`): `akili doctor --agents --fix`.
- `docs/specs/kaizen-log.md` absent: no Active Lessons to carry.
- In-flight conflict re-check (tasks.md §2): no other spec under `docs/specs/changes/` targets `portfolio-overview/`.
- Parallelism: T-1 and T-4 are file-disjoint but both run `npx ng build` (shared `dist/`) and the whole-client Jest suite (which would load the other's half-edited files). Serialized per `leader.md` → *Disjoint source files are necessary but not sufficient*.

## 2. Task Execution History

### PSB-T-1 — Origin becomes the seventh filter dimension (pure module, service, copy)

| Field | Value |
|---|---|
| Final status | **PASS** |
| Date | 2026-11-30 |
| Attempts | 1 |
| Requirements covered | PSB-R-1 (S-1.1, S-1.2 incl. BUT, S-1.3, S-1.4), PSB-R-3 (option and chip label), PSB-R-5 (`notAffectedBy` hints; parity), PSB-R-2 S-2.5 (service rule) |
| Skills / effort | `angular-developer`, `tdd` (as tasks.md) · effort `high` (above the T2 `medium` default: exported shared types read by 12+ files) |

**Attempt 1**
- **Files changed** (all under `onecgiar-pr-client/src/app/`; +321 / −25): `PO/services/portfolio-filters.ts`, `PO/services/portfolio-filters.spec.ts`, `PO/services/portfolio-overview.service.ts`, `PO/services/portfolio-overview.service.spec.ts`, `internationalization/portfolio-overview.copy.ts`, `PO/portfolio-overview.component.spec.ts` (URL-mirror expectation gains `origin: null`), `internationalization/portfolio-centers-block.copy.ts` (`dimensions.origin`; build-forced, named in design §6.2 Copy / P-7), `PO/components/filter-bar/filter-bar.component.spec.ts` (fixture; listed Consumer). `contribution-requests-block.component.spec.ts` needed no edit (spreads `EMPTY_SELECTION`).
- **Red run** (`npx jest src/app/pages/result-framework-reporting/pages/portfolio-overview/services --silent`, stubs for `originOf`, `statusSlotLabel`, `toggleFromW3Block`): 17 failed, 105 passed. Assertion reds quoted by the Implementer:
  - originOf: `Expected: "replicated"  Received: "new"`
  - options: `Expected: [{"label": "New", "value": "new"}, {"label": "Replicated", "value": "replicated"}]  Received: undefined`
  - S-1.4: `Expected: false  Received: true`
  - R-3: `Expected: "Submitted / Pending review"  Received: "Submitted"`
  - service S-1.1: `Expected: 2  Received: 5`
  - FILTER_DIMENSIONS bar-order test.
  - Two tests (S-1.2 codec, Nicoleta-path service) went red on a TypeError (`clean.origin is not iterable` / `service.selection.origin is not iterable`), **not** on an assertion; their behavioural red is mutation (b) below. S-1.3 was green at baseline (no filter = no narrowing); its evidence is mutation (e).
- **Falsifier** (post-change code, each mutation reverted and verified with `cmp`):
  - (a) `originOf` → `=== 1` only: pure S-1.1 `toEqual` red with `Received +2` rows; service `Expected: 2  Received: 4` at `expect(deck.w1w2New + deck.bilateralNew).toBe(2)`; existing POVKB `is_replicated` encodings test `Expected: 3 Received: 1`. (Fixture has 5 rows, so the counts differ from the brief's "3 instead of 1".)
  - (b) `sanitize` origin branch → `new Set(selection.origin)`: `Expected: 0  Received: 1` at `sanitize(parseQueryParams({ origin: 'foo' }), options).origin.size`; service reconcile test red too.
  - (c) `toggleFromW3Block` → two writes: `Expected number of calls: 1  Received number of calls: 2` (and `2` vs `3` in the Nicoleta-path test).
  - (d) always set Funding: off-press test red, `- "w1w2"` missing.
  - (e) origin values ANDed: `Expected 1,2,3,4,5  Received Array []` (pure and service S-1.3).
- **Disqualifier:** P-10 holds — deck and filter share `originOf`; Origin=New filtered total equals the deck's New figure. Six-key literals: none outside the P-6 files.
- **Parity (R-5):** the existing service suites (POVKB, status segments, global filters) pass **unchanged** — that is the primary parity evidence on the existing fixture. A new 5-row fixture test (`1`, `'1'`, `true`, `0`, `null`) additionally asserts the deck splits, W3 status splits, six status segments and `filteredRows() === openRows()` with no filter. `PORTFOLIO_STATUS_SLOTS`: `portfolio-status-slot.ts` diff empty (0 lines), labels pinned by a test.
- **Implementer verification:** lint clean; `ng build` exit 0; whole client before the filter-bar fixture fix: 5 suites failed (filter-bar 15 — caused and fixed; 3 unrelated suites; a timing test that passes alone).
- **Evidence re-run (Leader inline, non-author): VERIFIED.** First attempt killed by the host (low system memory; no output); user approved a split re-run. `npx jest src/app/pages/result-framework-reporting/pages/portfolio-overview --no-coverage --maxWorkers=2` → 23 suites / 691 tests passed. `npx ng lint --quiet` → `All files pass linting.` `npx ng build` → exit 0 (existing budget / CommonJS warnings). Whole client `npx jest --silent --reporters=summary --no-coverage --maxWorkers=2` → `Test Suites: 3 failed, 707 passed, 710 total; Tests: 5 failed, 15556 passed, 15561 total`. The three failing suites (`shared/interceptors/general-interceptor.service.spec.ts`, `.../impact-level-info/impact-level-info.component.spec.ts`, `pages/quality-assurance/quality-assurance.component.spec.ts`) are outside `jest --listTests --findRelatedTests <changed non-spec files>` → pre-existing, not caused by this task.
- **Reviewer verdict:** `STATUS: PASS` — "The PSB-T-1 diff does what the task, §5 and DD-1/DD-2/DD-3 ask for. All five falsifiers are real Jest tests, and each one goes red on its assertion under the mutation it names." Both out-of-list edits judged in scope.
- **runtime events:** Leader evidence re-run killed by host memory pressure ×1 → re-run split into parts on user approval (not an attempt; not a review round).
- **spawns:** implementer 67 calls, 234,974 tokens, ended partial (Not Done / Assumptions carried, no owed item); reviewer 10 calls, 62,178 tokens, ended complete.

**Not Done / Assumptions (Implementer, verbatim):**
1. I touched two files outside the brief. `centers-block.copy.dimensions.origin` is the same key T-3 will add; I put it in early because `centers-block.component.ts:118` indexes it with `FilterDimension` and the build would break without it. `filter-bar.component.spec.ts` is in the brief's Consumers list: with Origin in `FILTER_DIMENSIONS` the bar renders a seventh control and crashed on the old six-key fixture.
2. Filter-bar source is untouched, as scoped. The Origin chip label still needs `put('origin', …)` (T-2); today the chip would fall back to the raw value `new`.
3. The Centers `byOrigin` / `originCounts` still use their own `isReplicatedRow`. Unifying it onto `originOf` is T-3.
4. Existing assertion changed on purpose (R-3): `portfolio-filters.spec.ts:308` now expects `'Submitted / Pending review'` as the Status option label.
5. Files in the working tree are CRLF; my edits kept that.
6. The `PO/CLAUDE.md` folder guide was not updated (not in the task's file list). Its filter-dimension description (six dimensions, URL params) is now stale; a later task or the Leader should update it.

Leader adjudication: no blocker and no item owed by T-1 — (2) is T-2's scope, (3) is T-3's, (6) is T-5's (§ Global filters, Origin dimension). Not a continuation.

**ADVISORY (Reviewer, 4R — non-gating):**
- Reliability: two red-run tests failed on TypeError, not assertion; mutation (b) is their behavioural red (recorded above).
- Readability: parity evidence is primarily the unchanged existing suites, not the new hand-valued fixture (recorded above).
- Resilience: `toggleFromW3Block` writes `selection` directly, bypassing `setSelection` / reconcile; safe while the Centers block emits fixed keys. If T-3 ever forwards a free value, route it through sanitize.
- Readability: `statusSlotLabel`'s last fallback `?? key` shows a raw key for an unknown slot; a comment would help.
- Risk: between T-1 and T-2 an Origin chip renders without its label; keep T-1 and T-2 in PR 1 as planned.
- Docs: `PO/CLAUDE.md` § Global filters dimension count stale; owned by T-5.

**Forward pointers:** T-2 → `put('origin', …)` chip label. T-3 → `isReplicatedRow` delegates to `originOf`; Centers emits only fixed keys into `toggleFromW3Block` (resilience advisory). T-5 → `PO/CLAUDE.md` § Global filters gains the Origin dimension / seven-dimension count.

**Decisions made:** T-1 and T-4 serialized (shared `dist/` and whole-client Jest). No execute-time spec edits.

**Budget running totals:** tasks 1 / 7 · LOC 346 / ~1,250 · review rounds 1 / 9 — within budget.

**Final verification:** VERIFIED (above). Not committed (owner commits; gated mode).

**Gate:** user answered "sigue" (2026-11-30) → continue to PSB-T-2.

---

### PSB-T-2 — Origin in the filter-bar chips and the Results detail Filters dropdown

| Field | Value |
|---|---|
| Final status | **PASS** |
| Date | 2026-11-30 |
| Attempts | 1 |
| Requirements covered | PSB-R-1 S-1.1 (chip "Origin: New"; Results detail Filters dropdown, §4 in scope), PSB-R-3 (label in the Filters dropdown) |
| Skills / effort | `angular-developer`, `tailwind-design-system`, `impeccable-bridge` (as tasks.md) · effort `medium` |
| Design route | playbook `refine`, mode Operate, ENV-2, polish light (no visual delta: markup copied, no styling), motion none · `finish review: not run (AKILI execute)` |

**Attempt 1**
- **Files changed** (under `onecgiar-pr-client/src/app/`; T-2 hunks ≈ +45 / −4): `PO/components/filter-bar/filter-bar.component.ts` (+5, `put('origin', …)` with label `${copy.dimensions.origin}: ${label}`), `.spec.ts` (+6); `PO/components/detail-filters/detail-filters.component.ts` (+5/−2: `DetailFilterDimension` += `'origin'`, inputs `originOptions` / `originSelected`, third section, count includes origin), `.html` (comment only), `.spec.ts` (+14; existing "renders exactly the Funding and Status sections" now expects `[funding, status, origin]`, intended); `PO/portfolio-overview.component.html` (+3/−2: origin inputs bound, `(cleared)` also `clearDimension('origin')`), `.spec.ts` (+11); `internationalization/portfolio-overview.copy.ts` (+1, `detail.filters.origin`).
- **Red run / Falsifier** (post-change code, each mutation restored):
  1. Remove `put('origin', …)` → `FilterBarComponent › PSB-R-1 S-1.1: origin = new shows the chip "Origin: New"` — Expected: "Origin: New", Received: "new" (assertion red). tasks.md predicted "Origin: new"; observed "new" (`chips()` fallback `?? value`).
  2. Drop `+ this.originSelected().size` from the count → `PortfolioDetailFiltersComponent › PSB-R-1: an Origin section is listed and originSelected counts toward the badge` fails (1 failed, 13 passed). **Not an assertion red:** per the Reviewer, with count 0 the badge is not rendered and `q(...)!.textContent` throws a TypeError before any `expect`. Red for the right behavioural reason (badge missing), but no Expected/Received line exists to quote.
  3. Remove `data.clearDimension('origin')` from `(cleared)` → page `PSB-R-1: Clear also clears Origin through clearDimension` red on `toHaveBeenCalledWith`, Expected "origin".
- **Disqualifier (390 px):** not triggered — popover `!w-[280px] max-w-[calc(100vw-32px)]`, list `max-h-[280px]` scrolls; not checked in a real browser (PRTest HITL check, tasks.md §6).
- **Implementer verification:** lint clean; whole client `Test Suites: 3 failed, 707 passed, 710 total; Tests: 5 failed, 15559 passed, 15564 total` (the 3 known pre-existing suites); `ng build` complete. `results-detail.rows` specs untouched and green.
- **Evidence re-run (Leader inline, non-author): VERIFIED.** `npx jest src/app/pages/result-framework-reporting/pages/portfolio-overview --no-coverage --maxWorkers=2` → 23 suites / 694 tests passed. `npx ng lint --quiet` → All files pass linting. `npx ng build` → exit 0. Whole-client run killed by host memory pressure (runtime event, not restarted); substituted `npx jest --findRelatedTests <all changed non-spec files> --maxWorkers=2` → 38 suites / 1331 tests passed.
- **Reviewer verdict:** `STATUS: PASS` — "The PSB-T-2 changes match the task description, DD-1, DD-2 and the §6.2 rows for filter-bar, detail-filters and the page's detail-filters part." On the prefix: "it conforms to the spec. The requirement is what gates the task … That makes it a design-text tension, not an implementation defect: the design states the outcome correctly … but understates the mechanism."
- **runtime events:** Leader whole-client re-run killed by host memory pressure ×1 → substituted related-tests run (not an attempt; not a review round).
- **spawns:** implementer 35 calls, 177,399 tokens, ended partial (Not Done / Assumptions carried, no owed item); reviewer 8 calls, 96,060 tokens, ended complete.

**Not Done / Assumptions (Implementer, verbatim):**
- The design says `put('origin', options.origin)` makes the chip read "Origin: New". That does not hold: the chip template renders only `chip.label`, so funding chips read "W3/Bilateral" alone, and without a prefix origin would read just "New". To meet S-1.1 literally I prefix the label inside the `put` call (`Origin: New`), which also makes the remove aria-label "Remove Origin: New". This is a judgment call; if you want the bare "New", drop the `.map` prefix and the filter-bar spec assertion.
- Folder `CLAUDE.md` (`PO/CLAUDE.md`) was not updated and its Verified line not re-stamped, as it is outside this task's file list. Its description of the Filters dropdown, `(cleared)` and the six bar dimensions is now stale, so it needs a follow-up edit.

Leader adjudication: no blocker, no owed item (the `PO/CLAUDE.md` update is T-5's file). Not a continuation. The prefix item is a **spec tension** (design §6.2 filter-bar row L109 + tasks.md T-2 description L72 / falsifier L82 vs requirements S-1.1): presented to the user at the T-2 gate as a one-line amendment proposal; answer recorded below.

**ADVISORY (Reviewer, 4R — non-gating):**
- Spec: amend design §6.2 filter-bar row and the T-2 description/falsifier to the mechanism as built and the observed red "new" (→ gate proposal above).
- Reliability: falsifier (2) red is a TypeError, not an assertion; assert `trigger().getAttribute('aria-label')` = "Filters, 1 selected" or `expect(q(...)).not.toBeNull()` before the dereference to get a quotable red.
- Readability: `[originOptions]` binding sits between `[fundingSelected]` and `[statusSelected]`, breaking options-then-selected grouping (cosmetic).
- Docs: `PO/CLAUDE.md` Filters-dropdown bullet still says `cleared` → funding + status; T-5 owns it; PR 1 closes at T-2, so consider folding the fix into PR 1.

**Forward pointers:** T-5 → `PO/CLAUDE.md` Filters-dropdown bullet (`(cleared)` also clears origin; Origin section) in addition to § Global filters (from T-1).

**Decisions made:** none beyond the adjudication above. No execute-time spec edits (pending the user's answer on the amendment).

**Budget running totals:** tasks 2 / 7 · LOC ≈ 395 / ~1,250 · review rounds 2 / 9 — within budget.

**Final verification:** VERIFIED (above). Not committed.

**Gate:** user answered "siga" (2026-11-30) without addressing the three gate questions. Defaults applied, no spec edited: (1) design/tasks amendment for the chip prefix — **pending user answer**, re-raise at the next gate; (2) falsifier (2) quotable red — left as advisory; (3) `PO/CLAUDE.md` update — stays with T-5. Continue to PSB-T-4 (T-3/T-4 serialized: shared build and Jest, host memory pressure).

---

### PSB-T-4 — Results Center reads `?status=` as a comma list

| Field | Value |
|---|---|
| Final status | **PASS** |
| Date | 2026-11-30 |
| Attempts | 1 |
| Requirements covered | PSB-R-3 S-3.1 (Results Center side, incl. BUT: single-status links unchanged) |
| Skills / effort | `angular-developer` + `tdd` (Leader added `tdd`: parsing rule with edge cases, test-first) · effort `medium` |

**Attempt 1**
- **Files changed** (+36 / −4): `onecgiar-pr-client/src/app/pages/results/pages/results-outlet/pages/results-list/results-list.component.ts` (`:400-410`: split on `,`, keep `Number.isInteger(id) && id > 0`, resolve each against `statusOptions()` or `{ status_id }`, set the list; empty list → selection untouched), `results-list.component.spec.ts` (+28: describe `?status= as a comma list (PSB-R-3 S-3.1)`, 5 tests: `3`, `3,5`, `3,x`, `3,`, `0,-1`).
- **Red run** (before the change, `-t "comma list"`):
  ```
  ● ... ?status= as a comma list (PSB-R-3 S-3.1) › selects every status of a comma list, resolved against the options
      expect(received).toEqual(expected)
      - Array [ Object {"status_id": 3}, Object {"name": "Pending Review","status_id": 5} ]
      + Array []
  ```
  `3,x` and `3,` red the same way (received `[]`). `0,-1` green before the change (`Number('0,-1')` is NaN): a non-discriminating regression guard.
- **Falsifier:** filter mutated to `id >= 0` → `3,` received `+ Object {"status_id": 0}`; `0,-1` received `status_id: 0` instead of the untouched 9. Reverted (`grep -c "id > 0"` = 1).
- **Disqualifier:** not triggered — `results-list.component.ts` is the only reader of the `status` param in `src`.
- **`queryParams` + `status` grep hits (Consumers):** sender `PO/portfolio-overview.component.ts:387` (`queryParams['status'] = sId`, single id, changed in T-5; specs `portfolio-overview.component.spec.ts:950`, `:961`); `bilateral-overview.component.html:127`, `:147`, `:259` (`status: ['pending']` to Bilateral pages, own parser); `dashboard-lab.component.ts:2829` (`status: 'pending'` to Bilateral review route); remaining hits are `programme-results` / `dashboard-lab` specs with string statuses and non-URL `status` pushes in `results-api.service.ts`. None changed.
- **Implementer verification:** spec file 103/103; `--findRelatedTests results-list.component.ts` 24 suites / 884 tests passed; lint clean; `ng build --configuration development` exit 0.
- **Evidence re-run (Leader inline, non-author): VERIFIED.** `npx jest results-list.component.spec.ts results-list.viewport.spec.ts --maxWorkers=2` → 2 suites / 106 tests passed. `npx jest --findRelatedTests results-list.component.ts --maxWorkers=2` → 24 suites / 884 tests passed. `npx ng lint --quiet` → All files pass linting. `npx ng build` (default configuration) → exit 0. Whole-client Jest not run (host memory pressure; related-tests substitute) — the Reviewer notes it should run before the PR 2 commit.
- **Reviewer verdict:** `STATUS: PASS` — "The diff matches tasks.md § PSB-T-4, PSB-R-3 S-3.1 (Results Center side, including the BUT clause), design.md DD-4 challenge (d), the §6.2 `results-list` row and P-18." Behaviour note judged: `?status=0` / negatives no longer select status 0, as the task text requires; no real status has id 0, single-id links unchanged. ADVISORY suppressed (depth-scaling, ~40-line diff).
- **runtime events:** none (the Leader's foreground re-run hit the 600 s tool timeout and moved to background; completed normally).
- **spawns:** implementer 23 calls, 126,330 tokens, ended partial (Not Done / Assumptions: notes only); reviewer 6 calls, 38,004 tokens, ended complete.

**Not Done / Assumptions (Implementer, verbatim):** `Number('')`, `Number(' ')` and `Number('0')` are all falsy or fail the `> 0` check, so empty and whitespace pieces are dropped by the same filter. A decimal such as `3.5` is also dropped because it is not an integer. The known unrelated failures did not appear in the related set.

Leader adjudication: assumptions only, no owed item, no blocker. Not a continuation.

**Decisions made:** none. No execute-time spec edits.

**Budget running totals:** tasks 3 / 7 · LOC ≈ 435 / ~1,250 · review rounds 3 / 9 — within budget.

**Final verification:** VERIFIED (above). Not committed. Pending before the PR 2 commit: whole-client Jest run (memory permitting).


**Gate (after T-4), 2026-11-30:** owner answered "SI SIGUE HASTA QUE TERMINES". Read as (1) yes to the pending T-2 amendment and (2) continue through the remaining tasks without stopping at each gate. Applied the amendment: `design.md` §6.2 filter-bar row and `tasks.md` PSB-T-2 Description / Falsifier now describe the prefixed label (`${copy.dimensions.origin}: ${label}`) and the observed red "new". Remaining order: T-3 → T-5 → T-6 → T-7, serialized (shared `dist/`, host memory).

### PSB-T-3 — The CGIAR Centers block becomes controlled

| Field | Value |
|---|---|
| Final status | **PASS** |
| Date | 2026-11-30 |
| Attempts | 1 |
| Requirements covered | PSB-R-2 (S-2.1 both controls pressed, S-2.2 incl. BUT, S-2.3 emission side, S-2.4), PSB-R-5 (Centers KPI card hint; parity), PSB-R-1 S-1.4 (no block link) |
| Skills / effort | `angular-developer`, `tailwind-design-system`, `impeccable-bridge` · effort `high` |

**Attempt 1**
- **Files changed** (+459 / −228, git numstat): `centers-block.component.ts` 77/52, `.html` 31/24, `centers-block.aggregate.ts` 33/12, `centers-block.charts.ts` 3/3, `I18N/portfolio-centers-block.copy.ts` 4/3 (adds `cardNotAffected`; removes unused `viewInResultsCenter`), `centers-block.component.spec.ts` 237/112, `centers-block.aggregate.spec.ts` 61/18, `centers-block.charts.spec.ts` 13/4. Nothing outside `centers-block/` except the copy file; page template unchanged (inputs only; T-5 binds the outputs).
- **Design route:** playbook `refine`; skill source vendored 4.8.0 (sha256 not verified); engine not probed, "Launcher unavailable" path; ENV-2, mode Operate, motion none; polish light — `enabled:`/`disabled:` variants for origin buttons, tiles and Clear, card hint in the existing `--pr-text-muted` note style; no new SCSS. `finish review: not run (AKILI execute)`.
- **Red run** (`npx jest .../components/centers-block --silent --maxWorkers=2`, against API stubs with the old behaviour): 25 failed, 108 passed, 133 total. Assertion-level reds: (a) `aria-pressed` `Expected: "true" Received: "false"`; (d) `Expected [{dimension:'status', value:'submitted'}] Received: Array []`; (e) `button.disabled` `Expected: true Received: false`; (f) `Expected: "Not affected by: Origin" Received: undefined`; (h) `active-filter` text `Received has value: undefined`; aggregate tiles mode `toEqual([1,2,3,4])` received `[2]`.
- **Falsifiers** (each reverted, `cmp` byte-identical): (a) pressed rule on id equality → tile 5 `Expected: "true" Received: "false"`, red. (b) tiles mode keeps `status` → tile 1 `-2/+0`, tile 6 `-2/+0`, tile 7 `-1/+0`, red. (c) tiles mode skips `byOrigin` → `counts(fixture)` mismatch and tile 3 `Expected: 0 Received: 1`, red. (e) ignore `interactive` → `button.disabled` red; (e2) `.ts` only → `toggled` `Received number of calls: 1 / {"dimension":"status","value":"approved"}`, red. (d), (f), (g), (h) are green Jest tests.
- **Disqualifier:** not triggered — every tile id resolves to a slot via `resolveStatusSlot`; no change outside `centers-block/` beyond the copy file.
- **Parity (empty selection):** existing CNR-T-2 #1/#6/#8/#9, PCA-T-3 totals, CBT R-1 PRTest tiles 402/1/146/40/13/1 (sum 603), R-3 base tiles and donut shares green unchanged; new test "with an empty selection nothing is pressed and the donut has no faded slice".
- **Removed spec cases (DoD):** RCP-3 (tile filters, Results Center link `?status=`, second tap clears) → DD-3 + DD-4, replaced by (d), (g), (h). CNR-T-2 #3 (status and origin compose, `clearFilters()`) → DD-3. CNR-T-2 #4 (`toggleOrigin('new')` twice) → DD-3 (toggle semantics now in the service, T-1). CNR-T-2 #5 (`showResultsCenterLink`) → DD-4. CNR-T-3 #3 (strip, link absent, Clear removes strip) → DD-3 + DD-4. Rewritten to drive the `selection` input (DD-3): CNR-T-2 #2, #7; CNR-T-3 #1; PCA-T-3 "origin and status filters compose"; GLF "local origin never changes kpis()" / "local origin refines"; CBT R-1 origin filter; CBT R-3 "selected extra tile stays"; CBT R-4. Aggregate spec: 18 `applyGlobal` calls gain `'card'` (old meaning).
- **Implementer verification:** block folder 3 suites / 133 tests; `--findRelatedTests` 24 suites / 925 tests; lint clean; `ng build` exit 0.
- **Evidence re-run (Leader inline, non-author): VERIFIED.** `npx jest src/app/pages/result-framework-reporting/pages/portfolio-overview --maxWorkers=2` → 23 suites / 714 tests passed. `npx ng lint --quiet` → All files pass linting. `npx ng build` → exit 0.
- **Reviewer verdict:** `STATUS: PASS` — "I found no blocking issues in PSB-T-3. The diff matches tasks.md lines 92-113, design DD-3 and DD-4, §5 rows (Tile → slot, Effective origin), §6.2 rows (centers-block, charts, aggregate) and §11, plus requirements PSB-R-2 S-2.1–S-2.4, PSB-R-5 and PSB-R-1 S-1.4."
- **Advisories (Reviewer):** (1) `centers-not-affected` testid used twice (block line and card hint) — suggest `centers-card-not-affected`. (2) `PO/CLAUDE.md` § CGIAR Centers block is stale until T-5 rewrites it with a `Verified:` re-stamp in the same commit. (3) `scopedCenters(mode)` is a method, recomputed per caller (negligible at ~300 rows). (4) donut host keeps `cursor-pointer` when `interactive` is false. Leader: (2) carried to T-5's brief; (1), (3), (4) recorded, not owed.
- **runtime events:** none.
- **spawns:** implementer 54 calls, 245,173 tokens, ended complete; reviewer ended complete.

**Not Done / Assumptions (Implementer, summarized):** shared testid scoped under `centers-kpis`; Clear also disabled when not interactive; strip order fixed by `PORTFOLIO_STATUS_SLOTS` / `ORIGIN_OPTIONS`; `interactive` defaults `true` until T-5 binds it; `viewInResultsCenter` removed; UI not seen in a browser (PRTest HITL). Leader adjudication: no owed item, no blocker.

**Budget running totals:** tasks 4 / 7 · LOC ≈ 1,122 / ~1,250 (T-3 ran +459/−228 against an L estimate of ≈310; spec rewrites dominate) · review rounds 4 / 9. LOC tripwire approaching: T-5/T-6/T-7 estimate ≈ 575 more → projected ≈ 1,700, over the ~1,250 budget. Owner said to continue to the end; recorded, not stopped.

### PSB-T-5 — Page wiring: Centers outputs, OD-1, and the `3,5` link

**Attempt 1 — Implementer report received, evidence re-run pending (host memory).**
- **Files changed** (cumulative numstat incl. T-1/T-2 in the same files): `PO/portfolio-overview.component.ts` 35/22 (`STATUS_KEY_TO_IDS`, `statusIdsOf()`, `onCentersToggled` / `onCentersCleared` guarded by `hasFigures()`; `navigateToResultsCenter` sends `'3,5'` for multi-id slots, a number for one id), `.html` +3 bindings (`[interactive]`, `(toggled)`, `(cleared)`), `.spec.ts` +88 (describe "Centers block wiring (PSB-T-5)", 6 tests), `PO/CLAUDE.md` 14/12 (Centers block rewritten, Origin in Global filters, `Verified:` re-stamped; DD-7 bullet byte-identical per `git diff -U0`).
- **Red run:** 4 failed, 2 passed — (a) `Expected ["new"] Received []`; (b) `interactive()` `Expected false Received true`; (c) `Received ["new"]`; (d) `Expected: 1 Received: 0` navigate calls to results-list with `status:'3,5'`. (e) and (b)'s no-op case green before (T-1 already hides the link; block not yet bound).
- **Mutations:** (a) `toggleValue` instead of `toggleFromW3Block` → (a) red; (b) guard removed → (b) red; (d) first id only → (d) red. Each reverted (diff vs backup).
- **Implementer verification:** page spec 89/89; PO folder 23 suites / 720 tests; `--findRelatedTests` 22 suites / 874 tests; lint on the three changed files clean. Whole-project `ng lint` and `ng build` did not finish under host load (unconfirmed). Implementer exceeded the 60-call bound (85 calls) and stopped.
- **Leader:** stopped the Implementer's stalled `ng build` (orphaned processes killed). Leader re-run of build + lint + PO folder Jest was killed by Claude Code for low system memory (other sessions' server Jest, Playwright and tsc were running). Not restarted without the owner's go-ahead. Reviewer not yet spawned (evidence re-run must come first).
- **Leader re-run (2nd try, after owner "sigue"):** `npx ng build` → exit 0; `npx ng lint --quiet` → All files pass linting. PO-folder Jest killed again by host low memory; not restarted without the owner. Evidence re-run: build + lint VERIFIED, Jest PENDING.
- **Reviewer verdict:** `STATUS: PASS` — "The T-5 part of the diff does what tasks.md § PSB-T-5, DD-3, DD-4 and the §5 "Slot → Results Center ids" row ask for, and I found nothing that blocks the gate." Advisories: (1) test (a) does not assert the Results detail count (holds by construction via `filteredRows()`; suggest one assertion); (2) `if (filterSE)` guard is dead code (service root-provided); (3) comment `statusIdsOf` returning `[]` for an unknown key. Not owed.
- **Status:** `[~]` until the Leader's Jest re-run is VERIFIED.
- **Leader Jest re-run (3rd try, owner "continua"):** `npx jest src/app/pages/result-framework-reporting/pages/portfolio-overview --maxWorkers=1` → 23 suites / 720 tests passed. Evidence re-run now **VERIFIED** (build, lint, Jest).
- **Final status:** **PASS** (attempt 1). spawns: implementer 85 calls (over the 60-call bound, stopped itself), 182,069 tokens; reviewer 15 calls, 113,291 tokens.
- **Budget running totals:** tasks 5 / 7 · LOC ≈ 1,290 / ~1,250 (tripwire crossed; owner instructed to continue to the end) · review rounds 5 / 9.

### PSB-T-6 — Breakdown aggregate (pure)

| Field | Value |
|---|---|
| Final status | **PASS** |
| Date | 2026-11-30 |
| Attempts | 1 |
| Requirements covered | PSB-R-4 (S-4.1 incl. AND IT MUST, S-4.2 BUT (clickability), S-4.4 data side, S-4.5 incl. BUT, S-4.6) |
| Skills / effort | `angular-developer`, `tdd` · effort `medium` |

**Attempt 1**
- **Files (new):** `PO/components/selection-breakdown/selection-breakdown.aggregate.ts` (157 LOC), `.spec.ts` (168 LOC, 11 tests). Exported API: `buildSelectionBreakdown(input)` → `{ total, centers: BreakdownEntry[], projects: { state: 'ready'|'loading'|'unavailable', entries, distinct }, programs: BreakdownEntry[] }`; `BreakdownEntry = { key, label, count, value: string|null, clickable, isEmpty }`; constants `NO_LEAD_CENTER_LABEL`, `NO_PROJECT_LABEL`, `NO_LEAD_PROGRAM_LABEL`.
- **Red run** (spec first, stub returning empty lists, `npx jest .../selection-breakdown --silent --maxWorkers=1`): 10 failed, 1 passed (the vacuous empty-result case). `expect(b.total).toBe(7)` → `Expected: 7 / Received: 0`; distinct projects `Expected: 3 / Received: 0`; map loading `Expected: "loading" / Received: "ready"`; map error `Expected: "unavailable" / Received: "ready"`; order tests `toEqual` diffs; clickability `Received has value: undefined`.
- **Mutations** (each reverted, diff vs backup clean): W3 filter removed → `Expected: 7 / Received: 9` (5 failed); distinct = sum of entries → `Expected: 3 / Received: 5` (+2, not the predicted +1: the fixture has two overlapping links); P/A `localeCompare` → `S2 before S10` red; extra: Centers sorted by count → 3 red.
- **Disqualifier:** not reached. P-12 (W3 `lead_center` equals the CLARISA acronym on real data) not judgeable from code → carried to the PRTest HITL check (unmatched acronyms degrade safely to non-clickable, S-4.2).
- **Evidence re-run (Leader inline, non-author): VERIFIED.** selection-breakdown Jest → 1 suite / 11 tests passed; `npx ng lint --quiet` → All files pass linting. `ng build` deferred to T-7 (the file has no consumer until then).
- **Reviewer verdict:** `STATUS: PASS` — "I found no conformance issues in PSB-T-6, so it passes." On P/A clickability: requirements S-4.2 makes P/A entries clickable; "not clickable" in design §5 / tasks.md T-6 attaches to the empty "No lead P/A" bucket only. Advisories: (1) named P/As are clickable without checking they are a Program option — T-7 should gate on `programOptions` or confirm; (2) empty-bucket labels are English constants — T-7 swaps in the `breakdown` copy group.
- **spawns:** implementer 21 calls, 137,949 tokens, complete; reviewer complete.

**Not Done / Assumptions:** P-12 for HITL; two-lead-Center fields not split client-side (per Disqualifier). Leader: no owed item.

**Budget running totals:** tasks 6 / 7 · LOC ≈ 1,615 / ~1,250 (over; owner instructed to continue) · review rounds 6 / 9.

### PSB-T-7 — Breakdown block (component, copy, page mount)

| Field | Value |
|---|---|
| Final status | **PASS** |
| Date | 2026-11-30 |
| Attempts | 1 |
| Requirements covered | PSB-R-4 (S-4.2 click and BUT, S-4.3, S-4.4, S-4.5 render side, S-4.7), placement before Results detail, NFR Accessibility / i18n / Design |
| Skills / effort | `angular-developer`, `tailwind-design-system`, `impeccable-bridge` · effort `medium` |

**Attempt 1**
- **Files:** new `PO/components/selection-breakdown/selection-breakdown.component.ts` (89), `.html` (76), `.spec.ts` (158, 10 tests); `I18N/portfolio-overview.copy.ts` +19 (group `breakdown`); `PO/portfolio-overview.component.ts` +2, `.html` +13 (mount), `.spec.ts` +30 ("Selection breakdown wiring", 3 tests); `PO/CLAUDE.md` § Selection breakdown + `Verified:` chain.
- **Design route:** playbook `build`; ENV-2; mode Operate; polish light — tokens only, no SCSS, no hard-coded English, no bars, empty state title + one line, focus ring on every button. motion none. `finish review: not run (AKILI execute)`.
- **Red run** (empty shell, no mount): component `9 failed, 1 passed, 10 total` — (d) `Expected: 10 / Received: 0`; (b) `aria-pressed` toBe('true') failed; (a), (c), (e), pending and empty-label tests failed on missing elements / emit list; vacuous pass = focus-ring `.every()` on no buttons. Page `-t "Selection breakdown wiring"`: `2 failed, 1 passed` — (f) order `Received: null`; toggled test on the missing component; vacuous pass = "absent with no-match".
- **Mutations** (reverted): (b) `[attr.aria-pressed]="true"` → `Expected: "false" / Received: "true"`; (c) note in empty branch → `Received: <p data-testid="breakdown-note">…`.
- **T-6 advisories resolved:** empty-bucket labels from copy via `isEmpty`; no `programOptions` input needed — `options()` = `buildOptions(rows())` on every open-phase row (`portfolio-overview.service.ts:230-232`), Program options take every non-blank `submitter` (`portfolio-filters.ts:190-199`), breakdown rows are a subset (`filteredRows()`), confirmed by the Reviewer.
- **Evidence re-run (Leader inline, non-author): VERIFIED.** `npx ng build` → exit 0 (first template type-check of the new component); `npx jest src/app/pages/result-framework-reporting/pages/portfolio-overview --maxWorkers=1` → 25 suites / 744 tests passed; `npx ng lint --quiet` → exit 0.
- **Reviewer verdict:** `STATUS: PASS` — "PSB-T-7 matches the spec. I checked PSB-R-4 (S-4.2 click and BUT, S-4.3, S-4.4, S-4.5 render side, S-4.7), the placement, DD-5/6/7, §6.2 and §6.3, and the NFRs one term at a time, and found no gaps."
- **Advisories (not owed):** (1) block title `h3` at the same level as list headings; siblings use `h2` for titles. (2) template hard-codes `> 10` while the component has `VISIBLE_LIMIT`. (3) focus-ring test passes on an empty set; add `buttons.length > 0`. (4) unused `breakdown.countLabel` copy. (5) "Show all" button lacks `aria-expanded`. (6) aggregate `NO_*_LABEL` constants now shadowed by copy.
- **spawns:** implementer 46 calls, 159,888 tokens, complete; reviewer complete.

**Not Done / Assumptions:** 160 px empty cap, 390 / 1280 px layout and visible focus ring → PRTest HITL (task Disqualifier). Copy wording of the S-4.3 note authored by the Implementer, judged conformant by the Reviewer.

**Budget final:** tasks 7 / 7 · LOC ≈ 2,000 / ~1,250 (over by ~60%: T-3 spec rewrites and T-7 copy/specs; owner instructed to continue) · review rounds 7 / 9 · 0 FAIL verdicts.

## 3. Run summary (2026-11-30)

- All 7 tasks PASS on attempt 1; no HALT, no Pivot.
- Execute-time spec edit: `design.md` §6.2 filter-bar row and `tasks.md` PSB-T-2 text amended (prefixed chip label; owner-approved at the T-4 gate).
- Owed before commit / PRs: whole-client Jest (killed repeatedly by host memory; run with `--maxWorkers=1` when memory allows) · PRTest HITL (tasks.md §6: Nicoleta's path at 1280 / 390 px, empty card ≤ 160 px, `status=3,5` link, P-12 Center clickability on real data, visible focus ring) · commits in 3 PRs against `staging` only when the owner asks.
- Pending on the apply-capable branch (`staging`): `akili doctor --agents --fix`.

**Post-run follow-up (owner "Dale empieza", 2026-11-30):** T-7 Reviewer advisories (1)–(5) applied by an Implementer (effort low): block title `h2`, `hasMore()` over `VISIBLE_LIMIT`, focus-ring test asserts `buttons.length > 0`, `breakdown.countLabel` removed (0 uses), "Show all" `aria-expanded` + spec assertion. Implementer: 3 suites / 113 tests passed, lint clean. Leader: `npx ng build` exit 0, `npx ng lint --quiet` exit 0. Whole-client Jest (`--maxWorkers=1`) killed again by Claude Code for low system memory; not restarted without the owner.

**Commits (owner "Haz los comits", 2026-11-30, branch `qa-development-2026-ss`, not pushed):** `4162b5e46` PR 1 (T-1, T-2) · `938062578` PR 2 (T-3, T-4, T-5) · `02cdd58df` PR 3 (T-6, T-7 + `/akili-test` integration suite). Files shared across PRs (page `.ts/.html/.spec.ts`, both copy files, `PO/CLAUDE.md`) were staged hunk by hunk so each commit holds only its tasks' changes. The intermediate commits were not built one by one (host memory); the final tree is the verified one.
