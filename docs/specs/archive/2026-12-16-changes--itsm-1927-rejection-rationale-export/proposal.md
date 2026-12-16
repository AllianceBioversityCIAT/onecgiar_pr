# Proposal — Rejection justification in the Center results exports (ITSM-1927)

> **Answer first:** one additive change to the server query behind the Center Results tab adds the **latest rejection** (comment, deciding Program/Accelerator, date) to every row whose status is **Rejected (7)**. The same query already scopes the MDS export, so **both** exports pick it up: CSV (List) and Excel (MDS) gain three columns. **No `/api/bilateral/*` route, DTO or Fetcher change.** It reuses the rule the Portfolio export already shipped (`portfolio-rejection-reason-export`, PRE-R-7).

## 1. Document Control

| Field | Value |
|---|---|
| Spec Path | `changes/itsm-1927-rejection-rationale-export` (bare slug → `changes/`) |
| Type | Change |
| Deliverable | software |
| Depth | Lite (owner: "Lite depth is fine") |
| Approval Mode | gated |
| Requirement source | Jira ITSM-1927 (Nicoleta Trifa), summarised in the owner's brief; reply promising the export sent 2026-12-16, ticket In Progress until it ships |
| Visual source | None. Export-only change, no new screen |
| Stack (detected) | NestJS 11 (`onecgiar-pr-server/package.json`) → `nestjs-expert` · Angular 21 (`onecgiar-pr-client/package.json`) → `angular-developer`. Taken from the AGENTS.md Skill Map. `stack-detection.md` was not consulted (Lite) |
| Branch / worktree | `feature/itsm-1927-rejection-rationale-export` from `origin/staging` @ `13ae4b476`, worktree `D:/PRMS/onecgiar_pr-1927` (the main checkout holds uncommitted ITSM-1987 work) |
| Parent Spec / Depends on | none / none — Parallel-safe: yes (no migration; additive fields only) |
| Constraints | No commit/push without the owner's OK. PRs only `staging → master`. Every DB query names PROD or TEST |
| Requirement prefix (proposed) | `RRX` (Rejection Rationale eXport) |

## 2. Intent

Centers want to download their rejected W3/Bilateral results **with the reason** so they can fix them offline, instead of opening the rejection dialog row by row.

## 3. Problem / Current Behavior

| Today | Citation |
|---|---|
| The reason is only on screen: the "View rejection justification" icon loads the review history **on click**, one request per result | `bilateral-results-list/CLAUDE.md` → Contract, "Rejection history" (RRC-R-15) |
| The list row has no rejection field: the SELECT returns code, title, description, project, type, status, creator, source, role and category, and nothing from `result_review_history` | `onecgiar-pr-server/src/api/results/result.repository.ts:4302-4498` (`getResultsByBilateralCenter`) |
| **List (CSV)** writes only the **visible** picker columns, through `cellText()`; it has no rejection case | `bilateral-results-list.component.ts:1552-1601` |
| **MDS (Excel)** Summary sheet lists Code…Evidence; no rejection field. Its rows come from `MdsExportRepository.getMdsRows` plus `role`, which the service takes from `getResultsByBilateralCenter` scope rows | `mds-export/mds-field-catalog.ts`; `onecgiar-pr-server/src/api/results/mds-export/mds-export.service.ts:57-66,111-129` |
| The "newest rejection" rule already exists for the Portfolio export: newest `REJECT`/`REJECTED` row, `created_at DESC, id DESC`, only when `status_id = 7`, date formatted in SQL | `result.repository.ts:4673-4695` (`rejectionsSql`); archived spec `2026-11-23-changes--portfolio-rejection-reason-export` (PRE-R-7, DD-1, DD-3, DD-7) |
| Two writers set status 7, and each writes a `REJECT` row in the same transaction: the SP review, and the primary-SP decline (its comment is a composed sentence, "SPxx declined to be the primary…") | `results.service.ts` `reviewBilateralResult`; `share-result-request/services/primary-program-request.service.ts:1158-1178`; PRE design P-1/P-2 |

