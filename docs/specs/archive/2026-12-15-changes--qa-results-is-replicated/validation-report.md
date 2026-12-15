# Validation Report — `is_replicated` on the QA results feed list item

## Document Control

| Field | Value |
|---|---|
| Spec Path | `changes/qa-results-is-replicated` |
| Validated | 2026-12-15 |
| Code at | `5ea26865b` (branch `feat/qa-results-is-replicated`); merged to `performance-refactor` as `c4697b8a4`, deployed to prtest by run 49447024427 (green) |
| Validator | Claude Opus 5.5 (T3). The Implementer ran on the T2 wrapper model, so author ≠ auditor holds |
| Approval Mode | `gated` |

## Summary

**Verdict: PASS with 1 accepted WARN (process). Ready to archive.** WARN-1 was closed on 2026-12-15 by a live `true` on TEST (see Requirement Coverage).

| Area | Result |
|---|---|
| Tasks | PASS (1/1 `[x]`, Reviewer PASS on attempt 2) |
| Files | PASS (4 planned files, nothing else) |
| Build / lint / tests | PASS (local + Linux CI) |
| QRI-R-1 | PASS: unit-proven both ways; live on TEST `false` (10206–10209) and `true` (8674, forced `is_replicated = 1`) |
| QRI-R-2 | PASS |
| QRI-R-3 | PASS |
| Process | WARN (advisory): `npm run lint` runs `--fix` and mutated unrelated code during execution |

## Task Completion

| Task | Status | Evidence |
|---|---|---|
| T-1 | PASS | `execution.md` holds the red run and falsifiers (1)–(3) verbatim, the evidence re-runs (VERIFIED ×2), Reviewer FAIL → PASS, and the TEST evidence. Done-when "Santi's TEST spot-check": partially met, see WARN-1 |

## File Existence

| File | Expected (design § 2 / tasks Scope) | Present |
|---|---|---|
| `onecgiar-pr-server/src/api/qa-catalog/qa-results.repository.ts` | modified | ✅ |
| `…/qa-results.repository.spec.ts` | modified | ✅ |
| `…/qa-results.service.spec.ts` | modified | ✅ |
| `onecgiar-pr-server/docs/qa-catalog.en.md` | modified | ✅ |
| Any other code file | none | ✅ none (commit `5ea26865b` touches exactly these plus spec docs) |

## Build Integrity

| Check | Result | Source |
|---|---|---|
| `npx jest src/api/qa-catalog/qa-results` | 7/7 suites, 104/104 tests | Leader re-run, 2026-12-14 |
| `npm run build` | exit 0 | Leader re-run |
| `npx eslint "src/api/qa-catalog/**/*.ts" --quiet` | exit 0 | Leader re-run |
| Full backend lint + tests on Linux | success | CI run 49447024427, "backend checks (lint, tests)" |
| `qa-catalog.snapshot.spec.ts` | Fails on Windows only (CRLF artefact, files untouched vs HEAD); **passes on Linux CI** | Confirms it predates this spec and is environmental |

No re-run was done at validate time: the code tree is byte-identical to the verified and CI-green commit, and only spec docs changed since.

## Requirement Coverage

