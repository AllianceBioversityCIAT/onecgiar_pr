# Requirements: the QA results feed list says whether each result is an update

| Field | Value |
|---|---|
| Spec Path | `changes/qa-results-is-replicated` |
| Type | Change · Depth **Lite** · Approval Mode `gated` |
| Deliverable | software |
| AI Agent | no |
| Module | server `api/qa-catalog/` (QA results feed, `GET /api/qa/results`) |
| Parent spec | `quality-assurance/qa-results-feed` (`QRF-R-5` list item, `QRF-R-10` contract doc) |
| Origin | `proposal.md`, approved by Santi on 2026-12-14. Consumer: `onecgiar_qa` `changes/result-origin-new-updated` |
| Code | `QRI` |

## 1. Problem

The QA platform has to show each result as **new** or **update**. Reporting stores this in `result.is_replicated` (`result.entity.ts:472-478`), and a result copied from an earlier phase gets `true` (`result.repository.ts:144`). The QA list item does not carry the value (`qa-results.repository.ts:58-65`, `:118-145`).

## 2. Requirements

- **`QRI-R-1`** Every item of `GET /api/qa/results` MUST carry `is_replicated` as a boolean. It is `true` when the stored `result.is_replicated` is `1`, and `false` when it is `0` or `NULL`. It is never `null` and never absent.
- **`QRI-R-2`** Adding the field MUST NOT change anything else in the response: the other five item fields, the order (`submitted_at`, then `result_id`), paging, `total`, `breakdown`, filters, the error answers, and `catalog_version` all stay as they are. `POST /api/qa/results/details` is unchanged.
- **`QRI-R-3`** `docs/qa-catalog.en.md` MUST document the field in the `items[]` table and in the example, and MUST add a **v1.42** change-log entry that says "additive only, `catalog_version` unchanged".

### Scenario: replicated, new and unset results

- GIVEN three eligible results whose stored `is_replicated` is `1`, `0` and `NULL`
- WHEN QA reads `GET /api/qa/results`
- THEN their items carry `is_replicated` `true`, `false` and `false`
- AND IT MUST be a JSON boolean, never `1`, `0`, `"1"` or `null`
- BUT the items must NOT change order, and the other fields must NOT change their values

## 3. Defect classes and their gates

| Defect class | Gate |
|---|---|
| Wrong mapping (`NULL` → `null`, a string `"1"`, or `1`/`0` sent as numbers) | Repository unit test with the three stored values (plus a defensive string `"0"`), asserting with `toBe(true)` / `toBe(false)` (strict) |
| The column is not selected, so every item reads `false` | The same test, with a row stub that has `is_replicated: 1` and an assertion that the SQL selects `r.is_replicated` |
| Order, paging, `total` or `breakdown` change | The existing QRF suites pass with no assertion edited. Only exact-shape pins of the item may gain the new key (consumer sweep) |
| Type contract drift (`EligibleResultRow` and the DTO disagree) | `npm run build` in `onecgiar-pr-server` for production code, plus `npx jest src/api/qa-catalog` (ts-jest type-checks the specs; the build excludes them) |
| Contract doc not updated | A `grep` for `items[].is_replicated` and `v1.42` in `docs/qa-catalog.en.md`, checked by hand at review |
| The value is wrong in real data (replication not flagged for some type) | No automated gate. Santi spot-checks one replicated and one new result per type in TEST before the merge (accepted manual check) |
