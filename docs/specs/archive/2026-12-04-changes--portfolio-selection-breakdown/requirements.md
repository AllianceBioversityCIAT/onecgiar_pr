# Requirements — Portfolio overview: breakdown of the selected W3/Bilateral results (PSB)

> **Answer first:** three behaviours. (1) **Origin** (New / Replicated) becomes a page-wide filter. (2) The CGIAR Centers block's **New / Replicated** buttons and **status tiles** write the page-wide selection instead of keeping their own. (3) A new **Breakdown of the selection** block counts the W3/Bilateral results of the current selection by **lead Center**, **project** and **lead P/A**, and each entry can be clicked to filter by it. Client only, with no new request.

## 1. Document Control

| Field | Value |
|---|---|
| Module / sub-feature | `result-framework-reporting` › `portfolio-overview` |
| Spec path | `changes/portfolio-selection-breakdown` |
| Ticket | INC-169538 (Freshservice, Nicoleta Trifa, 2026-11-26) |
| Type | Change |
| Deliverable | software |
| Depth | Standard |
| Approval Mode | gated |
| Owner | Santiago Sanchez |
| Status | done (archived 2026-12-04); approved (owner, 2026-11-27); amended 2026-11-28 by Judgment Day round 1 (S-2.1, S-2.3, new S-2.5 from OD-1, R-3 + S-3.1, S-4.4) |
| Source | `proposal.md` (approved 2026-11-26), Option A |

## 2. Context

Nicoleta wants the W3/Bilateral results that are **new** and **pending review**, broken down by Center, project and P/A. On the Portfolio overview she pressed "New" and "Pending review" in the CGIAR Centers block, and nothing else changed. Those two controls are local to the block (`centers-block.component.ts:136` `origin = signal('all')`, `:169` `toggleStatus`). Origin is not one of the six global dimensions (`portfolio-filters.ts:16`). The per-result Center, project and P/A data is already on the page: Results detail columns `results-detail.rows.ts:185-201`, and the dimensions map `PortfolioResultDimensions` (`shared/interfaces/portfolio-result-dimensions.interface.ts:32`). It is shown only as rows, never as counts.

- PRD: refines **US-P1** (PMU lead tracks submission progress) for the admin-only Portfolio overview; **AC-3** (the screen stays `CheckAdminGuard`-gated).
- UX: `docs/ux-ui/design.md` §3 F3 (PMU lead oversees submission), §6 *Empty / error / loading*, §10 accessibility.
- TRD: client only. No endpoint, entity or payload change. `/api/bilateral/*` is untouched, so the root-guide W3 form ↔ API ↔ Fetcher rule does not apply.

## 3. Glossary

| Term | Meaning here |
|---|---|
| Selection | The page-wide filter state (`PortfolioOverviewService.selection`), mirrored in the URL |
| Origin | `new` (not replicated) or `replicated` (`is_replicated` ∈ `1 \| '1' \| true`), the same rule the KPI deck and Centers block use |
| Status slot | One of the six global status keys (`editing`, `in-qa`, `submitted`, `approved`, `rejected`, `discontinued`). `submitted` covers status 3 **and** 5 (Pending review) (`portfolio-status-slot.ts:14`) |
| W3 row | A page row whose `fundingOf(row)` is `bilateral` |
| Lead Center / lead P/A | The row's `lead_center` / `submitter` (role 1), the values Results detail shows |

## 4. In Scope / Out of Scope

**In scope**
- Origin as a global dimension: top bar, chips, URL, Results detail Filters dropdown, every row-driven block.
- The Centers block's origin buttons and status tiles/donut read and write the global selection.
- The new Breakdown of the selection block.
- Copy, folder `CLAUDE.md`.

**Out of scope**
- Server or payload changes; new requests.
- Making ToC KPI, Projects or Contribution requests honour more dimensions. Their "Not affected by" hints stay as they are.
- Contributing P/As in the breakdown.
- Rankings or charts that compare Centers or P/As. The standing "no ranking" rule applies.
- Relabelling status in Results detail or the export.

## 5. Personas Affected

| Persona | What changes |
|---|---|
| PMU / portfolio lead, platform admin | Can slice W3 results by origin + status from any control and read counts by Center, project and P/A on screen |

## 6. Functional Requirements

### PSB-R-1 — Origin is a global filter (MUST)

