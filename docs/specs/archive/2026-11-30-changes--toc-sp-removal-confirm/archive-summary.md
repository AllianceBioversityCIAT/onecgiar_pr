# Archive Summary — Confirm, don't block, removal of ToC-mapped contributors

## 1. Document Control

| Field | Value |
|---|---|
| Original Spec Path | `docs/specs/changes/toc-sp-removal-confirm` |
| Archive Date | 2026-11-30 |
| Final Status | Complete: T-1..T-7 PASS (one Pivot), committed on the spec branch, no PR yet |
| Branch | `qa-development-2026-ss` (base `c12bb4d29`; not the apply-capable branch, so shared-file writes are recorded as pending items) |
| Parent Spec | none (no `family.md`) |

## 2. Final Status

All 7 tasks closed PASS. TRC-T-6 (manual browser check) passed on attempt 2 after a Reviewer FAIL on evidence and a Pivot that added TRC-T-7. Commits: `d53d57716` (T-1), `cc4988d36` (T-2), `5f39987d1` (T-3), `55b6a4a28` (T-4), `70b9ec2eb` (T-5), `a04b8e749` (T-7), and the T-6 closing commit.

## 3. Requirements Delivered

- `TRC-R-1`: removing the last ToC-origin Contributing Science Program opens a Yes/No confirm instead of blocking (chip and panel paths).
- `TRC-R-2`: the same for Contributing CGIAR Centers; Cancel is side-effect-free, the Lead is never set to the Other(s) sentinel.
- `TRC-R-3`: any real Contributing Center satisfies the Centers requirement (P2-3249 relaxed; one marker, generic message).
- NFR-1: PATCH body unchanged. No API, migration or CLARISA change.

## 4. Files Changed Summary

All under `onecgiar-pr-client/src/app/`.

| Area | Files |
|---|---|
| `pages/results/pages/result-detail/pages/rd-contributors-and-partners/` | `.component.ts`, `.component.html`, `.service.ts`, `.component.spec.ts`, `.service.spec.ts`, `.zoneless.spec.ts`, `CLAUDE.md` |
| `custom-fields/pr-multi-select/` | `.component.ts`, `.component.html`, `.cy.ts`, `.component.spec.ts`, `CLAUDE.md` (opt-in `deselectGuard` input; `viewModel` reset on veto) |
| `pages/results/pages/result-detail/components/section-bottom-bar/` | `.component.ts` (comment only) |

Source: `execution.md` per-task "Files changed". Unattributed server RIR template files in the working tree belonged to another session and were not touched.

## 5. Test Evidence Summary

No `test-report.md`; evidence is inline in `execution.md`.

- Folder Jest (final): `rd-contributors-and-partners pr-multi-select repro-p2-3308` 18 suites / 407 tests passed (T-7, Leader re-run).
- `result-detail` Jest 2039/2040; the one failure (`impact-level-info` E4 PATCH reload) also fails on HEAD.
- Cypress CT: `pr-multi-select.cy.ts` 25 passing; `selection.cy.ts` 7; `contract.cy.ts` 32 passing / 12 failing, identical to the HEAD baseline.
- `npm run build` exit 0, lint clean.
- Full `npm run test:ct` could not run: `scripts/run-ct-batched.js:93` uses `spawnSync('npx')` without `shell: true` (fails every batch on Windows; pre-existing). The gate stood on the direct CT runs.
- Each task has red/falsifier evidence and a Reviewer PASS.

## 6. Validation Summary

No `validation-report.md`. The user accepted archiving without `test-report.md` and `validation-report.md` (2026-11-30). The browser check (TRC-T-6, steps 1-17 on PRTest results 9164 and 8803) and the Reviewer verdicts in `execution.md` serve as validation evidence. Not done: SP save + reload (the removed SP was a pending contributing initiative; re-adding it could notify that SP).

## 7. Accepted Warnings Or Follow-Ups

- Residual risk: the SP side of P-11 (ToC prefill re-adding a removed SP on reload) was not exercised.
- Tickets, outside this spec: `run-ct-batched.js` Windows `npx`; `impact-level-info` E4 test failing on HEAD; `pr-multi-select` re-activation of a logically deleted item via flat checkbox or group label; intermittent re-bucketing of a `from_toc=1` Center into "Other" (silent `from_toc=false` save risk); `general-interceptor` skips `auth` when `elastic.baseUrl` is `''`; Lead not recomputed after the Other(s) cascade clears it; "Unsaved changes" badge on opening the dialog or panel.
- Run `akili doctor --agents --fix` on `staging` (`leader.md` OUTDATED).
- `NgModel.viewModel` fix: re-run the "host removes the item" CT case on every Angular upgrade.
- CodeGraph re-index recommended.

## 8. Historical Notes

- Judgment Day on the design: two fix rounds, ended ESCALATED on a severe finding (panel-deselect tick restore). The user chose "apply the fix, go to tasks" (design rev 4, not re-judged). The restore mechanism was still wrong in a real browser.
- Budget: two tripwires fired (test LOC after wave 1; production LOC after T-2); the user raised, then dropped, the LOC limits. Tasks 7 vs 6, review rounds 9 vs 6 (Pivot approved).
- Pivot Record: TRC-T-6 (design premise P-10 false) added TRC-T-7. Reviewer FAIL on TRC-T-6 evidence attempt 1 (overclaimed "every step passes").
- Supersedes the blocking behavior `TOC-SP-DD-1` / `TOC-C-DD-*` of the archived `changes/toc-science-program-guard` and `changes/toc-center-guard`.
- Constitution Impact: none declared. Root `CLAUDE.md` and `AGENTS.md` make no claim about the removed guard.

## 9. Diagrams

none (no `diagrams/` folder or diagram slot in this spec).
