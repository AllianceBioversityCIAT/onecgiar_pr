# bilateral-results-list

**Verified:** 2026-12-16 · branch feature/itsm-1927-rejection-rationale-export · CSV rejection columns (RRX-R-1) + MDS Summary rejection columns (RRX-R-2) · prior: 2026-12-07 · branch qa-development-2026-ss · Export menu keyboard handling moved to `shared/utils/menu-keyboard.util.ts` (SonarCloud duplication on release PR #819; behavior unchanged) · prior: 2026-12-02 · center-mds-export CI fix (CME tests split into `bilateral-results-list.mds-export.spec.ts`, Jest heap) · prior: 2026-10-27 · center-overview-pa-contribution CPA-T-7

## What it is
The W3/Bilateral results table a Centre user lands on at `/bilateral/:centerAcronym`. One row per
result the centre participates in for the selected reporting phase, as lead or as contributor.

## Contract
- Route param `:centerAcronym` → `BilateralContextService` (`centerId()`, `centerAcronym()`); the
  component never reads the URL for the centre itself.
- Phase comes from `PhasesService.phases.reporting`; the row set is re-fetched on phase change.
- Data: `GET /api/results/bilateral-center-results?centerId&versionId` via
  `BilateralApiService.GET_bilateralCenterResults()` — **not** an `/api/bilateral/*` route, so it is
  outside the payload contract in `onecgiar-pr-server/docs/bilateral-result-summaries.en.md`.
  Server side: `results.controller.ts` → `results.service.getBilateralCenterResults` →
  `result.repository.getResultsByBilateralCenter`.
- Rejection history: `GET_bilateralReviewHistory(resultId)` (P2-3157 AC4 dialog). `RRC-R-15`: the dialog lists every `REJECT`/`REJECTED` and `RESUBMIT` entry oldest first (action, SP code when `initiative_code` exists, reviewer, date, comment or *"No justification was recorded."*); `UPDATE` rows hidden. The trigger (`hasReviewHistory`) shows at status 5, 6 and 7 — the list payload has no "was ever rejected" flag, so a resubmitted/approved result keeps access; warning icon only at 7, neutral "Review history" at 5/6. One history request, on click. Entry type + sort helpers: `../../services/bilateral-review-history.interface.ts`; copy: `bilateral-rejection-notice.copy.ts`.
- Delete: `ResultsApiService.PATCH_DeleteResult(id)`.
- Exported for reuse/tests: `BilateralCenterResult` (`COV-DD-11` — the interface itself now lives
  in `../../services/bilateral-center-result.interface.ts`, with a `project_id?: number | null`
  field added for `COV-R-16`; this file only re-exports the type so existing imports compile),
  `BilateralColumnDef`, `BILATERAL_COLUMNS`.

## Where it is used
- `src/app/pages/bilateral/bilateral-routing.module.ts` — the centre's default landing page.
- `bilateral-results-list.component.spec.ts` imports `BILATERAL_COLUMNS` to pin the column catalog.
- `bilateral-results-list.mds-export.spec.ts` — the CME export-menu / MDS export specs, split out of the main spec (CI Jest worker heap OOM, ~2.4 GB; the 5,001-row case is kept to 4,000 groups so the table does not render thousands of child rows).

## Columns
`BILATERAL_COLUMNS` is the single source of truth for the table order **and** the "Columns" picker
**and** the CSV export. Adding a column means four edits, in this order:

1. a field on `BilateralCenterResult` (and the server SELECT that fills it),
2. an entry in `BILATERAL_COLUMNS`,
3. an `@else if (column.attr === '…')` branch in the template,
4. a `case` in the private `cellText()` — the CSV writer, which otherwise emits an empty column.

Skipping 3 renders an empty `<td>`; skipping 4 breaks only the export, silently.

**Not every field is a column.** `result_type_id` and `submitter` (P2-3653) ride on the payload for
the "Update result" rule and the confirmation modal, and are deliberately absent from
`BILATERAL_COLUMNS` — only steps 1 and the server SELECT apply to them.

**Export-only exception (ITSM-1927, `RRX-R-1`).** The CSV always appends three more columns after the
visible picker columns: `Rejection justification`, `Rejected by`, `Rejected on` (`REJECTION_EXPORT_HEADERS`,
`rejectionExportCells` in `../../services/bilateral-rejection-export.ts`). They are not in `BILATERAL_COLUMNS`,
the picker or the table, so hiding columns never drops them and no storage-key bump applies. Cells are filled
only when `Number(status_id) === 7`; a resubmitted row never shows an older rejection.

**`source`/`fundingSource` are a special case (`bilateral/results-list-source-column-split`,
`BSC-T-1`/`BSC-DD-1`/`BSC-DD-2`).** The old single `Source` cell rendering both the `W3`/`W1/W2`
funding badge and the `AI Result` origin badge was split into two independently-toggleable
columns that deliberately **share `attr: 'source'`** (kept only for skeleton-width parity, see the
`[style.width]` ternaries at `:346`/`:556` in the `.html`, and for the shared `rc-td--source` CSS
class on both `<td>`s) but have **distinct `key`s** — `source` (title `Origin`) and `fundingSource`
(title `Funding source`). The template branches that render each cell's actual badge markup key off
`column.key`, **not** `column.attr` — the two must not be conflated, or the funding badge and the
origin badge render in the wrong column again. `Origin` shows the `AI Result` badge when
`isAiResult(result)`, else a plain `rc-plain` "Manual" text label (no badge chrome, per `BSC-DD-1`).
`Funding source` always shows the `W3`/`W1/W2` badge, unchanged markup, just relocated.

⚠️ **The shared `attr: 'source'` is skeleton-width/CSS-only — never let it drive SORTING too.**
Because `[prSortableColumn]`/`pr-sort-icon` originally bound directly to `column.attr`, both
columns fed the sort directive the identical `field` string, so clicking either one's sort control
showed BOTH as active (real bug found in the browser after `BSC-T-1` shipped, since no live browser
check had been run). Fixed via `BilateralColumnDef.sortKey?: string` — an optional override read
through the `sortField(column)` helper (`column.sortKey ?? column.attr`), used at both the
`[prSortableColumn]` and `<pr-sort-icon [field]>` bindings. Only the `source` (Origin) entry sets
`sortKey: 'is_ai_generated'` — the real field `isAiResult()` reads — so Origin sorts by AI-origin
grouping while Funding source keeps sorting by the real `source` field via `attr`, unchanged. Any
future column that shares an `attr` with another for width/CSS parity MUST also give itself a
distinct `sortKey` if it is sortable, or the same bug reappears.

## Project multiselect filter (`changes/project-multiselect-filter`, `PMF-T-1` pivot)
The Filters popover exposes the shipped `project` URL contract through the same
`app-pr-filter-multiselect` the Created by field uses — placed between Source and Created by, group
name `Filter by project`, visible label `Project`.
- Options come from the **center's own catalog**, never from loaded rows (the pivot: contributing
  rows display other Centers' projects — 14 of AfricaRice's 20 row projects were foreign — and
  zero-row catalog projects would never appear). `BilateralApiService.GET_bilateralProjects(centerId,
  year)` is requested once per selected phase **year** per page lifetime (`selectedPhaseYears`),
  cached in `projectCatalogByYear`, and unioned/deduped by id into `projectOptions`: labels are
  trimmed `shortName fullName` (`Project <id>` fallback) sorted case-insensitively, string ids
  normalize through `normalizeProjectId` (same trap as `phaseVersionId`). A failed year is recorded
  and never retried — options degrade to the other years or empty. A center switch resets the
  cache. No project-specific loading/error surface; page states stay authoritative, and selecting
  a project never refetches rows.
