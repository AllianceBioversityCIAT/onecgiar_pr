# Judgment Day — design.md (PSB)

| Field | Value |
|---|---|
| Target | `design.md` (draft, 2026-11-27) against `requirements.md` (approved) + `proposal.md` |
| Mode | judgment_day, blind dual review, read-only judges (A, B) |
| Round | 2 (scoped re-judgment after fix round 1) |
| State | approved |

## Frozen ledger — round 1

### Confirmed severe (both judges)

| ID | Judges | Finding | Correction |
|---|---|---|---|
| JD-1 | A-1, A-5, B-1 | DD-4's claim "Pending review (5) is not lost" is false. `STATUS_KEY_TO_ID.submitted = 3` (`portfolio-overview.component.ts:64-74`), and `navigateToResultsCenter` sends one id (`:352-359`, `:382-388`). The page link also drops `funding=bilateral` when no Funding is selected (`:275-281`). There is no premise row for this path | Add the premise row; send `3,5` for `submitted` if Results Center accepts several ids, or keep a W3 link in the block; rewrite challenge (c) |
| JD-2 | A-2, B-2 | R-5 requires that the Centers KPI card lists Origin in "Not affected by". `SECTION_HONOURS.centers = FILTER_DIMENSIONS` (`portfolio-filters.ts:325`), so `notAffectedBy('centers')` can never list it | Add a card-scoped hint (`extra: ['origin']`), with a §6.2 row and a §10 test |
| JD-3 | A-3, B-4 | Requirements §4 puts Origin in the "Results detail Filters dropdown". `detail-filters.component.ts:11` only accepts `'funding' \| 'status'`, and the page `(cleared)` clears only those two | Add an Origin section, page bindings, and `(cleared)` also clears origin |
| JD-4 | A-4, B-5 | P-15 is refuted. The DD-7 bullet describes the page status section, which does call `toggleValue` (`portfolio-overview.component.ts:226-227`, `:266-268`) | Mark P-15 refuted; drop the "stale bullet" edit; update only § CGIAR Centers block |

### Found by both, severity split (fixed with round 1)

| ID | Judges | Finding | Correction |
|---|---|---|---|
| JD-5 | A-7 (warning), B-6 (severe) | DD-3 (b) says the page status section keeps every segment with the selected one marked. `statusSegments` counts over `filteredRows()` (`service.ts:356-377`), so the other segments read 0 | Rest the rationale on S-2.2; state that the page section and the Centers block will now differ |

### Suspect (one judge, verified by the orchestrator)

| ID | Judge | Finding | Orchestrator check |
|---|---|---|---|
| JD-6 | B-3 (severe) | The chip labels come from a hard-coded `put(...)` list (`filter-bar.component.ts:44-58`). Without `put('origin', …)` the chip would read "new", which fails S-1.1 | Confirmed by reading the file. Include it in fix round 1 |

### Owner decision needed

| ID | Judges | Question |
|---|---|---|
| OD-1 | A-6, A-1, B-7 | A Centers-block click sets Status/Origin but not Funding. The page then counts W1/W2 rows too, so the totals ≠ the pressed tile, and the Centers KPI card shrinks under the pressed status. Options: (a) the click also sets `funding=bilateral`; (b) leave it and state it as intended |

### Info (warnings and suggestions, applied as clarifications)

