# Design — Bilateral ToC: "Keep default linkage" as the default

## Document Control

| Field | Value |
|---|---|
| Spec Path | `changes/bilateral-toc-default-linkage` |
| Depth | Lite |
| Implements | BIL-TDL-R-1, BIL-TDL-NFR-1 |
| Stack skills | `angular-developer` (Skill Map) |
| Status | done (archived 2026-12-04) |

## Executive Summary

One branch changes in `SectionTocComponent.loadTocState()`. The "project default exists, nothing chosen" case calls the existing `applyProjectDefaultMode()` when the section is editable, and leaves `linkageMode` at `null` when it is read-only. No new state, API, template, or copy.

## Architecture / Component Design

| Element | Change |
|---|---|
| `section-toc.component.ts` `loadTocState()`, the else-branch at L292-294 | `!readOnly()` → `applyProjectDefaultMode()`; `readOnly()` → keep `linkageMode(null)` |
| `applyProjectDefaultMode()` (L372-381) | Unchanged. Reused so the on-load save is byte-identical to the click save |
| `section-toc-default` (toggle) | Unchanged. It renders "Keep" as pressed from `[mode]="linkageMode()"` (`section-toc.component.html:5`) |
| Data model / API / server / Fetcher / payload doc | None (BIL-TDL-NFR-1) |

## Design Decisions

| ID | Decision | Why / rejected alternative |
|---|---|---|
| DD-1 | Reuse `applyProjectDefaultMode()` and don't duplicate the save | One code path for click and default. Rejected: set the signal only, which leaves the UI and the database out of step (the user rejected this option, 2026-12-03) |
| DD-2 | Gate on `readOnly()` | A viewer must never cause a write (R-1, read-only scenario) |
| DD-3 | Touch only the "nothing chosen" branch | The persisted, unplanned, and custom-derivation branches stay byte-identical (R-1, existing-choices scenario) |

Reversion challenge (Step 2.3): n/a. Nothing already delivered is removed or inverted; a `null` default becomes a chosen default.

## Premise Ledger

Count: 5 verified, 0 UNVERIFIED.
Blast-radius triggers: live-path (opening the section is a user action) and shared-state (`linkageMode` has several readers). Consumer: none apply. No exported symbol, selector, event, or response shape changes, and the stored write is the existing click payload (P-4).

| # | Claim | Class | Citation (as run) | Verified at | If false | Settled by |
|---|---|---|---|---|---|---|
| P-1 | Opening the bilateral result reaches the changed branch | live-path | `bilateral-result-creator.component.html:280` `<app-section-contributors>` → `section-contributors.component.html:39` `<app-section-toc [readOnly]="readOnly()">` → `section-toc.component.ts:244-261` (effect / `ngOnInit` → `loadTocState()`) → L277 (project default has nodes) → L278 false, L282-286 false → L292 else | 362f537db | Wrong file; DD-1 is retargeted (High) | — |
| P-2 | The target branch means "no active ToC rows": the server returns `planned_result`, `toc_result_id`, and `toc_linkage_mode` as null only when `activeRecords` is empty | data-env | `onecgiar-pr-server/src/api/bilateral/services/bilateral-center.service.ts:1215-1216,1234,1238-1240,1245` | 362f537db | The default could overwrite real data; DD-3 needs an extra guard (High) | — |
| P-3 | Every reader of `linkageMode` behaves correctly with `'project_default'` set at load | shared-state | `grep -n "linkageMode()"` on `section-toc.component.{ts,html}` → ts:54 `hasProjectDefault`, ts:63 `showDetailForm` (hidden), ts:162 `indicatorsList` (custom only), ts:297 guard (skips the planned/P-A-defer restore, which only matters when `planned_result` is set, and per P-2 it is null here), ts:335/344 `onModeChange` (Customize still works), ts:439 debounced save, html:5 toggle `[mode]` | 362f537db | A reader misbehaves; T-1 scope grows (Low) | — |
| P-4 | The save on load equals the click save, which the server already accepts | existence | `section-toc.component.ts:377-380`; `save-bilateral-toc-mapping.dto.ts:66,100`; the server reads it at `bilateral-center.service.ts:1383` | 362f537db | NFR-1 is false; the spec escalates to the API rule (High) | — |
| P-5 | The P/A defer checkbox can't conflict: it renders only when there is no project default | location | `section-toc.component.html:2` `@if (hasProjectDefault())` … `:9 @else` (checkbox at :17) | 362f537db | A deferred result gets default-linked silently (Low) | — |

## Budget (tripwire for `/akili-execute`)

| Expected tasks | Expected LOC | Expected review rounds |
|---|---|---|
| 1 | ~5 production + ~50 test | 1 |
