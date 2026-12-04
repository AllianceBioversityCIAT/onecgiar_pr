# Tasks — Portfolio overview: breakdown of the selected W3/Bilateral results (PSB)

> **Answer first:** 7 client tasks in 3 PRs. PR 1 makes Origin a global filter (T-1, T-2). PR 2 makes the Centers block write that filter and widens the Results Center link (T-3, T-4, T-5). PR 3 adds the breakdown block (T-6, T-7). About 1,285 LOC (565 production + 720 tests). No server, payload or migration change.

`PO/` below = `onecgiar-pr-client/src/app/pages/result-framework-reporting/pages/portfolio-overview/`. `I18N/` = `onecgiar-pr-client/src/app/internationalization/`. Commands run from `onecgiar-pr-client/`.

## 1. Scope of this task list

| Field | Value |
|---|---|
| Module / feature | Portfolio overview — Origin filter, controlled Centers block, selection breakdown |
| Linked spec | [`requirements.md`](./requirements.md) (approved 2026-11-27, amended 2026-11-28) · [`design.md`](./design.md) (approved 2026-11-30) · [`judgment.md`](./judgment.md) (APPROVED) |
| Ticket | INC-169538 |
| Owner / driver | Santiago Sanchez |
| Approval Mode | gated |
| Status | done (archived 2026-12-04); executed 2026-11-30 (T-1 to T-7 PASS), committed and on master; PRTest HITL and the ticket reply owed (validation W-1, W-4) |

## 2. Pre-flight checklist

- [x] `requirements.md` approved.
- [x] `design.md` approved; Premise Ledger: 19 verified, 1 refuted, 0 `UNVERIFIED`.
- [x] Open questions: PSB-OQ-1 (does Nicoleta see the top bar on production) does not block; PSB-A-1 / A-2 are confirmed at the ticket reply.
- [x] CLARISA: no new dependency (dimensions map already loaded).
- [x] No conflicting in-flight spec on `portfolio-overview/` (`docs/specs/changes/` checked at specify; re-check at execute).
- [x] Migration: n/a (client only).

## 3. Task list

Shared Done criteria for every task (not repeated below):
- [ ] Commit format `<emoji> <type>(portfolio-overview) [INC-169538]: <description>`; commit only when the owner asks.
- [ ] `npx ng lint --quiet` clean; `npx jest --silent --reporters=summary --no-coverage` green for the whole client.
- [ ] `npx ng build` green (template and type-check; Jest does not type-check templates).
- [ ] The task's Falsifier executed against the post-change code (revert or mutate → the named test goes red on its assertion), quoted in `execution.md`.
- [ ] The Red run observed failing **on the behavioural assertion** (not setup, not a missing import) and quoted verbatim in `execution.md`.
- [ ] Every file in `Consumers` re-run and green.
- [ ] Nothing logged; no secret anywhere (`.cursorrules`).

UI tasks also carry: *the completion report names the playbook(s) run, the polish depth and its result, and `finish review: not run (AKILI execute)` when the playbook calls for one; the Leader logs it in `execution.md` and names that entry in the Reviewer brief.*

---

### PSB-T-1 — Origin becomes the seventh filter dimension (pure module, service, copy)

