# Proposal: Lead Center in the Results Center Excel exports (ITSM-1739)

> **Answer first:** Neither Results Center Excel export has a proper Lead Center column today. The **summary Excel** lists every center in one "Center(s)" cell and never marks which one leads. The **full-metadata export** offers a **"Result Lead"** column in its column picker, but that column does not exist in the source view, so it always comes out **blank**. The view's "[Primary]" tag in Contributing Centers reads only `is_primary`, so it misses every result whose lead is recorded as `is_leading_result`. **Fix:** add one `Lead Center` column to both exports. Compute it on the server with the rule the rest of the server already uses (`is_leading_result = 1 OR is_primary = 1`). Replace the dead "Result Lead" option with this column. The broader ask, "complete metadata, not partial", is not bounded, so it is an open question for the requester and not part of this spec.

## 1. Document Control

| Field | Value |
|---|---|
| Spec Path | `changes/complete-metadata-export/lead-center` |
| Slug | `results-export-lead-center`, derived from the ticket image (the argument was a screenshot, not a slug); moved to `lead-center` as child 1 of the family `changes/complete-metadata-export` on 2026-12-03 |
| Parent Spec | `changes/complete-metadata-export` |
| Ticket | ITSM-1739 "Complete PRMS metadata for download" (Nicoleta Trifa, via email; example from Theresa: no Lead Center in the Excel export) |
| Type | Change. The exports work as built, but nobody built a lead column for them. The blank "Result Lead" column is a defect in the column picker, and this change absorbs it |
| Deliverable | software |
| Stack (detected) | Angular (`onecgiar-pr-client/package.json`) → angular-developer · NestJS (`onecgiar-pr-server/package.json`) → nestjs-expert, api-design-principles |
| Approval Mode | gated |
| Owner | Santiago Sanchez |
| Date | 2026-12-03 |
| Depends on | none |
| Parallel-safe | yes. It touches the results-list filters component, `getResultDataForBasicReport`, and the full-metadata export service. It needs no migration and does not change the `result_phase_2025_excel` view |
| Related | `bilateral/center-mds-export` (ITSM-1317, same requester; its bilateral MDS workbook **already** has `Lead center`, see `mds-field-catalog.ts:38`) · `bugfix/p2-4121-lead-center-green-check` (Lead Center rule) |
| Requirement source | Jira screenshot only. No BA acceptance criteria; the comments tab is empty |

## 2. Intent

P/As and Centers download their results from the Results Center to check and report on them outside PRMS. Each downloaded row must say **which Center leads the result**. Today a user cannot read that from either Excel file.

## 3. Problem / Current Behavior

The Results Center (`results-list-filters`) has two Excel exports:

| Export | How it is built | Lead Center today |
|---|---|---|
| **Summary Excel** (browser download) | `onDownLoadTableAsExcel()` → `GET_reportingList` → `getResultDataForBasicReport` (`onecgiar-pr-server/src/api/results/result.repository.ts:940`). The columns are hard-coded in `buildAndDownloadExcelReport` (`results-list-filters.component.ts:1179-1209`) | **None.** `Center(s)` is a `GROUP_CONCAT` of every center as `[code: acronym - name]` (`result.repository.ts:~1176-1185`), with no lead marker |
| **Full-metadata export** (async, email + S3) | `reporting-full-metadata-export.service.ts`. P25 rows: `SELECT * FROM result_phase_2025_excel` (`result.repository.ts:1414-1418`). The columns come from the drawer selection | **Always blank.** The drawer lists `result_lead` ("Result Lead", `results-list-filters.component.ts:143,187`). `SHOW COLUMNS FROM result_phase_2025_excel` on the DB configured in the server `.env` has **no** `result_lead` (run 2026-12-03). `pickColumns` then writes `''` for it (`reporting-full-metadata-export.service.ts:143-152`). So the user ticks "Result Lead" and gets an empty column |
| Full-metadata `contributing_centers` | View expression (from `SHOW CREATE VIEW`, same run): `if(rc.is_primary = 1, '[Primary] ', '')` | **Partial.** It flags only `is_primary`. On the same DB, P25 results with an active center link include **161 `source='Result'` and 84 `source='API'` results whose lead is set only through `is_leading_result`**. None of those get a lead marker |

