# Validation Report — Innovation Development readiness level number (ITSM-1833)

**Verdict: PASS, with 1 open WARN (follow-up at merge). Ready to archive.** Every requirement scenario and clause is implemented and backed by a test. The build, type check, lint and the full qa-catalog suite are green at `c3ad7edfa`. WARN R-1 (a test assertion that was too loose) was fixed during validation. WARN R-2, the merge-time check that revision 40 is still free, stays open and does not block archive.

## 1. Document Control

| Field | Value |
|---|---|
| Spec Path | `bugfix/itsm-1833-qa-readiness-level-number` |
| Validated commit | `c3ad7edfa` (`qa-development-2026-ss`), base `6f43ad863` |
| Date | 2026-12-06 |
| Validator | Claude Code session, `claude-opus-5-5` (T3). Implementer was `sonnet`, so author ≠ auditor holds. This session also led `/akili-execute` (it wrote no code, but it supervised); the independent per-task review was the `opus` Reviewer subagent |
| Deliverable / AI Agent | software / no (no eval gate) |
| Visual Reference | none (backend only; no UI or design review) |
| `test-report.md` | absent (`/akili-test` not run). Coverage verified directly from the spec files and `execution.md` |

## 2. Summary

| Area | Result |
|---|---|
| Task completion | PASS (1/1) |
| File existence | PASS (9/9 design files, nothing outside them) |
| Build integrity | PASS |
| Requirement coverage | PASS (IRN-R-1, IRN-R-2, NFR-1..3); the assertion-strength WARN was fixed |
| Code quality / 4R | PASS, 2 advisory notes |
| Design conformance | PASS (DD-1..DD-5) |
| Constitution impact | none |
| Remediation items | 2 WARN (R-1 fixed, R-2 follow-up at merge), 0 FAIL |

## 3. Task Completion

| Task | Status | Evidence | Result |
|---|---|---|---|
| IRN-T-1 | `[x]` | `execution.md` IRN-T-1: red quoted at assertion level, mutations (a)(b)(c) red, tsc falsifier red, Leader non-author re-run VERIFIED, Reviewer PASS (opus), all 8 DoD items ticked | PASS |

## 4. File Existence

| File (design §4) | Expected | Found in `c3ad7edfa` | Result |
|---|---|---|---|
| `definitions/sections/innovation-development.ts` | entry added | +21 | PASS |
| `definitions/versions.ts` | 39 → 40 | 1 line | PASS |
| `docs/qa-catalog.en.md` | v1.40 row | +1 | PASS |
| `__snapshots__/qa-catalog.snapshot.json` | regenerated, LF | revision, hash, 1 key; `i/lf w/lf` | PASS |
| `qa-catalog.readiness-level-number.spec.ts` | new | 57 lines | PASS |
| `qa-catalog.innovation-development.spec.ts` | DD-3 | +13/−2 | PASS |
| controller / service / shape spec pins | 39 → 40 | 1 line each | PASS |
| No migration, no `api/bilateral*` | none | `git diff 6f43ad863 HEAD --stat -- src/api/bilateral* src/migrations` → empty | PASS |

## 5. Build Integrity

| Command (from `onecgiar-pr-server/`, Node 20.20.2) | Result |
|---|---|
| `npx jest src/api/qa-catalog --silent --reporters=summary --forceExit` | `Test Suites: 58 passed, 58 total` · `Tests: 1330 passed, 1330 total` — PASS (baseline 1329 + 1; the baseline CRLF snapshot red is gone) |
| `npx tsc --noEmit -p tsconfig.json` | exit 0 — PASS |
| `npx eslint "src/api/qa-catalog/**/*.ts" --quiet` | exit 0 — PASS |
| Environment boot smoke | not run: the change is a catalog definition covered by the real read-plan test, with no stack-dependent behavior |

## 6. Requirement Coverage

| Clause | Owner | Code evidence | Test evidence | Result |
|---|---|---|---|---|
| IRN-R-1 · ITSM-1833 case: id 18 → `7` | IRN-T-1 | entry `value_column: 'level'`, key `from: 'innovation_dev.readiness_level'` → `id` | spec:206 `toBe(7)`; mutation (a) red with 18 | PASS |
| IRN-R-1 · `AND` level field still `18` | IRN-T-1 | no change to the level entry | spec:207 | PASS |
| IRN-R-1 · `BUT` must NOT change the existing field's value, `control_list` or label | IRN-T-1 | definitions diff = added entry + revision only | `git diff 6f43ad863 --stat -- definitions/`; Reviewer field-by-field check | PASS |
| IRN-R-1 · level 0 → `0`, not null | IRN-T-1 | `typeScalar` | spec:208 (`11 → 0`) | PASS |
| IRN-R-1 · no level → null | IRN-T-1 | resolver sets `null` when there is no key (`lookup.resolver.ts` doc on `resolveLookups`) | spec:211 `toHaveProperty([NUMBER], null)` (hardened by R-1) | PASS |
| IRN-R-1 · `AND IT MUST NOT` raise an error or drop the result | IRN-T-1 | — | spec:210 `values.has(4)`; the test resolves without throwing | PASS |
| IRN-R-1 · listed in the catalog: section, result types, phase scope, `required: false` | IRN-T-1 | `section: SECTION`, `result_types: TYPES`, `...FROM_2026`, `required: false` (same constants as the level field) | section spec key list; controller spec on the real catalog; snapshot key | PASS |
| IRN-R-2 · only the added key differs | IRN-T-1 | `order: 11` shared, no renumbering | definitions diff; snapshot diff = 1 key + version | PASS |
| IRN-R-2 · `catalog_version` one higher | IRN-T-1 | revision 40 | 3 pins at `2026.40` / `revision: 40` | PASS |
| IRN-R-2 · `BUT` no rename or removal | IRN-T-1 | — | snapshot key list: 1 line added, 0 removed | PASS |
| IRN-NFR-1 no migration, no write | IRN-T-1 | — | diff has no migration | PASS |
| IRN-NFR-2 batched | IRN-T-1 | existing `resolveLookups` | spec:214-215 `run.calls` length 1 on `clarisa_innovation_readiness_level` | PASS |
| IRN-NFR-3 bilateral unchanged | IRN-T-1 | — | empty bilateral diff | PASS |

