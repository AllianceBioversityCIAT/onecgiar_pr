# Archive Summary — Selection breakdown by project owner Center (ITSM-2153, child 4)

## 1. Document Control

| Field | Value |
|---|---|
| Original spec path | `changes/itsm-2153-portfolio-overview-adjustments/breakdown-w3-owner-center` |
| Archive path | `archive/2026-12-11-changes--itsm-2153-portfolio-overview-adjustments--breakdown-w3-owner-center` |
| Archive date | 2026-12-11 |
| Branch | `feature/itsm-2153-contribution-requests-export` (a spec branch: shared-file edits are recorded as pending items) |
| Parent | `family.md` row 4 → `done` |

## 2. Final Status

**Delivered and validated: PASS WITH WARNINGS.** The code is on `qa-development-2026-ss` (b1a38f9da) and `performance-refactor` (b016e9442), and was verified on prtest. It is not yet on `staging`/`master`.

## 3. Requirements Delivered

| Requirement | Delivered |
|---|---|
| BOC-R-1 | The Selection breakdown counts W3 results under the owner Center of each linked project, once per distinct owner. "No owner Center" comes last. Loading and unavailable states are shown with no lead-Center fallback |
| BOC-R-2 | Owner entries are plain rows, not filter toggles |
| BOC-R-3 | Heading "By project owner Center", empty label "No owner Center", and a note on double counting |
| NFR-1..5 | Additive `ownerCenterCode` field; bilateral unchanged; copy file; owner codes listed in `centers`; no logging |

## 4. Files Changed

| Commit | Content |
|---|---|
| `5db646129` | Spec (judgment APPROVED, 11 amendments) |
| `5b15f3937` (T-1) | `projectLabelsSql` adds two columns; the service resolves the owner with `resolveProjectOwnerCenter`; DTO field |
| `3ae9f3697` (T-2) | Interface; aggregate, component and template; copy; rewritten consumer specs (aggregate, component, integration); folder `CLAUDE.md` |

Total: 14 code files, +474/−162.

## 5. Test Evidence

- At HEAD: server 372 tests, client 152 tests, all green.
- CI run 48789958892 is green.
- prtest 2026-12-11: the owner of 3 projects matches the projects block, and the entries are not clickable.

## 6. Validation Summary

`validation-report.md`: 0 FAIL, 3 WARN, archive-ready.

## 7. Accepted Warnings and Follow-ups

| # | Item | Next step |
|---|---|---|
| W-1 | 390 px not checked | Phone-width pass |
| W-2 | ~633 LOC against the ~550 tripwire | Accepted by the owner |
| W-3 | Staging → master PR, PROD deploy | 2026-12-12 |
| — | The separate Centers chart still says "lead Center" (out of scope) | Revisit if the reporter asks |

## 8. Historical Notes

- OQ-2 (owner Center) was settled by the owner on 2026-12-10 in place of the reporter, and is stated in the ITSM-2153 reply.
- This spec supersedes, for the Center list only, PSB-S-4.1, S-4.2, S-4.5 and DD-7 of `changes/portfolio-selection-breakdown`.

## 9. Diagrams

None.
