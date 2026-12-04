# Validation Report — Bilateral center MDS export (CME)

## 1. Document Control

| Field | Value |
|---|---|
| Spec Path | `bilateral/center-mds-export` |
| Ticket | ITSM-1317 (Nicoleta Trifa, CIP) |
| Validated on | 2026-12-04, branch `qa-development-2026-ss` |
| Validator | `/akili-validate`, T3 (opus), a separate session from the implementer |
| Inputs | `proposal.md`, `requirements.md`, `design.md`, `tasks.md`, `execution.md`, `judgment.md` (no `test-report.md`) |
| Deployment | The code is in `staging` and `master` (`origin/master` holds `mds-export.service.ts`; 21 ITSM-1317 commits) |

## 2. Summary

**Verdict: PASS with 4 WARN. Ready to archive.** There are no FAIL or BLOCKED findings.

| Result | Count |
|---|---|
| PASS | 10 (5 tasks, 7 requirements, build) |
| WARN | 4 |
| FAIL / BLOCKED | 0 |

## 3. Task Completion

| Task | Status | Evidence | Result |
|---|---|---|---|
| CME-T-1 repository | `[x]` attempt 2 | Reviewer FAIL (KP role 8) → PASS; column map in execution.md | PASS |
| CME-T-2 endpoint | `[x]` attempt 1 | Reviewer PASS; mutations (d), (e) observed red | PASS |
| CME-T-3 catalog + workbook | `[x]` attempt 2 | Attempt 1 failed on environment only (checkout switched mid-run) | PASS |
| CME-T-4 menu + wiring | `[x]` attempt 2 | Reviewer FAIL (unreachable 0-row reason) → PASS | PASS |
| CME-T-5 TEST check | `[x]` | Checks 1–6 recorded; F-1, F-3 fixed in-loop, F-2 closed as a cold start | PASS |

## 4. File Existence

| Expected (design / tasks) | Found on HEAD | Result |
|---|---|---|
| Server `api/results/mds-export/{repository, service, dto, types}.ts` + 2 specs | all 6 present | PASS |
| `results.controller.ts` route `POST bilateral-center-results/mds-export` (`:922`), `results.module.ts` providers (`:201-202`) | present | PASS |
| Client `bilateral-results-list/mds-export/{mds-field-catalog, mds-workbook, mds-export.types}.ts` + `mds-workbook.spec.ts` | present (`mds-export.types.ts` is an extra file, harmless) | PASS |
| `bilateral-api.service.ts` `POST_bilateralCenterMdsExport` (`:53`); list `exportMds()` (`:1515`), `MDS_EXPORT_MAX = 5000` (`:406`) | present | PASS |

## 5. Build Integrity

