# Proposal — Portfolio overview: breakdown of the selected W3/Bilateral results (PSB)

> **Answer first:** Nicoleta clicks "New" and "Pending review" in the CGIAR Centers block, and nothing else on the page changes, because those two filters are local to that block. Most of the data she asks for already exists further down the page, in the Results detail list and its export. Recommended path (Option A): make those two clicks write the **page-wide** selection, add **Origin (New / Replicated)** as a global filter, and show a compact **"Breakdown of the selection"** block (by Lead Center, Project and P/A) above Results detail. No new endpoint.

## 1. Document Control

| Field | Value |
|---|---|
| Spec path | `changes/portfolio-selection-breakdown` |
| Slug | `portfolio-selection-breakdown`, derived from the free-text argument |
| Ticket | INC-169538 (Freshservice), reported by Nicoleta Trifa (CGIAR System Organization), 2026-11-26 |
| Requirement source | Ticket text and screenshot only (owner answer, 2026-11-26) |
| Type | Change |
| Deliverable | software |
| Approval Mode | gated |
| Owner | Santiago Sanchez |
| Related specs | `archive/2026-11-23-changes--portfolio-graphs-clarity` (INC-168764), `portfolio-overview-revamp/global-filters`, `…/filtered-detail-export`, `centers-new-vs-replicated` |
| Depends on | none (PGC is already on `origin/master`: `git branch -r --contains 9d2ac1791`) |
| Parallel-safe | yes. Client-only, `portfolio-overview/` folder only |

## 2. Intent

Let a portfolio admin pick a slice of W3/Bilateral results (for example **New + Pending review**) and read, on the same page and without exporting, **which Centers** created them, **which projects and how many**, and **which P/A** they were sent to.

## 3. Problem / Current Behavior

What Nicoleta asks for, set against what the screen does today:

| Nicoleta's statement | What the screen does today | Evidence |
|---|---|---|
| "I can only click on these" (New, Pending review) | Both are **local** signals of the Centers block: `origin = signal('all')` and `toggleStatus`. They drive only that block's donut and tiles | `components/centers-block/centers-block.component.ts:136`, `:169`, `:174` |
| "many of the graphs below are not affected by the filters" | True for the Centers-block clicks: no other block reads them. Global filters reach KPI, status, typology and Results detail; Projects and ToC KPI honour only some dimensions; Centers ignores Center and Funding | portfolio-overview `CLAUDE.md` § Global filters (`SECTION_SOURCE`, `notAffectedBy`) |
| "The filters at the top … only the funding source" | The top bar has **six** dimensions: Program, Project, Center, Typology, Status, Funding. She probably did not connect them with the block she was using. `UNVERIFIED — confirm at source before relying on it`: check what she sees on production | `services/portfolio-filters.ts:16` |
| Centers / projects / P/A of the slice | Results detail lists the filtered rows with columns **P/A, Origin, Lead Center, Contributing Centers, Projects**, and exports them. It shows rows, not counts, and it is the last block of a ~4,600 px page | `components/results-detail/results-detail.rows.ts:185-201`; `CLAUDE.md` § Strip jump link |
| "New" as a filter | **Origin is not a global dimension.** The page cannot filter by New or Replicated outside the Centers block | `FILTER_DIMENSIONS` at `portfolio-filters.ts:16` |
| "Pending review" | The global status slot `submitted` covers status 3 and status 5 (Pending review). For W3 it is the same bucket the Centers tile shows | `services/portfolio-status-slot.ts:14` |
| "To which P/A" | The Results detail `P/A` column is `submitter`, the **lead** P/A (role 1). Contributing P/As are not shown | `results-detail.rows.ts:130` |

## 4. Proposed Outcome

1. Clicking **New / Replicated** or a **status tile** in the CGIAR Centers block updates the **page-wide** selection (chip in the top strip, URL, Results detail), the same way the Typology P/A tab already does.
2. **Origin** (New / Replicated) becomes a seventh global filter in the top bar.
3. A new **"Breakdown of the selection"** block (W3/Bilateral rows of the current selection) answers three questions with counts:
   - results by **Lead Center**
   - **projects**: distinct count, plus results per project
   - results by **P/A** (lead)

   Each count is clickable and adds that Center, Project or P/A to the selection.
4. The "Show N results ↓" jump and the export keep working on exactly that slice.

## 5. Scope

- Client only: `onecgiar-pr-client/src/app/pages/result-framework-reporting/pages/portfolio-overview/`.
- Add `origin` to the global selection: filter bar, URL mirror (`?origin=`), chips, `matches()`, and the Results detail Filters dropdown.
- Make the Centers block **read and write** the global `origin` and `status` instead of its local signals. Keep the visible behaviour (tiles, donut, strip) and the DD-4 rule (KPI totals unfiltered).
- New presentational block `selection-breakdown`, computed from `data.filteredRows()` plus the existing `dimensionIndex` (projects / centers map). No new HTTP.
- Copy in `internationalization/portfolio-overview.copy.ts`; tokens only; update the folder `CLAUDE.md`.

## 6. Non-Goals