## 4. Proposed Outcome

- **List (CSV)** and **MDS (Excel)** both carry `Rejection justification`, `Rejected by` (`SPxx - <name>`, code alone when there is no name) and `Rejected on` (`YYYY-MM-DD`) for every exported row whose current status is **Rejected**. The cells are empty for every other status.
- The table on screen does not change (see OQ-3).
- Both exports use **one** server source, so they cannot disagree.

## 5. Scope

1. **Server: one query.** `getResultsByBilateralCenter` adds `rejection_comment`, `rejection_initiative_code`, `rejection_initiative_name` and `rejected_at` through a **1:1** `LEFT JOIN result_review_history h ON h.id = (newest REJECT/REJECTED sub-select) AND r.status_id = 7`, plus `LEFT JOIN clarisa_initiatives`. It stays one statement, so there is no N+1. The join cannot multiply rows (it joins on a single `id`). `result_id` is indexed by its FK.
2. **Server: MDS.** `MdsExportService.collectScope` keeps the rejection fields next to `role` (it already reads those rows), and `MdsExportRow` gains them. `mds-export.repository.ts` is untouched.
3. **Client: CSV.** Add the field to `BilateralCenterResult` (`services/bilateral-center-result.interface.ts`) and the three export columns, then update `bilateral-results-list/CLAUDE.md` → Columns with the exception.
4. **Client: MDS.** Add three Summary keys to `MDS_FIELD_CATALOG` and `MDS_IDENTITY_KEYS`, plus `cellValue` cases in `mds-workbook.ts`. Truncate at Excel's 32,767-character cell limit, as PRE-R-9 does. The catalog-pinning spec is updated.
5. **Tests:** server repository/service Jest (SQL shape: 1:1 join, both spellings, `status_id = 7`). Client Jest for the CSV header/cells and the MDS workbook cells. Manual SQL check on **TEST** against known rejected results (Jest cannot run MySQL).

## 6. Non-Goals

- Full rejection history in the export (the dialog keeps that).
- A rejection column or tooltip in the on-screen table (unless OQ-3 says otherwise).
- Any change to `/api/bilateral/*`, the bilateral payload doc or the Fetcher (see §7).
- Portfolio Overview export (already has it) and the Overview tab.

## 7. Affected Users, Systems, And Specs

| Item | Effect |
|---|---|
| Center users (role 9) and admins | New columns in both downloads |
| `GET /api/results/bilateral-center-results` | **Additive** fields on each row. Other consumers ignore them: Overview (`bilateral-overview.service.ts`) and Portfolio Centers block (`centers-block.component.ts`) |
| `POST /api/results/bilateral-center-results/mds-export` | Additive fields on each row |
| **AGENTS.md §6 W3/Bilateral rule** | **Not triggered.** Both routes live under `/api/results/*` (`results.controller.ts:871`, `:922`), not `/api/bilateral/*`, and the list page's guide says so explicitly (`bilateral-results-list/CLAUDE.md` → Contract: "not an `/api/bilateral/*` route, so it is outside the payload contract"). No W3/Bilateral **form** changes, so `bilateral-result-summaries.en.md` and the Fetcher stay untouched. The PR description will state this |
| Related specs | `bilateral/center-mds-export` (CME, archived), `portfolio-rejection-reason-export` (PRE, archived: the same rule), P2-3157 / RRC-R-15 (rejection dialog) |

## 8. Visual Reference

- Source: None
- Notes: export-only change, so no new screen. Column order and headers are fixed in OQ-4.

## 9. Requirement Delta Preview

### ADDED
- CSV export: three rejection columns, filled only for rows at status Rejected, from the newest `REJECT`/`REJECTED` record.
- MDS export: the same three columns on the Summary sheet, truncated to 32,767 characters.
- The Center list row payload carries the newest rejection while the row's status is Rejected.

