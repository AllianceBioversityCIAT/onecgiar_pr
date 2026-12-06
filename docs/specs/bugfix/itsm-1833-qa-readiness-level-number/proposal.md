# Proposal — Innovation Development readiness level number for the QA app (ITSM-1833)

**In one line:** PRMS sends the QA app the CLARISA *row id* of an Innovation Development readiness level (for example 18) instead of the *level* (7). The QA app flags a mismatch against the AI level, the flag cannot be cleared, and "Finish" sends the result back. Add a read-only `innovation_dev.readiness_level_number` (the 0–9 level), exactly as P2-3939 did for Innovation Use and IPSR Step 3.

## 1. Document Control

| Field | Value |
|---|---|
| Spec Path | `bugfix/itsm-1833-qa-readiness-level-number` |
| Ticket | ITSM-1833 (reporter: QA reviewer, CGIAR System Org; results 31823, 4622, 31602) |
| Type | Bug |
| Deliverable | software |
| Stack (detected) | NestJS 11 + TypeORM (`onecgiar-pr-server/package.json`) → `nestjs-expert`, `tdd` |
| Approval Mode | gated |
| Requirement source | Jira ITSM-1833 (read in the browser 2026-12-05) + PROD read-only queries run by Santiago in DBeaver 2026-12-06 |
| Precedent | `docs/specs/archive/2026-11-23-bugfix--p2-3939-qa-catalog-level-numbers/` (LVL-R-1, DD-1, DD-7) |
| Depends on | none · Parallel-safe: yes |

## 2. Intent

QA reviewers can approve an Innovation Development result whose self-reported readiness level matches the AI-assessed level, without a false mismatch flag.

## 3. Problem / Current Behavior

| # | Claim | Evidence |
|---|---|---|
| C-1 | The catalog field `innovation_dev.readiness_level` is stored as `results_innovations_dev.innovation_readiness_level_id`, the CLARISA row id | `onecgiar-pr-server/src/api/qa-catalog/definitions/sections/innovation-development.ts:341-358` |
| C-2 | In PROD the row id is the level + 11: 31823 → id 18 = level 7; 4622 → id 17 = level 6; 31602 → id 13 = level 2 | PROD query `results_innovations_dev` ⋈ `clarisa_innovation_readiness_level`, run by Santiago 2026-12-06 (screenshot in session) |
| C-3 | P2-3939 added `*_level_number` lookups for Innovation Use and IPSR Step 3 only; Innovation Development has none | `git show --stat 57ac70ee8`; `grep level_number definitions/sections/*.ts` → only `innovation-use.ts`, `ipsr-step-3.ts` |
| C-4 | No catalog rule reads `innovation_dev.readiness_level` (only the field itself), so PRMS's own rules are unaffected; the comparison happens in the QA app | `grep -rn "innovation_dev.readiness_level" src/api/qa-catalog --include=*.ts` → only the definition line |
| C-5 | The QA app reads the value it receives as the level: `levelOf(field.value)` turns the id into the "reported level", asks a reason when reported − AI ≥ 2, and its server rejects that reason with `reported_level_mismatch` when the stored reported value differs | `D:\PRMS\onecgiar_qa` (branch `feat/results-assessed-by`, read 2026-12-06): `client/src/app/pages/workspace/review/ai/review-ai-hook.ts:128`, `client/.../ai/ai-reason.ts:20,33-37`, `server/src/assessment/ai-suggestions-rules.ts:326-333`. What the external AI worker stores as `reportedValue` is `UNVERIFIED — confirm at source before relying on it` (worker not in either repo; owner: QA app team). The same reading applies to `innovation_use.use_level.innovation_use_level` (id = level + 1), which already has a level-number field since P2-3939. The QA-side change (read `*_level_number`) is a follow-up in that repo, not part of this spec |
| C-6 | "Finish" posts `not_qaed` when a flag stays unresolved; PRMS only executes the decision | `qa-catalog/dto/qa-release.dto.ts:23-44`, `qa-intake.service.ts:131-222`. PROD: 4622 (2026) is `status_id 3`, `in_qa 0` → sent back; 31602 still `in_qa 1`; 31823 already `status_id 2` |

## 4. Proposed Outcome

`GET /api/qa/catalog` lists a new read-only field `innovation_dev.readiness_level_number`, and `GET /api/qa/results` returns, for each Innovation Development result, the 0–9 readiness level next to the existing id. The QA app compares the AI level against that number. Catalog revision 2026.39 → 2026.40.

## 5. Scope

- One new catalog entry in `innovation-development.ts` (lookup `prms.clarisa_innovation_readiness_level`, `value_column: 'level'`, already registered at `values/lookup-sources.ts:45`).
- Catalog revision bump (`definitions/versions.ts`) and a change-log row in `onecgiar-pr-server/docs/qa-catalog.en.md`.
- Snapshot regenerated; regression test (red first): stored id 18 → `readiness_level_number` 7.