The system SHALL offer **Origin** (New, Replicated) as a seventh page-wide filter dimension, applied to every block that honours row-level dimensions (KPI deck, status, typology, Results detail, breakdown), mirrored in the URL as `origin=` and shown as a removable chip.

#### Scenario 1.1: Filter by New from the top bar
- GIVEN the Portfolio overview with results of both origins
- WHEN the admin selects Origin = New in the top bar
- THEN only non-replicated results are counted in the KPI deck, status section, typology and Results detail
- AND a chip "Origin: New" appears, and the URL carries `origin=new`
- AND IT MUST use the same replicated rule as the KPI deck, so the filtered total equals the deck's "New" figure for the same selection

#### Scenario 1.2: Link round-trip
- GIVEN the URL `?origin=new&status=submitted&funding=bilateral`
- WHEN the page loads
- THEN the three filters are active and the counts match applying them by hand
- BUT an unknown origin value (`origin=foo`) MUST be dropped silently, as the other dimensions do today

#### Scenario 1.3: Both values
- GIVEN Origin = New and Replicated both selected
- THEN the result set equals the one with no origin filter (OR inside a dimension)

#### Scenario 1.4: Results Center link
- GIVEN Origin is active
- THEN "View in Results Center" is NOT offered (Results Center cannot filter by origin)

### PSB-R-2 — Centers block controls write the global selection (MUST)

The CGIAR Centers block's New / Replicated buttons and its status tiles and donut segments SHALL toggle the page-wide Origin and Status filters. Their pressed state SHALL reflect the page-wide selection.

#### Scenario 2.1: Nicoleta's path
- GIVEN no filter is active
- WHEN the admin presses **New** and then the **Pending review** tile in the CGIAR Centers block
- THEN the page selection holds Origin = New, Status = Submitted / Pending review and Funding = W3/Bilateral
- AND the top strip shows the three chips, and Results detail lists only those results
- AND the Centers block shows both controls pressed

#### Scenario 2.2: The control does not shrink
- GIVEN Status = Submitted / Pending review is active
- THEN the Centers block's tiles and donut still show every status with its count (the selected one marked pressed), and the W3/Bilateral card's New / Replicated counts stay unfiltered by origin
- BUT the donut and tiles MUST still honour the selected origin, as they do today

#### Scenario 2.3: Toggle off and clear
- GIVEN a status pressed in the Centers block
- WHEN the admin presses it again, or presses the block's Clear
- THEN that status (Clear: origin and status) leaves the page selection
- BUT Clear MUST NOT remove Program, Project, Center, Typology or Funding, including a Funding value the block added (Scenario 2.5)

#### Scenario 2.4: Two-way
- GIVEN the admin sets Status = Submitted from the top bar or the page's status section
- THEN the Centers block shows its Submitted and Pending review tiles pressed (both map to that slot)

#### Scenario 2.5: A Centers press selects W3/Bilateral (owner decision OD-1, 2026-11-28)
- GIVEN Funding is empty, or holds W1/W2
- WHEN the admin turns on an origin or a status in the CGIAR Centers block
- THEN Funding becomes exactly W3/Bilateral in the same change, so the page counts the same kind of results the block shows
- BUT turning a value off in the block MUST NOT change Funding
- AND IT MUST write the selection once (one URL update)

### PSB-R-3 — Status option names Pending review (MUST)

The global Status filter option and chip for the `submitted` slot SHALL read **"Submitted / Pending review"**, so a W3 user recognises the tile they pressed. This includes the Results detail **Filters dropdown**, which edits the same global filter. The row labels in the Results detail Status column and in the export stay unchanged.

#### Scenario 3.1: Results Center link carries Pending review
- GIVEN Status = Submitted / Pending review and Funding = W3/Bilateral, no other dimension
- WHEN the admin follows "View in Results Center"
- THEN Results Center opens on the open phase, W3/Bilateral, with statuses Submitted **and** Pending review selected
- BUT a Results Center link that carries one status (as other pages send today) MUST keep working unchanged

### PSB-R-4 — Breakdown of the selection (MUST)

The page SHALL show a **Breakdown of the selection** block, placed before Results detail, built from the W3 rows of the current selection. It has three lists:

| List | Counts | Order |
|---|---|---|
| By lead Center | results per lead Center; results with none under "No lead Center", last | A→Z by label |
| Projects | the number of distinct projects, then results per project; results with no project under "No project", last | A→Z by label |
| By lead P/A | results per lead P/A | natural code order |

