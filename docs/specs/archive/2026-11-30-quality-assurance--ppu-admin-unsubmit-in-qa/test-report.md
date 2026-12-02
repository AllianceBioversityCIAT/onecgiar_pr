# Test Report: PPU (global admin) edits a result under QA review

## 1. Document Control

| Field | Value |
|---|---|
| Spec | `quality-assurance/ppu-admin-unsubmit-in-qa` |
| Date | 2026-11-30 |
| Branch | `feat/ppu-admin-unsubmit-in-qa` (worktree `onecgiar_pr-ppu`) |
| Command | `/akili-test` |
| Leader | Claude Code session, Opus 5.5 (T1) |
| Testers | 2, in parallel, both on `opus`. The Implementers ran on `sonnet` and the `akili-tester` wrapper is bound to `sonnet`, so the author ≠ tester rule required another model (rule step 2) |
| Overall status | **PASS**: 503 tests green across 15 suites, 0 product bugs |

## 2. Summary

| Suite | Tester | Status | Suites / tests | New tests |
|---|---|---|---|---|
| Backend unit + service-level integration (server) | opus | PASS | 7 / 235 | 4 (1 new file) |
| Frontend unit (client) | opus | PASS | 8 / 268 | 11 (3 files edited: +1, +1, +3, and one `it.each` with 6 cases) |
| E2E (browser) | none, manual | PASS for the PRMS side; one step deferred | n/a | n/a (manual, PAU-T-7) |

- Both suites ran in parallel, one Tester each, in independent packages. No suite ran inline.
- Each run used `--maxWorkers=1` because the host was short of memory.
- Most scenarios were already covered by the author TDD specs from `/akili-execute`. The Testers cited those specs instead of rewriting them and only added what was missing.
- Every new test was shown to fail first: the Tester broke the production code on purpose, quoted the failing run, and restored the code. The production diff is clean.

## 3. Backend Unit Tests

Command (from `onecgiar-pr-server/`):

```
npx jest <7 files> --maxWorkers=1 --coverage=false --silent
Test Suites: 7 passed, 7 total
Tests:       235 passed, 235 total
```

| File | Origin | What it proves |
|---|---|---|
| `src/shared/constants/qa-review-lock.constant.spec.ts` | author (PAU-T-1) | DD-1 helper, 12 cases (active user, active null-scope role, lowest role = 1, bound params) |
| `src/api/results/submissions/submissions.service.spec.ts` | author (PAU-T-2) | PAU-R-1 on the W1/W2 and IPSR paths: admin 200, non-admin 409 (×3), no justification 400 |
| `src/api/results/result.repository.spec.ts` | author (PAU-T-2) | `unsubmitAsAdmin` SQL has no `in_qa`; the guarded method is pinned byte for byte |
| `src/shared/guards/qa-review-lock.guard.spec.ts` | author (PAU-T-3) | Admin bypass, fail closed (no user, lookup throws), `bodyArrayKey`, route coverage |
| `src/api/results/results.service.qa-lock.spec.ts` | author (PAU-T-3) | General Information admin / non-admin, lookup throws, bad ids |
| `src/api/qa-catalog/qa-release.unlocks-editing.spec.ts` | existing consumer | QA release still unlocks editing |
| `src/api/qa-catalog/qa-release.ppu-admin-path.spec.ts` | **Tester (new)** | PAU-R-3 lifecycle and the J-7 window; see below |

The new spec has 4 tests. Each checks the lifecycle on the Reporting and IPSR paths: In QA → admin unsubmit → admin submit (`in_qa` stays 1, one `submission` row each) → `qaed` release → `status_id 2, in_qa 0`. It also covers the window: while the result is unsubmitted, `qaed` is refused with `not_submitted`, the release CAS matches 0 rows, and the row is unchanged.

Red evidence for the new tests:
1. `submitFunction` patched to write `in_qa: 0` → `Expected "in_qa": 1 / Received "in_qa": 0`.
2. The `not_submitted` check removed from `releaseReason` → `QaIntakeCasMismatchError: QA intake CAS matched 0 of 1 rows`.

## 4. Frontend Unit Tests

Command (from `onecgiar-pr-client/`):

```
npx jest <8 files> --maxWorkers=1 --no-coverage --silent
Test Suites: 8 passed, 8 total
Tests:       268 passed, 268 total
```

| File | Origin | What it proves |
|---|---|---|
| `shared/utils/qa-review-lock.util.spec.ts` | author (PAU-T-4) | Admin unlocked; a non-admin or a missing flag stays locked |
| `shared/services/current-result.service.qa-lock.spec.ts` | author + **Tester (+1)** | W1/W2 deferred role refresh. New: a stale cached admin that turns out non-admin ends read-only |
| `shared/services/api/api.service.spec.ts` | author + **Tester (+1)** | IPSR deferred refresh. New: the same stale-admin case for IPSR |
| `section-bottom-bar.component.spec.ts`, `section-bottom-bar.view-only.spec.ts` | author / existing | The save bar: admin can save; a member or a missing flag is blocked |
| `innovation-package-detail.component.spec.ts` | author (PAU-T-4) | IPSR Unsubmit: member disabled, admin enabled |
| `result-sections.service.spec.ts` | author + **Tester (+3, +1 `it.each` ×6)** | DD-7b, DD-9. New: admin with incomplete sections cannot Submit; a member stays locked in status 1/2/3 with the global `in_qa` on and off; an admin flag revoked by the refresh locks again; admin + Quality Assessed |
| `result-sections-sidebar.component.spec.ts` | author (PAU-T-5) | Admin notice and enabled Unsubmit, without the non-admin text |

