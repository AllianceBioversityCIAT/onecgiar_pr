# Validation Report — QA export: IPSR step 3 legacy evidence fallback (ITSM-1833)

## 1. Document Control

| Field | Value |
|---|---|
| Spec Path | `bugfix/itsm-1833-qa-ipsr-legacy-evidence` |
| Date | 2026-12-09 |
| Branch / commits | `bugfix/itsm-1833-qa-ipsr-legacy-evidence`: `0ac6f41a5` (T-1), `ea82c4ac9` (T-2), `54b94bc7a` (T-3) on `origin/staging` `4db6a0674`; not pushed |
| Auditors | Leader session (Claude Opus 5.5, T3) for build integrity, task and file checks; independent read-only Reviewer (`akili-reviewer`, T3) for clause-level coverage, design conformance, figures and doc truthfulness. Code authored by T2 Implementers (author ≠ auditor) |
| Inputs | proposal, requirements, design r2, tasks, execution, judgment; no `test-report.md` (coverage verified directly) |
| Overall verdict | **WARN** after re-validation 2026-12-09 (§13): the FAIL and 7 of 9 WARN closed; 2 WARN remain, both confirmed on the PR (intermittent jest failure, DB-backed migration check). First pass was FAIL (S-1) |

## 2. Summary

| Area | Result |
|---|---|
| Tasks (3) | PASS — all `[x]` with closing records |
| Files vs design §4 | WARN — 28866 spec not listed in §4 (listed in tasks LEV-T-3) |
| Build integrity | PASS — tsc 0, eslint 0, definitions comment-only, `versions.ts` untouched. WARN — 1 intermittent jest failure in 1 of 5 full runs |
| Requirement coverage | PASS on every behaviour clause; NFR-2 PASS by file evidence (DB-backed check not run) |
| Security | **FAIL** — `qa-results.ipsr-legacy-evidence.28866.spec.ts:24` |
| Design conformance | PASS; spec documents carry stale figures (WARN) |
| Contract doc | PASS on LEV-R-4; WARN on JD-14 omission and one wording |
| Archive readiness | **Not ready** — fix the FAIL first |

## 3. Task Completion

| Task | Status | Evidence | Result |
|---|---|---|---|
| LEV-T-1 | `[x]` | Red on assertions, mutations a–f red, re-run VERIFIED, 2 lens Reviewers PASS | PASS |
| LEV-T-2 | `[x]` | Greps, comment-only definitions diff, re-run VERIFIED, Reviewer PASS | PASS |
| LEV-T-3 | `[x]` | PROD Q1/Q2, 28866 spec red/green + pairing falsifier, CSV cross-check, Reviewer PASS (attempt 2) | PASS |

WARN: `tasks.md` §1 still reads "approved 2026-12-09 — pending execution", and the pre-flight and per-task DoD boxes are unchecked although all three tasks are `[x]` with evidence in `execution.md`.

## 4. File Existence

| Design §4 path | Exists | Result |
|---|---|---|
| `values/ipsr-legacy-evidence.ts` (new) | yes | PASS |
| `values/ipsr-legacy-evidence.spec.ts` (new) | yes | PASS |
| `qa-results.service.ts` (one call) | yes, +3 lines | PASS |
| `qa-results.ipsr-legacy-evidence.spec.ts` (new) | yes | PASS |
| `definitions/sections/ipsr-step-3.ts` (comment only) | yes, comment only | PASS |
| `definitions/pending-catalog.ts` (comment only, REASON untouched) | yes | PASS |
| `docs/qa-catalog.en.md` (`:242` + change-log row) | yes | PASS |
| `qa-results.ipsr-legacy-evidence.28866.spec.ts` | yes — **not in §4** (in tasks LEV-T-3 Files) | WARN |
| `lev-t3-query.sql` (spec folder, HITL artefact) | yes | PASS (spec artefact) |

## 5. Build Integrity

Commands from `onecgiar-pr-server/`, Node 20.20.2 (Node 26 has an unrelated baseline red in `qa-catalog.module.spec.ts`).

