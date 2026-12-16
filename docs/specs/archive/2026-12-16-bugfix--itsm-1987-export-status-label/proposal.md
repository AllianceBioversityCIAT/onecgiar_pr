# Proposal — Pending Review label in the Portfolio results export (ITSM-1987)

> **Answer first:** the P25 portfolio Excel comes from the Portfolio overview's **client-side** export. That export labels each row with its **status bucket** (Status chart and filter), not the row's real status. Pending Review (5) sits in the `submitted` bucket, so it prints as "Submitted". Approved (6) and Rejected (7) have their own buckets and print correctly. The fix is client-only: one label rule in `results-detail.rows.ts` plus a regression test. No server change, no `/api/bilateral/*` change.

## 1. Document Control

| Field | Value |
|---|---|
| Spec Path | `bugfix/itsm-1987-export-status-label` (literal path from the brief) |
| Ticket | Jira ITSM-1987, reported by Nicoleta Trifa 2026-12-08, "Waiting for support", unassigned |
| Type | **Bug** |
| Deliverable | software |
| Approval Mode | gated |
| Branch | `bugfix/itsm-1987-export-status-label`, created from `origin/staging` @ `13ae4b476` (2026-12-16). Not pushed |
| Stack (detected) | Angular 21 (`onecgiar-pr-client/package.json`) → `angular-developer`, `tdd` · NestJS 11 (`onecgiar-pr-server/package.json`) → not touched |
| Requirement source | Ticket text pasted in the brief. The Jira MCP read failed (`cloud id isn't explicitly granted`), so the attached `.xlsx` was **not** opened. The diagnosis is from code |
| Visual source | None. Same column, different text |
| Depends on / Parallel-safe | none / yes (client file only) |
| Date | 2026-12-16 |

## 2. Intent

Each row in the portfolio results Excel shows the status PRMS shows for that result. A bilateral result waiting for P/A review reads **Pending Review**, not Submitted.

## 3. Problem / Current Behavior

| # | Claim | Evidence |
|---|---|---|
| 1 | The file `PRMS_portfolio_results_<phase>_<date>[_partial].xlsx` is built in the browser from the Portfolio overview Results detail. No server or RMQ export is involved | `results-detail.rows.ts:229-233` (file name), `results-detail.component.ts:143` (`exportTables.exportExcel`), data from `GET_AllResultsWithUseRole` (`portfolio-overview.service.ts:495`) |
| 2 | The Excel `Status` cell is `DetailRow.status` | `results-detail.rows.ts:213` |
| 3 | `DetailRow.status` is the **bucket label**: `statusLabels.get(resolveStatusSlot(row))` | `results-detail.rows.ts:100, 116, 132` |
| 4 | `resolveStatusSlot` puts status 5 / "pending review" in the `submitted` bucket. That bucket's label is `'Submitted'` | `portfolio-status-slot.ts:14`, `:28` |
| 5 | Status 6 → `approved` → "Approved". Status 7 → `rejected` → "Rejected". **Both correct** | `portfolio-status-slot.ts:12, 17, 29-30` |
| 6 | The merge into one bucket is **intentional for the aggregates**: the Status filter option reads "Submitted / Pending review" | `portfolio-overview.copy.ts:76` |
| 7 | The same bucket label also fills the **on-screen** Status column of the Results detail table, so that screen also shows "Submitted". The correct label Nicoleta sees is on the Results Center / result page, which read `status_name` | `results-detail.component.html:117`; Results Center column `status_name` at `results-list-filters.component.ts:956` |
| 8 | The bug is in PROD: `origin/master` has the same lines | `git show origin/master:…/portfolio-status-slot.ts` (line 14), `…/results-detail.rows.ts:132` |

## 4. Proposed Outcome

In the Portfolio overview Results detail (Excel and on-screen table), a status-5 row reads **Pending Review**. Every other status keeps its label. Buckets, KPI deck, W3 split, Status filter, Typology and Centers keep counting Pending Review under Submitted, unchanged.

## 5. Scope

- `results-detail.rows.ts`: the row label rule (status 5 → "Pending Review"). The bucket (`slot`) still drives the rejection columns.
- `results-detail.rows.spec.ts`: a regression test for 5 → Pending Review, 6 → Approved, 7 → Rejected, 3 → Submitted, in the row and in the export.
- Portfolio overview `CLAUDE.md`: one line saying the detail label is per status and the buckets are for aggregates only.

## 6. Non-Goals