#### Scenario 4.1: Nicoleta's three questions
- GIVEN Origin = New and Status = Submitted / Pending review
- THEN the block lists the lead Centers with their result counts, the distinct project count with results per project, and the lead P/As with their counts
- AND IT MUST count only W3 rows of the current selection; the Center counts and the P/A counts each sum to that number of W3 rows

#### Scenario 4.2: Click to filter
- GIVEN the block
- WHEN the admin clicks a P/A, project or Center entry
- THEN that value toggles in the matching page filter (Program, Project, Center)
- AND the block, Results detail and every honouring block update
- BUT an entry with no filter value ("No lead Center", "No project", a lead Center the map cannot resolve) MUST NOT be clickable

#### Scenario 4.3: Lead vs filter wording
- THEN the block states in plain words that Centers are counted by **lead** Center, and that filtering by a Center also keeps results it contributes to

#### Scenario 4.4: No W3 rows
- GIVEN a selection with no W3 rows (for example Funding = W1/W2)
- THEN the block shows its title and one empty-state line, and nothing else: no note, no lists, no counts (at most 160 px tall)

#### Scenario 4.5: Map not ready
- GIVEN the dimensions map is loading or failed
- THEN the Projects list shows a loading or "Unavailable" line, and Centers that need the map to be clickable are shown but not clickable
- BUT the P/A list and Center counts MUST still render from the page rows

#### Scenario 4.6: No ranking
- THEN no list is ordered by count and no position or rank is shown

#### Scenario 4.7: Long lists
- GIVEN more than 10 entries in a list
- THEN the first 10 show, with a "Show all (N)" toggle

### PSB-R-5 — Nothing else moves (MUST)

With no filter active, every figure on the page SHALL equal today's. Blocks that do not honour Origin (ToC KPI, Projects, Contribution requests, Centers-block KPI card) SHALL list Origin in their "Not affected by" hint when it is active, the same way they list other dimensions.

## 7. Non-Functional Requirements

| Dimension | Target |
|---|---|
| Performance | No new HTTP request (count of requests on load unchanged); breakdown computed from in-memory signals |
| Accessibility | Breakdown entries are buttons with `aria-pressed`; counts mono + tabular; focus ring `--pr-focus-ring`; lists have headings |
| i18n | All strings in `internationalization/portfolio-overview.copy.ts` |
| Design | Tokens only, Tailwind px utilities, no new SCSS, neutral content surfaces (UI rules 7–13) |
| Security | Admin-only route unchanged (AC-3) |

## 8. Defect Classes And Gates

| Defect class | Gate |
|---|---|
| Wrong count or filter logic (origin rule, sums, OR/AND) | Jest on pure seams (`portfolio-filters.ts`, the breakdown aggregate) with mixed-origin, multi-project, no-Center fixtures |
| URL round-trip / sanitize | Jest on `toQueryParams` / `parseQueryParams` / `sanitize` |
| Two-way wiring (Centers block ↔ selection) | Jest component specs (output emitted, pressed state from input) + page spec (output → `toggleFromW3Block`) |
| Template binding / type errors | `npx ng build` (Jest does not type-check templates) |
| Layout, readability, long lists on a real page | **No automated gate.** Substitute: a real-browser check on PRTest at the HITL pause (owner) with screenshots, using Nicoleta's path |
| Figures unchanged with no filter | Jest parity on the service (`kpis`, `statusSegments`, `filteredRows` identity) + the PRTest check |

## 9. Requirement ID Index

| ID | Title | Strength |
|---|---|---|
| PSB-R-1 | Origin is a global filter | MUST |
| PSB-R-2 | Centers block controls write the global selection | MUST |
| PSB-R-3 | Status option names Pending review | MUST |
| PSB-R-4 | Breakdown of the selection | MUST |
| PSB-R-5 | Nothing else moves | MUST |

## 10. Assumptions And Open Questions

| ID | Item | Default if unanswered |
|---|---|---|
| PSB-A-1 | "Which P/A they were sent to" = lead P/A (the reviewing P/A for W3) | Lead only (proposal OQ-2) |
| PSB-A-2 | "Projects" = CLARISA bilateral projects linked to the result (dimensions map) | Linked projects (proposal OQ-3) |
| PSB-OQ-1 | Does Nicoleta see the six-filter top bar on production? | Check in the ticket reply. It does not block this spec |