- The server already has one Lead Center definition: `is_leading_result = 1 OR is_primary = 1`, resolved `results_center` → `clarisa_center` → `clarisa_institutions` (`result.repository.ts:1676-1697`, P2-3458; same as the `lead_centers` CTE at `:3285-3327`). The exports do not use it.
- The view's DDL is not in the repo and no migration creates it (`grep result_phase_2025_excel` matches only `result.repository.ts` and the client file). It is managed in the DB by hand. Whether the view is the same on PROD as on the `.env` DB is `UNVERIFIED — confirm at source before relying on it`.
- Which export Theresa used is `UNVERIFIED — confirm at source before relying on it`. Both exports lack the column, so the fix covers both whichever she used.
- For results from earlier phases (P22–P24), the full export takes the legacy path (`_fillRowsForLegacy`, `reporting-full-metadata-export.service.ts:534-537`). Whether that path shows a lead center is `UNVERIFIED — confirm at source before relying on it`.

## 4. Proposed Outcome

- **Summary Excel:** a new **Lead Center** column right after `Center(s)`. It shows the lead's acronym (the name when there is no acronym), or stays empty when no lead is recorded.
- **Full-metadata export:** the picker option "Result Lead" is replaced by **Lead Center** (`lead_center`) in "Contributors and partners", selected by default like the other optional columns. Every P25 sheet that includes it shows the lead center. No column comes out silently blank.
- Both exports use one shared server definition, so the Excel files, the results list popover (P2-3458) and the bilateral MDS workbook agree.

## 5. Scope

- Server: add `lead_center` to `getResultDataForBasicReport`, as the scalar subquery already used at `result.repository.ts:1676-1697` (one row per result, so the `GROUP BY` is safe).
- Server: in the P25 path of the full-metadata export, add `lead_center` to each row after the view query, with one batched lookup by result id using the same definition. The view stays unchanged. Add its header label "Lead Center".
- Client: add the `Lead Center` column to `wscols` in the summary export. In the drawer, replace `result_lead` with `lead_center` and update `P25_COLUMN_LABEL_OVERRIDES`.
- Tests: repository/service unit tests for the lead lookup (lead by `is_leading_result`, by `is_primary`, no lead, several contributing centers) and for the client column lists.

## 6. Non-Goals

- **"Complete metadata" as a whole.** The ticket gives no list of the other missing fields. A field-by-field gap audit becomes a separate proposal once the requester names fields (see OQ-1).
- Changing `result_phase_2025_excel` or its `[Primary]` logic. A hand-managed view without a migration is a deploy risk; enriching on the server avoids it.
- The legacy (pre-P25) full-export path, unless OQ-3 shows the same gap and the owner pulls it in.
- The bilateral center MDS export (it already has Lead center), IPSR exports, and the Type-One Report.
- `/api/bilateral/*` payloads. This change does not alter them, so the W3/Bilateral ↔ Fetcher rule does not apply. The PR will state that.

## 7. Affected Users, Systems, And Specs

| Area | Files |
|---|---|
| Server | `onecgiar-pr-server/src/api/results/result.repository.ts` (`getResultDataForBasicReport`, P25 rows) · `src/api/results/services/reporting-full-metadata-export.service.ts` (P25 fill, header labels) |
| Client | `onecgiar-pr-client/src/app/pages/results/pages/results-outlet/pages/results-list/components/results-list-filters/results-list-filters.component.ts` (+ its spec) |
| Users | P/A and Center users who download from the Results Center; PMU |
| Specs | `bilateral/center-mds-export` (same definition, no change) · `bugfix/p2-4121-lead-center-green-check` |

## 8. Visual Reference

