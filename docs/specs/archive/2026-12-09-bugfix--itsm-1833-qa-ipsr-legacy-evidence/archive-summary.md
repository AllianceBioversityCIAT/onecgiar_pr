# Archive Summary — QA export: IPSR step 3 legacy evidence fallback (ITSM-1833)

## 1. Document Control

| Field | Value |
|---|---|
| Spec Path | `bugfix/itsm-1833-qa-ipsr-legacy-evidence` |
| Archive Date | 2026-12-09 |
| Archived To | `docs/specs/archive/2026-12-09-bugfix--itsm-1833-qa-ipsr-legacy-evidence/` |
| Branch | `bugfix/itsm-1833-qa-ipsr-legacy-evidence` (from `origin/staging` `4db6a0674`) |
| Ticket | ITSM-1833 (December batch, IPSR step 3 evidence) |
| Kaizen entry | `docs/specs/kaizen/bugfix--itsm-1833-qa-ipsr-legacy-evidence.md` |

## 2. Final Status

**Delivered — validation WARN (archive-ready).** `POST /api/qa/results/details` exports the IPSR step 3 legacy evidence link as one Link item when an element's list has no active evidence rows, exactly as the Reporting form shows it. Shape, catalog and `catalog_version` (2026.40) unchanged.

| Where | Commit(s) |
|---|---|
| Spec branch (local) | `0ac6f41a5` T-1 · `ea82c4ac9` T-2 · `75a84853e` T-3 · `48fbbdad0` validation + remediation · `53b6b1bc3` CI result · archive commit |
| `qa-development-2026-ss` (pushed) | `8f4e5fc58` (cherry-picks of the first four) |
| `performance-refactor` (pushed, deployed to dev) | `d56fcb89e` — `reporting-tool-dev-cicd` run 48362489005 green incl. dev deploy |

## 3. Requirements Delivered

| ID | Delivered | Evidence |
|---|---|---|
| LEV-R-1 legacy link when the list is empty (core lowest-PK row; each complementary element its own row) | ✅ | unit + e2e + 28866-shaped spec; mutations a–e |
| LEV-R-2 existing evidence wins, never duplicated; neither source → `[]`; levels independent | ✅ | e2e 2510/2511/2513; mutation a |
| LEV-R-3 contract unchanged; only `evidence_sources 0 → Link` label; non-IPSR untouched; no read without evidence fields; generic 500 | ✅ | definitions comment-only, snapshot green, statement-count tests; mutation f |
| LEV-R-4 documented, no bump and why | ✅ | `qa-catalog.en.md` Step 3 note + change-log v1.41 |
| LEV-NFR-1..3 | ✅ | 1 statement for 1 or 50 packages; 0 migrations; parameterized `PlanQuery`, nothing logged |

## 4. Files Changed Summary

| File | Change |
|---|---|
| `onecgiar-pr-server/src/api/qa-catalog/values/ipsr-legacy-evidence.ts` | new — the fallback step |
| `onecgiar-pr-server/src/api/qa-catalog/qa-results.service.ts` | +3 — one call in `readValues()` |
| `.../values/ipsr-legacy-evidence.spec.ts`, `.../qa-results.ipsr-legacy-evidence.spec.ts` | new — unit + e2e (39 tests) |
| `.../qa-results.ipsr-legacy-evidence.28866.spec.ts` | new — shape of the PROD 28866 rows, placeholder links (2 tests) |
| `.../definitions/sections/ipsr-step-3.ts`, `.../definitions/pending-catalog.ts` | comments only |
| `onecgiar-pr-server/docs/qa-catalog.en.md` | Step 3 note + change-log row v1.41 |

## 5. Test Evidence Summary

- Reds observed on behavioural assertions before code (T-1) and with the fallback disabled (T-3); six mutations + the 28866 pairing swap each red.
- qa-catalog: 61 suites / 1371 tests green locally (Node 20). Dev CI backend: 430 suites / 8249 tests green.
- Real data (PROD, owner-run read-only `lev-t3-query.sql`): all 8 December-batch packages have 0 new rows and links only in the legacy columns (P-9, with correction: 28866 core = rbip 2448); no package has two active core rows (P-10). CSV cross-check: 84/84 element-levels point at the same document (74 exact, 10 differ only by the SharePoint `?…` suffix the CSV stripped).

## 6. Validation Summary

First pass **FAIL** (S-1: real PROD share link with token committed in the 28866 spec) + 9 WARN → remediated the same day (placeholders; T-3 commit amended so no branch commit carries the token; spec documents corrected) → **WARN**.

## 7. Accepted Warnings Or Follow-Ups

| Item | Owner / next step |
|---|---|
| `migration:check:ci` never run (no GitHub workflow runs it; script needs a live DB); branch adds 0 migrations | accepted |
| Spec branch commits `53b6b1bc3` + archive commit not yet on `qa-development-2026-ss` / `performance-refactor` | push with the owner's OK |
| ITSM-1833 reply to the reporter after the PROD deploy (QA must re-pull the 4 packages already loaded) | owner |
| Kaizen pending items (2 lessons, 1 digest-update, 1 upstream) | apply on `staging` |

## 8. Historical Notes

- Budget: ~380 LOC planned, ≈1372 shipped (≈3.6×, tests); tripwire raised at LEV-T-1 and accepted by the owner ("continua"). Review rounds 5 vs 4.
- Runtime: three session ends mid-task (T-1 ×1, T-2 ×2), recovered by resume-by-message and, once, a fresh worker on the partial diff; no attempt consumed.
- LEV-T-3 attempt 1 failed on Leader-authored evidence counts in `execution.md` (77 vs 72 records, a stale P-10 line), fixed in attempt 2.
- Local-environment notes: run server Jest on Node 20 (Node 26 red in `qa-catalog.module.spec.ts`); a fresh Windows worktree turns `__snapshots__/qa-catalog.snapshot.json` into CRLF and reds `qa-catalog.snapshot.spec.ts`.

## 9. Diagrams

None — the spec has no `diagrams/` folder or baseline diagram slot.