- No new 7th bucket, and no change to the Status chart, filter options, URL `?status=` values, KPI deck or W3 split (Option C).
- No server, SQL, migration or RMQ change.
- No change to the other exports. Their status labels are correct or out of the reported path (§9 Blast Radius).
- Status 8 Draft → "Editing" (same mechanism) only if the PO asks. See OQ-2.

## 7. Affected Users, Systems, And Specs

| Item | Impact |
|---|---|
| PMU / portfolio leads (admin-only page, `CheckAdminGuard`) | Correct label in the Excel and in the detail table |
| `changes/portfolio-overview-revamp/filtered-detail-export` (FDE-R-8 export columns) | Modified: the Status cell becomes the per-row status, not the bucket |
| `changes/portfolio-selection-breakdown` (PSB-R-3 "Submitted / Pending review" option) | Unchanged |
| `/api/bilateral/*`, bilateral payload contract, Fetcher | **Not touched.** Client-only label change in a page that is not a W3/Bilateral form. The PR description will say so (AGENTS.md §6) |

## 8. Visual Reference

- Source: None
- Location: —
- Notes: same column, different text. No layout change.

## 9. Bug Diagnosis

### Observed Symptom
In `PRMS_portfolio_results_Reporting_2026_-_P25_2026-12-08_partial.xlsx`, bilateral results in **Pending Review** show `Status = Submitted`. On the Results Center and on the result page they show Pending Review.

### Reproduction Steps
1. Sign in as an admin (TEST). Open Results Framework Reporting → **Portfolio overview**, phase Reporting 2026 – P25.
2. Set the **Funding** filter to W3/Bilateral. Open the Status filter: one option reads "Submitted / Pending review".
3. Find a result with `status_id = 5` (Results Center, Status filter = Pending Review) and look up its code in the Results detail search.
4. **Expected:** Status column and exported Excel read "Pending Review". **Actual:** both read "Submitted".
5. Offline repro (no environment): `toDetailRows([{ status_id: 5, status_name: 'Pending Review', … }], 'ready', labels)[0].status === 'Submitted'`. The regression test turns this into a red test.

### Root Cause (confirmed)
`toDetailRows` (`results-detail.rows.ts:132`) uses the label of the **status bucket**, `PORTFOLIO_STATUS_SLOTS`, as the row's status text. The bucket map was built for the aggregate sections. It merges 3 Submitted and 5 Pending Review into `submitted` on purpose (`portfolio-status-slot.ts:14`, filter label `portfolio-overview.copy.ts:76`). When the Results detail and export were added (spec `filtered-detail-export`, commit `824d3bd6f`), the row label reused that bucket label. So the per-row status was lost for status 5. This is not a hardcoded CASE in SQL, not a wrong join, and not a server fallback. The server sends `status_name` correctly; the client drops it.

### Blast Radius

| Check | Recorded as | Result |
|---|---|---|
| **Already fixed?** | `git log --all -i --grep=1987` → only `e418371ed`, which matches "prtest 11987", unrelated. `git log --all -- portfolio-status-slot.ts results-detail.rows.ts` → last change `4123fddf0` (rejection columns), none touches the label. Grep on every remote branch for "pending review" in `results-detail.rows.ts` → no hit | **Not fixed** on any branch |
| **Live path?** | Export button → `results-detail.component.ts:143` `exportExcel(toExportRows(…))` → `toExportRows` `Status: r.status` (`rows.ts:213`) → `toDetailRows` `status: statusLabels.get(slot)` (`rows.ts:132`) → `resolveStatusSlot` (`portfolio-status-slot.ts:14`). File name pattern matches the ticket's attachment (`rows.ts:232`) | **On the path**, root cause confirmed |
| **Siblings on the same state** | (a) on-screen detail column `results-detail.component.html:117` (same `row.status`) → fixed by the same change. (b) detail sort by status (`rows.ts:156`) → Pending Review now sorts as its own value; acceptable. (c) Status 8 Draft → `editing` (`portfolio-status-slot.ts:15`) prints "Editing": same mechanism, see OQ-2. (d) aggregates (`portfolio-overview.service.ts:304, 362, 417`, `centers-block.component.ts:64`, `typology.aggregate.ts:97`, `portfolio-filters.ts:132`) → bucket by design, out of scope | Scope = (a) + (b) |
| **Downstream consumers** | Other exports checked: **Results Center** Excel uses raw `status_name` (`results-list-filters.component.ts:956`) → correct. **Full metadata export** (RMQ `reporting-metadata-export.consumer.ts` → `reporting-full-metadata-export.service.ts:127` column `submission_status`) → the column comes from a DB-side query not in the repo. `UNVERIFIED — confirm at source before relying on it` (owner: Santiago, TEST query Q2). **Platform report** (`api/platform-report`) has no status-label mapping (grep for `status_name`/`'Submitted'` → none). Contribution indicators export prints its own `Submitted/Editing` (`export-tables.service.ts:436, 489`) for indicator submission, which is a different concept. Tests: `results-detail.rows.spec.ts:110` asserts "Quality Assessed" only, no status-5 case | Only the Portfolio overview export is affected; Q2 pending |

