# Archive Summary — bugfix/qa-sp-select-entity-programs

**Outcome:** the Quality Assurance "Select Entity" selector is an interactive dropdown for every user again. In `qaSpEmbed = 'new'`, non-admins only see programs where they are Lead, Co-Lead, Coordinator or Member. It shipped to PROD in release PR #822, approved by Cristian45 and merged on 2026-12-14.

## Document Control

| Field | Value |
|---|---|
| Original Spec Path | `docs/specs/bugfix/qa-sp-select-entity-programs/` |
| Archive Date | 2026-12-14 |
| Final Status | Delivered. Validated PASS with 2 accepted WARNs |
| Ticket | P2-3911 (new QA Science Program view) |
| Branch | `bugfix/qa-sp-select-entity-programs` (fix commit `a7526c316`) |
| Merged into | `staging` `f2196b984` · `performance-refactor` `994a31fa7` · `master` via release PR #822 |
| Archived on | `staging` (apply-capable branch) |

## Requirements Delivered

| ID | Status | Evidence |
|---|---|---|
| QSE-FR-1 Select Entity interactive for non-admins (S1, S2) | ✅ | Real-`app-pr-select` test, red on old code (`Received: null`); FR-1.S2 three distinct codes; TEST HITL screenshot |
| QSE-FR-2 Options match what `sp-link` accepts (S1–S6) | ✅ | Options tests S1–S6 plus recompute cases; falsifiers (b)–(f) red |
| QSE-NFR-1 No shared-state change | ✅ | Diff review (Reviewer + validation) |
| QSE-NFR-2 No new logging | ✅ | Diff review |

## Files Changed

| File | Change |
|---|---|
| `onecgiar-pr-client/src/app/pages/quality-assurance/quality-assurance.component.ts` | `QA_SP_PROGRAM_ROLE_IDS`, `entityOptions` signal, `rolesVersion` effect, `rebuildEntityOptions` / `optionsSource` / `uniqueByInitiative` |
| `.../quality-assurance.component.html` | `[options]="entityOptions()"`, `[editable]="true"` |
| `.../quality-assurance.component.spec.ts` | Real-select regression test, options tests, recompute tests, FR-1.S2 test; fixtures gain roles and ids |
| `.../quality-assurance.zoneless.spec.ts` | Stub gains `editable`; mock gains `roles` / `rolesVersion` |

LOC: +401 / −12 against a budget of ~210 (production ≈68, tests ≈343). The tripwire fired and the user accepted it.

## Test Evidence

| Gate | Result |
|---|---|
| Red run on unchanged code | 1 failed, `.custom_select` = `null` |
| Falsifiers (a)–(f) | All red, then reverted (`execution.md`) |
| Jest `pages/quality-assurance` | 51/51 (Node 26 at execute, Node 20 at validate) |
| Lint (scoped) / `npm run build` | Green / green |
| CI `reporting-tool-staging-ci` | Green on `f2196b984` |
| HITL on TEST (2026-12-14) | A non-admin with 4 program roles sees exactly those 4 and can switch, with no "link expired" |

## Validation Summary

`validation-report.md`: PASS, 0 FAIL, 2 WARN (both accepted):

- P-9 (Justin's real PROD role rows) is not checked;
- the LOC budget overrun.

## Accepted Warnings and Follow-ups

| # | Item | Owner |
|---|---|---|
| F-1 | After the PROD deploy, confirm Justin sees his programs. If one is missing, run the `role_by_user` query from `proposal.md` on **PROD** (a data issue, not code) | Santiago |
| F-2 | Follow-up ticket: the `field-card` "Unsaved changes" pill shows on the QA selector, which saves nothing. Pre-existing for admins | backlog |
| F-3 | PROD is still on `qaSpEmbed = 'legacy'`, so the role filter only activates when PROD's environment switches to `'new'` | product decision |

## Historical Notes

- Root cause: `fd716f1c2` (2026-07-14) moved the page to `app-pr-select` without `[editable]="true"`. The page's `validateReadOnly()` leaves `rolesSE.readOnly = true` for every non-admin.
- Judgment-day round 1 caught that the role filter would have removed Guest programs from the `legacy` QA (C-1). Santiago decided "Only in new mode" (DD-5).
- Environment: Node was missing from the shell PATH, because the machine PATH holds unexpanded `%NVM_*%` entries. It was fixed on 2026-12-14 by adding `C:\nvm4w\nodejs` (Node 20) to the user PATH.

## Diagrams

None. The spec has no `diagrams/` folder and no baseline diagram slot was made stale.