| Check | Command | Result |
|---|---|---|
| Server tests | `npx jest --silent --reporters=summary --forceExit --maxWorkers=2 --testPathPattern "mds-export"` | 2 suites, 44/44 passed |
| Server lint | `npx eslint src/api/results/mds-export/*.ts results.controller.ts results.module.ts --quiet` | exit 0 |
| Client tests | `npx jest src/app/pages/bilateral/pages/bilateral-results-list src/app/shared/services/api/bilateral-api --no-coverage` | 4 suites, 180/180 passed |
| Client lint | `npx ng lint --quiet` | All files pass linting |
| Build | not re-run. CI green after `b5f0f2983` (run #168, execution.md), and the code is deployed | PASS (evidence) |

## 6. Requirement Coverage

| Requirement · clause | Automated | Real data (T-5) | Result |
|---|---|---|---|
| R-1 Export menu; CSV unchanged, BUT no new endpoint | T-4 (e): `exportCsv` specs unedited | `exportCsv()` once, 0 mds-export calls | PASS |
| R-1 MDS only when *Can export* | T-4 (a) | CIP user on IITA list: List (CSV) only | PASS |
| R-2 Every status · several phases (BUT none dropped) · filters (BUT no hidden rows) | T-2 (c, d), T-4 (b, b2) | 81 = list; two phases 251 = 170 + 81; Policy filter 3 = 3 | PASS |
| R-3 Summary columns, order, `; ` multi-value, AND IT MUST one row per result | T-3 (b) static header fixture; T-1 falsifier | Summary 81 × 26 | PASS |
| R-4 Type sheets, BUT no empty sheet | T-3 (a) | 5 type sheets for 5 present types; Other output/outcome on Summary only | PASS |
| R-5 Blank, BUT no placeholders, AND IT MUST keep 0 | T-3 (c), T-2 assembly | 9777 and 8427 blanks match the form | PASS |
| R-6 Hidden · forced other center → 403 · AND IT MUST NOT leak | T-2 (a, b, c, e) | 403 for CENTER-11; 5 IITA ids → 0 rows, `excludedCount` 5 | PASS |
| R-7 File name · busy cleared on error · 0 rows disabled · > 5,000 disabled, BUT no request | T-4 (b, c, d) | `bilateral-mds-CIP-multi-phase-2026-12-02.xlsx`; 0-row reason shown | PASS |
| NFR Performance (500 ≤ 15 s, bounded queries) | T-1 N-independence (11–19 queries) | 3 runs 503–549 ms (81); 2,583 ms (251). 500 not reachable | WARN (W-3) |
| NFR Security / Validation | T-2 (a, f, g); F-1 pipe cases | 403 / 200 as expected | PASS |
| NFR Accessibility (keyboard) | T-4 keyboard spec | synthetic keydown only | WARN (W-2) |
| NFR Backwards compatibility | `/api/bilateral/*` untouched (new route under `results/`) | — | PASS |

The eval gate does not apply (`AI Agent: no`).

## 7. Linting & Code Quality

Lint is clean on both packages. **4R advisories (carried from execution.md; they do not affect the verdict):**

| ID | Lens | Note |
|---|---|---|
| A-1 | reliability | The T-2 (f) tests build their own `ValidationPipe`. Removing the route's `@Body(new ValidationPipe(...))` would turn nothing red |
| A-2 | reliability | The `exceljs` fake in `mds-workbook.spec.ts` does not enforce sheet-name rules (≤ 31 chars, no `[]:*?/\`) |
| A-3 | risk | `@Type(() => Number)` also accepts `true`, hex and exponent strings as ids. This is harmless because every id is intersected with the authorized scope (R-6) |
| A-4 | readability | `MdsSheetName` is defined in 3 places (union, `MDS_SHEET_ORDER`, type map); there is no drift test |
| A-5 | accessibility | At 0 rows, both items are disabled and skipped by the arrow keys, so a keyboard user cannot reach the reason text (APG-allowed) |
| A-6 | performance | Correlated `CONVERT … COLLATE` ToC/MELIA sub-selects cannot use an index. Fast on current data; watch at larger scopes |

## 8. Design Conformance

| Item | Result |
|---|---|
| Endpoint, DTO, authz order (resolve → admin → `validationCenterPermissions` → 403 before any read) | Matches design §6 (Reviewer T-2) |
| §8.2 catalog = client headers | T-3 (b) static fixture |
| Budget | Raised by the user 2026-12-02 to ~2,600 LOC / 10 rounds. Actual ~2,700 LOC (+4 %), **13 / 10 review rounds** (W-1) |
| Pre-flight | `tasks.md` §2 asked for a spec branch from `staging`; the work ran on `qa-development-2026-ss` plus a worktree, and the checklist was left unticked (W-4) |
| Cross-document figures | T-3 falsifier "7 sheets" was corrected to 6 at execute time (recorded). The design budget amendment is mirrored in tasks §1. No contradiction found |
| Visual Reference (`proposal.md` §8) | The menu reuses `rc-btn--primary` and the `pr-row-menu` pattern. A look at 1440/390 px was owed to T-5; T-5 does not record it explicitly (folded into W-2) |

## 9. Test Evidence Summary

| Kind | Evidence |
|---|---|
| Reds | Greenfield reds quoted for T-1..T-4; mutation reds T-2 (d, e), T-3 (a, c), T-4 (b, d); F-1 and F-3 reds against the old code |
| Re-run today | server 44/44, client 180/180, lint clean on both |
| Manual (T-5) | prtest, admin then CIP-only account: rows, sheets, one result per type versus its detail page, timing, permissions, CSV, keyboard (synthetic) |

## 10. Agent Guide / Constitution Impact

No `## Constitution Impact` block. `tasks.md` §6 owes a `docs/context-ai/mds.md` refresh at archive (it is stale: the source of truth is `bilateral-mds-tracker.service.ts`). It is a shared doc, so it is recorded as a pending item, not written on this branch.

## 11. Remediation

| ID | Severity | Finding | Action |
|---|---|---|---|
| W-1 | WARN | Review rounds 13 against a raised budget of 10, all from post-merge T-5 and CI fixes | Accept (recorded in execution.md); kaizen |
| W-2 | WARN | The keyboard check used synthetic events only; no physical-keyboard pass or 1440/390 px look is recorded | Optional manual pass by the user |
| W-3 | WARN | NFR "500 results ≤ 15 s" was verified only up to 251 results (2.6 s); CIP has no 500 | Accept; re-time if a center reaches 500 |
| W-4 | WARN | The tasks.md pre-flight checklist was never ticked, and the spec ran on `qa-development-2026-ss` | Accept (doc drift only; the code is merged) |
| — | follow-up | List endpoint has no center check (out of scope, requirements §4) | Separate bug |
| — | follow-up | O-1: the bilateral form hides a stored external partner missing from the catalog (result 8427) | Separate ticket |
| — | follow-up | The ITSM-1317 draft reply (end of execution.md) says "live on TEST". The code is now in `master` | Update the wording before sending |

## 12. Archive Readiness Recommendation

**Archive-ready.** All 5 tasks are `[x]`, there are no FAILs, and the WARNs are accepted or optional.

```text
/akili-archive bilateral/center-mds-export
```