| Check | Result |
|---|---|
| `npx tsc --noEmit -p tsconfig.json` | PASS — exit 0 |
| `npx eslint "src/api/qa-catalog/**/*.ts" --quiet` | PASS — exit 0 |
| `npx jest src/api/qa-catalog --silent --reporters=summary --forceExit` | WARN — runs: `1 failed, 1370 passed` once, then `1371 passed` four times (3 dedicated re-runs could not reproduce or name the failing test). LEV-T-1 also saw an intermittent "worker process has failed to exit gracefully". Likely suite flakiness; unattributed |
| `git diff origin/staging..HEAD -U0 -- src/api/qa-catalog/definitions/` non-comment lines | PASS — 0 |
| `git diff origin/staging..HEAD -- definitions/versions.ts` | PASS — empty |
| Migrations added | PASS — 0 files under `src/migrations/` |
| `npm run migration:check:ci` | Not run — the script opens a MySQL connection from `.env` (`DB_HOST`…), which may point at a governed environment. NFR-2 judged by file evidence; CI gate will run it on the PR |
| Environment boot smoke | Not needed — read-only value step covered by the e2e through `details()` |

## 6. Requirement Coverage

| Clause | Result | Proof |
|---|---|---|
| R-1 legacy only → exactly 1 item, trimmed link, description `'p. 4'` | PASS | e2e `LEV-R-1 core: the form-shaped legacy item…`; 28866 spec |
| R-1 "AND IT MUST" source 0, tags false, file fields null | PASS | literal `legacyItem()` in the same assertion |
| R-1 blank details → `null` | PASS | unit `it.each` `''`, `'   '`, `'\t\n'`, `null` |
| R-1 non-blank details unchanged (not trimmed) | PASS | unit `'  p. 4  '`; mutation (d) |
| R-1 complementary: each its own row | PASS | unit (list not in PK order); e2e race test (row 2508) |
| R-1 "BUT must NOT carry another element's or the core's link" | PASS | unit core link kept; e2e `not.toContain('https://other/core')`; mutation (b2) |
| R-1 core = lowest-PK active core row | PASS | unit reversed runner; mutation (c); P-10 VERIFIED on PROD |
| R-1 per list: a core list with items is never touched | PASS | unit `toBe(coreUse)` |
| R-2 new rows → identical | PASS | e2e 2510 readiness literal; mutation (a) |
| R-2 "BUT must NOT contain the legacy link as an extra item" | PASS | same + unit `already has items is untouched` |
| R-2 neither source → `[]` | PASS | unit `it.each`; e2e 2511 |
| R-2 levels independent, both directions | PASS | 2510 / 2513 / unit reverse case |
| R-3 keys, types, catalog, version unchanged | PASS | definitions diff comment-only; snapshot green; `versions.ts` empty |
| R-3 only label difference `evidence_sources 0 → Link` | PASS | e2e `LEV-R-3 labels`: R1 `{0:'Link',1:'Upload file'}`, R2 `{}` |
| R-3 "BUT not for non-IPSR (mixed batch)" | PASS | e2e non-package result keeps its values |
| R-3 "nor read anything" without evidence fields / IPSR result | PASS | e2e 0-statement tests; mutation (f) |
| R-3 read failure → generic 500, no SQL/ids/values logged | PASS | e2e targeted failure test (forbidden-pattern regex) |
| R-4 note + change-log row stating no bump and why | PASS | doc `:242` "Legacy evidence fallback"; v1.41 "NOT bumped … unlike 2026.38" |
| NFR-1 ≤ 1 extra statement, 1 vs 50 results | PASS | e2e 50-package test |
| NFR-2 read only, no migration | PASS (file evidence) | select-only `PlanQuery`; 0 migration files; DB-backed check not run (§5) |
| NFR-3 parameterized, nothing new logged | PASS | `renderPlanSql` binds `?`; module has no logger |
| Defect class "Real data differs from fixture" | PASS | PROD Q1/Q2 (P-9 verified with correction, P-10 verified), 28866 spec, CSV 84/84 same documents (74 exact, 10 differ only by the SharePoint `?…` suffix the CSV stripped) |

No `AI Agent: yes` → no eval gate.

## 7. Linting & Code Quality

### Security — FAIL

| # | Finding | Rule | Remediation |
|---|---|---|---|
| S-1 | `qa-results.ipsr-legacy-evidence.28866.spec.ts:24` commits a real PROD SharePoint share link into a named person's OneDrive, including its share-token query string (`?e=…`) | `.cursorrules` (no URLs with tokens in code or docs) | Replace the PROD URLs in the fixture with synthetic, token-free placeholders that keep the three distinct values (core SharePoint-shaped link, the shared blog link, the distinct news link on 2509); state "shape of the PROD 28866 rows (execution.md LEV-T-3)"; re-run the green, the red (fallback disabled) and the 2509 swap falsifier. Commit is local only — no history rewrite needed before push if amended or followed by a fix commit before pushing (a fix commit still leaves the token in history once pushed, so prefer amending `54b94bc7a` or squashing before push) |