- Full cross-filtering of **every** chart. ToC KPI stays W1/W2 only; Projects and Contribution requests keep their own data paths and their documented "Not affected by" hints.
- New server endpoints or payload changes. `/api/bilateral/*` is untouched, so the W3 form ↔ API ↔ Fetcher rule does not apply.
- Contributing P/As in the breakdown (see OQ-2).
- Charts that compare Centers or P/As against each other. "No ranking" is a standing stakeholder rule (`CLAUDE.md` § Removed rankings). The breakdown lists counts in A→Z or code order and shows no positions.

## 7. Affected Users, Systems, And Specs

| Item | Impact |
|---|---|
| Persona | PMU / portfolio lead, platform admin (screen is `CheckAdminGuard`-gated) |
| Client | `portfolio-filters.ts`, `portfolio-overview.service.ts`, `filter-bar/`, `detail-filters/`, `centers-block/`, new `selection-breakdown/`, page template, copy, `CLAUDE.md` |
| Server | none |
| Specs touched by rule changes | `centers-new-vs-replicated` (origin becomes global), `global-filters` (seventh dimension) |

## 8. Visual Reference

- Source: None
- Location: n/a
- Notes: owner declined a mockup. The breakdown reuses existing patterns: the bar-list rows of the Projects / ToC KPI blocks, mono tabular counts and the existing chips. The layout is fixed in `/akili-specify`.

## 9. Requirement Delta Preview

### ADDED Requirements

- Global filter dimension **Origin** (`new` | `replicated`, `is_replicated` rule unchanged), in the bar, URL, chips and Results detail dropdown.
- **Breakdown of the selection** block: W3/Bilateral rows of `filteredRows()` counted by Lead Center, distinct Project (with results per project) and lead P/A. Each entry toggles the matching global filter. Hidden or empty-state when the selection has no W3 rows.

### MODIFIED Requirements

- Centers block origin buttons and status tiles/donut **write the global selection** (`toggleValue('origin' | 'status', …)`) instead of local signals. Its active-filter strip reflects the global state.
- "View in Results Center" link rule: still hidden when Origin is active, because Results Center cannot filter by origin.

### REMOVED Requirements

- The Centers block's **local** `origin` and status signals. The blocks no longer filter independently.

## 10. Approach Options

| Option | What | Cost | Answers her 3 questions on screen? |
|---|---|---|---|
| **A. Wire + breakdown (recommended)** | Origin becomes global; the Centers clicks write the global selection; a new breakdown block | Medium, client-only, ~4–5 tasks | Yes, with counts |
| B. Reply only | Explain the top bar plus the Results detail export (filter Funding = W3, Status = Pending review, export, pivot in Excel). No code | Minimal | No. She does it in Excel and still cannot filter "New" |
| C. Full cross-filtering | Every block, including Projects and Contribution requests, honours every dimension. Server endpoints need filter params | Large, client + server + payload changes | Yes, but changes the meaning of several approved figures |

**Why A:** it closes the two real gaps (the local filters and the missing Origin dimension) and adds the one view she lacks (counts by Center, Project and P/A). It uses data the page already holds, so no new endpoint and no payload contract change. Option B can ship as the immediate ticket reply while A is built.

## 11. Recommended Approach

Option A, plus an interim reply to Nicoleta on INC-169538 that explains today's route: top bar → Funding W3 + Status, then Results detail → Export.

## 12. Risks, Dependencies, And Open Questions

| ID | Item |
|---|---|
| R-1 | **Center scope mismatch.** The Centers block counts per Center feed (lead + contributing, deduped); the global Center filter matches lead + contributing per result; the Typology Center tab is lead-only. The breakdown must state its rule ("by Lead Center") or the three numbers will look contradictory, which is what INC-168764 was about |
| R-2 | Moving the Centers filters to global changes DD-4 / DD-7 behaviour and its tests. Origin pressed in the Centers block now also filters KPI, typology and Results detail. Intended, but it is a visible change |
| R-3 | The Project dimension needs `dimensionIndex` ready. The breakdown needs a loading or "unavailable" state, like the Results detail Projects column |
| OQ-1 | Does Nicoleta see the six-filter top bar on **production**? If not, the problem is a deploy problem first (`UNVERIFIED`) |
| OQ-2 | "To which P/A were they sent": the **lead** P/A only (the reviewing P/A for W3), or contributing P/As too? Proposal assumes lead only |
| OQ-3 | Does she need "projects" as the CLARISA bilateral project linked to the result (dimension map), or the project's mapped P/As? Proposal assumes the former |

## 13. Success Criteria

- Pressing **New** and then **Pending review** in the Centers block shows both chips in the top strip, and every block that honours Origin / Status updates.
- With that selection, the breakdown shows counts by Lead Center, the distinct project count with results per project, and counts by lead P/A. Each sum is consistent with the Results detail count of W3 rows.
- `?origin=new&status=submitted&funding=bilateral` reproduces the view from a link.
- No change to any figure when no filter is active (parity with today: totals 991 / 133 / 0 on PRTest).

## 14. Next Step

```text
/akili-specify changes/portfolio-selection-breakdown
```
