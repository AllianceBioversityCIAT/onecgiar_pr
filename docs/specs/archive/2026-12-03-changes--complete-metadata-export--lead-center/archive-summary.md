# Archive Summary — Lead Center in the Results Center Excel exports

> **Outcome:** delivered and validated. It is PASS with 5 accepted WARNs and 0 FAILs. Both Results Center Excel exports, the summary download and the full metadata for every phase, now carry a **Lead Center** column, and the P25 picker offers it in place of the always-empty "Result Lead". The changes are not committed yet.

## 1. Document Control

| Field | Value |
|---|---|
| Original spec path | `docs/specs/changes/complete-metadata-export/lead-center/` |
| Archive path | `docs/specs/archive/2026-12-03-changes--complete-metadata-export--lead-center/` |
| Archive date | 2026-12-03 |
| Ticket | ITSM-1739 |
| Parent spec family | `changes/complete-metadata-export` (child 1 of 3) |
| Branch | `qa-development-2026-ss` (a spec branch for the archive; the apply-capable branch is `staging`) |
| Final status | **Done.** 3/3 tasks `[x]`. Validation PASS with warnings |

## 2. Requirements Delivered

| Requirement | Delivered |
|---|---|
| REL-R-1 | Summary Excel: `Lead Center` right after `Center(s)` |
| REL-R-2 | P25 full export: `lead_center`, merged by `results_id`, selectable, with the header `Lead Center` |
| REL-R-3 | Legacy (P22–P24) full export: the column comes from the basic rows |
| REL-R-4 | Picker: `lead_center` replaces `result_lead`, on by default, and only fillable columns are offered |
| REL-N-1..5 | No migration or view change; no extra query; one rule (P2-3458); bilateral unchanged; coverage left to CI |

## 3. Files Changed

| File | Δ | Task |
|---|---|---|
| `onecgiar-pr-server/src/api/results/result.repository.ts` | +18 | REL-T-1 |
| `onecgiar-pr-server/src/api/results/result.repository.spec.ts` | +22 | REL-T-1 |
| `onecgiar-pr-server/src/api/results/services/reporting-full-metadata-export.service.ts` | +13/−1 | REL-T-2 |
| `.../reporting-full-metadata-export.service.spec.ts` | +163 | REL-T-2 |
| `onecgiar-pr-client/.../results-list-filters/results-list-filters.component.ts` | +4/−2 | REL-T-3 |
| `.../results-list-filters.component.spec.ts` | +140 | REL-T-3 |

The total is about 361 LOC: about 36 of code and about 325 of tests. The budget was about 140, and the user accepted the overrun.

## 4. Test Evidence

| Layer | Evidence |
|---|---|
| Dev DB (P25, version 34) | 6070 → ICARDA, 347 → CIMMYT, 17 → NULL. Rows: 583 = 583. The DB falsifier was red |
| Dev DB (P24, version 30; audit) | 296 rows, 296 distinct. 8 of 8 sampled rows match a recomputation from `results_center` |
| Server Jest | 4 export cases and 1 repository case, observed red then green. The full suite has only the pre-existing `qa-catalog.snapshot` failure |
| Client Jest | 4 component cases, observed red then green. 15756/15756 |
| Builds | Server tsc, server eslint, client ng lint and `ng build` are green. `migration:check` is clean |

## 5. Validation Summary

The verdict is PASS with warnings: 0 FAIL and 5 WARN. During validation, the design's premise count was corrected from 8 to 9 verified.

## 6. Accepted Warnings / Follow-ups

| ID | Follow-up | Owner |
|---|---|---|
| W-1 | P-1b, whether the PROD view lacks `result_lead`, stays UNVERIFIED (accepted). Word the ITSM-1739 reply as TEST/dev evidence | Santiago |
| W-2 + W-3 | After deploy to dev: download both Excel files (P25 and one earlier phase) and run Cypress `results-list.cy.ts`, before replying on ITSM-1739 | Santiago |
| W-4 | The blank-acronym fallback has no live row (accepted) | — |
| W-5 | The PR description must state "`/api/bilateral/*` unchanged" (REL-N-4) | Santiago |
| T-1 | Ticket: the lead rule's `LIMIT 1` has no `ORDER BY`, so the pick is non-deterministic for multi-lead results (1 such result on dev P24). Fix it at both sites with P2-3458 | backlog |
| T-2 | Ticket: the lead rule is duplicated in 5 places; extract a shared SQL fragment | backlog |
| — | Design G-1 (view `[Primary]` marker) and G-2 (the P25 view pulls the other phase's row by `result_code`) | backlog |
| — | Commit and PR: not done yet, because AGENTS.md says to commit only when asked | Santiago |
| — | Next in the family: child 2, `program-full-export` (it depends on this child) | — |

## 7. Historical Notes

- **The DB was unreachable until the user connected the VPN.** REL-T-1 sat `[~]` for one round. This was an environment block, not a FAIL.
- **REL-T-3 case 4 was owed because P-1 recorded only an absence.** The Leader ran `SHOW COLUMNS` and added design Appendix A.
- **Case 4 first went red on `section_5_metadata`.** The Leader ruled it a test-basis error: that key is a client-only flag that expands to `s7_*` columns. The Reviewer upheld the ruling.
- **REL-T-2 and REL-T-3 ran in parallel.** Running their full Jest suites at the same time caused one out-of-memory error.

## 8. Diagrams

None. The spec has no `diagrams/` folder and made no baseline diagram slot stale.
