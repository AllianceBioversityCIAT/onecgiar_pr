# Archive Summary — Innovation Development readiness level number (ITSM-1833)

**Outcome:** delivered and validated PASS. The QA catalog now sends `innovation_dev.readiness_level_number`, the 0–9 readiness level, next to the CLARISA row id, in catalog 2026.40. Delivered in one task, first-attempt Reviewer PASS, no pivot.

## 1. Document Control

| Field | Value |
|---|---|
| Spec | `bugfix/itsm-1833-qa-readiness-level-number` (Bug Mode, Lite, gated) |
| Ticket | ITSM-1833 |
| Branch | `qa-development-2026-ss` |
| Commits | `c3ad7edfa` (fix + spec), `b8f3a9a70` (validation report + test hardening) |

## 2. Original Spec Path

`docs/specs/bugfix/itsm-1833-qa-readiness-level-number/`

## 3. Archive Date

2026-12-06 → `docs/specs/archive/2026-12-06-bugfix--itsm-1833-qa-readiness-level-number/`

## 4. Final Status

| Item | Status |
|---|---|
| Tasks | 1/1 `[x]` (IRN-T-1) |
| Validation | PASS, 0 FAIL, 2 WARN (R-1 fixed, R-2 follow-up at merge) |
| `test-report.md` | not produced; absence accepted. Coverage lives in `execution.md` + `validation-report.md` |

## 5. Requirements Delivered

| ID | Delivered |
|---|---|
| IRN-R-1 | Level number exposed: 18 → 7, level 0 → 0, no level → null (result kept), listed in the catalog; existing field unchanged |
| IRN-R-2 | Revision 2026.39 → 2026.40, change-log row v1.40, no key renamed or removed |
| IRN-NFR-1..3 | No migration, one batched lookup query, `/api/bilateral/*` untouched |

## 6. Files Changed Summary

All under `onecgiar-pr-server/`: `src/api/qa-catalog/definitions/sections/innovation-development.ts` (+21), `definitions/versions.ts` (revision), new `qa-catalog.readiness-level-number.spec.ts`, `qa-catalog.innovation-development.spec.ts` (DD-3), version pins in the controller, service and shape specs, `__snapshots__/qa-catalog.snapshot.json` (LF), `docs/qa-catalog.en.md` (v1.40 row). About 102 LOC excluding the snapshot (budget ~130).

## 7. Test Evidence Summary

| Evidence | Result |
|---|---|
| Red before the fix | `Expected: 7 / Received: undefined` (assertion-level) |
| Mutations (a) id, (b) removed, (c) wrong key | all red |
| tsc falsifier `'numbr'` | TS2820 |
| qa-catalog suite at HEAD | 58/58 suites, 1330/1330 tests |
| tsc / eslint | clean |

## 8. Validation Summary

`validation-report.md`: every scenario and clause covered, DD-1..DD-5 conformant, cross-document figures consistent.

## 9. Accepted Warnings Or Follow-Ups

| Item | Owner / when |
|---|---|
| R-2: confirm revision 40 is still free on `origin/staging` before merging; if not, bump `versions.ts`, the 3 pins, the snapshot and the doc row label together | at merge to `staging` |
| The QA app (`D:\PRMS\onecgiar_qa`) must read `innovation_dev.readiness_level_number`; until it does, the false mismatch flag remains | QA app repo |
| ITSM-1833 ticket reply | after deploy |
| CodeGraph refresh (`codegraph sync`) | routine |

## 10. Historical Notes

- Follows the P2-3939 mechanism (`archive/2026-11-23-bugfix--p2-3939-qa-catalog-level-numbers/`). The new key shares `order` 11 with the level field, so no existing order was renumbered.
- The doc log has no v1.39 row: 2026.39 (`be8ab5f5e`) shipped without one, and this spec did not back-fill it.
- An Implementer died when a session ended and was resumed by message. That is a runtime event and consumed no attempt.
- During validation, `toHaveProperty` needed the array form `[key]` because catalog keys contain dots.

## 11. Diagrams

None. The spec has no `diagrams/` folder and makes no baseline diagram slot stale.
