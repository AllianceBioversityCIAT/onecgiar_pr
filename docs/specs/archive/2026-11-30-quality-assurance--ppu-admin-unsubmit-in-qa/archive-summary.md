# Archive Summary — PPU (global admin) edits a result under QA review

A PRMS global admin (the PPU) can now unsubmit, edit and submit again a result that QA holds (`in_qa = 1`, open phase), and `in_qa` is never written, so the QA `qaed` release still applies. Everyone else keeps today's lock. Archived with accepted warnings; PAU-T-7 (end-to-end check) is partial.

## Document Control

| Field | Value |
|---|---|
| Spec | `quality-assurance/ppu-admin-unsubmit-in-qa` (Change, Standard depth, gated) |
| Branch | `feat/ppu-admin-unsubmit-in-qa` (spec branch, not apply-capable; the apply-capable branch is `staging`) |
| Archive run | 1 |
| Kaizen entry | `docs/specs/kaizen/quality-assurance--ppu-admin-unsubmit-in-qa.md` |

## Original Spec Path

`docs/specs/quality-assurance/ppu-admin-unsubmit-in-qa/`

## Archive Date

2026-11-30

## Final Status

**PASS with accepted warnings.** Validation: 48 PASS / 11 WARN / 0 FAIL. Tests: PASS, 503 tests. Tasks: PAU-T-1 to PAU-T-6 `[x]`; **PAU-T-7 `[~]`** (steps 1-4 verified on prtest; step 5 PPU Done to Quality Assessed deferred to the new QA timeline; step 6 follow-up query pending a DB run). The user accepted the partial T-7 as follow-up work (2026-11-30).

## Requirements Delivered

| ID | Delivered |
|---|---|
| PAU-R-1 | Global admin unsubmits a result In QA (W1/W2 and IPSR), justification required, `in_qa` kept; a non-admin still gets the 409 |
| PAU-R-2 | Global admin saves sections while In QA (shared guard on 48 routes plus the General Information service check) |
| PAU-R-3 | Admin submits again; `in_qa` stays 1; a later `qaed` release ends Quality Assessed (service-level proven; cross-system run deferred, W-11) |
| PAU-R-4 | Client: form editable, Unsubmit/Submit enabled and an admin-only notice for a global admin; member view unchanged |
| PAU-R-5 | Read-only `follow-up-query.sql` lists In QA results left unsubmitted (not yet run on a DB, W-3) |
| PAU-NFR-1..4 | One `isActiveGlobalAdmin` definition at every server lock point; no migration and no `in_qa` write; system processes unchanged; a `submission` row on every unsubmit/submit |

## Files Changed Summary

Code range `0a7eeeb69..HEAD`: 30 files, +1,576 / -95 (code and tests).

| Area | Files |
|---|---|
| Server | `shared/constants/qa-review-lock.constant.ts` (helper), `shared/guards/qa-review-lock.guard.ts`, `api/results/result.repository.ts` (`unsubmitAsAdmin`), `api/results/results.service.ts`, `api/results/submissions/submissions.service.ts`, plus specs; new `qa-release.ppu-admin-path.spec.ts` |
| Client | `shared/utils/qa-review-lock.util.ts`, `current-result.service.ts`, `api.service.ts`, `section-bottom-bar`, `innovation-package-detail`, `result-sections.service.ts` and the sidebar component, new `internationalization/result-sections.copy.ts`, plus specs |
| Docs | `follow-up-query.sql`; folder guides `result-detail/CLAUDE.md` and `result-sections-sidebar/CLAUDE.md` |

## Test Evidence Summary

`test-report.md`: PASS. Server 7 suites / 235 tests, client 8 suites / 268 tests (503 total). 15 new tests, each shown red first by a deliberate mutation. E2E on prtest (PAU-T-7) covered the PRMS steps 1-4 on result 8591.

## Validation Summary

`validation-report.md`: PASS with warnings. Document warnings W-4, W-5, W-6, W-7 and W-9 were fixed before archive (`execution.md` -> Validation remediation). Fail-closed behaviour, the single admin definition and "`in_qa` never written" all hold.

## Accepted Warnings Or Follow-Ups

| Item | Follow-up | Where |
|---|---|---|
| W-1 / W-11 | PAU-T-7 step 5: PPU Done to Quality Assessed on the new QA timeline | QA round-2 run |
| W-2 | CI covers the test-only commits at the next `staging` push | `staging` |
| W-3 / T-7 step 6 | Run `follow-up-query.sql` read-only on TEST (8591 should NOT be listed after its resubmit) | TEST DB |
| W-8 | QA repo `docs/qa-context.md:16` must say the PPU corrects in Reporting | `onecgiar_qa` (kaizen item P5) |
| W-10 | TRD / server guide note for `isActiveGlobalAdmin` | `staging` (kaizen item P4) |
| Persona drift | Run `akili doctor --agents --fix` (leader `primary-instructions` OUTDATED) | `staging` (kaizen item P6) |

## Historical Notes

- Deployed to TEST through `performance-refactor` (`3ee6b5902`, pipeline run `46548953447` success), then pushed directly to `staging` (`e39a394e4`). The team pushes features directly to `staging`; PR #816 was closed.
- QA snapshot refresh is out of scope: QA keeps a write-once round snapshot, so a Reporting change made in steps 3-4 is not visible to QA. If ever needed, it is new work in `onecgiar_qa`.
- Process rule instead of proposal option C: admins unsubmit, edit and submit only at step 5; risk R1 stays accepted.
- Two budget tripwires fired and were accepted by the user (LOC re-baselined to ~1,200, then ~1,400); the test phase added ~350 test LOC, final about +1,639.
- Spec tension on the closed phase: the tasks.md bullet "admin on a closed phase stays read-only" contradicted the existing rule; the spec was corrected to record the existing rule (DD-8).
- Result 8591 on prtest holds test data from PAU-T-7.

## Diagrams

None.
