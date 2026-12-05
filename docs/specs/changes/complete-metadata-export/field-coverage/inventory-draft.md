# Field coverage inventory (DRAFT): P25 result form vs Results Center full-metadata export

> **Status:** draft input for `/akili-propose` of this child. It was produced on 2026-12-03 by a delegated read-only scout, at commit `cdd77d9e5`. It has **not** been re-verified line by line. Every **Pa** (partial) rating depends on the DDL of view `result_phase_2025_excel`, which is not in the repo. Settle them with `SHOW CREATE VIEW` before the proposal relies on them.
>
> **Rule:** coverage = (P + 0.5 × Pa) / fields per result type. A field is one user-facing input; for repeating blocks, the identifying sub-input counts as P and the others as Pa. Counts are the union of the 2025 and 2026+ variants of the P25 form. Lead Center (sibling 1) is counted as present.

## Coverage by result type

| Result type | Fields | Present | Partial | Missing | Coverage |
|---|---|---|---|---|---|
| 1 Policy change | 55 | 34 | 8 | 13 | 69.1 % |
| 5 Capacity sharing | 57 | 36 | 9 | 12 | 71.1 % |
| 4 / 8 Other outcome / output | 48 | 28 | 8 | 12 | 66.7 % |
| 6 Knowledge product | 39 | 21 | 5 | 13 | 60.3 % |
| 7 Innovation development | 111 | 38 | 25 | 48 | 45.5 % |
| 2 Innovation use | 112 | 32 | 28 | 52 | 41.1 % |

If "Contributing Science Programs" is counted as missing, because it never reaches the file (Problem 1), each type loses about 2–4 points.

## Problems in the export itself (beyond missing fields)

1. **View columns that can never be exported.** `pickColumns` emits only requested columns (`reporting-full-metadata-export.service.ts:143-152`). The requested set is the required list (`:120-131`; client `results-list-filters.component.ts:33-44`) plus the drawer (`:118-158`). The following columns are in the view but in neither list, so they never reach the file:
   - `contributing_initiatives_text`
   - `primary_submitter_name`
   - `toc_primary_url`
   - `toc_contributor_name`
   - `qa_badge`
   - `results_id`, `version_id`, `phase_year`
2. **`section_5_metadata` is a client-only checkbox.** It expands to the `s7_*` list (`results-list-filters.component.ts:1058-1088`). The server drops other types' `s7_*` per sheet (`service.ts:233-264`). Types 4 and 8 get no `s7`.
3. **`result_lead` is always blank.** This is fixed by sibling 1.
4. **Column contents are not verifiable from the repo.** Examples: whether `partners` carries the role, and whether `s7_iu_actors` carries the sex/age split.

## Missing fields ranked by the number of result types they affect

| Types | Fields |
|---|---|
| **All 7** | Financial-resources question [2026+]; ToC indicator; contribution to indicator target; ToC-pathway explanation [2025]; why the result is reported (unplanned); led by an external partner?; lead partner; linked/bundled question (types 4/5/1/6/8 only in [2026+]); linked results. Partial everywhere: lead contact (free-text name has no email) |
| **6 (all but KP)** | Evidence: can be shared publicly?; related-area checkboxes; details of where it can be found |
| **2 (types 2, 7)** | Other areas of potential impact? plus its extra geo scope (7 fields); scaling studies? + URLs |
| **Innovation use (2)** | Current-use update narrative; "yet to be determined"; use-level justification; the 2030 projection block (22 fields, hidden for W3); investment estimates (6) |
| **Innovation development (7)** | Short name; new variety?; number of varieties; anticipated-users TBD; user-demand evidence (6); megatrends; GESI (2); scale impact; stage assessments (4); assumptions; partners-policies; IPR (4); IP considerations (2); team diversity. Investment estimates partial (one column for six inputs) |
| **Knowledge product (6)** | MELIA product?; OST / ToC MELIA?; MELIA type; ToC MELIA study |
| **Policy change (1)** | Number of key actors influenced |

## Key form sources (aliases)

- General info: `result-detail/pages/rd-general-information/rd-general-information.component.html`
- Contributors & partners (incl. ToC): `rd-contributors-and-partners/` (+ `components/multiple-wps/`)
- Geography: `rd-geographic-location/` → `shared/components/geoscope-management/`
- Evidence: `rd-evidences/evidence-item/evidence-item.component.html`
- Type pages: `rd-result-types-pages/{policy-change-info, cap-dev-info, knowledge-product-info, innovation-dev-info}`, innovation use in `shared/components/innovation-use-form/`
- P25 section list: `routing-data.ts:366-451`. ToC, rd-partners and Links to results are P22-only.

The scout's full per-field tables, with `file:line` for each input, are in the session transcript of 2026-12-03. The proposal phase re-derives the ones it relies on.
