# Design — Innovation Development readiness level number (ITSM-1833)

## 1. Document Control

| Field | Value |
|---|---|
| Spec Path | `bugfix/itsm-1833-qa-readiness-level-number` |
| Type / Depth | Bug (Bug Mode) · Lite · gated |
| Requirements | `requirements.md` (Phase 1 approved by Santiago 2026-12-06) |
| Base commit | `6f43ad863` (`qa-development-2026-ss`) |
| Skills | `nestjs-expert`, `tdd` |
| Status | approved — judgment-day APPROVED 2026-12-06 (judgment.md), info findings J-1..J-8 applied |

## 2. Executive Summary

One new catalog entry in the Innovation Development section: `innovation_dev.readiness_level_number`, a read-only `lookup` of `level` in `clarisa_innovation_readiness_level` keyed by the stored row id. It reuses the P2-3939 mechanism unchanged (registered lookup source, batched resolver, real read plan). Revision 2026.39 → 2026.40, contract change-log row. No migration, no data change, no client change.

## 3. Architecture Overview

QA app → `GET /api/qa/results` → `QaResultsService.readValues` → `readBaseValues` (`buildReadPlans` defers lookups) → `resolveLookups` (one batched query per lookup source) → value map → response. The new entry rides this path; nothing in it changes.

## 4. Extended Directory Structure

All under `onecgiar-pr-server/`:

| File | Change |
|---|---|
| `src/api/qa-catalog/definitions/sections/innovation-development.ts` | Add the entry right after `innovation_dev.readiness_level` |
| `src/api/qa-catalog/definitions/versions.ts` | Revision 39 → 40 |
| `docs/qa-catalog.en.md` | Change-log row v1.40 |
| `src/api/qa-catalog/__snapshots__/qa-catalog.snapshot.json` | Regenerated (LF) |
| `src/api/qa-catalog/qa-catalog.readiness-level-number.spec.ts` | New regression test |
| `src/api/qa-catalog/qa-catalog.innovation-development.spec.ts` | Section key list + order rule updated (DD-3) |
| `qa-catalog.controller.spec.ts:134`, `qa-catalog.service.spec.ts:173`, `qa-catalog.shape.spec.ts:1029` | Version pins 39 → 40 |

## 5. Data Model

None. Reads the existing `clarisa_innovation_readiness_level.level`.

## 6. API Design

`GET /api/qa/catalog` and `GET /api/qa/results`: one additive key, `type: 'number'`, nullable. Existing keys unchanged (IRN-R-2). `/api/bilateral/*` untouched (IRN-NFR-3).

## 7. Backend Module Design

Backend route: `nestjs-expert` (catalog definition, NestJS module unchanged) · test-first (`tdd`). No new provider, controller, or module wiring.

## 8. Frontend / UX Component Architecture

n/a — backend only.

## 9. Shared Contracts or Package Extensions

`docs/qa-catalog.en.md` is the contract with the QA app; additive-only rule at line 12.

## 10. Design Decisions

