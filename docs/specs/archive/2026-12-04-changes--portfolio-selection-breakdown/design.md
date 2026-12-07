# Design — Portfolio overview: breakdown of the selected W3/Bilateral results (PSB)

> **Answer first:** client only. (1) `origin` becomes the **seventh** dimension of the pure filter module. The bar, URL, `matchesRow` and `notAffectedBy` pick it up through `FILTER_DIMENSIONS`; the chip labels (`filter-bar`), the Results detail Filters dropdown and the Centers KPI card hint need explicit edits. (2) The CGIAR Centers block stops owning filter state: it becomes **controlled** (reads `selection()`, emits `toggled` / `cleared`). Turning a filter on there also sets Funding = W3/Bilateral (owner, OD-1), and its donut and tiles stop being narrowed by the status and origin they control. (3) A new presentational block `selection-breakdown/` with a pure aggregate counts the W3 rows of `filteredRows()` by lead Center, project and lead P/A, and emits a toggle per entry. (4) The Results Center link sends every id of the status slot (`status=3,5` for Submitted / Pending review), and Results Center accepts a comma list. No new request, no server or payload change.

## 0. Document Control

| Field | Value |
|---|---|
| Spec path | `changes/portfolio-selection-breakdown` |
| Requirements | [`requirements.md`](./requirements.md) (approved 2026-11-27) |
| Ticket | INC-169538 |
| Type / Deliverable / Depth | Change / software / Standard |
| Approval Mode | gated |
| Owner | Santiago Sanchez |
| Status | done (archived 2026-12-04); approved by the owner 2026-11-30 after Judgment Day APPROVED |
| Verified at | `0a7eeeb69` (branch `qa-development-2026-ss`) |
| Skills | `angular-developer`, `tailwind-design-system`, `impeccable-bridge` (UI tasks), `tdd` (aggregate + filters) |

## 1A. Premise Ledger