| Clause | Owner | Code | Test / evidence | Result |
|---|---|---|---|---|
| QRI-R-1: boolean on every item; `1` → `true` | T-1 | `findPage` selects `r.is_replicated`; `Number(row.is_replicated) === 1` | Repository test `1` → `toBe(true)`; the red run was `Expected: true / Received: undefined`. **Live: observed** on 2026-12-15. TEST had 0 replicated 2026 results, so Santi forced `is_replicated = 1` on 8674 (id 11142) in the PRTEST DB, and `GET /api/qa/results?…program_codes=SP03` returned `8674 capacity_sharing is_replicated: True` | PASS (WARN-1 closed) |
| QRI-R-1: `0`/`NULL` → `false` | T-1 | same | Tests `0`, `null`, `"0"` → `toBe(false)`; falsifier (1) `Boolean()` turned `"0"` red. **Live: observed** on result_code 10206–10209 (QA load from prtest) | PASS |
| QRI-R-1: never `null`, never absent | T-1 | Required `boolean` in `EligibleResultRow`; the mapping always yields a boolean | TS2741 falsifier (3); shape pins `toEqual` | PASS |
| Scenario `AND IT MUST` be a JSON boolean, never `1`/`0`/`"1"`/`null` | T-1 | `=== 1` yields a primitive boolean | strict `toBe` on all four stubs | PASS |
| Scenario `BUT` order and other fields must NOT change | T-1 | No edit to ORDER BY, params or other mappings | Existing QRF order/paging tests unedited (Reviewer-confirmed); the two shape pins gain only the key | PASS |
| QRI-R-2: count, breakdown, filters, errors, `catalog_version`, `details` unchanged | T-1 | Diff confined to the `findPage` select/map and the interface | Reviewer attempts 1 & 2; full suite green on CI | PASS |
| QRI-R-3: table row, example, v1.42 "additive only, `catalog_version` unchanged" | T-1 | `qa-catalog.en.md` lines ~401, 420, 877 | grep 2 hits; Reviewer checked the wording against DD-2 | PASS |
| Defect class "value wrong in real data" (spec § 3, manual gate) | Santi | — | Both paths checked on TEST (the `true` with a forced value). Whether replication sets the column per type is pre-existing Reporting behaviour, outside this spec. An optional PROD spot-check after the release stays recommended | PASS |

AI Agent: `no`, so there is no eval gate.

## Linting & Code Quality

- Architecture: the change stays in the repository layer. The response DTO aliases the row type (P-3), so there is no parallel type. PASS.
- API quality: additive field, the documented contract is versioned, and consumers ignore unknown keys (P-6). PASS.
- Security: no auth or guard change; `ClarisaApiKeyGuard` is untouched. PASS.

**4R advisory (non-gating):**

| Lens | Note |
|---|---|
| Reliability | Falsifier (3)'s "build stays green" half was inferred from P-8, not observed |
| Readability | `is_replicated` sits mid-object in the mapping and last in the doc example. Cosmetic |
| Risk (process) | **WARN-2**: `npm run lint` is `eslint --fix`; during T-1 it deleted an unrelated `eslint-disable` comment and edited an unrelated spec. Kaizen candidate: verification fields should name the non-fixing `npx eslint … --quiet` |

## Design Conformance

| Item | Result |
|---|---|
| DD-1 numeric-1 mapping | PASS, matches exactly |
| DD-2 no `catalog_version` bump | PASS (stays 2026.40, v1.42 says so) |
| DD-3 no `details` change | PASS |
| Cross-document figures | design budget ≈ 70 LOC / 1 round vs actual +46/−1 LOC / 2 rounds. The extra round is recorded in `execution.md` with its cause. No contradictory counts across requirements, design and tasks |
| Proposal success criteria | Met. "A replicated result shows `true`" is proven by unit test and pending a live check (WARN-1) |

## Test Evidence Summary

No `test-report.md` (`/akili-test` was not run; T-1 carries its own tests). Evidence: 2 new repository tests, 2 updated shape pins, the red run plus 3 falsifiers observed, the full qa-catalog suite on Linux CI, and the TEST end-to-end `false` path.

## Agent Guide / Constitution Impact

None. No module was created or reshaped. `execution.md` has no `## Constitution Impact` block, and none is needed (the public surface change is documented in the contract doc).

## Remediation

| ID | Finding | Action | Owner | Blocks archive? |
|---|---|---|---|---|
| WARN-1 | ~~`is_replicated: true` not observed on live data~~ **Closed 2026-12-15** (8674 forced on TEST, read back as `true`). Left: revert 8674 (id 11142) and 10188 (id 12656) to `0` in the **PRTEST DB**; an optional real-replication spot-check in **PROD** after the release | Santi | No |
| WARN-2 | `npm run lint` auto-fixes | Kaizen entry at archive: use the non-fixing eslint in task verification | `/akili-archive` | No |

## Archive Readiness Recommendation

**Ready.** All tasks are `[x]`, no FAIL, and both WARNs are accepted with an owner.

```text
/akili-archive changes/qa-results-is-replicated
```

Before the release PR, the branch still has to reach `staging` (merge), and the uncommitted `execution.md` and `validation-report.md` need a commit.