### 4R advisory (do not gate)

- RESILIENCE: exported `applyIpsrLegacyEvidence` with `ids = []` would render `IN ()`; the only caller guards it.
- READABILITY: redundant cast in `fillWhenEmpty(item as Record<string, unknown>, …)`; the three catalog key strings are repeated in the module and specs; the unit helper registers objects in the shared `ELEMENT_ROWS` WeakMap without a comment; `pending-catalog.ts:29` comment wording is ungrammatical.
- RELIABILITY: unit tests register `ELEMENT_ROWS` with `{[PK]: id}` only (real shape covered by e2e only); the 28866 fixture is already in PK order, so it does not prove `details()` orders components by PK (the cross-check relies on that ordering).
- RISK: the personal identifier `b_parupalli` appears in requirements, tasks, execution and the test; consider neutral wording.
- Carried from `execution.md`: all T-1 readability/resilience advisories still open; T-1 P-10 risk **closed** (P-10 verified); T-2 JD-14 gap still open (see §8); T-3 "2450 → 2448 in the P-9 claim" not done; owner informed in chat on 2026-12-09 that the 10 query-string mismatches come from the CSV.

## 8. Design Conformance

Design §7 (trigger, query, core match, complementary match, emptiness, legacy item, level map, errors) and DD-1..DD-6 match the code. Documented drift: `readStage` receives the requested subset of the three keys (Implementer assumption, Reviewers judged sound) — WARN-free, recorded in `execution.md`.

Cross-document figures:

| # | Finding | Result |
|---|---|---|
| F-1 | `requirements.md` LEV-R-1 scenario "complementary elements #2..#9 (rbip 2450, 2509-2517 for 28866)": PROD shows core 2448 and 9 complementary elements 2509–2517; "#2..#9" counts 8 | WARN |
| F-2 | `tasks.md` LEV-T-3 step 2 repeats "rbip 2450 and 2509-2517" and omits that 2509's use link differs | WARN |
| F-3 | `design.md` P-9 Claim column still names 2450 (correction only in the citation column); `requirements.md` §4 `:40` still says `UNVERIFIED`; `proposal.md` repeats 2450 (historical) | WARN |
| F-4 | e2e comment `qa-results.ipsr-legacy-evidence.spec.ts:115` "2450: the core row of the 28866 case" | WARN (minor) |
| — | 12 keys, 13 premise rows, Q1 72 records, CSV 84/74/10, budget ~380, LOC ≈ 1372 (≈ 3.6×), review rounds 5 vs 4 | consistent |

Contract doc (`qa-catalog.en.md`):

| # | Finding | Result |
|---|---|---|
| D-1 | Design §7 "Legacy item" says the note states `file_url` is hidden by `visible_when` upload either way (JD-14); the note omits it | WARN |
| D-2 | "a new-row Link item, which carries the stored `file_url`" suggests a separate column; it is the shared `evidence.link` column | WARN |
| D-3 | Divergence sentence reads self-contradictory; the form's query also filters `e.is_active > 0`, so the divergence may not occur in practice | advisory |

Proposal alignment: intent (export what the form shows), non-goals (no backfill, no version bump, no form/bilateral change) and success criterion (December-batch packages match the CSV) hold.

## 9. Test Evidence Summary

- New suites: unit `values/ipsr-legacy-evidence.spec.ts`, e2e `qa-results.ipsr-legacy-evidence.spec.ts` (39 tests across both), real-data `qa-results.ipsr-legacy-evidence.28866.spec.ts` (2 tests).
- Reds observed on behavioural assertions before code (T-1) and with the fallback disabled (T-3); six mutations and the 28866 pairing swap each red.
- Full qa-catalog: 61 suites / 1371 tests (one unattributed intermittent failure, §5).
- Minor: the T-1 red run counts 38 tests; the 39th (race test for mutation b) was added afterwards — recorded in the Implementer report, not in the red-run line.

## 10. Agent Guide / Constitution Impact

No `## Constitution Impact` blocks: no module created or reshaped, no public surface change. Nothing pending for `/akili-archive` guide sync. CodeGraph re-index recommended at archive (new files in `qa-catalog/values/`).