| ID | Judges | Item |
|---|---|---|
| I-1 | A-11, B-13 | Centers block with a SET of slots: tile visibility (3 and 5 when `submitted`), donut highlight, strip label, multi-slot from a typology click |
| I-2 | A-12, B-12 | P-5: four files outside the folder, not three (total 25 correct) |
| I-3 | A-9, B-11 | Focus: `focus-visible:shadow-[var(--pr-focus-ring)]` (the token is a box-shadow) |
| I-4 | A, B (P-12/P-13 caveats) | P-12 verified: `result.repository.ts:781` `ci2.acronym as lead_center`, same `clarisa_institutions` source as the map. A null acronym gives "No lead Center"; a result with two lead rows repeats. P-13 verified with caveats |
| I-5 | B-10 | A Center entry is clickable only when its code is also in `options.center` |
| I-6 | B-14 | One origin function for `matchesRow`, `kpis()` and `byOrigin` |
| I-7 | A-8 | S-4.4 empty state: hide the title rest, the note and the lists; cap at 160 px; add a test |
| I-8 | A-10 | The Results detail Filters dropdown shows "Submitted / Pending review" (it is the global filter): intended |
| I-9 | A-13 | Row: `BilateralCenterResult` carries `id`, `result_type`, `submitter`, `status_id`, `status_name`, `is_replicated` |
| I-10 | A-14, B-15 | Centers clicks outside `hasFigures()`; `noCenterCount` now hides on block clicks |
| I-11 | A-15 | Pressed tint is a precedent deviation from UI rule 7; §2.2 URL order puts `origin` last |

## Fix round 1 (orchestrator, 2026-11-28; owner approved "Fix and re-check", OD-1 = option (a))

| ID | Applied in |
|---|---|
| JD-1 | P-17, P-18 added; §5 slot → ids rule; §6.2 page + `results-list` rows; DD-4 rewritten (challenge (c), (d)); requirements S-3.1 |
| JD-2 | §6.2 Centers row `cardNotAffectedText`; DD-3; §10 |
| JD-3 | §6.2 `detail-filters` row and page bindings; §10 |
| JD-4 | P-15 marked refuted; §6.2 CLAUDE.md row keeps the DD-7 bullet |
| JD-5 | P-19 added; DD-3 challenge (b) rewritten |
| JD-6 | P-5 cites `filter-bar.component.ts:44-58`; §6.2 filter-bar row; §10 |
| OD-1 | §5 rule, service `toggleFromW3Block`, DD-3, §11; requirements S-2.1, S-2.3, new S-2.5 |
| I-1…I-11 | §5, §6.2, §6.3, §10, §11, §13; P-12 / P-13 verified, P-20 added |

## Counts

Confirmed severe 4 · split 1 · suspect 1 (orchestrator-verified) · owner decisions 1 · info 11 · contradictions 0.

## Scoped re-judgment — round 2 (2026-11-28)

| Judge | Ledger (18 items) | New severe | New warnings | New suggestions |
|---|---|---|---|---|
| A | 18 resolved | 0 | 2 (A2-1, A2-2) | 2 (A2-3, A2-4) |
| B | 18 resolved | 0 | 2 (B2-1, B2-2) | 3 (B2-3, B2-4, B2-5) |

Both judges confirmed the new premise rows at source (P-12, P-13, P-15, P-17…P-20). They also confirmed that Results Center can hold several statuses: `results-list-filter.service.ts:120` (array signal), `results-list-filter.pipe.ts:69-72` (`some`), `results-list-filters.component.ts:752-754`, `:874`.

### Info applied after approval (warnings and suggestions; not re-judged, no severe item involved)

| ID | Judges | Applied |
|---|---|---|
| I2-1 | A2-2, B2-1 | Centers strip label source: the shared helper `statusSlotLabel(key)`, also used by `buildOptions` (§6.2) |
| I2-2 | A2-1, B2-2 | Centers input `interactive` = `hasFigures()`: controls are disabled and emit nothing until the page has figures (§6.2, §10) |
| I2-3 | B2-3 | `results-list` accepts only positive-integer pieces; `?status=3,` case added (§6.2, §10) |
| I2-4 | B2-4 | requirements §8 gate now names `toggleFromW3Block` |
| I2-5 | B2-5 | Slot → ids is not a full inverse for `editing` (Draft 8 / unknown): known limitation (§5) |
| I2-6 | A2-3 | DD-4 (c) relabelled "Pending review alone"; S-2.1 path hides the link (S-1.4) |
| I2-7 | A2-4 | P-20 "If false" reworded |

JUDGMENT: APPROVED ✅
