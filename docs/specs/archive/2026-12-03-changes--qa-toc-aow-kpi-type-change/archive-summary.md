# Archive Summary — ToC data for QA: AoW, mandatory KPI question, ToC kept on a type change

## 1. Document Control

| Field | Value |
|---|---|
| Spec ID prefix | `QTA` |
| Owner | Santiago Sánchez |
| Branch | `qa-development-2026-ss` (merged to `staging`; reaches `master` with release PR #818) |
| Archived by | `/akili-archive` |

## 2. Original Spec Path

`docs/specs/changes/qa-toc-aow-kpi-type-change/`

## 3. Archive Date

2026-12-03

## 4. Final Status

**Done.** 5/5 tasks `[x]`. Validation PASS with warnings (0 FAIL). The green-check SQL is live on PROD since 2026-12-02; the code ships to PROD with #818.

## 5. Requirements Delivered

| Requirement | What changed | Task |
|---|---|---|
| QTA-R-1 | QA catalog `aow` subfield on each ToC entry (value `wp_id`, label `ACRONYM — Name` for the phase year); catalog 2026.38 → 2026.39 | T-1 |
| QTA-R-2 | KPI question mandatory again for 2026 non-impact results: green-check function (`QTA-GATE`), catalog `required_when`, form `[required]` | T-2, T-3 |
| QTA-R-3 | Same-level type change keeps `results_toc_result` on P25 (KPI data still erased) | T-4 |
| QTA-R-4 | Change-type modal warns which ToC data the change erases | T-5 |
| Out of requirements, user decision | P2-4121 Lead Center rule (2026+, type 9 included) shipped to PROD in the same SQL body | T-2 |

## 6. Files Changed Summary

| Area | Files | Commit |
|---|---|---|
| Server, QA catalog | `contributors-partners.ts`, `versions.ts`, `label-sources.ts`, `label.resolver.ts`, `qa-results.service.ts`, `fixtures.ts`, snapshot, 8 specs (1 new: `qa-catalog.aow-values.spec.ts`) | `be8ab5f5e`, `a306d3742` |
| Server, type change | `delete-recover-data.service.ts`, new `delete-recover-data.service.toc-keep.spec.ts` | `5687257c8` |
| Client | `rd-contributors-and-partners.component.html` + impact-result spec; `change-result-type-modal.component.{ts,html,spec.ts}` | `a306d3742`, `6b8e94a74` |
| DB (manual, option B) | `sql/qta-green-check.sql` (APPLY / ROLLBACK / VERIFY), `sql/qta-green-check.test-copy.sql`, `sql/qta-green-check.apply-prod.sql` | `07c2fc32d`, `298ed1b6b`, `9afab1a99` |
| Withdrawn | Migration `1793900000000-QTA-TocKpiRequiredAgain` and its spec changes (replaced by option B) | `63250661f` (reverted in `07c2fc32d`) |

## 7. Test Evidence Summary

| Evidence | Result |
|---|---|
| Server Jest (qa-catalog + delete-recover-data), re-run at validation | 1330/1331 tests; the 2 failing suites are environment only (Node 26 `@nestjs/jwt`; Windows CRLF snapshot, passes 28/28 with LF) |
| Client Jest (both components), re-run at validation | 15/15 suites, 437/437 |
| `tsc`, server eslint, `ng lint` | clean |
| Green check runtime (TEST) | TEST-copy run: `diffs = fixed = 24`, `wrong_flips = 0`; type 9 unchanged; UI check on 9180 / 8916 |
| Green check (PROD) | VERIFY `has_qta=1, has_inc=1, has_p2=1, has_tkg=0`; `SHOW CREATE FUNCTION` identical to APPLY |
| Manual app checks | T-4 on #10197 (HLO kept, KPI empty, not green); T-5 both warnings, Change never blocked |

## 8. Validation Summary

`validation-report.md` (2026-12-03): **PASS with warnings**, 0 FAIL, 7 WARN. WARN-4 (doc drift) and WARN-5 (P2-4121 cross-spec) were fixed the same day.

## 9. Accepted Warnings Or Follow-Ups

| ID | Follow-up | Owner |
|---|---|---|
| WARN-1 | Confirm CI green on `staging` (lint, Jest, SonarCloud) | user |
| WARN-2 | Merge #818 and deploy. Until then PROD blocks a NULL KPI answer while the PROD form does not mark it required | user |
| WARN-3 | QA app: add `SUBFIELD_LABELS.aow` and re-sync catalog 2026.39 | user / QA app team |
| WARN-6 | No automated gate for the DB function; repo migrations ≠ PROD body. Accepted | — |
| WARN-7 | Add `.gitattributes` (`*.snapshot.json text eol=lf`) so the snapshot spec passes on Windows | follow-up change |
| — | P2-4121 spec: LCG-R-2 (catalog `contributors.lead_center` `required_confirmed`) still open | `bugfix/p2-4121-lead-center-green-check` |
| — | Delete test result #10197 ("QTA T-4 test delete me") in TEST | user |

## 10. Historical Notes

- **P2-4061 reversed** (user decision 2026-12-01): the KPI question is required again in 2026. Submitted results with a NULL answer are grandfathered.
- **Option B:** the first T-2 build was a migration made from the repo's newest function body. The HITL TEST run found 7 wrong flips: PROD and TEST carried hand-applied changes (INC-169231; P2-4121 on TEST) that no migration has. The migration was withdrawn, and the function is now changed by a manual script built from the live body.
- **Repo ≠ PROD** for `validation_contributor_partner_P25`. Any future change starts from `sql/qta-green-check.apply-prod.sql`.
- Rollback of the function also removes P2-4121 (same body).
- Budget: ~420 LOC planned → ~850 → ~1,100 (user raises, test density and the option-B rework).

## 11. Diagrams

None. The spec has no `diagrams/` folder and its design stated no baseline diagram slot.