- Server: `GET /api/bilateral/center/projects` takes an optional positive-integer `year` query
  (additive, `PMF-DD-5`); `BilateralProjectsService.getProjectsByCenter` resolves
  `targetYear = year ?? activeYear.year`, ignoring absent/invalid values (never a 5xx) and naming
  the resolved year in its phase log line. Omitted, the endpoint keeps the old active-year behavior
  byte-for-byte — the Overview/creation-wizard callers are untouched.
- `projectSelectOptions` appends URL-selected ids the catalog union does not carry (`Project <id>`
  label), so a deep link stays ticked and removable — never silently dropped.
- `onProjectFilterChange` normalizes the emitted array and routes it through the existing
  `projectFilter` signal, `filterCenterResults` predicate, chips and `syncUrlParams()` — no second
  state path. Chip removal reuses `removeProjectFilter`; Clear all reuses `clearAllFilters`.

## Science Program multiselect filter (`changes/bilateral-science-program-filter`, `BSF-T-1`/`BSF-T-2`)
The Filters popover exposes the pre-existing `program` URL contract (already read/written by
`filterCenterResults`/`currentContractParams`/`applyUrlParams`/`syncUrlParams` before this spec)
through the same `app-pr-filter-multiselect` the Project field uses — placed immediately after
Project and before Created by, group name `Filter by science program`, visible label `Science
Program`.
- Options come from the **portfolio-wide** CLARISA initiatives catalog — deliberately NOT
  centre-scoped, unlike the Project filter (`PMF-*`): Science Programs are a small, stable,
  portfolio-wide list, so listing every program in the active portfolio (not only ones with rows at
  this centre) is the more useful default (see the spec's `DD-1`). `ResultsApiService.
  GET_AllInitiatives(portfolioAcronym)` is requested once per portfolio acronym per page lifetime
  (keyed off `selectedPhase()?.obj_portfolio?.acronym`, via a `toObservable(selectedPhase)` pipe in
  the constructor — parallel to, never blocking, the results/project-catalog pipelines), cached in
  `programCatalogByPortfolio`, filtered through the shared `filterOutAvisaInitiatives` util (drops
  SGP-02/AVISA), and unioned into `programOptions`: labels are **code-first**
  (`${official_code} - ${short_name || name}`, bare code when no name) — mirrors `catalogProjectLabel`
  and matters because the code (`SPxx`) is what the deep-link fallback and the `[filter]="true"`
  search box key off. A failed portfolio is recorded and never retried, degrading to an empty list
  for that portfolio — no program-specific loading/error surface.
- `programSelectOptions` appends URL-selected codes the catalog doesn't carry (bare-code label), so a
  deep link stays ticked and removable — same pattern as `projectSelectOptions`.
- `onProgramFilterChange` normalizes the emitted array (unique, trimmed) and routes it through the
  existing `programFilter` signal, `filterCenterResults` predicate, chips and `syncUrlParams()` — no
  second state path. Chip removal reuses `removeProgramFilter`; Clear all resets `programFilter`
  alongside the other filters.
- ⚠️ **`filterOutAvisaInitiatives<T extends AvisaInitiativeLike>` cannot infer `T` from an
  `any`-typed argument** (`GET_AllInitiatives` returns `Observable<any>`) — TypeScript silently falls
  back to the bare `AvisaInitiativeLike` constraint (only `official_code`-family + `id` fields, no
  `short_name`/`name`), which compiles fine under `ng lint`/Jest (ts-jest transform) but fails a real
  `ng build`/`ng serve` with `TS2339`. Always pass an explicit type argument at the call site (see
  `loadProgramCatalog`) when consuming `filterOutAvisaInitiatives` on an `any`-sourced array — don't
  rely on inference, and don't trust lint/Jest alone to catch this class of error; verify with an
  actual `ng build` when touching this codepath.

## Overview scope (`changes/center-overview-w3-scope`, `CWS-T-5`)
- `scope` signal hydrated by `applyUrlParams` from `?scope=bilateral` (`CWS-R-7`); it is in
  `RESULTS_TAB_MANAGED_QUERY_PARAMS`, so `syncUrlParams()` writes/clears it.
- The fetch `combineLatest` reads `toObservable(fetchScope)` (distinct; `fetchScope = scope() ?? (category() ?
  'bilateral' : null)`); with a scope each phase request is `GET_bilateralCenterResults(centerId, phaseId, { scope })`,
  without `scope` AND without `category` the call has NO options argument (byte-identical; W3 + Lead default untouched).
- Chip `{ dimension: 'scope' }` "Scope: Bilateral reporting (Overview)"; `clearChip` sets the signal to
  `null` and writes the URL, which refetches unscoped. Clear all also resets it. Not sticky: the signal is
  re-derived from the URL on every emission. No client-side row hiding by scope.

## Overview group (`replicated-innovations-2026-pa/center-overview-no-project-line`, `CNP-T-4`)
- `group` signal hydrated by `applyUrlParams` from `?group=updated-no-project` (`CNP-R-2`); in
  `RESULTS_TAB_MANAGED_QUERY_PARAMS` and `currentContractParams`, so `filterCenterResults` narrows rows
  with the shared `isUpdatedNoProjectRow`. NOT in the fetch pipeline: no extra request.
- Chip `{ dimension: 'group' }` "Updated innovations with no project"; `clearChip` and Clear all reset it
  and write the URL (rows widen client-side). Not sticky: re-derived from the URL on every emission.
- The Overview link carries `scope` + explicit `role=all&source=all`, so `group` in the URL suppresses the
  W3 + Lead default like any contract key. A hand-typed `?group=` alone also skips that default.

## Overview category (`bilateral/center-overview-pa-contribution`, `CPA-T-7`)
- `category` signal (`w3` | `w1w2-tagging`) hydrated by `applyUrlParams`; unknown values are stripped by the
  shared parser. In `RESULTS_TAB_MANAGED_QUERY_PARAMS`; `filterCenterResults` narrows on the raw `overview_category`.
- `category` forces the scoped fetch through `fetchScope` (tagging rows only exist in `scope=bilateral`), but the
  Scope chip still follows `scope()` only. Removing `category` alone refetches unscoped.
- Chip `{ dimension: 'category' }` "Category: W3 bilateral" / "Category: W1/W2 tagging"; `clearChip` and Clear all reset it.
- Being a contract key, `category` suppresses the W3 + Lead default on purpose: tagging rows are W1/W2 with a null
  lead, so the default would empty an Overview drill-down. Spec: "a deep link carrying category does not get the W3 + Lead default".

## Export menu and MDS export (`bilateral/center-mds-export`, `CME-T-3`/`CME-T-4`)
The Export button is a `role="menu"` (`exportMenuOpen`, closed by the page's document click/Escape listeners; Escape and item picks return focus to the button, arrows/Home/End move between items).
Arrow/Home/End/Tab handling and the enabled-item query come from `shared/utils/menu-keyboard.util.ts`, shared with `programme-results` (its Export menu copied this one).
- **List (CSV)** → `exportCsv()`, unchanged (no endpoint). Visible to everyone.
- **MDS (Excel)** → `exportMds()`. Hidden when `!canManageW3()`; disabled with a reason when the flat `filteredResults()` is 0 or above 5,000 (**rows, not `totalCount()` groups**); busy while `mdsExporting()`. Sends `POST_bilateralCenterMdsExport({ centerId, versionIds: selectedPhaseIds(), scope?: fetchScope(), resultIds })` (`results/bilateral-center-results/mds-export`, `res.response = { rows, excludedCount }`), awaits `buildMdsWorkbook(rows, MDS_FIELD_CATALOG)` and `saveAs`es `bilateral-mds-<ACRONYM>-<PHASE|multi-phase>-<YYYY-MM-DD>.xlsx` (plain `phase_name`, not the list's portfolio-concatenated one). Error toast on failure; info toast when `excludedCount > 0`.
- `mds-export/` holds the pure workbook side: `mds-field-catalog.ts` (the MDS field list, a client spec pins its keys), `mds-workbook.ts` (async, lazy-loads exceljs), `mds-export.types.ts`. Summary sheet: `Rejection justification`, `Rejected by`, `Rejected on` follow `Status` (identity keys; filled only when `status` is `Rejected`, comment cut to 32,767 chars) via `services/bilateral-rejection-export.ts` (RRX-R-2).

## "Update result" (P2-3229, P2-3653)
`canUpdateResult()` delegates to `ApiService.canUpdateBilateral` so this list and the Results Center
row menu cannot drift: previous phase, Approved, **not a Knowledge Product**, user of the lead centre
or admin. The KP condition compares `result_type_id`, not the `result_type` display name — which is
why the server SELECT has to carry the id.

`asCurrentResult()` is the adapter into the shared `app-change-phase-modal`. The modal reads fields
this row does not have, so they are supplied here or by the payload: `phase_name` is derived from the
row's phase and formatted as the Results Center formats it (`"Reporting 2025 - P25"`), `lead_center`
is this centre, `phase_year` comes from the phase, and `submitter` (the primary Science Program's
official code) arrives from the server. Adding a field to that modal means checking this adapter —
a missing one renders blank here and populated from the Results Center, which is how P2-3653 was
found.

## Traps (⚠️ = already broke something)
- ⚠️ **The APIs deliver ids as STRINGS.** `GET /api/versioning` answers `{ id: '34', … }` and the
  center projects payload does the same, although `Phases.id` is typed `number` (H-1/H-2 of the
  `center-overview-tab` spec). `selectedPhase`, `selectPhase` and the `loadResults` subscription all
  normalize through `phaseVersionId()`; a strict `p.id === ctx.selectedVersionId()` matched nothing,
  so the shared phase degraded to Open and the fetch went out with a string `versionId`. Phase
  fixtures MUST use string ids.
- ⚠️ **Bump `BILATERAL_COLUMN_STORAGE_KEY` whenever a new column must be visible by default.**
  Visibility is persisted per browser in `localStorage`, and a stored map from an older version
  wins over `defaultOn`, so returning users would never see the new column. Currently `…v5`
  (v5 = Source column split into Origin + Funding source; v4 = Created by column; v3 = P2-3152 AC6
  Project name and Description). The spec asserts the key by name.
- ⚠️ **Never widen the project lookup into a `LEFT JOIN` on `results_by_projects`.** A result can
  carry several active project links; the server resolves `project_name` with a correlated
  subquery precisely so the row is not multiplied. `result.repository.spec.ts` pins this.
- ⚠️ **W1/W2 rows (`source: 'Result'`) never open the centre editor** (P2-3855). The editor only loads
  `source: Bilateral`, so a W1/W2 row there is a 404 ("We couldn't load this result"). `openResult` and
  `resultLink` both go through `resultRoute()`, which sends W1/W2 rows to `/result/result-detail/:code`
  (read-only for a centre user outside the result's initiative). New row actions must reuse it.
- The row `(click)` opens the result, so every in-row control needs `$event.stopPropagation()`.
- `canManageW3()` is `true` for admins regardless of centre; do not treat it as a centre check.

## Pending / not implemented here
- P2-3152 AC5 (automatic notification to the Science Program on submit) is blocked on business —
  the system cannot resolve "the Science Program users" today.
- Review-history entries show the deciding SP as `reviewEntryProgramLabel(entry)` (`initiative_code` + `initiative_name`; code alone when no name).