- **Type:** client
- **Status:** [x] done (PASS attempt 1, 2026-11-30; see `execution.md`) · **Size:** M · **PR:** 1
- **Description:** Add `origin` (`new` / `replicated`) last in `FILTER_DIMENSIONS`. Export `originOf(row)` (`is_replicated` ∈ `1 | '1' | true` → `replicated`, else `new`) and use it in `matchesRow` and in the service's `kpis()`. `EMPTY_SELECTION`, `sanitize`, `parseQueryParams`, `toQueryParams` and `PortfolioFilterOptions` gain origin. `buildOptions` returns the two Origin options and takes the Status option label from the new pure helper `statusSlotLabel(key)` (`copy.filters.statusOptionLabels` first, slot label as fallback). `PORTFOLIO_STATUS_SLOTS` stays unchanged. Service gets `toggleFromW3Block(dimension: 'origin' | 'status', value)`, which applies the OD-1 rule in ONE `selection.set`. Fix the six-key selection literals in the specs (P-6).
- **Implements:** PSB-R-1 (S-1.1, S-1.2 incl. BUT, S-1.3, S-1.4), PSB-R-3 (option and chip label), PSB-R-5 (ToC / Projects / Contributions hints via `notAffectedBy`; parity with no filter), PSB-R-2 S-2.5 (service rule incl. BUT and AND IT MUST)
- **Design refs:** DD-1, DD-2, DD-3 (OD-1 rule), §5 rows Origin of a row / Origin matching / W3 block click, §6.2 rows `portfolio-filters.ts`, service, Copy
- **Files (expected):** `PO/services/portfolio-filters.ts`, `PO/services/portfolio-filters.spec.ts`, `PO/services/portfolio-overview.service.ts`, `PO/services/portfolio-overview.service.spec.ts`, `I18N/portfolio-overview.copy.ts` (`filters.dimensions.origin`, `filters.originOptions`, `filters.statusOptionLabels.submitted`), spec literals in `PO/components/contribution-requests-block/contribution-requests-block.component.spec.ts`, `PO/portfolio-overview.component.spec.ts`
- **Depends on:** — · **Blocks:** T-2, T-3, T-5, T-6
- **Estimate:** M (≈ 110 prod + 170 test)
- **Skills:** `angular-developer`, `tdd`
- **Scope note:** No `Design route:` line (no template change). Backend route: n/a (client only).
- **Review:** `full` — changes exported shared symbols (`FILTER_DIMENSIONS`, `PortfolioFilterSelection`, `FilterDimension`, `PortfolioFilterOptions`) read by 12+ files.
- **Verification:**
  - **Falsifier:** fixture of 4 rows with `is_replicated` = `1`, `'1'`, `true`, `0` / `null`. (a) Mutate `originOf` to `=== 1` only → the S-1.1 parity test (filtered total under Origin=New equals `kpis().new`) goes red: 3 rows instead of 1. (b) `parseQueryParams({ origin: 'foo' })` must yield an empty origin set; drop the origin branch of `sanitize` → red. (c) `toggleFromW3Block('status','submitted')` from Funding `{w1w2}` → Funding `{bilateral}` and exactly 1 `selection.set` call; mutate to two writes (`toggleValue` + `clearDimension`) → the spy count reads 2, red. (d) The same call turning a value **off** leaves Funding `{bilateral, w1w2}` unchanged; mutate to always set Funding → red. (e) Origin = `{new, replicated}` gives the same row ids as no origin.
  - **Red run:** `npx jest src/app/pages/result-framework-reporting/pages/portfolio-overview/services --silent`. Baseline walked at `0a7eeeb69`: `FILTER_DIMENSIONS` has no `origin` (`portfolio-filters.ts:16`, P-2) and the service has no `toggleFromW3Block`, so the new origin and OD-1 assertions fail on their `expect`. Implementer quotes the observed red.
  - **Disqualifier:** if the deck's "New" figure and the Origin=New filtered total cannot be made equal on the wire values (P-10 false), stop and re-specify S-1.1; do not add a second origin rule. If the six-key literals turn out to be more than the P-6 files (ng build red elsewhere), list them and continue only when they are spec fixtures, not production readers.
  - **Consumers:** `FILTER_DIMENSIONS` → `PO/components/filter-bar/filter-bar.component.ts`, `PO/portfolio-overview.component.ts`, `PO/services/portfolio-overview.service.ts`, `PO/services/portfolio-filters.spec.ts`. `EMPTY_SELECTION` / selection literals → `centers-block.aggregate.spec.ts`, `centers-block.component.spec.ts`, `centers-block.component.ts`, `contribution-requests-block.component.spec.ts`, `filter-bar.component.spec.ts`, `typology-block.component.spec.ts`, `typology.charts.spec.ts`, `typology.click.spec.ts`, `typology.click.ts`, `portfolio-overview.component.spec.ts`, `portfolio-overview.service.spec.ts` (all under `PO/`). `notAffectedBy` → `toc-kpi-block`, `projects-block`, `contribution-requests-block`, `centers-block` components. Grep run at specify: `git grep -n -c "FILTER_DIMENSIONS\|EMPTY_SELECTION" -- src cypress` (no hit outside `PO/`; cypress 0, P-14).
- **Definition of done (task-specific):**
  - [x] All five falsifier cases are Jest tests, each observed red under its mutation.
  - [x] Parity: with no filter, `kpis()`, `statusSegments()` and `filteredRows()` equal the pre-change values on the existing service fixture (PSB-R-5).
  - [x] `notAffectedBy('toc' | 'projects' | 'contributions')` lists `origin` when it is active; `resultsCenterLinkable` is false with origin active (S-1.4).
  - [x] `PORTFOLIO_STATUS_SLOTS` diff is empty (R-3: row labels and export unchanged).

---

### PSB-T-2 — Origin in the filter-bar chips and the Results detail Filters dropdown

