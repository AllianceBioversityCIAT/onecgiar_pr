# Archive Summary — Full-metadata export from the Science Program results page

> **Outcome:** delivered and validated: PASS with 5 accepted WARNs and 0 open FAILs. The SP results page has an **Export ▾** menu. **List (CSV)** is unchanged. **Full metadata (Excel)** queues the existing email job for exactly the rows on screen. The server learned an optional `resultIds` filter, and the P25 export now keeps only the requested result versions. All of it is committed and pushed.

## 1. Document Control

| Field | Value |
|---|---|
| Original spec path | `docs/specs/changes/complete-metadata-export/program-full-export/` |
| Archive path | `docs/specs/archive/2026-12-03-changes--complete-metadata-export--program-full-export/` |
| Archive date | 2026-12-03 |
| Ticket | ITSM-1739 |
| Parent spec family | `changes/complete-metadata-export` (child 2 of 3) |
| Branch | `qa-development-2026-ss` (spec branch; the apply-capable branch is `staging`) |
| Final status | **Done.** 4/4 tasks `[x]` (PFE-T-4 was added at validate). Re-validation PASS with warnings |

## 2. Requirements Delivered

| Requirement | Delivered |
|---|---|
| PFE-R-1 | An Export menu (bilateral pattern, keyboard and ARIA) with the CSV unchanged and no server call for it |
| PFE-R-2 | Full metadata for exactly the filtered rows: ids from `filteredRows()`, W3 included, a single queue on double click, error and partial toasts, and the full P25 column set. The file holds only the requested versions (PFE-T-4) |
| PFE-R-3 | Guards: no results, mixed P25 and earlier phases, loading. The CSV stays enabled |
| PFE-R-4 | The server `resultIds` filter: positive integers, at most 5,000, otherwise 400 (also checked at enqueue), bound as `r.id IN (?, …)` |
| PFE-N-1..4 | No migration and no bilateral change. Bound parameters. Existing tokens and the P-7 menu pattern. Coverage is left to CI |

## 3. Files Changed

| Area | Files | Task |
|---|---|---|
| Server filter | `dto/basic-report-filters.dto.ts`, **new** `dto/basic-report-result-ids.util.ts`, `results.service.ts`, `result.repository.ts`, `services/reporting-full-metadata-export.service.ts` + 3 specs | PFE-T-1 |
| Shared P25 catalog | **new** `results-list/export/p25-export-columns.ts` + `.spec.ts` + `.golden.json`; `results-list-filters.component.ts` / `.spec.ts` | PFE-T-2 |
| SP menu | `programme-results.component.{ts,html,spec.ts}` + folder `CLAUDE.md` | PFE-T-3 |
| P25 version filter | `reporting-full-metadata-export.service.ts` + `.spec.ts` | PFE-T-4 |

The total is about 1,190 LOC, against a budget of about 330. The user accepted the overrun on 2026-12-03. The commits:

| Branch | Commits |
|---|---|
| `qa-development-2026-ss` | `a23ca902e`, `e7e051516`, `d675dc642`, `48472125a` |
| `performance-refactor` | `be8c0db6b`, `e98a7512d`, `2e6b2eafc`, `d4da6de00` |

## 4. Test Evidence

| Layer | Evidence |
|---|---|
| Server Jest | Reds and falsifiers for T-1 (A–C) and T-4. `results` module: 139 suites / 2,883 tests. The full suite is green except the pre-existing `qa-catalog.snapshot` failure |
| Client Jest | T-2 golden test (91 / 57 columns). T-3: falsifiers A–C plus mutation reds (a)–(f). Full suite: 716 suites / 15,776 tests |
| Dev DB | `resultIds` with 3 ids (1 inactive) → 2 rows, and `[]` → 7,039. F-1: 138 requested 2026 versions → 276 view rows by code → 138 kept, all from Reporting 2026 |
| Builds | Server tsc and eslint clean, client `ng lint` clean, `ng build` exit 0, `migration:check` clean |

## 5. Validation Summary

- **First pass:** FAIL. F-1: the P25 view was read by `result_code`, so the other phase's version leaked into the Excel. The user approved PFE-T-4 to fix it.
- **Re-validation:** PASS with 5 WARNs, all accepted.
- **Design corrections at validate:** the premise count (12 → 13), the §6.1 module contents, and P-8b now marked owner-confirmed.

## 6. Accepted Warnings / Follow-ups

| ID | Follow-up | Owner |
|---|---|---|
| W-1..W-3 | After deploy to dev: one SP Full metadata export (Excel rows = page count, Lead Center present), a keyboard pass of the menu, and a visual check at 1280 / 1024 px | Santiago |
| W-4 | The PR description must state "`/api/bilateral/*` unchanged" (PFE-N-1) | Santiago |
| W-5 | Coverage gate in CI | CI |
| T-a | Ticket: add `resultIds` validation messages to the RMQ consumer's `isValidationError` list, or match on `BadRequestException`. The poison-message risk on hand-published payloads remains | backlog |
| T-b | Ticket: join array-shaped Nest validation messages in the SP error toast | backlog |
| — | Advisories: no client-side 5,000 pre-check; a row with no `phaseYear` reads as mixed; mutable exported constants; a `warn` log for requested ids with no view row; `leadCenterByResultsId` now has two roles | backlog |
| — | Archived `lead-center` design REL-DD-2 text is stale (kaizen pending item) | staging |
| — | Next in the family: child 3, `field-coverage` (currently a proposal) | — |

## 7. Historical Notes

- **The Results Center drawer delivers the column set.** Proposal §5 assumed the job could take translated page filters. Discovery showed three page dimensions with no DTO equivalent, so the design sends result ids instead (PFE-DD-1).
- **T-1 and T-2 ran in parallel.** Running both full Jest suites at the same time hung the client suite. Run alone, the client suite took about 5 minutes.
- **T-3 attempt 1 was failed by the Reviewer.** Its reds were setup-only: the control was absent, so every test failed at the lookup helper. Attempt 2 added per-case mutation reds and changed no code.
- **T-4 attempt 1 was failed by the Reviewer.** The filter placed after the empty check made an RMQ poison message reachable. Attempt 2 moved the filter so the job fails with the ACKed message instead.
- **P-8b was settled by the owner:** P25 = 2025–2030 in every environment.

## 8. Diagrams

None. The spec has no `diagrams/` folder and made no baseline diagram slot stale.