## 6. Non-Goals

- Changing the QA app's comparison or its comment/Finish logic (external system; we only notify its owner).
- Renaming or removing `innovation_dev.readiness_level` (contract is additive-only).
- Re-opening result 4622 or touching QA data (needs a separate decision by the QA team).
- `/api/bilateral/*`: untouched.

## 7. Affected Users, Systems, And Specs

| Who / what | Effect |
|---|---|
| External QA app | Receives one extra field; must switch its readiness comparison to it |
| QA reviewers (ITSM-1833 reporter) | Stop seeing false readiness flags once the QA app adopts the field |
| `quality-assurance/qa-field-catalog` spec family | One more LVL-R-1 entry |

## 8. Visual Reference

- Source: None
- Notes: backend-only, no UI.

## 9. Bug Diagnosis

### Observed Symptom
The readiness approval step flags results whose AI level equals the self-reported level. The reviewer cannot save the justification, and Finish sends the result back to the Program (results 31823, 4622, 31602).

### Reproduction Steps
1. Innovation Development result with readiness level 6 (stored id 17), sent to QA (`in_qa = 1`).
2. The QA app reads `GET /api/qa/results` → `innovation_dev.readiness_level` = 17.
3. AI assesses level 6 → the QA app sees 6 ≠ 17 → flag. Expected: no flag.

### Root Cause (confirmed on the PRMS side)
The catalog exposes only the row id (C-1, C-2) and, unlike Innovation Use and IPSR Step 3, no level number (C-3). The QA-app comparison itself is C-5 (`UNVERIFIED`, external).

### Blast Radius

| Check | Recorded as | Result |
|---|---|---|
| **Already fixed?** | `git log --all -i --grep="ITSM-1833"` → none; `git log --all -S "readiness_level_number" -- onecgiar-pr-server/src/api/qa-catalog` → only `57ac70ee8` (P2-3939, IPSR/IU) | Not fixed |
| **Live path?** | QA app → `GET /api/qa/results` → `qa-results.service` → `value-reader` read plan → column `innovation_readiness_level_id` (`innovation-development.ts:354-358`) | On the live path |
| **Siblings on the same state** | `readiness_levels` / `use_levels` controls: `innovation-use.ts:597` (has number), `ipsr-step-3.ts:338,351,366,413` (have numbers), `innovation-development.ts:346` (**missing**). Evidence "readiness 0" exemption (`evidence.ts:66-68, 234`) is an inventory note, not a catalog rule | Only Innovation Development is missing |
| **Downstream consumers** | External QA app; tests `qa-catalog.innovation-development.spec.ts`, `qa-catalog.level-numbers*.spec.ts`, `qa-catalog.snapshot.spec.ts`, `qa-catalog.shape.spec.ts`; contract `docs/qa-catalog.en.md` | Feeds scope |

### Fix Strategy
Add the lookup entry (logic + contract change) → `/akili-specify` Lite in Bug Mode with a red-first regression test. Not `/akili-quick`.

## 10. Approach Options

| Option | What | Trade-off |
|---|---|---|
| **A (recommended)** | New read-only `innovation_dev.readiness_level_number` lookup (P2-3939 DD-1 pattern) | Additive, ~20 definition lines; QA app must adopt the field |
| B | Change `innovation_dev.readiness_level` to return the level | Breaks the additive-only contract and the `readiness_levels` control list (id ↔ label) |
| C | Ask the QA app to map id → level itself | Environment-dependent ids (P2-3939 P-5); duplicates PRMS knowledge outside PRMS |

## 11. Recommended Approach

Option A: the smallest safe path, identical to what the QA app already consumes for Innovation Use and IPSR Step 3.

## 12. Risks, Dependencies, And Open Questions

| ID | Item |
|---|---|
| R-1 | Revision 40 may be taken by another branch before merge; re-check `versions.ts` at merge (P2-3939 DD-7) |
| R-2 | The fix only removes the flag once the QA app compares on the new field → notify its owner with the catalog version |
| OQ-1 | Who owns the QA app (for the notification)? |
| OQ-2 | Result 4622 was already sent back: does the QA team want it re-queued after the fix? (not in this spec) |

## 13. Success Criteria

- For a result stored with id 18, `GET /api/qa/results` returns `innovation_dev.readiness_level_number = 7`; NULL id → NULL.
- `GET /api/qa/catalog` lists the new key; no existing key changed (definition diff).
- Catalog `2026.40`; contract change-log row; qa-catalog tests green.

## 14. Next Step

```text
/akili-specify bugfix/itsm-1833-qa-readiness-level-number
```

Bug Mode, Lite depth: mandatory red-first regression test.