- **Type:** client
- **Status:** [x] done (PASS attempt 1, 2026-11-30; see `execution.md`) · **Size:** S · **PR:** 1
- **Description:** `filter-bar.component.ts` adds `put('origin', …)` with the label prefixed by the dimension name, so the chip reads "Origin: New" (the chip template renders only `chip.label`; amended 2026-11-30). `detail-filters`: `DetailFilterDimension` = `'funding' | 'status' | 'origin'`, inputs `originOptions` / `originSelected`, a third section "Origin", and the count includes it. Page: bind the detail-filters origin inputs, and `(cleared)` also clears origin. The Status option shows "Submitted / Pending review" through `options().status` (from T-1).
- **Implements:** PSB-R-1 S-1.1 (chip "Origin: New"; Results detail Filters dropdown in the §4 scope), PSB-R-3 (label in the Filters dropdown)
- **Design refs:** DD-1 (hand-listed readers), DD-2 (I-8), §6.2 rows filter-bar, detail-filters, page
- **Files (expected):** `PO/components/filter-bar/filter-bar.component.ts`, `.spec.ts`; `PO/components/detail-filters/detail-filters.component.{ts,html,spec.ts}`; `PO/portfolio-overview.component.{ts,html,spec.ts}` (detail-filters bindings only); `I18N/portfolio-overview.copy.ts` (detail-filters origin heading)
- **Depends on:** T-1 · **Blocks:** — (PR 1 closes)
- **Estimate:** S (≈ 40 prod + 60 test)
- **Skills:** `angular-developer`, `tailwind-design-system`, `impeccable-bridge`
- **Scope note:** `Design route: load impeccable-bridge → design-routing.md; playbook refine; ENV-2; mode Operate; polish light; motion none`. The Origin section copies the existing Funding / Status section markup; no new styling.
- **Review:** `checklist` — hand-listed readers of a dimension; the shared types already changed in T-1.
- **Verification:**
  - **Falsifier:** selection `origin={new}` → filter-bar chip text is exactly "Origin: New"; remove the `put('origin', …)` line → the chip reads "new" (raw value, no prefix), red (amended 2026-11-30 to the observed red). Detail-filters with `originSelected=['new']` shows count 1 and an "Origin" heading; drop origin from the count → red. Page detail-filters `(cleared)` → `clearDimension` called with `'origin'`; remove that call → red.
  - **Red run:** `npx jest src/app/pages/result-framework-reporting/pages/portfolio-overview/components/filter-bar src/app/pages/result-framework-reporting/pages/portfolio-overview/components/detail-filters --silent`. Baseline walked: `filter-bar.component.ts:44-58` has no `put('origin', …)` (P-5, JD-6); `detail-filters.component.ts:11` type is `'funding' | 'status'` (JD-3). Implementer quotes the observed red.
  - **Disqualifier:** if the detail-filters dropdown cannot fit a third section at 390 px without changing its layout, stop and raise it at the HITL pause; do not restyle the dropdown in this task.
  - **Consumers:** `DetailFilterDimension` → `PO/components/detail-filters/detail-filters.component.ts` only (grep: 4 hits, one file). Filter-bar chips → `PO/components/filter-bar/filter-bar.component.spec.ts`. Page `(cleared)` → `PO/portfolio-overview.component.spec.ts`.
- **Definition of done (task-specific):**
  - [x] The three falsifier cases are Jest tests, each observed red under its mutation.
  - [x] The Results detail Status column still shows "Submitted" for status 3 (row label unchanged, R-3): `results-detail.rows` spec untouched and green.

---

### PSB-T-3 — The CGIAR Centers block becomes controlled