Defect-class gates (requirements §7): wrong value → mutation (a); level 0 → spec:208; not wired → real `buildReadPlans` + mutation (b); contract drift → snapshot + definitions diff; type error → tsc falsifier `'numbr'` (TS2820). "QA app still compares the id" stays an accepted risk owned by the QA-repo follow-up.

## 7. Linting & Code Quality

ESLint clean. NestJS module wiring is unchanged (the change is catalog data). The entry follows the P2-3939 exemplar (`innovation-use.ts:611-627`), and its comment carries the ticket and the reason. The new spec has an `@akili-spec` header.

**4R advisory (does not affect the verdict):**

| Lens | Note |
|---|---|
| Reliability | (carried from `execution.md`) spec:211 `?? null` hid undefined vs null. Fixed as WARN R-1 |
| Risk | (carried from `execution.md`) revision 40 must still be free at merge (P-7). If not, 5 items move together: `versions.ts`, 3 pins, snapshot, and the doc row label. This is WARN R-2 |
| Readability | The section test explains the exemption inline and asserts the shared order explicitly. Good |
| Resilience | No new runtime path. An unknown id resolves to `null` (resolver contract), so no throw |

## 8. Design Conformance

| Decision | Result | Note |
|---|---|---|
| DD-1 entry shape | PASS | Matches the exemplar field by field |
| DD-2 `order: 11`, ties sort by key | PASS | No existing order changed |
| DD-3 section test | PASS | Sorts by order then key, one-key exemption, plus an equal-order assertion (J-5) |
| DD-4 regression through the real read plan | PASS | Filters the real `deferred` list; red was `Expected 7 / Received undefined` (J-3); NULL result present (J-7) |
| DD-5 revision 40, v1.40 row, no v1.39 back-fill, count table untouched | PASS | Row names ITSM-1833, the key, the reason, "No key is renamed or removed", and the missing 2026.39 row |

**Cross-document figure check:** the PROD figures agree across proposal C-2, requirements §4 and design P-3: (18,7), (17,6), (13,2), id = level + 11. Ledger count "10 rows — 8 verified, 1 external, 1 UNVERIFIED" matches the rows: P-1/2/4/5/6/8/9/10 verified, P-3 external, P-7 unverified. Budget ~130 LOC against ≈102 actual, 2 review rounds against 1. No contradiction.

**Proposal alignment:** in scope (server catalog only), non-goals respected (no QA-app, client, data or bilateral change).

## 9. Test Evidence Summary

| Evidence | Source |
|---|---|
| Red before fix, assertion-level | `execution.md` IRN-T-1 |
| Mutations (a) id, (b) removed, (c) wrong key → red | `execution.md` |
| tsc falsifier → TS2820 | `execution.md` |
| Full suite green at HEAD (58/58, 1330/1330) | this validation run |
| Independent Reviewer PASS (opus) | `execution.md` |

## 10. Agent Guide / Constitution Impact

No `## Constitution Impact` block: no module created, no boundary moved. The public surface of `/api/qa/*` gained one additive key, documented in `qa-catalog.en.md`. Nothing for `/akili-archive` to sync except the routine CodeGraph refresh.

## 11. Remediation

| ID | Level | Finding | Recommendation | Status |
|---|---|---|---|---|
| R-1 | WARN | `qa-catalog.readiness-level-number.spec.ts:211` uses `expect(values.get(4)[NUMBER] ?? null).toBeNull()`, which also passes when the key is absent. IRN-R-1 says "is null", and in JSON a missing key and `null` look different | One-line hardening | **fixed 2026-12-06**: `expect(values.get(4)).toHaveProperty([NUMBER], null)`. The array form is needed because the key contains dots: the string form `toHaveProperty(NUMBER, null)` was tried first and failed, reading the key as a nested path. Spec green (1/1), eslint and prettier clean |
| R-2 | WARN | P-7: revision 40 was free on `origin/staging`, `origin/master` and `origin/performance-refactor` on 2026-12-06, but it is only verified until merge | Re-check `definitions/versions.ts` on `origin/staging` before merging; if taken, bump to the next free revision across the 5 linked files | follow-up at merge |

Outside this spec (unchanged): the QA app must read `innovation_dev.readiness_level_number`, and the ticket reply goes out after deploy.

## 12. Archive Readiness Recommendation

**Ready.** All tasks are `[x]`, there is no FAIL, R-1 is fixed, and R-2 has a named follow-up at merge. Next:

```text
/akili-archive bugfix/itsm-1833-qa-readiness-level-number
```