## 11. Remediation

| # | Severity | Action | Owner |
|---|---|---|---|
| R-1 | **FAIL** (S-1) | Replace PROD URLs in the 28866 spec with synthetic token-free values; re-run green/red/swap; amend or squash before the first push | Implementer + Reviewer |
| R-2 | WARN (F-1..F-3) | Correction closure on the spec documents: 2450 → 2448, "#2..#9" → "9 complementary elements (2509–2517)", requirements §4 `UNVERIFIED` → verified 2026-12-09, P-9 claim column; grep 2450 across the folder | Leader (spec edit) |
| R-3 | WARN (F-4) | Fix the e2e comment at `:115` | with R-1 |
| R-4 | WARN (D-1, D-2) | One sentence in the doc note: `file_url` is hidden by `visible_when` upload either way; a new-row Link item's `file_url` is the shared `evidence.link` | Implementer |
| R-5 | WARN | `tasks.md` status line and DoD boxes | Leader |
| R-6 | WARN | Intermittent qa-catalog jest failure — watch CI; investigate if it recurs | follow-up |
| R-7 | WARN | `migration:check:ci` not run locally — confirm green in the PR's CI | PR |

## 12. Archive Readiness Recommendation

**Not ready.** Resolve R-1 (security FAIL) before pushing the branch. R-2..R-5 are small and can ship in the same fix; R-6 and R-7 are confirmed on the PR. After the fix, re-run this validation; expected verdict WARN or PASS, then `/akili-archive bugfix/itsm-1833-qa-ipsr-legacy-evidence`.

## 13. Re-validation (2026-12-09, after remediation)

**Verdict: WARN — archive-ready.** Dev CI green on `performance-refactor` (2026-12-09); the only WARN left is R-7, accepted (no migrations). Remediation reviewed by an independent Reviewer (PASS) and re-run by the Leader (VERIFIED).

| Finding | State | Evidence |
|---|---|---|
| S-1 / R-1 real PROD share link with token (FAIL) | **closed** | 28866 spec uses token-free placeholders with the same distinctness; green 2/2, red with fallback disabled, 2509↔2517 swap red; commit `54b94bc7a` amended so no commit on the branch carries the token (`git log -p -S "cgiar-my" origin/staging..HEAD` empty) |
| F-1..F-3 / R-2 stale 2450, "#2..#9", UNVERIFIED | closed | requirements `:40/:61/:73`, design §11 P-9, tasks LEV-T-3 step 2, proposal dated notes |
| F-4 / R-3 e2e comment | closed | `qa-results.ipsr-legacy-evidence.spec.ts:115` |
| D-1, D-2 / R-4 doc note `file_url` | closed | `qa-catalog.en.md` Step 3 note; checked against `ipsr-step-3.ts:256-264` |
| R-5 tasks status + DoD boxes | closed | `tasks.md` §1, 0 unchecked boxes |
| File tree (28866 spec not in §4) | closed | design §4 row added |
| Personal identifier (4R RISK advisory) | closed in code and spec prose | `git grep b_parupalli -- src/api/qa-catalog` 0; remains only in the verbatim historical red output in `execution.md` and the §7 advisory text of this report |
| R-6 intermittent qa-catalog jest failure | closed | Cherry-picked to `performance-refactor` (`d56fcb89e`): `reporting-tool-dev-cicd` run 48362489005 green — backend `Test Suites: 430 passed, 430 total`, `Tests: 6 todo, 8249 passed, 8255 total`; frontend, image publish and the dev deploy also green. The local worktree runs also hit the known CRLF red of `qa-catalog.snapshot.spec.ts` (fresh Windows checkout; snapshot JSON had 468 CR bytes) — environmental, file untouched by this spec |
| R-7 `migration:check:ci` not run | accepted (WARN) | No GitHub workflow runs it (`grep migration:check .github/workflows` → 0) and the script needs a live DB from `.env`; the branch adds 0 migration files, so there is nothing for it to flag |

Build integrity after remediation: `Test Suites: 61 passed, 61 total` / `Tests: 1371 passed, 1371 total`; tsc exit 0; eslint exit 0; definitions comment-only; `versions.ts` untouched.

**Archive readiness:** ready → `/akili-archive bugfix/itsm-1833-qa-ipsr-legacy-evidence`.