- **Type:** client
- **Status:** [x] done (PASS attempt 1, 2026-11-30; see `execution.md`) · **Size:** L · **PR:** 2
- **Description:** Remove `selectedStatus`, `origin`, `toggleStatus`, `toggleOrigin`, `clearFilters`, `showResultsCenterLink`, `resultsCenterParams`, the block's Results Center link and `RouterLink`. New outputs `toggled({ dimension: 'origin' | 'status', value })` (tile / donut segment → its slot key via `resolveStatusSlot`; origin button → `new` / `replicated`) and `cleared()`. New input `interactive`: when false, origin buttons and tiles render `disabled` + `aria-disabled="true"`, the donut click is ignored, nothing is emitted. Everything else derives from `selection()`: `selectedSlots`, effective origin, `aria-pressed`, `visibleStatusIds` (base ids, ids with count > 0, every id whose slot is selected), donut highlight (a set of ids), strip label (origin labels, then `statusSlotLabel(key)` joined by " · "). `applyGlobal` gains a mode: `tiles` blanks `status` and `origin`, then `byOrigin` with the effective origin; `card` blanks `origin` only. `isReplicatedRow` delegates to `originOf`. `buildStatusDonutOption` takes a set of ids. New `cardNotAffectedText` = "Not affected by: Origin" in the KPI card when origin is active. Specs that assert the old local state or the old link are rewritten or removed (DD-3 challenge (a), DD-4 challenge (a)).
- **Implements:** PSB-R-2 (S-2.1 "both controls pressed", S-2.2 incl. BUT, S-2.3 emission side, S-2.4), PSB-R-5 (Centers KPI card hint; parity with no filter), PSB-R-1 S-1.4 (no block-level Results Center link)
- **Design refs:** DD-3, DD-4, §5 rows Tile → slot / Effective origin, §6.2 rows centers-block, charts, aggregate, §11
- **Files (expected):** `PO/components/centers-block/centers-block.component.{ts,html,spec.ts}`, `centers-block.aggregate.{ts,spec.ts}`, `centers-block.charts.{ts,spec.ts}`; `I18N/portfolio-centers-block.copy.ts` (`dimensions.origin`, `cardNotAffected`)
- **Depends on:** T-1 · **Blocks:** T-5
- **Estimate:** L (≈ 130 prod + 180 test)
- **Skills:** `angular-developer`, `tailwind-design-system`, `impeccable-bridge`
- **Scope note:** `Design route: load impeccable-bridge → design-routing.md; playbook refine; ENV-2; mode Operate; polish light; motion none`. The pressed tint stays the existing tile class (precedent deviation recorded in design §6.3).
- **Review:** `full` — rewrites approved Centers behaviour (DD-3) and changes DOM hooks and outputs the page binds.
- **Verification:**
  - **Falsifier:** (a) input selection `status={submitted}` → tiles 3 and 5 both `aria-pressed="true"` and both rendered even at count 0; mutate the pressed rule to `slot === resolveStatusSlot(3)` on id equality → tile 5 not pressed, red. (b) Same selection: tile counts equal the counts with no status (control does not shrink); mutate `applyGlobal('tiles')` to keep `status` → tile 1 count drops to 0, red. (c) selection `origin={new}`: tile counts equal the New-only counts (BUT of S-2.2); mutate `tiles` mode to skip `byOrigin` → counts include replicated rows, red. (d) Click tile 5 → `toggled` emits `{ dimension: 'status', value: 'submitted' }`; click Clear → `cleared` emits once. (e) `interactive=false` → buttons `disabled`, click emits nothing; mutate to ignore the input → an emission is recorded, red. (f) origin active → `centers-not-affected` text "Not affected by: Origin" inside the KPI card. (g) No element links to `/result/results-outlet` inside the block. (h) Multi-slot selection `status={submitted, approved}` (typology click) → strip label lists both slot labels; donut option highlights ids 3, 5, 6.
  - **Red run:** `npx jest src/app/pages/result-framework-reporting/pages/portfolio-overview/components/centers-block --silent`. Baseline walked at `0a7eeeb69`: the block has no `toggled` / `cleared` outputs and reads pressed state from the local `selectedStatus` signal (`centers-block.component.ts:135-136`, `.html:116` `selectedStatus() === segment.id`, P-1, P-3), so (a), (d) and (e) fail on their `expect`. Implementer quotes the observed red.
  - **Disqualifier:** if a tile id has no slot (`resolveStatusSlot` falls back for an id in `[1,2,3,5,6,7,4]`, P-9 false), stop: the tile → slot map needs a design decision. If the rewrite needs to change any block outside `centers-block/` beyond the page binding in T-5, stop and re-specify.
  - **Consumers:** `applyGlobal` → `centers-block.aggregate.spec.ts` (18 hits), `centers-block.component.ts`, `PO/CLAUDE.md`. `buildStatusDonutOption` → `centers-block.charts.spec.ts`, `centers-block.component.ts`. `isReplicatedRow` (this file's export) → `centers-block.aggregate.spec.ts`; the `bilateral/bilateral-result-grouping.ts` function of the same name is a different symbol, untouched. Removed members (`toggleStatus`, `toggleOrigin`, `clearFilters`, `selectedStatus`, `resultsCenterParams`, `showResultsCenterLink`) → `centers-block.component.{html,spec.ts}` only inside `PO/` for the block; the page's own `toggleStatus` (`portfolio-overview.component.ts`) is a different method and stays. DOM hooks `origin-new`, `origin-replicated`, `status-tile-<id>`, `clear-filter`, `active-filter` → `centers-block.component.spec.ts`; cypress 0 hits (P-14). Grep commands as run at specify are in this task's history (`git grep -n -c "<symbol>" -- src cypress`).
- **Definition of done (task-specific):**
  - [x] Falsifier cases (a)–(h) are Jest tests; (a), (b), (c), (e) observed red under their mutation.
  - [x] Parity: with an empty selection the tiles, donut, origin counts and KPI card equal the pre-change spec values.
  - [x] Every removed spec case is listed in `execution.md` with the DD that removes it.

---

### PSB-T-4 — Results Center reads `?status=` as a comma list

- **Type:** client
- **Status:** [x] done (PASS attempt 1, 2026-11-30; see `execution.md`) · **Size:** S · **PR:** 2
- **Description:** In `results-list.component.ts` (`:402-407`), split `params['status']` on `,`; keep each piece only when it is a positive integer; resolve each to its `statusOptions()` entry (or `{ status_id }`); set `selectedStatus` to the list. A list that resolves empty leaves the selection untouched (today's NaN behaviour).
- **Implements:** PSB-R-3 S-3.1 (Results Center side, incl. BUT: single-status links unchanged)
- **Design refs:** DD-4, §6.2 row `results-list`, P-18
- **Files (expected):** `onecgiar-pr-client/src/app/pages/results/pages/results-outlet/pages/results-list/results-list.component.{ts,spec.ts}`
- **Depends on:** — (parallel-safe with T-1..T-3) · **Blocks:** T-5
- **Estimate:** S (≈ 15 prod + 40 test)
- **Skills:** `angular-developer`
- **Scope note:** No template change, no `Design route:` line.
- **Review:** `checklist` — one consumer of a route query param, outside the folder; existing single-id spec pins the old contract.
- **Verification:**
  - **Falsifier:** `?status=3,5` → `selectedStatus()` holds ids 3 and 5. Baseline observed: `node -e "console.log(Number('3,5'), Number('3'))"` → `NaN 3`, so today `?status=3,5` selects nothing. `?status=3` → one status 3 (unchanged; existing spec `results-list.component.spec.ts:1343` with `status: '2'` stays green). `?status=3,x` and `?status=3,` → only 3. `?status=0,-1` → selection untouched. Mutate the piece filter to `Number(p) >= 0` → `?status=0` selects 0, red.
  - **Red run:** `npx jest src/app/pages/results/pages/results-outlet/pages/results-list/results-list.component.spec.ts --silent`. Baseline reading quoted above (`NaN`); the new `3,5` test fails on `expect(selectedStatus()).toEqual([...3, ...5])`. Implementer quotes the observed red.
  - **Disqualifier:** if another Results Center reader also parses `status` (filters component or service restoring from the URL) and overrides the list, stop and add it to Consumers before patching.
  - **Consumers:** the `status` query param → `results-list.component.ts` reader; senders: `PO/portfolio-overview.component.ts` (`navigateToResultsCenter`, changed in T-5) and any other `queryParams` with `status` (Implementer greps `git grep -n "status:" -- src | grep -i queryParams` and lists hits in `execution.md`). Specs: `results-list.component.spec.ts`, `results-list.viewport.spec.ts`.
- **Definition of done (task-specific):**
  - [x] Four cases (`3`, `3,5`, `3,x` / `3,`, `0,-1`) are Jest tests; the `3,5` case observed red before the change.

---

### PSB-T-5 — Page wiring: Centers outputs, OD-1, and the `3,5` link

- **Type:** client
- **Status:** [x] done (PASS attempt 1, 2026-11-30; see `execution.md`) · **Size:** M · **PR:** 2
- **Description:** Page binds Centers `(toggled)` → `data.toggleFromW3Block(dimension, value)`, `(cleared)` → `clearDimension('origin')` + `clearDimension('status')`, and `[interactive]="hasFigures()"`; both handlers are also no-ops unless `hasFigures()`. `navigateToResultsCenter` sends every id of the slot (§5: `submitted` → `3,5`) to `selectedStatus` and as `status=3,5`. Update `PO/CLAUDE.md` § CGIAR Centers block (controlled, OD-1 rule, no block link, card hint) and § Global filters (Origin dimension); the DD-7 bullet is kept (P-15 refuted).
- **Implements:** PSB-R-2 (S-2.1 three chips and Results detail, S-2.3 incl. BUT, S-2.5 page side), PSB-R-3 S-3.1 (page side), PSB-R-1 S-1.4 (link hidden with origin, via T-1's `resultsCenterLinkable`)
- **Design refs:** DD-3, DD-4, §5 row Slot → Results Center ids, §6.2 rows page and `CLAUDE.md`
- **Files (expected):** `PO/portfolio-overview.component.{ts,html,spec.ts}`, `PO/CLAUDE.md`
- **Depends on:** T-1, T-3, T-4 · **Blocks:** — (PR 2 closes)
- **Estimate:** M (≈ 50 prod + 60 test + 25 docs)
- **Skills:** `angular-developer`
- **Scope note:** Bindings only; no new markup beyond attributes, so no `Design route:` line.
- **Review:** `full` — the page is the only writer of the shared selection from the block; changes an outgoing route contract.
- **Verification:**
  - **Falsifier:** (a) Nicoleta's path on the page spec: from an empty selection, emit `toggled(origin,'new')` then `toggled(status,'submitted')` → selection holds origin `{new}`, status `{submitted}`, funding `{bilateral}`, and the strip shows three chips. Bind `(toggled)` to `toggleValue` instead → funding stays empty, red. (b) Before `hasFigures()` is true, an emission changes nothing; drop the guard → selection changes, red. (c) `(cleared)` with program and funding set → only origin and status cleared; mutate to `clearAll` → program gone, red. (d) Strip link with status `{submitted}` + funding `{bilateral}` → `router.navigate` query has `status: '3,5'` and `selectedStatus` set with ids 3 and 5; revert to `STATUS_KEY_TO_ID` → `'3'`, red. (e) Origin active → no "View in Results Center" link.
  - **Red run:** `npx jest src/app/pages/result-framework-reporting/pages/portfolio-overview/portfolio-overview.component.spec.ts --silent`. Baseline walked at `0a7eeeb69`: the page binds the Centers block with inputs only (`portfolio-overview.component.html:350-355`, P-3) and sends one id (`:382-388` `queryParams['status'] = sId`, P-17), so (a) and (d) fail on their `expect`. Implementer quotes the observed red.
  - **Disqualifier:** if (a) needs more than one selection write per press (URL updated twice), stop: the service rule in T-1 is wrong, fix there. If `hasFigures()` is not available on the page, stop and re-specify the guard.
  - **Consumers:** `STATUS_KEY_TO_ID` / `navigateToResultsCenter` → `PO/portfolio-overview.component.{ts,html,spec.ts}`, `PO/CLAUDE.md` (the `bilateral/` hits are a different `STATUS_KEY_TO_ID`, grep shows separate files: `bilateral-query-params.ts`, `bilateral-result-filter.ts`, `bilateral-overview.aggregate.ts`, `bilateral-projects-panel.component.ts`; untouched). Centers outputs → page template only.
- **Definition of done (task-specific):**
  - [x] Falsifier cases (a)–(e) are Jest tests; (a), (b), (d) observed red under their mutation.
  - [x] `PO/CLAUDE.md` § CGIAR Centers block matches DD-3/DD-4; the DD-7 bullet is byte-identical to before.

---

### PSB-T-6 — Breakdown aggregate (pure)

- **Type:** client
- **Status:** [x] done (PASS attempt 1, 2026-11-30; see `execution.md`) · **Size:** M · **PR:** 3
- **Description:** New `PO/components/selection-breakdown/selection-breakdown.aggregate.ts`: from `filteredRows()`, keep W3 rows (`fundingOf(row) === 'bilateral'`); build three lists by the §5 rules — lead Center buckets (trimmed, case-insensitive; empty → "No lead Center"; clickable only when the acronym resolves to exactly one `map.centers[].code` **and** that code is a Center option), project buckets (ids from `dimensionIndex.projects`; none → "No project"; distinct count = union size; clickable only when a Project option), lead P/A buckets (trimmed `submitter`, label `code — short name`, empty → "No lead P/A", not clickable). Orders: Centers and projects A→Z with the empty bucket last; P/As `naturalCodeCompare`. Map loading / error: projects state `loading` / `unavailable`, Centers rendered without clickability, P/A unaffected.
- **Implements:** PSB-R-4 (S-4.1 incl. AND IT MUST, S-4.2 BUT (clickability), S-4.5 incl. BUT, S-4.6, S-4.4 data side: empty result)
- **Design refs:** DD-5, DD-7, §5 rows Breakdown rows … Orders, P-11, P-12, P-13
- **Files (expected):** `PO/components/selection-breakdown/selection-breakdown.aggregate.ts`, `.spec.ts` (new)
- **Depends on:** T-1 (`originOf` / selection shape) · **Blocks:** T-7
- **Estimate:** M (≈ 110 prod + 140 test)
- **Skills:** `angular-developer`, `tdd`
- **Scope note:** Pure TypeScript, no Angular imports beyond types. Backend route: n/a.
- **Review:** `checklist` — new pure file, no shared consumer yet.
- **Verification:**
  - **Falsifier:** fixture of 7 W3 rows + 2 W1/W2 rows: two lead Centers (`CIAT`, `ciat ` → one bucket), one null lead, one acronym not in the map, one acronym that maps to a code not in Center options; a row linked to two projects, a row with none, one project id not in Project options; three P/As incl. `S10` and `S2`. Expected: Center counts sum to 7 and P/A counts sum to 7 (not 9; mutate the W3 filter away → 9, red); distinct projects = union size (mutate to sum per-row counts → +1, red); P/A order `S2` before `S10` (mutate to `localeCompare` → red); `No lead Center` last and not clickable; the unmapped Center and the not-an-option Center are not clickable; a list is never ordered by count (fixture where count order ≠ A→Z). Map `loading` → projects state `loading`, Centers all non-clickable, P/A list unchanged.
  - **Red run:** `predicted — greenfield artifact (observed in PSB-T-6)`. The Implementer writes the spec first, runs `npx jest src/app/pages/result-framework-reporting/pages/portfolio-overview/components/selection-breakdown --silent` against a stub that returns empty lists, and quotes the assertion-level red in `execution.md` before writing the aggregate.
  - **Disqualifier:** if `lead_center` on PRTest page rows is not the CLARISA acronym (P-12 false on real data), stop: Center clickability needs another key. If the sums cannot close because a row carries two lead Centers in one field, record it and stop; do not split rows client-side.
  - **Consumers:** none (no shared symbol changed; new file). Reads `fundingOf`, `naturalCodeCompare`, `DimensionIndex` types without changing them.
- **Definition of done (task-specific):**
  - [x] Red observed and quoted in `execution.md` before the implementation.
  - [x] Each named mutation observed red.

---

### PSB-T-7 — Breakdown block (component, copy, page mount)

- **Type:** client
- **Status:** [x] done (PASS attempt 1, 2026-11-30; see `execution.md`) · **Size:** M · **PR:** 3
- **Description:** New presentational `selection-breakdown.component.{ts,html}` (`OnPush`). Inputs: `rows`, `index`, `map`, `mapStatus`, `selection`, `projectOptions`, `centerOptions`, `pending`. Output `toggled({ dimension: 'program' | 'project' | 'center', value })`. One neutral card (`--pr-surface-card`, `--pr-border`, radius 12, padding 20), `grid-cols-1 lg:grid-cols-3`, `h3` headings; entries are full-width `<button aria-pressed>` rows reusing the Centers tile classes (label truncate + `title`, count `pr-figure-sm tabular-nums`); non-clickable entries are plain rows in `--pr-text-muted`; no bars. Lead-vs-filter note (S-4.3). Empty state: title + one line only, nothing else rendered. Pending: loading line. "Show all (N)" / "Show fewer" per list over 10 entries. Copy group `breakdown` in `portfolio-overview.copy.ts`. Page mounts it between Contribution requests and Results detail under the Results detail condition, `(toggled)` → `data.toggleValue(dimension, value)`. `PO/CLAUDE.md`: new § Selection breakdown.
- **Implements:** PSB-R-4 (S-4.2 click and BUT, S-4.3, S-4.4, S-4.5 render side, S-4.7), PSB-R-4 placement ("before Results detail"), NFR Accessibility / i18n / Design
- **Design refs:** DD-5, DD-6, DD-7, §6.2 row `selection-breakdown`, §6.3
- **Files (expected):** `PO/components/selection-breakdown/selection-breakdown.component.{ts,html,spec.ts}` (new), `I18N/portfolio-overview.copy.ts`, `PO/portfolio-overview.component.{ts,html,spec.ts}`, `PO/CLAUDE.md`
- **Depends on:** T-6 (and T-1) · **Blocks:** —
- **Estimate:** M (≈ 110 prod + 70 test + 10 docs)
- **Skills:** `angular-developer`, `tailwind-design-system`, `impeccable-bridge`
- **Scope note:** `Design route: load impeccable-bridge → design-routing.md; playbook build; ENV-2; mode Operate; polish light; motion none`.
- **Review:** `full` — new UI surface on a shared page; layout is the spec's one class without an automated gate.
- **Verification:**
  - **Falsifier:** (a) click a clickable Center entry → `toggled` emits `{ dimension: 'center', value: <code> }`; click "No lead Center" → nothing emitted (it is not a button). (b) entry `aria-pressed="true"` when its value is in `selection`; mutate to a constant → red. (c) empty input rows → only the title and the empty line render (no `[data-testid^="breakdown-list"]`, no note); mutate to render the note always → red. (d) 11 entries → 10 rendered plus "Show all (11)"; click → 11. (e) `mapStatus='error'` → Projects shows "Unavailable", P/A list still renders. (f) page: block present between `portfolio-contributions` and Results detail when Results detail renders, absent with the no-match panel; `(toggled)` → `toggleValue`.
  - **Red run:** `predicted — greenfield artifact (observed in PSB-T-7)`. Spec first against an empty component shell; `npx jest src/app/pages/result-framework-reporting/pages/portfolio-overview/components/selection-breakdown src/app/pages/result-framework-reporting/pages/portfolio-overview/portfolio-overview.component.spec.ts --silent`; quote the assertion-level red in `execution.md`.
  - **Disqualifier:** the 160 px empty-state cap (S-4.4) and the 390 px / 1280 px layout cannot be proven in jsdom (no layout). A jsdom test of class names is a presence check only and is **not** evidence for them; they are settled at the PRTest HITL check (§6) with measured `getBoundingClientRect().height` on the empty card and screenshots at two widths. If the empty card measures over 160 px there, the task is not done.
  - **Consumers:** page template and spec only (`PO/portfolio-overview.component.{html,spec.ts}`); new DOM hooks `portfolio-selection-breakdown`, `breakdown-*` have no prior pin (cypress 0 hits, P-14).
- **Definition of done (task-specific):**
  - [x] Falsifier cases (a)–(f) are Jest tests; red quoted before implementation.
  - [x] Keyboard: Tab reaches each clickable entry; focus ring `focus-visible:shadow-[var(--pr-focus-ring)]` present (class check here; visible ring confirmed at the PRTest check).
  - [x] No new SCSS; tokens and px utilities only.

---

## 4. Dependency graph

```
PSB-T-1 (filters core) ─┬─ PSB-T-2 (chips + detail filters)          ← PR 1
                        ├─ PSB-T-3 (Centers controlled) ─┐
PSB-T-4 (Results Center comma list, parallel-safe) ──────┼─ PSB-T-5 (page wiring)   ← PR 2
                        └─ PSB-T-6 (breakdown aggregate) ── PSB-T-7 (breakdown block)  ← PR 3
```

Parallel-friendly: T-4 can run any time. T-2, T-3 and T-6 can run in parallel once T-1 is done (they touch different files; T-2 and T-7 both edit the page spec and copy, so they do not run at the same time). No cycles.

## 5. Coverage — scenario and clause → task

| Requirement clause | Owner task(s) | Test |
|---|---|---|
| S-1.1 Origin=New narrows deck, status, typology, Results detail | T-1 | `portfolio-filters.spec.ts`, service spec |
| S-1.1 chip "Origin: New", URL `origin=new` | T-2 (chip), T-1 (URL) | filter-bar spec, filters spec |
| S-1.1 AND IT MUST same replicated rule as the deck | T-1 | falsifier (a) |
| S-1.2 round-trip | T-1 | filters spec |
| S-1.2 BUT `origin=foo` dropped | T-1 | falsifier (b) |
| S-1.3 both values = no narrowing | T-1 | falsifier (e) |
| S-1.4 no Results Center link with origin | T-1 (`resultsCenterLinkable`), T-3 (block link removed), T-5 (page) | filters spec, Centers (g), page (e) |
| S-2.1 selection holds three values | T-1 (rule), T-5 (wiring) | page (a) |
| S-2.1 three chips, Results detail lists them | T-5 | page (a) |
| S-2.1 both controls pressed | T-3 | Centers (a) + origin pressed case |
| S-2.2 tiles/donut show every status | T-3 | Centers (b) |
| S-2.2 BUT still honour origin | T-3 | Centers (c) |
| S-2.3 toggle off / Clear removes origin and status | T-3 (emits), T-5 (writes) | Centers (d), page (c) |
| S-2.3 BUT Clear keeps Program…Funding incl. added Funding | T-5 | page (c) |
| S-2.4 two-way, 3 and 5 pressed | T-3 | Centers (a) |
| S-2.5 press on → Funding exactly W3 | T-1 | falsifier (c) |
| S-2.5 BUT off never changes Funding | T-1 | falsifier (d) |
| S-2.5 AND IT MUST one write | T-1, T-5 | falsifier (c), page Disqualifier |
| R-3 option and chip label | T-1 | filters spec |
| R-3 Filters dropdown label | T-2 | detail-filters spec |
| R-3 row labels and export unchanged | T-1 (slots untouched), T-2 (rows spec green) | DoD |
| S-3.1 link carries 3 and 5 | T-5 (send), T-4 (read) | page (d), results-list spec |
| S-3.1 BUT single-status links unchanged | T-4 | `?status=3`, existing `status: '2'` spec |
| R-4 placement before Results detail | T-7 | page (f) |
| S-4.1 three lists | T-6, T-7 | aggregate spec, component |
| S-4.1 AND IT MUST W3 only, sums close | T-6 | aggregate falsifier |
| S-4.2 click toggles Program / Project / Center | T-7 | component (a), page (f) |
| S-4.2 BUT empty / unresolved entries not clickable | T-6 (rule), T-7 (render) | aggregate, component (a) |
| S-4.3 lead vs filter wording | T-7 | component (note present) |
| S-4.4 empty: title + one line only | T-7 | component (c) |
| S-4.4 at most 160 px | T-7 | **PRTest HITL measurement** (no jsdom gate) |
| S-4.5 map not ready | T-6, T-7 | aggregate, component (e) |
| S-4.5 BUT P/A and Center counts still render | T-6, T-7 | aggregate, component (e) |
| S-4.6 no ranking | T-6 | aggregate falsifier (count order ≠ A→Z) |
| S-4.7 show all over 10 | T-7 | component (d) |
| R-5 no filter → figures unchanged | T-1, T-3 | parity DoD |
| R-5 hints list Origin (ToC / Projects / Contributions) | T-1 | `notAffectedBy` |
| R-5 hint in Centers KPI card | T-3 | Centers (f) |
| NFR Performance: no new request | T-5, T-7 | page spec: HTTP call count unchanged on load |
| NFR Accessibility | T-7 (and T-3 `aria-disabled`) | component (b), keyboard DoD |

Defect classes (requirements §8) → gate: logic and sums → T-1, T-6 Jest; URL → T-1; two-way → T-3, T-5; templates and types → `npx ng build` in every task; layout → PRTest HITL check (§6); parity → T-1, T-3 DoD.

## 6. Rollout & verification

- [ ] PR 1 (T-1, T-2), PR 2 (T-3, T-4, T-5), PR 3 (T-6, T-7) opened in order against `staging`; each description says what to review first and links the previous and next PR, and states "payload unchanged, client only" (W3 form ↔ API ↔ Fetcher rule does not apply).
- [ ] CI green (lint, Jest, build, SonarCloud).
- [ ] **HITL on PRTest, real browser, owner** (the layout defect class has no automated gate): Nicoleta's path (New → Pending review in the Centers block) at 1280 px and 390 px; three chips; Results detail and breakdown agree; breakdown empty card under Funding = W1/W2 measured ≤ 160 px (`getBoundingClientRect().height`); strip link opens Results Center on statuses 3 and 5; screenshots saved under `docs/specs/changes/portfolio-selection-breakdown/evidence/`.
- [ ] Ticket reply to Nicoleta after PR 3: what changed, PSB-A-1 / A-2 assumptions, and PSB-OQ-1 (does she see the top bar on production).

## 7. Cleanup & follow-ups

- [ ] Spec status → shipped after validate.
- [ ] Follow-ups from design §13: contributing P/As in the breakdown (only if asked); two-lead-Center rows (server, separate ticket if it shows on prod).

## 8. Roll-back plan

1. Revert PR 3, then PR 2, then PR 1 (each is self-contained; PR 1 alone leaves a working Origin filter).
2. No migration, flag or payload to restore. Links carrying `origin=` after a revert are sanitized away; `?status=3,5` reverts to selecting nothing extra in Results Center (today's behaviour).

## Required cross-references

[`requirements.md`](./requirements.md) · [`design.md`](./design.md) · [`judgment.md`](./judgment.md) · `docs/prd.md` US-P1, AC-3 · `docs/ux-ui/design.md` §3 F3, §6, §10 · `docs/trd/trd.md` (no change) · folder guide `portfolio-overview/CLAUDE.md`.
