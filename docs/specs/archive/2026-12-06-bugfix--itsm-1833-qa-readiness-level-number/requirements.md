# Requirements — Innovation Development readiness level number in the QA catalog (ITSM-1833)

## 1. Document Control

| Field | Value |
|---|---|
| Spec Path | `bugfix/itsm-1833-qa-readiness-level-number` |
| Type | Bug (Bug Mode) |
| Deliverable | software |
| AI Agent | no |
| Depth | Lite |
| Approval Mode | gated |
| Ticket | ITSM-1833 |
| Source | `proposal.md` (approved by Santiago 2026-12-06) |
| Precedent | `docs/specs/archive/2026-11-23-bugfix--p2-3939-qa-catalog-level-numbers/` (LVL-R-1, LVL-R-5) |
| ID prefix | `IRN` |
| Status | approved — 2026-12-06 |

## 2. Executive Summary

The QA catalog sends the QA app only the CLARISA **row id** of an Innovation Development readiness level (PROD: id = level + 11). The catalog SHALL also send the **level number (0–9)** in a new read-only field, `innovation_dev.readiness_level_number`, the same way P2-3939 did for Innovation Use and IPSR Step 3, so the QA app can compare the AI level against the real level.

## 3. Glossary

| Term | Meaning |
|---|---|
| Row id | `results_innovations_dev.innovation_readiness_level_id`; primary key of `clarisa_innovation_readiness_level`. Not the level, and differs by environment |
| Level number | `clarisa_innovation_readiness_level.level` (0–9) |
| QA app | External application (`D:\PRMS\onecgiar_qa`) that reads `GET /api/qa/catalog` and `GET /api/qa/results` |

## 4. System Context & Scope

Current behavior:
- `innovation_dev.readiness_level` reads the row id (`onecgiar-pr-server/src/api/qa-catalog/definitions/sections/innovation-development.ts:341-358`).
- PROD rows: 31823 id 18 = level 7; 4622 id 17 = level 6; 31602 id 13 = level 2 (read-only query run by Santiago, 2026-12-06).
- Innovation Use and IPSR Step 3 already expose level numbers; Innovation Development does not (`grep level_number definitions/sections/*.ts` → `innovation-use.ts`, `ipsr-step-3.ts` only).
- The QA app reads the received value as the level (`proposal.md` C-5).

In scope: `onecgiar-pr-server/src/api/qa-catalog/**`, `onecgiar-pr-server/docs/qa-catalog.en.md`.
Out of scope: the QA app (follow-up in its own repo), stored data, result 4622's QA state, `/api/bilateral/*`, the client.

## 5. Stakeholders / Personas

| Persona | Need |
|---|---|
| QA reviewer (via the QA app) | No false readiness flag when the AI level equals the reported level |
| QA app team | An additive field with the level number and a catalog version to detect it |

## 6. Functional Requirements

### Requirement IRN-R-1: Readiness level number exposed

The catalog SHALL expose a read-only `innovation_dev.readiness_level_number` whose value is the level number of the row that `innovation_dev.readiness_level` points at.

#### Scenario: The ITSM-1833 case
- GIVEN an Innovation Development result whose stored readiness row is id 18 holding level 7
- WHEN `GET /api/qa/results` returns its values
- THEN `innovation_dev.readiness_level_number` is `7`
- AND `innovation_dev.readiness_level` is still `18`
- BUT it must NOT change the existing field's value, `control_list` or label

#### Scenario: Level 0
- GIVEN a stored row that holds level 0
- WHEN the values are returned
- THEN `innovation_dev.readiness_level_number` is `0`, not null

#### Scenario: No readiness level
- GIVEN a result with no readiness level stored
- WHEN the values are returned
- THEN `innovation_dev.readiness_level_number` is null
- AND IT MUST NOT raise an error or drop the result

#### Scenario: Listed in the catalog
- GIVEN the 2026 catalog
- WHEN `GET /api/qa/catalog` is read
- THEN the new key appears in the Innovation Development section, for the same result types and phase scope as `innovation_dev.readiness_level`, `required: false`

### Requirement IRN-R-2: Additive contract and version signal

The catalog SHALL bump the 2026 revision by one and record the change in `onecgiar-pr-server/docs/qa-catalog.en.md`.

#### Scenario: Version and diff
- GIVEN the catalog before and after the change
- WHEN both are compared
- THEN the only definition difference is the added key
- AND `catalog_version` is one revision higher than at the base commit
- BUT it must NOT rename or remove any key

## 7. Non-Functional Requirements

| ID | Requirement |
|---|---|
| IRN-NFR-1 | No migration, no write to any table |
| IRN-NFR-2 | The level is resolved by the existing batched lookup mechanism; no per-result query |
| IRN-NFR-3 | `/api/bilateral/*` unchanged |

### Defect classes and gates

| Defect class | Gate |
|---|---|
| Wrong value (id instead of level, or wrong column) | Regression test on the read path with a fixture where id ≠ level (18 → 7), red before the fix |
| Level 0 treated as empty | Test case level 0 → `0` |
| Lookup not wired into the read plan | Read-plan test via the real `buildReadPlans` path (P2-3939 pattern) |
| Contract drift (key renamed / removed, snapshot) | Snapshot test + definition diff against the base commit |
| Type error the test runner erases | `npx tsc --noEmit -p tsconfig.json` (server build) |
| QA app still compares the id | Not catchable here — accepted risk; owned by the QA-repo follow-up |

## 8. Requirement ID Index

| ID | Title |
|---|---|
| IRN-R-1 | Readiness level number exposed |
| IRN-R-2 | Additive contract and version signal |
| IRN-NFR-1..3 | No migration · batched lookup · bilateral unchanged |