Red evidence for the new tests (production files broken, then restored with `git checkout`):
1. Re-apply after the role refresh removed → both stale-admin tests failed, `Expected: true / Received: false`.
2. `lockedByQa` forced to `false` → the revoked-flag test and all 6 member cases failed (7 failed).
3. `submitDisabled` ignoring sections → the "sections incomplete" test failed, `Expected: true / Received: false`.

## 5. Integration Tests

The server-level integration is `qa-release.ppu-admin-path.spec.ts` (§ 3). It drives the real unsubmit SQL, `submitFunction`'s update, the release's locked read and CAS, and `QaIntakeService.applyRelease` against an in-memory row. No database integration suite exists for this flow in the repo.

## 6. E2E Tests

No automated E2E (Cypress) was added. The end-to-end check is manual and lives in PAU-T-7 (`execution.md`), run on prtest with result 8591:

| Step | Result |
|---|---|
| Admin unsubmit while In QA → Editing, still In QA | PASS (browser) |
| Admin saves every section while In QA | PASS (browser) |
| Admin submits again → Submitted, still In QA | PASS (browser) |
| P-8: the PPU (Nicoleta) is an active global admin | PASS (confirmed by the user) |
| A member is still refused | PASS (confirmed by the user) |
| PPU Done in QA → Quality Assessed in Reporting | Deferred: the QA timeline data was deleted, so it runs on the new round-2 timeline |

## 7. Coverage & Traceability

| Requirement | Scenario | Test type | Test | Result | Gap / notes |
|---|---|---|---|---|---|
| PAU-R-1 | PPU unsubmits In QA (200, status 1, `in_qa` kept, one row) | unit | submissions.service.spec "admin + In QA: 200, unsubmitAsAdmin is the write…" | PASS | — |
| PAU-R-1 | BUT no justification → 400 | unit | submissions.service.spec "admin without a justification: 400 before any UPDATE" | PASS | — |
| PAU-R-1 | Non-admin refused (409, nothing written) | unit | submissions.service.spec "non-admin (%s) + In QA: 409…" ×3 | PASS | — |
| PAU-R-1 | IPSR path | unit | submissions.service.spec IPSR `describe.each` | PASS | — |
| PAU-R-2 | PPU saves a section | unit | guard.spec "lets a global admin through…"; results.service.qa-lock.spec | PASS | Also checked in the browser (all 5 sections) |
| PAU-R-2 | Non-admin save refused; BUT must NOT depend on the route | unit | guard.spec "answers 409 to a non-admin…", route coverage | PASS | — |
| PAU-R-3 | Resubmit keeps `in_qa = 1`, `qaed` → status 2, `in_qa` 0 | integration (service) | ppu-admin-path.spec lifecycle (Reporting, IPSR) | PASS | Cross-system run deferred (§ 6) |
| PAU-R-3 | Window: `qaed` refused while unsubmitted | integration (service) | ppu-admin-path.spec "window (J-7)…" | PASS | — |
| PAU-R-4 | Admin view; BUT must NOT show the non-admin text | unit | sidebar component spec; service.spec "admin: Unsubmit enabled…" | PASS | — |
| PAU-R-4 | Member view unchanged | unit | service.spec "member…" + `it.each` ×6 | PASS | — |
| PAU-R-4 / DD-8 | Role-refresh race (admin, non-admin, stale admin) | unit | current-result + api.service specs | PASS | The real browser race is covered only manually |
| PAU-R-5 | Follow-up query lists unsubmitted In-QA results; a resubmitted one is NOT listed | manual | `follow-up-query.sql` | Not run | Accepted gap (§ 9) |
| PAU-NFR-1 | One admin definition | unit | qa-review-lock.constant.spec | PASS | — |
| PAU-NFR-2 | `in_qa` never written by unsubmit or submit | unit + integration | repository spec; ppu-admin-path submit patch | PASS | Submit was untested before this run |
| PAU-NFR-3 | System processes unaffected | unit | guard route coverage | PASS | — |
| PAU-NFR-4 | A `submission` row per unsubmit and submit | unit + integration | submissions.service.spec; ppu-admin-path | PASS | — |

## 8. Remediation

None. No test failed and no product bug was found.

## 9. Accepted Gaps

| Gap | Reason | Follow-up |
|---|---|---|
| PPU Done → Quality Assessed across QA and Reporting | The QA timeline data was deleted; it needs a new round-2 run | PAU-T-7 step 5 on the new timeline |
| `follow-up-query.sql` (PAU-R-5) not run | Needs DB access | Run it read-only on TEST at PAU-T-7 step 6 |
| No automated E2E (Cypress) | The critical journey crosses two systems; the browser run on prtest stands in | — |
| Client lint not run for the edited specs | `npx eslint` has no flat config in the client; `ng lint` was skipped for memory | Run `npx ng lint --quiet` in CI (the deploy pipeline ran green) |
| Admin notice shows in status 2 / Editing, where "you can unsubmit" does not apply | PAU-R-4 sets no status condition. Pinned by a test so a product change is deliberate | Product decision, optional |
