# Spec Family: Complete metadata export (ITSM-1739)

> **Answer first:** ITSM-1739 asks for "complete metadata, not partial" in the downloads P/As and Centers use. The owner settled the target on 2026-12-03: the **Science Program results page** (`programme-results`, Export CSV) must offer an export holding **85–90 % of the result form fields, measured per result type**, much like the Results Center full-metadata export. There are three children: first Lead Center (the ticket's example), then the SP page export channel, then the field coverage.

## 1. Document Control

| Field | Value |
|---|---|
| **Parent spec path** | `docs/specs/changes/complete-metadata-export/` |
| **Date created** | 2026-12-03 |
| **Last updated** | 2026-12-03 |
| **Spec-family status** | open |
| **Source proposal** | ITSM-1739 (Nicoleta Trifa); child 1 `lead-center/proposal.md` (its OQ-1 answered by the owner) |
| **Owner** | Santiago Sanchez |
| **Approval Mode** | gated |

## 2. Child specs (closed set)

| # | Spec Path | Depends on | Parallel-safe | Status |
|---|---|---|---|---|
| 1 | `changes/complete-metadata-export/lead-center` | none | no (touches `reporting-full-metadata-export.service.ts`, as 2 and 3 do) | done (archived 2026-12-03 → `archive/2026-12-03-changes--complete-metadata-export--lead-center`) |
| 2 | `changes/complete-metadata-export/program-full-export` | `changes/complete-metadata-export/lead-center` | no | done (archived 2026-12-03 → `archive/2026-12-03-changes--complete-metadata-export--program-full-export`) |
| 3 | `changes/complete-metadata-export/field-coverage` | `changes/complete-metadata-export/program-full-export` | no | active (proposing) |

**Build order (MoSCoW):**
- Child 1 is a **Must**. It is small, ready, and fixes the ticket's own example.
- Child 2 is a **Must**. It is the channel the owner named: the SP page export.
- Child 3 is a **Must** for the 85–90 % target, but its size depends on the field inventory it starts with.

All three touch the same export service, so they run serially, never in parallel.

## 3. Shared decisions

| Decision | Value |
|---|---|
| Coverage measure | Per result type: (form fields present in the export) ÷ (form fields of that type). Target 85–90 % for every type |
| Field baseline | The result form, sections 1–7 per `ResultTypeEnum`, as shipped at the time child 3 starts |
| Export engine | Reuse the existing full-metadata job (`reporting-full-metadata-export.service.ts`) instead of building a second engine; the SP page calls it with the program filter |

## 4. Change log

| Date | Change | Approved by |
|---|---|---|
| 2026-12-03 | Family created. The flat spec `changes/results-export-lead-center` (untracked) moved to child 1 `lead-center`; children 2 and 3 added | Santiago Sanchez (chat, "por tipo de resultado, comienza pues ya") |