- Source: None
- Location: n/a
- Notes: the change adds one Excel column and renames one drawer checkbox label. It adds no new screen, so it needs no mockup.

## 9. Requirement Delta Preview

### ADDED Requirements
- The summary Excel has a `Lead Center` column, filled by the shared Lead Center rule.
- The full-metadata P25 export can include a `Lead Center` column, filled by the same rule.

### MODIFIED Requirements
- The full-metadata column picker offers `Lead Center` (`lead_center`) instead of `Result Lead` (`result_lead`).

### REMOVED Requirements
- The `result_lead` picker option, which always exported empty.

## 10. Approach Options

| Option | What | Pros | Cons |
|---|---|---|---|
| **A. Server-side enrichment (recommended)** | Scalar subquery in the summary query, plus one batched lookup merged into the P25 rows | No view or migration change; reuses the existing definition; small diff; easy to unit-test | Two code paths call the same rule, so it needs a shared SQL fragment or helper |
| B. Change the view | Add `lead_center` to `result_phase_2025_excel` and fix `[Primary]` to also read `is_leading_result` | One source for P25 | DDL is not in the repo or migrations; hand-applied per env (drift risk); the summary export still needs its own change |
| C. Client-only | Work out the lead from existing columns | No server change | Not possible: neither payload carries the lead flag |

## 11. Recommended Approach

**Option A.** It is the smallest safe path. It changes no schema or view, follows the rule already used in production (P2-3458 / P2-4121), and fixes the silent blank "Result Lead" column in the same move. The P25 lookup is a single query with `WHERE r.id IN (...)` per export job, so the async job cost barely changes.

## 12. Risks, Dependencies, And Open Questions

| ID | Item |
|---|---|
| R-1 | A result has two active lead-flagged rows (data error): `LIMIT 1` picks an arbitrary one. Same behavior as the list popover today; accepted |
| R-2 | The view's `[Primary]` marker in Contributing Centers still disagrees with the new Lead Center column for the ~245 `is_leading_result`-only results. Mitigation: the new column is the reliable one. Removing or fixing the marker is a follow-up (needs view access per env) |
| R-3 | Users with saved habits around "Result Lead": low risk, since it was always empty |
| OQ-1 | **What does "complete metadata" mean to the requester?** Which fields, beyond Lead Center, do P/As and Centers find missing, and in which export? This needs a reply on ITSM-1739 before any wider spec |
| OQ-2 | Which export did Theresa use (summary or full-metadata)? This does not block the work, since both get the column; it only shapes the ticket reply |
| OQ-3 | Does the legacy (P22–P24) full-export path show a lead center? Check during `/akili-specify` |
| OQ-4 | Is the PROD `result_phase_2025_excel` the same as the `.env` DB (no `result_lead`)? Option A works either way; this only confirms the root cause for the reply |

## 13. Success Criteria

- For a P25 result whose lead is set only through `is_leading_result`, both exports show that center in `Lead Center`.
- For a result with a `is_primary` lead, both exports show it. For a result with no lead, the cell is empty.
- The full-metadata picker no longer offers a column that always comes out empty.
- Server and client tests stay green and the coverage gates hold. `migration:check:ci` stays clean (no migration).

## 14. Next Step

```text
/akili-specify changes/complete-metadata-export/lead-center
```

Standard depth: Lite. In parallel, reply on ITSM-1739 to ask OQ-1 (which other fields are "missing") and say that Lead Center is being added.

> **Update 2026-12-03 (after specify Phase 3):** OQ-1 was answered by the owner. "Complete metadata" means an export of the **Science Program results page** (`programme-results`, Export CSV) holding 85–90 % of the result form fields, **measured per result type**. That work is split into siblings 2 (`program-full-export`) and 3 (`field-coverage`) of the family `changes/complete-metadata-export` (see `../family.md`). This spec stays child 1 with its scope unchanged. New fact: the SP CSV already has an optional **Center** column (lead center), hidden by default (`programme-results.component.ts:131,1683-1684`).