### Fix Strategy
The smallest safe fix is a label rule in `toDetailRows`: when the row's status is 5 (id or name), print **"Pending Review"**. Otherwise keep the bucket label. This has logic and a regression test, so it goes through `/akili-specify` (Lite) in **Bug Mode**, not `/akili-quick`.

## 10. Approach Options

| Option | What | Pros | Cons |
|---|---|---|---|
| **A. Per-row label override** (recommended) | Small pure helper `detailStatusLabel(row, slot)`: status 5 → "Pending Review", else the slot label | One file + test; buckets, filters and URLs unchanged; status 6/7 already correct | Two label sources (bucket vs row) to keep in mind. Documented in CLAUDE.md |
| B. Print raw `status_name` | `status: orNone(row.status_name)` | Matches the Results Center exactly | Brings back DB wording the page renamed on purpose (`e27deca62` "Quality Assessed instead of In QA"); results with odd or empty `status_name` change too. Bigger surface |
| C. Seventh bucket `pending-review` | New slot in `PORTFOLIO_STATUS_SLOTS` | One source of truth | Changes the Status chart, filter options, `?status=` URL values, W3 split, Centers block and PSB-R-3. Needs a PO decision. Too big for a label bug |

## 11. Recommended Approach

**Option A.** It fixes exactly what Nicoleta reported (and the matching on-screen column) without changing any count or filter. Approved/Rejected need no change; the test locks them in.

## 12. Risks, Dependencies, And Open Questions

| ID | Item |
|---|---|
| R-1 | **Settled at specify (2026-12-16):** the label is the canonical `RESULT_STATUS_LABELS[5]` = `Pending review` (`shared/constants/result-status-tokens.ts:74`); the DB seed is `Pending Review` (`1768396987422-AddNewResultStatusForBilateralAPI.ts:7`). Q1 is optional. Where this proposal writes the label as "Pending Review", read "Pending review" |
| R-2 | Sorting by Status now puts "Pending Review" between "Editing" and "Quality Assessed". Harmless; noted in the spec |
| OQ-1 | Should the screen label also change, or only the Excel? Recommended: both, because they share `DetailRow.status` and a screen/file mismatch would be a new inconsistency |
| OQ-2 | Status 8 **Draft** also collapses into "Editing". Include it, or leave it out? Recommended: out unless Nicoleta asks (no report) |
| OQ-3 | Full metadata export `submission_status` (Q2). If it also prints Submitted for status 5, it becomes a separate server ticket, not this spec |
| Dep | Client release through the normal `staging → master` PR |

DB checks (read-only):

```sql
-- Q1 · TEST database: the exact status labels
SELECT result_status_id, status_name FROM result_status ORDER BY result_status_id;

-- Q2 · TEST database: how many P25 bilateral results are in Pending Review (to pick a repro row)
SELECT r.result_code, r.status_id, rs.status_name
FROM result r
JOIN result_status rs ON rs.result_status_id = r.status_id
JOIN version v ON v.id = r.version_id
-- the UI's "Reporting 2026 - P25" is CONCAT(v.phase_name, ' - ', portfolio acronym), result.repository.ts:619
WHERE r.is_active = 1 AND r.status_id IN (5, 6, 7) AND v.phase_name LIKE 'Reporting 2026%'
LIMIT 20;
```

Both run on **TEST** only. Then run a full-metadata export on TEST for one code from Q2 and check its `submission_status` cell (OQ-3).

## 13. Success Criteria

- A status-5 row exports and displays **Pending Review**. 6 → Approved, 7 → Rejected, 3 → Submitted, 2 → Quality Assessed, unchanged.
- Bucket counts, filter options and `?status=` URLs are identical before and after.
- Regression test is red on `origin/staging` and green after the fix; the touched client spec passes.
- PR description states "no `/api/bilateral/*` payload change".

## 14. Next Step

```text
/akili-specify bugfix/itsm-1987-export-status-label
```

Bug Mode, Lite depth, with a mandatory regression test.
