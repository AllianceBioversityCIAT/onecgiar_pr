# Proposal: Raise full-metadata field coverage to 85–90 % per result type (ITSM-1739, child 3)

> **Answer first:** Today the P25 full-metadata export covers **41–71 %** of the form fields, depending on the result type. One shared group of about 12 missing fields affects every type: ToC detail, why the result is reported, lead/external partner, linked results, financial resources, and evidence details. Adding that group, plus 4 KP MELIA fields and 1 policy field, brings **Policy, Capacity sharing, Other, and KP to ≈ 90–93 %**.
>
> The two innovation types need about 50 more fields each (2030 projection, assessments, IPR, …) to pass 85 %.
>
> **Recommendation:**
> - **Build:** add the fields on the server, as batched "field-group" queries merged by `results_id`, the same mechanism sibling 1 uses. Do not edit the hand-managed view.
> - **Split:** this child becomes **3a common + KP + policy** and **3b innovations**. That split needs your approval to edit the family manifest.

## 1. Document Control

| Field | Value |
|---|---|
| Spec Path | `changes/complete-metadata-export/field-coverage` |
| Parent Spec | `changes/complete-metadata-export` (child 3 of 3, see `../family.md`) |
| Slug | `field-coverage`, set when the family was created |
| Ticket | ITSM-1739 |
| Type | Change |
| Deliverable | software |
| Stack (detected) | NestJS (`onecgiar-pr-server/package.json`) → nestjs-expert, api-design-principles · Angular (`onecgiar-pr-client/package.json`) → angular-developer (picker labels only) |
| Approval Mode | gated |
| Owner | Santiago Sanchez |
| Date | 2026-12-03 |
| Depends on | `changes/complete-metadata-export/program-full-export` |
| Parallel-safe | no (same export service) |
| Coverage rule | Owner, 2026-12-03: "por tipo de resultado". Coverage = (present + 0.5 × partial) / form fields of that type, P25 form (2025 ∪ 2026+ variants) |
| Inputs | `inventory-draft.md` (this folder; scout run at `cdd77d9e5`); view expressions read with `SHOW CREATE VIEW result_phase_2025_excel` on the server `.env` DB, 2026-12-03 |

## 2. Intent

P/As and Centers must find **almost every answer they gave in the form** in the downloaded file, for every result type, so they can check and report outside PRMS.

## 3. Problem / Current Behavior

- **Coverage today** (`inventory-draft.md`, rule above):

| Type | Fields | Coverage |
|---|---|---|
| Policy change | 55 | 69 % |
| Capacity sharing | 57 | 71 % |
| Other outcome/output | 48 | 67 % |
| Knowledge product | 39 | 60 % |
| Innovation development | 111 | 46 % |
| Innovation use | 112 | 41 % |

  Every figure is `UNVERIFIED — confirm at source before relying on it`. They come from a delegated scout; `/akili-specify` re-derives the rows the design depends on.
- **View columns the export never writes.** The export emits only requested columns (`reporting-full-metadata-export.service.ts:143-152`). Neither the required list nor the picker asks for these view columns (`results-list-filters.component.ts:33-44,118-158`), so they never reach the file:
  - `contributing_initiatives_text` (Contributing Science Programs)
  - `primary_submitter_name`
  - `toc_primary_url`
  - `toc_contributor_name`
  - `qa_badge`
- **What some concatenated columns hold**, read from the view definition on 2026-12-03:

  | Column | Holds | Lacks |
  |---|---|---|
  | `partners` | Name, HQ country, institution type | Partner role and delivery type, so the lead-partner flag is missing |
  | `evidences` | File name and link, or `[PRIVATE]` | Related impact areas and the "where to find it" details |
  | `s7_iu_actors` | Per actor: the W/Wy/Wny/M/My/Mny/total split | — (sample row of a type-2 result) |
  | `s7_iu_measures` | Unit and quantity | "New users" |
  | `lead_contact_email` | `users.mail` only | A free-text contact name |

  These readings turn several scout "partials" into present or missing. `/akili-specify` recounts them.
- **The view's DDL lives outside the repo**, and no migration creates it (sibling 1, P-1/P-6).

## 4. Proposed Outcome

For every result type, the P25 full-metadata export (Results Center and SP page) covers **≥ 85 % of the form fields**, measured by the rule above. A per-type coverage table is kept in the spec and re-checked at validate.

## 5. Scope

**3a: common fields + KP + policy.** It reaches about 90 % for types 1, 4, 5, 6 and 8.
- **Expose existing view columns.** Add the never-written columns to the picker: Contributing Science Programs, ToC contributor/URL, primary submitter name.
- **New field groups**, built on the server and merged by `results_id`:
  - ToC detail: indicator, contribution to the target, pathway explanation, why reported, financial resources.
  - Partners: role and delivery type per partner, "led by an external partner?", lead partner.
  - Linked results: the bundled question and the linked result codes.
  - Evidence details: public flag, related impact areas, where to find it.
  - KP MELIA: 4 fields.
  - Policy: number of key actors influenced.