### MODIFIED
- `bilateral-results-list` "CSV = visible picker columns" becomes "visible picker columns **+** the export-only rejection columns" (if OQ-3 = A).

### REMOVED
- none

## 10. Approach Options

| | A. Extend the list query (recommended) | B. Separate rejections query in the MDS repository + a CSV-only client fetch | C. Client fetches review history per rejected row at export time |
|---|---|---|---|
| Server changes | 1 SELECT, plus passing the fields through in the MDS service | 2 queries in 2 places | none |
| N+1 | no | no | **yes** (one request per rejected row) |
| CSV/MDS stay consistent | yes (one source) | rule duplicated | yes, but slow |
| Payload cost | comment text on rejected rows only | none on the list | none on the list |
| Risk | Other list consumers get extra fields (harmless) | drift between the two SQLs | timeouts on big centers |

## 11. Recommended Approach

**A.** One SQL change feeds both exports, because `collectScope` already reads the list query. It copies the PRE rule as it is (newest by `created_at DESC, id DESC`, both spellings, `status_id = 7`, `DATE_FORMAT` in SQL), so the Center and Portfolio exports give the same answer for the same result. On the client: CSV columns are export-only and appended after the visible columns; MDS gets three Summary keys right after `Status`.

## 12. Risks, Dependencies, And Open Questions

### Open questions (please confirm)

| ID | Question | Recommended default |
|---|---|---|
| OQ-1 | Latest rejection only, or all rejections concatenated? | **Latest only.** It matches the Portfolio export (PRE-R-7) and is what the Center needs to act on. The full trail stays in the dialog |
| OQ-2 | Rejected → resubmitted → Pending Review (5) or Approved (6): what does the cell show? | **Empty.** Filled only while the status is Rejected (7), as in PRE. The dialog still exposes the history at 5/6 (RRC-R-15) |
| OQ-3 | Visible in the table / Columns picker, or export-only? | **Export-only, always in the CSV.** A picker column with `defaultOn: false` would be missing from most CSVs, because the CSV writes only visible columns. A visible-by-default column puts long text in the table, needs a `BILATERAL_COLUMN_STORAGE_KEY` bump to v6, and duplicates the icon |
| OQ-4 | One column or three, and which headers? | **Three:** `Rejection justification` (the Center UI wording; Portfolio says "Rejection reason"), `Rejected by`, `Rejected on`. CSV: at the end. MDS: after `Status` |

### Risks

| Risk | Mitigation |
|---|---|
| Primary-SP decline rejections show a composed sentence ("SPxx declined to be the primary…") instead of a reviewer comment | Acceptable. It is the real reason, and the dialog shows the same text |
| Legacy rows: `REJECTED` spelling, null `initiative_id` | Accept both spellings; `Rejected by` stays empty when the SP is null (PRE P-3) |
| Status 7 with no history row (none expected: P-1 says 2 writers, both write history) | Empty cells, no error |
| CSV formula injection (comment starting with `=`) | Same exposure as the existing Title/Description cells. Out of scope; flag for `/akili-specify` |
| Query cost on large centers | One indexed sub-select per **rejected** row inside one statement. Check `EXPLAIN` on **TEST** |
| Memory: ITSM-1987 is uncommitted on the main checkout and also touches an export | Separate worktree and branch; no shared files |

## 13. Success Criteria

- On **TEST**, a Center with a rejected result: CSV and MDS show the same comment, SP and date as the dialog's newest REJECT entry. A resubmitted/approved result shows empty cells.
- `GET /api/results/bilateral-center-results` returns the same number of rows before and after (no row multiplication).
- `/api/bilateral/*`, the bilateral payload doc and the Fetcher are unchanged, and the PR description says so.
- Server and client Jest green on the touched specs; the catalog-pinning spec updated.

## 14. Next Step

```text
/akili-specify changes/itsm-1927-rejection-rationale-export
```

(Lite depth, after OQ-1..OQ-4 are confirmed.)
