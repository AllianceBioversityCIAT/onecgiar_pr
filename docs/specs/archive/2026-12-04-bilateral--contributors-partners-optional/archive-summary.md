# Archive Summary — bilateral/contributors-partners-optional

**Outcome:** implemented and shipped (P2-3821, 2026-09-29), then **superseded** on 2026-11-18 by `changes/bilateral-partners-mds` (archived as `2026-11-23-changes--bilateral-partners-mds`), which made External partners mandatory again for editable, non-KP results. Archived without a validation report: the rule this spec delivered is no longer the current rule, so validating it against HEAD would only report the intended reversion.

## Document Control

| Field | Value |
|---|---|
| Original Spec Path | `docs/specs/bilateral/contributors-partners-optional/` |
| Archive Date | 2026-12-04 |
| Ticket | P2-3821 (PO decision, Juan David Delgado, 2026-09-28) |
| Final Status | Done, then superseded |
| Superseded by | `changes/bilateral-partners-mds` (decision 2026-11-18, Angel Jarrin) |
| Code commit | `9be3db51e` — in `master`, `staging`, `performance-refactor` |

## Requirements Delivered

| Requirement | Delivered | Current state |
|---|---|---|
| BIL-R-1, R-2 — partner block in Full metadata, not required | Yes (BCP-T-1, T-2) | Reverted: block back in Block 1, required when `isPartnerRequired()` |
| BIL-R-5, R-6 — no tracker item; section can reach "Section complete" | Yes | Reverted: `external-partners` tracker item restored, scoped to editable results (keeps the #9503 fix) |
| BIL-R-10 — docs updated | Yes | Folder guide `section-contributors/CLAUDE.md` now records P2-3821 as superseded |

## Files Changed Summary

- `section-contributors.component.ts` / `.html` — tracker item removed, Full-metadata gate, hidden-fields count.
- `section-contributors.component.spec.ts`, `section-contributors.readonly.spec.ts` — assertions updated.
- `section-contributors/CLAUDE.md` — rule documented.

## Test Evidence Summary

- jest (section-contributors + bilateral-result-creator): 3 suites / 285 passing; `tsc`, `ng lint`, `ng build` clean (execution.md — Summary).
- Visual check in Chrome on #9503, #9545, #9563, confirmed by the user 2026-09-29.

## Validation Summary

No `validation-report.md` — accepted by the user on 2026-12-04 because the spec is superseded. The superseding spec carries its own validation and prtest evidence.

## Accepted Warnings Or Follow-Ups

None open. The execution.md "open items for `/akili-archive`" (stale `isStatic` note, `hiddenFieldsWithValues` doc comment, untested z-index case, partner ids 88/89 missing in test data) were either rewritten by the superseding spec's comment sweep or no longer apply to the current layout.

## Historical Notes

- Why it existed: ingested results with no partners were born in Pending Review (read-only) but the footer listed "External partners" as missing forever (#9503).
- Why it was reverted: the business made partners mandatory again; the superseding spec kept the #9503 fix by scoping the requirement to editable results.

## Diagrams

None.