**Count:** 19 verified · 1 refuted (P-15) · 0 `UNVERIFIED` (High 0 · Low 0). Round 1 of Judgment Day verified P-12 and P-13 at the server source and added P-17 to P-20 (`judgment.md`).
**Blast-radius triggers:** `live-path` (the design names Nicoleta's click path) · `shared-state` (the selection signal and `applyGlobal` are read by several blocks) · `consumer` (exported `FilterDimension`, `PortfolioFilterSelection`, `PORTFOLIO_STATUS_SLOTS`, Centers-block DOM hooks, and the Results Center `status` query param all change).

| # | Claim | Class | Citation (as run) | Verified at | If false | Settled by |
|---|---|---|---|---|---|---|
| P-1 | The Centers block's origin and status filters are local signals that no other block reads | location | `centers-block.component.ts:135-136` (`selectedStatus`, `origin` signals), `:169-181` (`toggleStatus` / `toggleOrigin` / `clearFilters` only set those signals) | `0a7eeeb69` | DD-3 unnecessary; spec shrinks to the breakdown (High) | — |
| P-2 | Origin is not a global dimension | existence | `portfolio-filters.ts:16` `FILTER_DIMENSIONS = ['program','project','center','typology','status','funding']` | `0a7eeeb69` | DD-1 unnecessary (High) | — |
| P-3 | Nicoleta's click reaches only the block: the page binds the Centers block with inputs only, no output | live-path | Click → `centers-block.component.html:45` `(click)="toggleOrigin('new')"` / `:115` `(click)="toggleStatus(segment.id)"` → local signal → `statusRow` (`component.ts:83`). Page `portfolio-overview.component.html:350-355`: `[selection]`, `[dimensionIndex]`, `[dimensionsVersionId]`, `[deckW3Total]`, `[deckVersionId]`, no `( )` binding | `0a7eeeb69` | Root cause elsewhere; re-diagnose (High) | — |
| P-4 | `applyGlobal` narrows the Centers rows by the **global** status today, so the donut and tiles shrink under a top-bar Status | shared-state | `centers-block.aggregate.ts:111` blanks only `center`, `funding`, `project` (when not honoured); `:113` `matchesRow(..., effective, index)`; `portfolio-filters.ts:109` status miss | `0a7eeeb69` | DD-3's "tiles never shrink" needs no change in `applyGlobal` (Low) | — |
| P-5 | Readers of the global selection: every block below, each with its mechanism | shared-state | `git grep -n -l "FILTER_DIMENSIONS\|EMPTY_SELECTION\|PortfolioFilterSelection\|FilterDimension\b" -- src cypress` from `onecgiar-pr-client/` → 25 files (the folder `CLAUDE.md` included); the four outside `portfolio-overview/` (`bilateral/.../overview-controls.component.ts`, `my-draft-results.component.ts`, `my-draft-results-filter.service.ts`, `programme-results-filter.service.ts`) define their **own** types (`git grep -n "portfolio-filters" -- pages/bilateral pages/result-framework-reporting/pages/programme-results shared` → 0 hits). Readers in folder: filter bar `filter-bar.component.ts:35` (iterates `FILTER_DIMENSIONS`) **and** `:44-58` (chip labels from a hard-coded `put(dimension, options[...])` list, so it needs `put('origin', …)`; JD-6), page chips `portfolio-overview.component.ts:259`, URL read `:152-153`, URL write `:176-178`, Centers `component.ts:115` (`notAffectedBy`), ToC `toc-kpi-block.component.ts:44`, Projects `projects-block.component.ts:56`, Contributions `contribution-requests-block.component.ts:51`, typology click `typology.click.ts:53`, detail filters `detail-filters.component.ts:11` (own `'funding'\|'status'` type) | `0a7eeeb69` | A reader not walked misses Origin (High) | — |
| P-6 | Six-key selection object literals exist in source and specs; adding a key breaks their type-check | consumer | Source: `portfolio-filters.ts:26` (`EMPTY_SELECTION`), `:239` (`sanitize`), `:312` (`parseQueryParams`). `git grep -n -l "funding: new Set" -- src` → `contribution-requests-block.component.spec.ts`, `portfolio-overview.component.spec.ts`, `portfolio-filters.spec.ts`, `portfolio-filters.ts`, `portfolio-overview.service.spec.ts` | `0a7eeeb69` | Fewer edits (Low) | — |
| P-7 | Two copy maps label dimensions and must gain `origin` | consumer | `portfolio-overview.copy.ts:71` `filters.dimensions` (read by `filter-bar.component.html:10`, page `:261`, ToC / Projects / Contributions `notAffectedText`), `portfolio-centers-block.copy.ts:30` `dimensions` (read by `centers-block.component.ts:118`) | `0a7eeeb69` | Fewer copy edits (Low) | — |
| P-8 | `PORTFOLIO_STATUS_SLOTS` labels also feed the Results detail Status column and export, so its label must not change | consumer | `git grep -n "PORTFOLIO_STATUS_SLOTS" -- src cypress` → `results-detail.rows.ts:100` (status column labels), `typology.click.ts:53` (keys only), `portfolio-filters.ts:226` (filter options) | `0a7eeeb69` | DD-2 can rename the slot directly (Low) | — |
| P-9 | Every Centers tile id maps to exactly one global status slot; 3 and 5 share `submitted` | data-env | `portfolio-status-slot.ts:12-21`: 6→approved, 2→in-qa (`:19`), 3/5→submitted (`:14`), 1→editing, 4→discontinued, 7→rejected; tile ids `centers-block.aggregate.ts:11` `[1,2,3,5,6,7,4]` | `0a7eeeb69` | Tile→slot map needs a fallback (High) | — |
| P-10 | The deck's replicated rule on page rows is `=== 1 \| '1' \| true` | data-env | `portfolio-overview.service.ts:281-282` | `0a7eeeb69` | The Origin filter total would not equal the deck's New figure (S-1.1) (High) | — |
| P-11 | Page rows carry `is_replicated`, `lead_center`, `submitter`, `submitter_short_name` and `id` | data-env | `portfolio-overview.service.ts` `RawResult`: `id` `:34`, `submitter*` `:39-41`, `is_replicated` `:51`, `lead_center` `:53` | `0a7eeeb69` | Breakdown needs another source (High) | — |
| P-12 | `lead_center` on page rows is the lead Center's CLARISA institution **acronym**, from the same `clarisa_institutions` table the dimensions map labels Centers with | data-env | `onecgiar-pr-server/src/api/results/result.repository.ts:781` `ci2.acronym as lead_center`, via `:797-802` `left join results_center rc … rc.is_leading_result = 1 and rc.is_active = 1 … left join clarisa_institutions ci2` (no LIMIT). Map labels: same file `:4607-4619` `centerLabelsSql` (both judges). Caveats: a null acronym reads as "No lead Center"; a result with two active lead rows comes back as two page rows (the service does not dedupe), so the breakdown counts rows, the same as every other block on the page | `0a7eeeb69` | Some lead Centers show but are not clickable (S-4.2 allows it) (Low) | — |
| P-13 | Project ids linked to a W3 result are Project-filter options (`w3ProjectIds`) unless the project is missing from `clarisa_projects` | data-env | `result.repository.ts:4598` `MAX(CASE WHEN r.source = 'API' THEN 1 ELSE 0 END) AS is_w3`; a page row is W3 when `r.source <> 'Result'` (`:764`, judges A and B). Caveat: a project link without a `clarisa_projects` row is in the index but not an option. The aggregate makes a project clickable only when it is an option (§5) | `0a7eeeb69` | A clicked project could be dropped on reload (Low) | — |
| P-14 | No end-to-end suite pins the Portfolio overview or Centers-block selectors | consumer | `git grep -l "portfolio-overview\|origin-new\|status-tile-" -- cypress` from `onecgiar-pr-client/` → 0 hits | `0a7eeeb69` | Add those suites to the verification (Low) | — |
| P-15 | **Refuted (JD-4).** Claimed: the folder guide's DD-7 bullet is stale. Its source shows the bullet describes the **page** status section, which does write the global selection | other | `portfolio-overview.component.ts:226-227` ("The status tiles and the donut write the GLOBAL Status selection"), `:266-268` `toggleStatus` → `data.toggleValue('status', …)`. The DD-7 bullet is kept as is; only § CGIAR Centers block changes | `0a7eeeb69` | — (already acted on: no edit to the DD-7 bullet) | — |
| P-16 | Standing rule: no ranking (no list ordered by count, no positions) | other | `portfolio-overview/CLAUDE.md` § Status section & removed rankings; § ToC KPIs "No ranking" | `0a7eeeb69` | Lists could sort by count (Low) | — |
| P-17 | The page's Results Center path sends ONE status id per slot (`submitted` → 3 only) and keeps Funding only when the selection has one | consumer | `portfolio-overview.component.ts:64-74` `STATUS_KEY_TO_ID` (`submitted: 3`); `:275-281` `viewActiveInResultsCenter` (funding only `if` selected); `:352-359` `selectedStatus.set([{ status_id: sId }])`; `:382-388` `queryParams['status'] = sId` | `0a7eeeb69` | DD-4 needs no change to the page path (High) | — |
| P-18 | Results Center reads `?status=` as ONE number and overwrites the service's status selection with it | consumer | `pages/results/pages/results-outlet/pages/results-list/results-list.component.ts:402-407` `Number(params['status'])` → `selectedStatus.set([option ?? { status_id }])`; spec `results-list.component.spec.ts:1343` pins `status: '2'` | `0a7eeeb69` | No Results Center edit needed (High) | — |
| P-19 | The page status section counts over `filteredRows()`, so under a Status filter its other segments read 0 | shared-state | `portfolio-overview.service.ts:356-377` `statusSegments` from `this.filteredRows()` | `0a7eeeb69` | DD-3 (b) could rest on parity (Low) | — |
| P-20 | The Centers row type carries the fields `matchesRow` and the origin rule read | data-env | `pages/bilateral/services/bilateral-center-result.interface.ts:16` `id`, `:30` `result_type`, `:40` `submitter`, `:41` `status_id`, `:42` `status_name`, `:67` `is_replicated: boolean` | `0a7eeeb69` | `originOf` cannot classify Centers rows (`byOrigin` / `originCounts`) (High) | — |

## 1. Summary

Origin joins the pure filter module as a seventh dimension. The Centers block becomes a controlled view of the global selection, and turning a filter on there also selects W3/Bilateral funding, so the page lists what the block shows (OD-1). A new breakdown block answers "which Centers, which projects and how many, which P/A" from rows the page already holds. The Results Center link carries every status id of the selected slot. Main trade-offs: the Centers donut and tiles stop shrinking under a Status filter (they become its control), and the Centers KPI card now shrinks when a status tile is pressed. Both are visible changes to approved behaviour (DD-3, challenged in §12).

## 2. Architecture Overview

### 2.1 Where this lives

- **Server:** none. `/api/bilateral/*` untouched, so the W3 form ↔ API ↔ Fetcher rule does not apply.
- **Client:** `pages/result-framework-reporting/pages/portfolio-overview/`, two copy files in `internationalization/`, and one consumer outside the folder: `pages/results/pages/results-outlet/pages/results-list/results-list.component.ts` (reads `?status=` as a comma list, DD-4).

### 2.2 Interaction

```mermaid
flowchart LR
  CB[Centers block<br/>origin buttons · tiles · donut] -- toggled / cleared --> PG[Page]
  BAR[Top bar · Origin] --> SVC
  BD[Breakdown block<br/>Center · Project · P/A entries] -- toggled --> PG
  PG -- toggleFromW3Block / toggleValue / clearDimension --> SVC[(PortfolioOverviewService.selection)]
  SVC -- selection --> CB
  SVC -- filteredRows + dimensions + selection --> BD
  SVC -- filteredRows --> RD[Results detail + Filters dropdown]
  SVC -- URL mirror --> URL[?status=submitted&funding=bilateral&origin=new]
  PG -- strip link --> RC[Results Center ?status=3,5&funding=bilateral&phase=]
```

## 3. Data Model Changes

None. No entity, migration or CLARISA change.

## 4. API Surface

None. No new request (NFR Performance). `/api/bilateral/*` and `/api/platform-report/*` unchanged. The only contract that widens is a client route query param: Results Center `?status=` accepts `3,5` as well as `3` (DD-4).

## 5. Business Rules (client)

| Rule | Definition | Req |
|---|---|---|
| Origin of a row | `replicated` when `is_replicated` is `1`, `'1'` or `true`; else `new`. ONE exported function `originOf` in `portfolio-filters.ts`, used by `matchesRow`, the service's `kpis()` and the Centers `byOrigin` / `originCounts` (I-6). Same results as both current rules on every value the wire carries (`0`, `1`, `'0'`, `'1'`, `true`, `false`, `null`; P-10, P-20) | R-1 S-1.1 |
| Origin matching | AND with other dimensions, OR inside; both values = no narrowing | R-1 S-1.3 |
| Tile → slot | `resolveStatusSlot({ status_id: id })`; total over the tile ids (P-9) | R-2 S-2.4 |
| W3 block click (OD-1) | A Centers-block press that turns Origin or Status **on** also sets Funding to exactly `{bilateral}` when Funding is not already exactly that, in ONE selection write. A press that turns a value **off**, and the block's Clear, never touch Funding | R-2 S-2.1, S-2.5 |
| Effective origin in the Centers block | exactly one selected value → that origin; none or both → `all` | R-2 |
| Slot → Results Center ids | `submitted` → `3,5`; `in-qa` → `2`; `editing` → `1`; `approved` → `6`; `rejected` → `7`; `discontinued` → `4`. Not a full inverse: the `editing` slot also holds Draft (8) and unknown ids (`portfolio-status-slot.ts:15,21`), which Results Center cannot be sent; known limitation, unchanged from today (`STATUS_KEY_TO_ID.editing = 1`) | S-1.4, DD-4 |
| Breakdown rows | `filteredRows()` where `fundingOf(row) === 'bilateral'`. Counts are page rows, like every other block (P-12 caveat on two lead rows) | R-4 S-4.1 |
| Lead Center bucket | trimmed `lead_center`, grouped case-insensitively; empty → "No lead Center". Clickable only when the acronym resolves to exactly one `map.centers[].code` **and** that code is a Center option (I-5) | R-4 S-4.2, P-12 |
| Project bucket | ids from `dimensionIndex.projects` for the row id; a row with none → "No project". Distinct count = size of the union. Clickable only when the id is a Project option | R-4, P-13 |
| P/A bucket | trimmed `submitter`; label `code — short name`; empty → "No lead P/A" (not clickable) | R-4 |
| Orders | Centers and projects A→Z by label (empty bucket last); P/As `naturalCodeCompare` | S-4.6 |

## 6. Frontend Plan

### 6.1 Routes

Unchanged (`/portfolio-overview`, `CheckAdminGuard`, AC-3).

### 6.2 Components & services

| Unit | Change | Req |
|---|---|---|
| `services/portfolio-filters.ts` | `origin` appended to `FILTER_DIMENSIONS` (last); `EMPTY_SELECTION`, `parseQueryParams`, `sanitize`, `PortfolioFilterOptions` gain it; `originOf(row)` exported; `matchesRow` checks origin with the row-decided dimensions; `buildOptions` returns two fixed Origin options and applies the Status label override (DD-2). `SECTION_HONOURS` unchanged: ToC, Projects and Contributions do not list origin, so `notAffectedBy` reports it; `centers` honours all at block level (the card hint is separate, below) | R-1, R-3, R-5 |
| `services/portfolio-overview.service.ts` | `kpis()` uses `originOf`. New method `toggleFromW3Block(dimension: 'origin' \| 'status', value)` applying the §5 OD-1 rule in one `selection.set` | R-1, R-2, R-5 |
| `components/filter-bar/filter-bar.component.ts` | `labels` adds `put('origin', …)` with the label prefixed by the dimension name (`${copy.dimensions.origin}: ${label}`), because the chip template renders only `chip.label`; the chip reads "Origin: New" (JD-6; amended 2026-11-30 at the T-2 gate) | R-1 S-1.1 |
| `components/detail-filters/` | `DetailFilterDimension` = `'funding' \| 'status' \| 'origin'`; new inputs `originOptions` / `originSelected`; a third section "Origin"; the count includes it (JD-3) | R-1 (§4 in scope) |
| `components/centers-block/` | Controlled (DD-3). Removed: `selectedStatus`, `origin`, `toggleStatus`, `toggleOrigin`, `clearFilters`, `showResultsCenterLink`, `resultsCenterParams`, the strip link and `RouterLink`. New outputs `toggled({ dimension: 'origin' \| 'status', value })` (tile / donut segment → its slot key; origin button → `new` / `replicated`) and `cleared()`. Derived from `selection()`: `selectedSlots`, the effective origin, `aria-pressed` (origin button: value selected; tile: its slot selected, so `submitted` presses tiles 3 and 5), `visibleStatusIds` (base ids, ids with count > 0, and every id whose slot is selected), donut highlight (every segment whose slot is selected), strip label (origin labels, then slot labels from the shared pure helper `statusSlotLabel(key)` in `portfolio-filters.ts` — `copy.filters.statusOptionLabels` first, slot label as fallback, the same helper `buildOptions` uses — joined by " · "; shown when origin or status is active). New input `interactive` (page binds `hasFigures()`): when false, origin buttons and tiles render `disabled` + `aria-disabled="true"`, the donut click is ignored, and nothing is emitted. New `cardNotAffectedText` = "Not affected by: Origin" inside the KPI card when origin is active (JD-2) | R-2, R-5, S-1.4 |
| `components/centers-block/centers-block.charts.ts` | `buildStatusDonutOption` takes a set of selected ids instead of one id | R-2 S-2.4 |
| `components/centers-block/centers-block.aggregate.ts` | `applyGlobal` gains a mode: `tiles` blanks `status` and `origin` (then `byOrigin` with the effective origin); `card` blanks `origin` only. `isReplicatedRow` delegates to `originOf` | R-2 S-2.2 |
| `components/selection-breakdown/` **new** | `selection-breakdown.aggregate.ts` (pure, the §5 rules) + `selection-breakdown.component.{ts,html}` (presentational, `OnPush`). Inputs: `rows`, `index` (`DimensionIndex \| null`), `map`, `mapStatus`, `selection`, `projectOptions`, `centerOptions`, `pending`. Output `toggled({ dimension: 'program' \| 'project' \| 'center', value })`. Local view state: one "Show all" flag per list | R-4 |
| `portfolio-overview.component.ts` / `.html` | Centers `(toggled)` → `data.toggleFromW3Block`, `(cleared)` → `clearDimension('origin')` + `clearDimension('status')`; the block's `[interactive]` is bound to `hasFigures()`, and the handlers are also no-ops unless `hasFigures()` (I-10, A2-1/B2-2). Results detail Filters dropdown: origin inputs bound, `(cleared)` also clears origin. Breakdown mounted **between Contribution requests and Results detail**, under the Results detail condition. `navigateToResultsCenter` sends every id of the slot (§5) to `selectedStatus` and as `status=3,5` | R-1, R-2, R-4, S-1.4 |
| `pages/results/.../results-list/results-list.component.ts` | `?status=` parsed as a comma list (`3` and `3,5` both valid); each piece kept only when it is a positive integer, then resolved to its option; other pieces dropped (`?status=3,` selects 3 only) | DD-4 |
| Copy | `portfolio-overview.copy.ts`: `filters.dimensions.origin` = "Origin", `filters.originOptions` (New / Replicated), `filters.statusOptionLabels.submitted` = "Submitted / Pending review", detail-filters `origin` heading, group `breakdown` (title, lead-vs-filter note, list headings, distinct-projects line, empty, loading, unavailable, show all / show fewer, "No lead Center", "No project", "No lead P/A"). `portfolio-centers-block.copy.ts`: `dimensions.origin`, `cardNotAffected` | R-1, R-3, R-4, R-5 |
| `portfolio-overview/CLAUDE.md` | Origin dimension; § CGIAR Centers block rewritten (controlled, OD-1 rule, no block link, card hint); breakdown block; the § Global filters DD-7 bullet is **kept** (P-15 refuted) | — |

### 6.3 Design system usage

- **Page mode:** product dashboard (`docs/ux-ui/design.md` §3 F3). **Environment class:** set by `impeccable-bridge` Step 0 at execute; recorded in the task's `Design route:` line.
- **Direction:** no new visual language. The breakdown is one neutral card (`--pr-surface-card`, `--pr-border`, radius 12, padding 20) like the Centers status card; three columns at `lg` (`grid-cols-1 lg:grid-cols-3`), one column below.
- **Entries:** full-width `<button aria-pressed>` rows reusing the Centers tile pressed/unpressed classes; label left (truncate + `title`), count right (`pr-figure-sm tabular-nums`). Non-clickable entries are plain rows in `--pr-text-muted`. No bars (bars invite ranking, S-4.6). The pressed tint (`--pr-color-primary-50`) follows the existing Centers tiles and origin buttons; it is a precedent deviation from UI rule 7 (neutral content surfaces), applied only to a pressed control, never to a card.
- **Empty state (S-4.4):** the card shows its title and one empty line; the note, the three lists and every count are not rendered; the card's rendered height is at most 160 px.
- **Focus:** `focus-visible:outline-none focus-visible:shadow-[var(--pr-focus-ring)]` (the token is a box-shadow value). **Text:** 12.5–13 px, headings `h3` 14 px bold.
- Tailwind px utilities and tokens only; no new SCSS (UI rules 7–13).

### 6.4 Real-time

None.

## 7. Security & Authorization

Unchanged: admin route, `CheckAdminGuard`; no new data reaches the browser; nothing logged.

## 8. Performance & Capacity

One more `computed` over `filteredRows()` (≤ ~300 open-phase rows; 259 on PRTest per the folder guide). O(rows × projects per row). No request.

## 9. Observability

None (client view change).

## 10. Testing Plan

| Layer | What | Defect class |
|---|---|---|
| Jest pure | `portfolio-filters.spec.ts`: `originOf` on every wire value, origin match, OR/AND, URL round-trip, sanitize `origin=foo`, `notAffectedBy` lists origin for toc/projects/contributions, `resultsCenterLinkable` false with origin, Status option label override | logic, URL |
| Jest pure | `selection-breakdown.aggregate.spec.ts`: mixed-origin, multi-project, no-lead, no-project, unresolved and duplicate acronyms, Center not an option, project not an option; sums; orders; clickability | counts |
| Jest pure | `centers-block.aggregate.spec.ts` + `centers-block.charts.spec.ts`: `applyGlobal` modes; donut highlight with a set of ids | wiring |
| Jest service | `toggleFromW3Block`: on adds `{bilateral}` (from empty, from `{w1w2}`, from both); off keeps Funding; one write | OD-1 |
| Jest component | Centers block: emits `toggled` / `cleared`; pressed from input (`submitted` presses 3 and 5 and shows both tiles at 0); multi-slot selection from a typology click; strip label "New · Submitted / Pending review"; `interactive = false` disables the controls and emits nothing; card hint with origin; no Results Center link | two-way |
| Jest component | Filter bar chip "Origin: New"; detail-filters Origin section and count | labels |
| Jest component | Breakdown: lists, empty (title + one line only), pending, map loading / error, show all at 11 entries, `aria-pressed`, non-clickable entries | states, a11y |
| Jest page | Centers `(toggled)` → `toggleFromW3Block`; no-op before `hasFigures()`; `(cleared)` → two `clearDimension`; detail-filters `(cleared)` clears origin; breakdown mount rule; link sends `3,5`; parity with no filter | parity |
| Jest results-list | `?status=3` (unchanged) and `?status=3,5` → two selected statuses; `?status=3,x` and `?status=3,` → one | contract |
| Build | `npx ng build` (template type-check) | compile |
| Manual | PRTest real browser, Nicoleta's path, 1280 px and 390 px, empty-state height, screenshots (HITL) | layout |

## 11. Backwards Compatibility

- Existing links without `origin=` behave as today; `?status=3` still works in Results Center. Links with a Centers-block state never existed (local state), so nothing to migrate.
- Visible changes, intended:
  - Centers clicks now filter the page and add Funding = W3/Bilateral (R-2, OD-1).
  - A Status filter no longer shrinks the Centers donut and tiles; the page status section still does (DD-3).
  - The Centers KPI card shrinks when a status tile is pressed (it already did under a top-bar Status).
  - The block's own Results Center link is gone; the page strip link now carries Pending review (DD-4).
  - The "N W3 results have no Center" note hides after any Centers-block press (it requires no active filter).

## 12. Design Decisions

### PSB-DD-1 — Origin is the seventh dimension, last in bar order

Added to `FILTER_DIMENSIONS` so the readers that iterate it (bar controls, URL read/write, `notAffectedBy`, page chips; P-5) get Origin without per-reader code. Readers that list dimensions by hand get explicit edits: the filter-bar chip labels, the Results detail Filters dropdown, the Centers card hint. Values `new` / `replicated`. Last position keeps the existing six in their order, so existing links and chips are unchanged. Rule from P-10, so S-1.1's parity holds. **Rejected:** a Centers-only origin param (keeps the gap Nicoleta hit).

### PSB-DD-2 — "Submitted / Pending review" is a filter-option label, not a slot rename

`buildOptions` takes the label from `copy.filters.statusOptionLabels` when present, else the slot label. `PORTFOLIO_STATUS_SLOTS` is unchanged because the Results detail Status column and the export read it (P-8), and R-3 keeps them. The Results detail **Filters dropdown** shows the new label: it is the global filter (bound to `data.options().status`), not a row label (I-8).

### PSB-DD-3 — Centers block becomes controlled; its donut and tiles ignore the status and origin they control; a press adds W3 funding

The block emits; the page writes the service through `toggleFromW3Block` (OD-1, owner 2026-11-28). Without the funding rule, a press would also keep W1/W2 rows of that status, and the page totals would not match the tile pressed. Pressed state = the selection. Donut/tiles: global selection minus `status` and `origin`, then the effective origin. The control never collapses to one tile (S-2.2) and still honours origin. KPI card: global selection minus `origin` (CNR-DD-4 kept: the card is the origin control), with its own "Not affected by: Origin" hint (R-5). The card honours Status, so a tile press now shrinks it, as a top-bar Status already did.
**Reversion challenge (Step 2.3), "what does removing the status narrowing break?"** (a) Centers spec cases that assert the donut shrinks under a global Status are rewritten in PSB-T-2, intentionally. (b) A user who filters Status sees every Centers tile, with the selected ones pressed, while the page status section (`filteredRows()`, P-19) shows 0 on the other segments. The two status views now differ on purpose: the Centers tiles are a control (S-2.2), the page section is a filtered figure. (c) The `noCenterCount` note hides after a block press (§11). No unaddressed breakage.

### PSB-DD-4 — The block's own "View in Results Center" link is removed; the page link carries every id of the slot

The block link carried one status id and no `phase=`, against the folder rule that every Results Center link carries `phase`. The page strip's link (`navigateToResultsCenter`) carries `phase` and, with OD-1, `funding=bilateral`. It used to send one id per slot (P-17), and Results Center read one id (P-18). Both widen: the page sends every id of the slot (`submitted` → `3,5`), and Results Center parses a comma list. `resultsCenterLinkable` hides the link when Origin is active (origin is not in its allowed list), which satisfies S-1.4.
**Reversion challenge, "what does removing this break?"** (a) Specs asserting `resultsCenterParams()` / the block link are removed with it. (b) Users lose a link beside the tiles; the page strip shows the same selection with the link, plus "Show N results ↓". (c) Pending review alone (without New): it gives Status `submitted` + Funding W3, so the strip link opens Results Center on W3/Bilateral, statuses 3 and 5, open phase. That is wider than the old link (5 only) but matches the slot the page counts. On Nicoleta's full S-2.1 path (New + Pending review) Origin is active, so S-1.4 hides the link, as before. (d) Other callers of Results Center that send a single `status` are unchanged. No unaddressed breakage.

### PSB-DD-5 — The breakdown is a presentational block over a pure aggregate

All counting in `selection-breakdown.aggregate.ts` (Jest, no TestBed); the component only renders and emits. Same split as `typology.aggregate.ts` / `results-detail.rows.ts`. Clickability is decided in the aggregate (resolved code and option present), so the template has no rules.

### PSB-DD-6 — Placement and mount rule

Between Contribution requests and Results detail, under the same condition as Results detail: it describes the same rows, and the no-match panel already covers 0 rows. While `filtersPending()` it shows its loading line. The strip's "Show N results ↓" target is unchanged.

### PSB-DD-7 — Lead Center counts, global Center filter matches lead + contributing

The breakdown counts by lead (one bucket per row, so sums close, S-4.1). Clicking a Center sets the global Center filter, which also keeps results that Center contributes to. The block says so in one line (S-4.3; the scope mismatch behind INC-168764, proposal R-1).

## 12A. Budget (tripwire)

| Measure | Expected |
|---|---|
| Tasks | 7 |
| LOC | ~1,250 (≈ 550 production + 700 tests) |
| Review rounds | 9 (7 + 2 margin; DD-3 rewrites approved Centers behaviour) |

## 13. Open Gaps & Follow-ups

| ID | Gap | Owner |
|---|---|---|
| PSB-A-1 / A-2 | Lead P/A only; linked CLARISA projects | Owner, at ticket reply |
| — | Contributing P/As in the breakdown | Out of scope (follow-up if Nicoleta asks) |
| — | `results-detail.rows.ts` keeps its own W3 string test (folder guide T-1 advisory) | Out of scope |
| — | A result with two active lead Centers appears as two page rows (P-12); every block counts it twice | Out of scope; server query, separate ticket if it occurs on prod |

## Required cross-references

`docs/prd.md` US-P1, AC-3 · `docs/ux-ui/design.md` §3 F3, §6, §10 · `docs/trd/trd.md`: no change · folder guide `portfolio-overview/CLAUDE.md` · related specs: `portfolio-overview-revamp/global-filters`, `centers-new-vs-replicated`, `archive/2026-11-23-changes--portfolio-graphs-clarity` · review: [`judgment.md`](./judgment.md).
