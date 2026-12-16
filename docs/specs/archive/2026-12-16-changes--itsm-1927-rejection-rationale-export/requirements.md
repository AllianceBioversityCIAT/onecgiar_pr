# Requirements — Rejection justification in the Center results exports (ITSM-1927)

## 1. Document Control

| Field | Value |
|---|---|
| Spec Path | `changes/itsm-1927-rejection-rationale-export` |
| Type | Change |
| Deliverable | software |
| AI Agent | no |
| Depth | **Lite** (owner's brief) |
| Approval Mode | `gated` |
| Source | `proposal.md` (this folder), approved by Santiago 2026-12-16 ("APRUEBO SIGUE CON EL NEXT"), with OQ-1..OQ-4 at their recommended defaults; Jira ITSM-1927 (Nicoleta Trifa) via the owner's brief |
| Branch | `feature/itsm-1927-rejection-rationale-export` from `origin/staging` @ `13ae4b476` (worktree `D:/PRMS/onecgiar_pr-1927`) |
| Requirement prefix | `RRX` |

## 2. Executive Summary

A Center user's **List (CSV)** and **MDS (Excel)** downloads gain three columns: **Rejection justification**, **Rejected by** and **Rejected on**. They are filled only for results whose current status is **Rejected**, from the newest rejection record, which is the record the on-screen dialog shows first. The table on screen does not change. No `/api/bilateral/*` contract changes.

## 3. Glossary

| Term | Meaning |
|---|---|
| Rejection record | The newest `result_review_history` row for a result with action `REJECT` (or legacy `REJECTED`), newest by `created_at`, then by `id` |
| Rejected row | A listed result with `status_id = 7` |
| Rejected by label | `<SP code> - <SP name>`, the code alone when there is no name, and empty when the record has no Science Program |

## 4. System Context & Scope

**Today:**
- The justification is visible only in the per-row dialog, which is fetched on click (`bilateral-results-list/CLAUDE.md` → Contract, RRC-R-15).
- The list SELECT carries no rejection field (`onecgiar-pr-server/src/api/results/result.repository.ts:4302-4498`).
- The CSV writes only the visible picker columns through `cellText()` (`bilateral-results-list.component.ts:1552-1601`).
- The MDS Summary sheet has no rejection key (`mds-export/mds-field-catalog.ts`).
- The same newest-record rule already ships for the Portfolio export (`result.repository.ts:4673-4695`, archived PRE spec).

**In scope:** the Center Results tab's CSV and MDS downloads, and the Center list row payload that feeds them.

**Out of scope:**
- the on-screen table and Columns picker (OQ-3);
- the full rejection history (OQ-1);
- the Portfolio export;
- `/api/bilateral/*`, `bilateral-result-summaries.en.md` and the Fetcher. Both routes are `/api/results/*` (`results.controller.ts:871`, `:922`), and no W3/Bilateral form changes (AGENTS.md §6 not triggered).

## 5. Stakeholders / Personas

| Persona | Stake |
|---|---|
| Center user (role 9) / admin | Downloads rejected results with the reason, to fix them offline |
| PMU (Nicoleta, ITSM-1927) | Asked for it on behalf of the Centers |

## 6. Functional Requirements

### Requirement RRX-R-1: Rejection columns in the CSV (MUST)

The List (CSV) export SHALL always end with three columns, `Rejection justification`, `Rejected by` and `Rejected on`, after the visible picker columns. They do not depend on the Columns picker.

#### Scenario RRX-S-1.1: Rejected row
- GIVEN a listed row at status Rejected whose rejection record has comment `Evidence link broken`, SP `SP03` / `Breeding for Tomorrow`, and date 2026-11-10
- WHEN the user picks Export > List (CSV)
- THEN the row ends with `"Evidence link broken","SP03 - Breeding for Tomorrow","2026-11-10"`
- AND the header ends with `"Rejection justification","Rejected by","Rejected on"`

#### Scenario RRX-S-1.2: Not rejected
- GIVEN a listed row at any status other than Rejected (including one that was rejected, resubmitted and is now Pending Review or Approved)
- WHEN the CSV is exported
- THEN its three rejection cells are empty
- BUT it must NOT show an older rejection's comment

#### Scenario RRX-S-1.3: Columns hidden in the picker
- GIVEN the user has hidden some picker columns
- WHEN the CSV is exported
- THEN the three rejection columns are still present
- AND IT MUST keep a comment that contains quotes, commas or line breaks in a single, correctly escaped cell

### Requirement RRX-R-2: Rejection columns in the MDS workbook (MUST)

The MDS (Excel) Summary sheet SHALL have `Rejection justification`, `Rejected by` and `Rejected on` right after `Status`, filled under the same rule as RRX-R-1. Type sheets are unchanged.

#### Scenario RRX-S-2.1: Rejected row in the workbook
- GIVEN the RRX-S-1.1 row is among the exported ids
- WHEN the user picks Export > MDS (Excel)
- THEN its Summary row reads `Evidence link broken` / `SP03 - Breeding for Tomorrow` / `2026-11-10` in those columns
- AND a non-rejected row leaves them empty

#### Scenario RRX-S-2.2: Over-long comment
- GIVEN a rejection comment longer than 32,767 characters
- WHEN the workbook is built
- THEN the cell holds the first 32,767 characters, and the file opens without repair

### Requirement RRX-R-3: Rejection data on the Center list row (MUST)

Every row of `GET /api/results/bilateral-center-results`, and the scope rows the MDS export uses, SHALL carry the rejection record's comment, SP code, SP name and date (`YYYY-MM-DD`, formatted on the server) when the row's status is Rejected, and `null` otherwise.

#### Scenario RRX-S-3.1: Newest record wins
- GIVEN a result at status Rejected that was rejected twice (comments `A`, then `B`)
- WHEN the list is fetched
- THEN the row carries `B`
- AND IT MUST accept the legacy `REJECTED` spelling

#### Scenario RRX-S-3.2: Row count unchanged
- GIVEN any center and phase
- WHEN the list is fetched before and after this change
- THEN the number of rows and their order are identical
- BUT the query must NOT issue a request per row (no N+1)

#### Scenario RRX-S-3.3: Legacy record without SP
- GIVEN a rejection record with a null `initiative_id`
- THEN the comment and date are filled, and `Rejected by` is empty

## 7. Non-Functional Requirements

| Dimension | Target |
|---|---|
| Performance | The list stays one SQL statement; the rejection lookup is an indexed sub-select (`result_review_history.result_id` FK index) intended to run only for rows at status 7. `EXPLAIN` checked on **TEST**: index seek of about 2 rows per result, `eq_ref` on the outer join; skipping for other rows is not proven (validation W-3) |
| Security | No new logging of comments or ids (`.cursorrules`); the endpoint guards are unchanged |
| Compatibility | Additive fields only; other consumers of the list (Overview, Portfolio Centers block) ignore them |

### Defect classes → gate

| Defect class | Gate |
|---|---|
| Wrong record (oldest instead of newest, legacy spelling dropped, a non-rejected row filled) | Server Jest asserts the SQL shape (`status_id = 7`, `IN ('REJECT','REJECTED')`, `ORDER BY created_at DESC, id DESC`). Jest cannot run MySQL, so the substitute is a **manual SQL check on TEST** against known rejected results, at the HITL pause |
| Row multiplication | Server Jest: a 1:1 join on `h.id = (sub-select … LIMIT 1)`, no join on `result_id`. Plus a manual row-count check on **TEST** |
| CSV column missing, or dropped when hidden in the picker | Client Jest on the captured CSV blob text |
| MDS header or cell wrong | Client Jest with `mds-workbook.spec.ts` `EXPECTED_HEADERS` and cell assertions |
| Type mismatch between payload and interface | `npx ng build` (stricter than ts-jest) |
| Escaping or Excel truncation | Client Jest (quotes, commas, newlines; a string of 40,000 characters) |

## 8. Requirement ID Index

| ID | Title | Strength |
|---|---|---|
| RRX-R-1 | Rejection columns in the CSV | MUST |
| RRX-R-2 | Rejection columns in the MDS workbook | MUST |
| RRX-R-3 | Rejection data on the Center list row | MUST |