| ID | Decision | Req | Rejected |
|---|---|---|---|
| **DD-1** | Entry shape copied from the P2-3939 Innovation Use entry (`innovation-use.ts:607-628`): `type: 'number'`, label "Level number (read-only)", `required: false`, `required_confirmed: false`, same section, `result_types`, and phase scope as `innovation_dev.readiness_level`, `storage.kind: 'lookup'`, source `prms.clarisa_innovation_readiness_level`, key from `innovation_dev.readiness_level` to `id`, `value_column: 'level'` | IRN-R-1 | Changing the existing field's value (breaks additive contract and the id↔label control list); id → level map in the QA app (ids differ by environment) |
| **DD-2** | Same `order` as the level field (11); the service sorts ties by key (`qa-catalog.service.ts:53,61`), so the new key follows the level field without renumbering any existing field | IRN-R-2 | Renumbering 12–15 → 13–16: changes the `order` of four existing keys, contradicting "only difference is the added key" |
| **DD-3** | Update the section test (`qa-catalog.innovation-development.spec.ts:39-61`): add the key to the expected list after `readiness_level`; sort the section by `order` then `key` (the service's rule, P-9) instead of relying on array position; state the contiguity rule over the form fields, with the read-only level-number entry sharing its level field's order. Challenge (Step 2.3, reversion of a test rule): "what does relaxing contiguity break?" — answer: nothing at runtime; the rule still catches a gap or duplicate among form fields because the exemption is limited to the one key (J-5) | IRN-R-2 | Leaving the test as is (it would go red on DD-2) |
| **DD-4** | Regression test through the REAL read plan and resolver (P2-3939 `level-numbers.read-plan.spec.ts:36-45` pattern): fixture where id ≠ level (18→7, 11→0, 13→2) plus a NULL id; the deferred binding is taken by filtering `buildReadPlans(CATALOG_FIELDS, entityTableKeys()).deferred` on the new key — never a helper that throws on a missing key — so at baseline the list is empty, `resolveLookups` fills nothing, and the red is the assertion `expected 7, received undefined` (J-3). Assert the number per row, the untouched level field, the NULL-id result still present with the number null (J-7), and `run.calls` of length 1 on `clarisa_innovation_readiness_level` (IRN-NFR-2) | IRN-R-1, IRN-NFR-2 | A test that hand-writes the binding (plumbing test — proves nothing about the catalog) |
| **DD-5** | Revision 40; one change-log row in `qa-catalog.en.md` labelled v1.40 naming ITSM-1833, the key, and the reason, noting that 2026.39 (`be8ab5f5e`) shipped without a row (the doc ends at v1.38) — not back-filled here (J-4). The measured-count table (`qa-catalog.en.md` ~312-316, dated 2026-10-09) is left as is, as P2-3939 did (J-8). Re-check that revision 40 is still free at merge (P2-3939 DD-7) | IRN-R-2 | Back-filling a v1.39 row (out of scope: another spec's change) |

## 11. Premise Ledger

Count: 10 rows — 8 verified at `6f43ad863`, 1 external (P-3, DB output), 1 `UNVERIFIED` (High 0, Low 1). Rows P-8..P-10 and the P-5 "unaffected" list added after judgment-day (J-1, J-2, J-6).
Blast-radius triggers: `live-path` (the design names the user action "QA app reads results"), `consumer` (adds a key to an exported list and a response shape). `shared-state`: none apply — no shared state or lifecycle is changed; `CATALOG_FIELDS` readers are covered by the `consumer` row.

| # | Claim | Class | Citation (as run) | Verified at | If false | Settled by |
|---|---|---|---|---|---|---|
| P-1 | `innovation_dev.readiness_level` reads `results_innovations_dev.innovation_readiness_level_id` (the row id) | location | `definitions/sections/innovation-development.ts:341-358` | 6f43ad863 | DD-1 key source changes (High) | — |
| P-2 | The lookup source `prms.clarisa_innovation_readiness_level` (table `clarisa_innovation_readiness_level`, key `id`) is already registered | existence | `values/lookup-sources.ts:45-48` | 6f43ad863 | Task adds a registry entry (Low) | — |
| P-3 | In PROD the readiness id ≠ level (id = level + 11 on the rows read) | data-env | PROD query `results_innovations_dev ⋈ clarisa_innovation_readiness_level` for 31823/4622/31602 → (18,7), (17,6), (13,2); output screenshot in session 2026-12-06 | — (DB, not repo) | Bug would not exist; spec unnecessary (High) — but the lookup reads `level` whatever the id, so the design holds either way | — |
| P-4 | Live path: QA app → `GET /api/qa/results` → `QaResultsService.readValues` → `readBaseValues` (`buildReadPlans`, `value-reader.ts:56,62`) → `resolveLookups` (`qa-results.service.ts:220-237`) | live-path | `values/value-reader.ts:62`; `qa-results.service.ts:231,237` | 6f43ad863 | DD-4 test path changes (High) | — |
| P-5 | Readers of the key / the catalog content: `innovation-development.ts`, `qa-catalog.innovation-development.spec.ts` (`:55`, `:108`, contiguity `:39-61`), `__snapshots__/qa-catalog.snapshot.json`; version pins `qa-catalog.controller.spec.ts:134`, `qa-catalog.service.spec.ts:173`, `qa-catalog.shape.spec.ts:1029`; `qa-catalog.level-numbers.read-plan.spec.ts` filters by its own `NUMBER_KEYS` (unaffected); generic `CATALOG_FIELDS` enumerators `qa-catalog.display-rules.spec.ts`, `qa-catalog.required-follows-form.spec.ts`, `qa-catalog.completeness.spec.ts`, `qa-catalog.description-provenance.spec.ts` (unaffected: keyed maps / shape validator only, as with the shipped IU number entry); `qa-catalog.snapshot.spec.ts` (needs the regenerated snapshot); external QA app (`D:\PRMS\onecgiar_qa`) | consumer | `grep -rln "innovation_dev\.readiness_level" --include=*.ts --include=*.json --include=*.md .` (repo root, excl. node_modules, docs/specs) → 3 files; `grep -rn "2026\.39\|revision: 39" onecgiar-pr-server/src --include=*.ts` → 4 hits (versions.ts + 3 pins) | 6f43ad863 | T-1 scope misses a pinned file (Low) | — |
| P-6 | The catalog contract is additive-only and signals changes through `catalog_version` | other | `onecgiar-pr-server/docs/qa-catalog.en.md:12,25` | 6f43ad863 | DD-5 wording (Low) | — |
| P-8 | The lookup resolver returns null for a NULL / empty key (no query) and the typed `level` for a hit, including `0` | data-env | `values/lookup.resolver.ts:117,177,251` (`keyText`, `queryOf`, `typeScalar`); precedent tests `qa-catalog.level-numbers.read-plan.spec.ts:28-95` (id 1→0, NULL→null) | 6f43ad863 | DD-4 expectations and IRN-R-1 level-0 / NULL scenarios (High) | — |
| P-9 | Duplicate `order` within a section is accepted and ties sort by key: no order-uniqueness rule in `definitions/shape-validator.ts`; DB unique index `(key, parent_key)` only (`entities/qa-catalog-field.entity.ts:15-21`); service sort `a.order - b.order \|\| a.key.localeCompare(b.key)` (`qa-catalog.service.ts:53-61`) | other | cited files at the lines given (judges A and B, 2026-12-06) | 6f43ad863 | DD-2 falls back to renumbering (High) | — |
| P-10 | The shape validator accepts a lookup whose key `from` is a top-level catalog key | other | `definitions/shape-validator.ts:466-485` (`checkLookupKey`) | 6f43ad863 | DD-1 key form changes (Low) | — |
| P-7 | Revision 40 is not used by another branch at merge time | other | `UNVERIFIED — confirm at source before relying on it` (base: `origin/staging` last touched `versions.ts` at `be8ab5f5e`, revision 39) | — | DD-5 renumbers to the next free revision (Low) | IRN-T-1 Done criteria, re-checked at merge to staging |

## 12. Budget

| Expected tasks | Expected LOC | Expected review rounds |
|---|---|---|
| 1 | ~130 (≈20 definition, ≈90 test, ≈5 pins, ≈15 doc; snapshot excluded) | 2 |