- **Picker:** new optional sections with labels.

**3b: innovations.** It reaches about 85 % for types 2 and 7.
- **Innovation use:**
  - The 2030 projection block.
  - The current-use narrative and its "yet to be determined" answer.
  - The use-level justification.
  - Investment estimates.
  - "New users" on measures and organizations.
- **Innovation development:**
  - Short name and varieties.
  - Anticipated users "yet to be determined".
  - User-demand evidence, megatrends, GESI, scale impact.
  - Stage assessments and assumptions.
  - IPR and IP considerations.
  - Team diversity.
  - The split of investment estimates.
- **Both:** the "other geographic areas" block and the scaling studies.

## 6. Non-Goals

- Legacy phases (P22–P24). They use a different export path.
- Rewriting `result_phase_2025_excel`, or bringing it under migrations. That is a separate decision; see Option B.
- IPSR exports, the bilateral MDS export, and the summary Excel.
- Read-only KP metadata already covered by `s7_kp_*`.

## 7. Affected Users, Systems, And Specs

| Area | What |
|---|---|
| Server | `reporting-full-metadata-export.service.ts` (P25 fill), new field-group queries (repository), header labels |
| Client | The shared P25 column catalog from sibling 2 (`export/p25-export-columns.ts`): new optional sections and labels |
| Specs | Siblings 1 and 2 (same merge mechanism and catalog) |

## 8. Visual Reference

- Source: None. It adds Excel columns and picker checkboxes inside the existing drawer.

## 9. Requirement Delta Preview

### ADDED Requirements
- Per result type, the P25 full-metadata export SHALL reach ≥ 85 % field coverage (rule in Document Control).
- New optional column groups in the picker, selected by default, and therefore included in the SP page export too.

### MODIFIED Requirements
- View columns already computed but never written (Contributing Science Programs, ToC URL and contributor, submitter name) become selectable.

### REMOVED Requirements
- None.

## 10. Approach Options

| Option | What | Pros | Cons |
|---|---|---|---|
| **A. Server-side field groups (recommended)** | One batched SQL per field group, `WHERE r.id IN (…)` over the job's results, merged into the view rows by `results_id`, as sibling 1 does | All code in the repo, unit-testable; no view drift across environments; groups ship independently | Adds a few queries per job (one per group, not per result) |
| B. Extend the view, and bring its DDL under a migration first | Version the view, then add columns | One query; the view finally lives in the repo | First migration of a hand-made view, environments may already differ; every change becomes a migration; harder to test |
| C. Re-use the per-result DB function (legacy path) | `resultFullDataByResultCode` per result | Already has many fields | One call per result (slow on big programs); JSON blob, not columns |

## 11. Recommended Approach

**Option A, split into 3a and 3b.** 3a is moderate and reaches the target for five of the seven types. 3b is large, because innovation forms are big and change between 2025 and 2026+. It can be scheduled separately, or scoped per section if the owner prefers.

## 12. Risks, Dependencies, And Open Questions

| ID | Item |
|---|---|
| R-1 | The 2025 and 2026+ form variants differ. Some fields exist in only one, so cells are blank for the other. That is correct, but the coverage count must use the variant the result was reported in |
| R-2 | Job time grows with each field group. Mitigation: batched per job, measured on the largest program in `/akili-test` |
| R-3 | Very wide sheets: innovation sheets could exceed 150 columns. Mitigation: group headers by section; the picker can untick sections |
| R-4 | The scout figures are unverified (Problem §3). `/akili-specify` re-derives each field it depends on |
| OQ-1 | **Approve splitting child 3 into 3a `field-coverage-common` and 3b `field-coverage-innovations`?** This is a family manifest edit and needs your yes |
| OQ-2 | For multi-row blocks (actors, organizations, 2030 projection): one concatenated cell per block, as today with `s7_iu_actors`, or a separate sheet per block? Recommendation: one cell, same format as today |

## 13. Success Criteria

- A per-type coverage table, recomputed at `/akili-validate` against the form, shows ≥ 85 % for every type in the scope of each sub-spec (3a: 1, 4, 5, 6, 8; 3b: 2, 7).
- The Results Center and the SP page exports both include the new columns by default.
- The job duration on the largest program stays within 2× today's (measured in `/akili-test`).

## 14. Next Step

After you answer OQ-1 (and OQ-2):

```text
/akili-specify changes/complete-metadata-export/field-coverage-common
```
(or `…/field-coverage` if you keep one spec)
