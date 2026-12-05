# Archive Summary — Bilateral center MDS export (CME)

**Outcome:** delivered and in `master`. Center users and admins can download an MDS Excel file (a Summary sheet plus one sheet per result type) from the center bilateral list. Validation PASS with 4 accepted WARN.

## 1. Document Control

| Field | Value |
|---|---|
| Ticket | ITSM-1317 (Nicoleta Trifa, CIP) |
| Original Spec Path | `docs/specs/bilateral/center-mds-export/` |
| Archive Date | 2026-12-04 |
| Archived on branch | `qa-development-2026-ss` |
| Final Status | done |

## 2. Requirements Delivered

| ID | What | Status |
|---|---|---|
| CME-R-1 | Export menu: List (CSV) unchanged + MDS (Excel) | Delivered |
| CME-R-2 | Rows = list scope (every status, lead and contributor, every phase, filters) | Delivered |
| CME-R-3 | Summary sheet, common MDS in catalog order | Delivered |
| CME-R-4 | One sheet per present result type | Delivered |
| CME-R-5 | Blank, not invented; 0 kept | Delivered |
| CME-R-6 | Center authorization (hidden option, 403, no leak) | Delivered |
| CME-R-7 | File name, busy and error feedback, 0 and > 5,000 limits | Delivered |

## 3. Files Changed

| Area | Files |
|---|---|
| Server | `api/results/mds-export/` (repository, service, DTO, types, 2 specs); `results.controller.ts` (1 route); `results.module.ts` (providers) |
| Client | `bilateral-results-list/mds-export/` (catalog, workbook, types, spec); `bilateral-results-list.component.{ts,html,spec.ts}`; `bilateral-api.service.ts` |
| Size | ~2,700 LOC including tests and T-5/CI fixes |

Key commits: `db61603a0` (T-1), `c22698d4b` (T-2), `be1146352` (T-3), T-4, `d19eb802e` (F-1), `539737f63` (F-3), `8f9a6e548` and `b5f0f2983` (CI).

## 4. Test Evidence

| Kind | Result |
|---|---|
| Jest | server 44/44, client 180/180 (re-run 2026-12-04) |
| Lint | clean on both packages |
| TEST (prtest) | rows = list (81; 251 for two phases), one result per type matches its detail page, 503–549 ms, 403 for another center, CSV unchanged |

## 5. Validation Summary

PASS 10 · WARN 4 · FAIL 0. See `validation-report.md`.

## 6. Accepted Warnings / Follow-Ups

| Item | Owner / where |
|---|---|
| W-1 review rounds 13 / 10 | Accepted; kaizen |
| W-2 physical-keyboard and 1440/390 px pass | Optional, user |
| W-3 500-result timing not reachable | Accepted |
| W-4 pre-flight checklist unticked | Accepted (doc drift) |
| ITSM-1317 reply: the draft at the end of `execution.md` says "live on TEST"; it is in `master` now | Santiago, update the wording and send |
| List endpoint lacks a center check | Separate bug |
| O-1 form hides a stored external partner missing from the catalog (8427) | Separate ticket |
| `docs/context-ai/mds.md` is stale | Kaizen pending item (staging) |

## 7. Historical Notes

- The LOC budget fired at T-1 (~1,700 against ~900). The user raised it to ~2,600 and 10 rounds on 2026-12-02.
- F-1 (400 on string ids) and F-3 (KP external partners read from mixed roles) reached TEST despite green suites and Reviewer PASS. Both were fixed in-loop.
- The permissions check used the user's own account after it lost its admin role (CIP Center User only).

## 8. Diagrams

None. The spec has no `diagrams/` folder or diagram slot.
