# Execution — Bilateral center MDS export (CME)

## 1. Document Control

| Field | Value |
|---|---|
| Spec | `bilateral/center-mds-export` (CME) · ITSM-1317 |
| Branch | `feature/itsm-1317-center-mds-export`, cut from `origin/staging` @ `28f118ffd` (2026-12-01). Contains the design baseline `537f19204` |
| Approval Mode | gated |
| Leader | Claude Opus 5.5 (T1) |
| Implementer | `akili-implementer` wrapper (T2) |
| Reviewer | `akili-reviewer` wrapper (T3, different model from the Implementer) |
| Budget (design §2) | 5 tasks · ~900 LOC including tests · 8 review rounds |

### Pre-flight (2026-12-01)

- Branch: the user chose "new branch from staging". The unrelated working-tree change `onecgiar-pr-server/src/api/qa-catalog/definitions/sections/contributors-partners.ts` was stashed on `qa-development-2026-ss` (`stash@{0}`, "wip qa-catalog contributors-partners (pre CME branch)"). The three untracked `docs/specs/bugfix/*` folders stay untracked and are not part of this spec.
- Persona drift (`akili doctor --agents`, akili-specs v2.47.0): `leader.md` primary-instructions and `tester.md` prove-behavior are OUTDATED. `implementer.md` and `reviewer.md` are CURRENT. The user chose to proceed and run `akili doctor --agents --fix` later on `staging` (shared-file discipline). Pending item.
- Baseline drift: 10 files under `src/api/results` changed between `537f19204` and the branch head (mostly `results.service.ts`, `submissions/*`), so design line cites in `results.service.ts` may shift a few lines.

## 2. Task Execution History
