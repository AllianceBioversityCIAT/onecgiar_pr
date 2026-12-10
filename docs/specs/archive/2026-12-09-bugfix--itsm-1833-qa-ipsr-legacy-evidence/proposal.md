# Proposal — QA export: IPSR step 3 legacy evidence fallback

## Document Control

| Field | Value |
|---|---|
| Spec Path | `bugfix/itsm-1833-qa-ipsr-legacy-evidence` |
| Slug | `itsm-1833-qa-ipsr-legacy-evidence` — derived from free-text argument |
| Type | Bug |
| Deliverable | software |
| Ticket | ITSM-1833 (December batch, IPSR step 3 evidence) |
| Requirement source | The brief (owner, 2026-12-09) + CSV `IPSR-2026-Step3-evidence-December-batch.csv` (Mariagiulia, ITSM-1833) |
| Visual source | None. Backend only, no UI |
| Approval Mode | gated |
| Stack (detected) | NestJS 11 + TypeORM (`onecgiar-pr-server/package.json`) → `nestjs`, `nestjs-testing`, `tdd` (Skill Map's `nestjs-expert` is not installed) · Angular 21 (`onecgiar-pr-client/package.json`) → not touched |
| Owning specs | `quality-assurance/qa-field-catalog` (`ipsr-step-3.ts`), `quality-assurance/qa-results-feed` (`qa-results.service.ts`) |
| Depends on | none · Parallel-safe: yes |
| Date | 2026-12-09 |

## 1. Intent

The QA export must show the same IPSR step 3 evidence the Reporting form shows. When an element has no evidence rows in the new table but does have a link in the old columns, export that link as a single item.

## 2. Problem / Current Behavior

- QA received `ipsr_step_3.core.use_evidences: []` and empty `readiness_evidences` / `use_evidences` on every complementary element for 28866 and 28859. The levels did arrive. Source: QA's stored copy, confirmed by the owner on 2026-12-09.
- In PROD, all elements of 28859, 28866, 28886 and 28904 have 0 active rows in `result_ip_step_three_evidence`. Their links are only in `readinees_evidence_link` / `use_evidence_link`. Source: owner's PROD query, 2026-12-09.
- The four evidence-list bindings only follow element → `result_ip_step_three_evidence` → `evidence` (type 7). Nothing falls back to the old columns. See `qa-catalog/definitions/sections/ipsr-step-3.ts:389-404` (core readiness), `:436-451` (core use), `:756-768` (complementary readiness) and `:792-804` (complementary use). The path steps are `evidenceSteps(level)`.
- The old columns are in PENDING_CATALOG, so they are never exported (`definitions/pending-catalog.ts:189-192`). The catalog header already describes this gap (`ipsr-step-3.ts:39-44`).
- The form does fall back. `_attachStepThreeEvidences` adds one `legacy: true` item when the list is empty and the trimmed legacy link is set. Tags are false and the source is a link (`is_sharepoint: false`). See `api/ipsr/innovation-pathway/innovation-pathway-step-three.service.ts:1053-1094`.
- Result: QA advisers flagged "missing evidence" on evidence that exists.

## 3. Proposed Outcome

For every innovation-package element, the core (role 1) and each complementary element (role 2), and for each level (readiness and use) separately:

| New-table rows (active) | Legacy column | Exported list |
|---|---|---|
| ≥ 1 | any | **Unchanged** (same as today; the legacy link is never added) |
| 0 | non-blank | **1 item**: `evidence_source: 0`, `link` = legacy link (trimmed), `description` = details column (or `null`), `is_public_file` / `file_name` / `file_url` = `null`, all 6 tags = `false` |
| 0 | null/blank | `[]` (same as today) |

- The payload shape does not change: same keys and same item subfields. QA keeps consuming it as it does today.
- `catalog_version` is **not bumped**. No field definition changes, so the content hash does not move. This is to be confirmed by the snapshot test (§12).

## 4. Scope

- One post-read step in `QaResultsService.readValues()` (`qa-results.service.ts:220-239`), after `resolveLookups`. It only runs when one of the four evidence fields is in `toRead`.
- One small reader for the four legacy columns of the batch's elements (one statement per batch, independent of the number of results).
- Unit tests for cases (a) to (e) from the brief, plus a fixture test built from the real 28866 rows (rbip 2450, 2509-2517). *(Corrected 2026-12-09 by the PROD query: core rbip 2448, 9 complementary elements 2509–2517; the core link is a personal SharePoint share link.)*
- Update the comments in `ipsr-step-3.ts:39-44` and `pending-catalog.ts:28` to say the columns are now used as a fallback for the value, though still not catalogued as fields.
- A validation report checked against the CSV for 7949, 28849, 28859, 28866, 28871, 28886, 28889 and 28904 (TEST DB or fixture).

## 5. Non-Goals

- No backfill and no data change in any environment.
- No re-pull of the 4 packages already loaded in QA. QA does not reload them. The fix applies from the February batch onward.
- No change to the form, `/api/bilateral/*`, the IPSR validation function, or the green checks.
- The legacy columns do not get catalogued as their own fields.
- No change to the `required_when` gates or the residual NULL-level gap (P2-3939 DD-6).

## 6. Affected Users, Systems, And Specs

| Who / what | Effect |
|---|---|
| QA platform (consumer of `POST /api/qa/results/details`) | Gets the legacy evidence; no change needed on its side |
| QA advisers | Stop seeing false "missing evidence" on future batches |
| `GET /api/qa/catalog` | Unchanged |
| Specs `quality-assurance/qa-field-catalog`, `quality-assurance/qa-results-feed` | Get a note on the new step (sync at archive time) |

## 7. Visual Reference

- Source: None
- Location: —
- Notes: backend export only.

## 8. Bug Diagnosis

### Observed Symptom

`POST /api/qa/results/details` returns empty step 3 evidence lists for packages whose evidence exists and shows in the Reporting form.

### Reproduction Steps

1. On TEST (or a PROD copy), call `POST /api/qa/results/details` with `{ phase_year: 2026, result_ids: [<id of 28866>] }`.
2. Expected: core readiness/use = the core's SharePoint link; complementary #2..#9 = cimmyt.org/blogs links. *(Corrected 2026-12-09 by the PROD query: core rbip 2448, 9 complementary elements 2509–2517; the core link is a personal SharePoint share link.)*
3. Actual: every `*_evidences` is `[]`. The levels are filled.

### Root Cause (confirmed)

The four evidence bindings (§2) only read `result_ip_step_three_evidence`. Packages saved before P2-3824 (migration `1790347604000`, no backfill), or carried over from an earlier phase (`evidences.repository.ts:23-29`), keep their only evidence in the legacy columns. Those columns are PENDING_CATALOG and are never read by the feed. The form's fallback (§2) has no equivalent in the export.

### Blast Radius

| Check | Recorded as | Result |
|---|---|---|
| **Already fixed?** | `git log --all --oneline -S "readinees_evidence_link" -- onecgiar-pr-server/src/api/qa-catalog` → only `277df403a` (QAC-T-11) and `374c63558` (QAC-T-30, which catalogued the lists). `git log --all -i --grep=legacy --grep=ITSM-1833` → only the readiness-level-number spec (`4cc80ae39`, archived) | **Not fixed** on any branch |
| **Live path?** | `QaResultsController` → `QaResultsService.details()` → `readValues()` → `resolveElementPaths()` (`values/path.resolver.ts:404`) for the complementary subfields, `resolvePathFields()` for the core lists → `project()` | **On the path.** Every IPSR step 3 export goes through it |
| **Siblings on the same state** | Other readers of the legacy columns: `bilateral/bilateral.service.ts`, `ipsr/ipsr.repository.ts`, `results-innovation-packages-validation-module.repository.ts` (VS3 reads the legacy columns, so the function passes). Other readers of the new table: `evidences.repository.ts` / `evidences.service.ts`, which feed the form and already fall back | None share the bug. The QA export is the only reader of the new table that does not fall back. The siblings are recorded, not in scope |
| **Downstream consumers** | QA platform (details feed); the tests `qa-catalog.ipsr-step-3.spec.ts`, `qa-results.details.spec.ts`, `qa-results.golden-bindings.spec.ts`, `qa-catalog.snapshot.spec.ts`; the statement-count assertions of the QRF NFR *Query shape* | Values change only for elements with no new-table rows. Any test counting statements for an IPSR batch gets +1 |

Data integrity: read only. Security: no new inputs; the reader uses the batch's own `result_ids` in a parameterized statement.

### Fix Strategy

`/akili-specify` (Lite) in **Bug Mode**, with regression tests that fail before the fix and pass after it. It is not cosmetic: it adds a read and a merge rule.

## 9. Approach Options

| # | Option | Pros | Cons |
|---|---|---|---|
| **A** | **Post-read step in `readValues()`** (the owner's suggestion). Read the four legacy columns of the batch's active role 1/2 elements in one statement, then fill only the empty lists | Smallest change, keeps the catalog untouched (no version bump), one statement per batch, applies the form's rule (empty list + non-blank legacy link) | IPSR-specific code in a generic service. Contained by keeping it in its own module (`values/ipsr-legacy-evidence.ts`) called by one line |
| B | New declarative storage kind (`path` with a `fallback` binding) in `values/` + `types.ts` | Reusable; the binding says what it reads | Changes `CatalogField` types, the shape validator, the snapshot and probably `catalog_version`. A lot of surface for one case with no second user |
| C | Backfill `result_ip_step_three_evidence` from the legacy columns | Fixes the data itself | Forbidden by the brief (no data changes), touches PROD, and changes the form's behaviour |

## 10. Recommended Approach

**Option A.** It is the smallest safe path and keeps the public contract and the catalog hash unchanged.

**Matching each exported item to its element row**, which is the open point in the brief:

- **Complementary**: the reader already keeps, for each element object, the `result_by_innovation_package` row it came from (`ELEMENT_ROWS`, a WeakMap at `values/read-plan.ts:84`, filled in `values/relation.resolver.ts:35`). `resolveElementPaths` uses the same map to start the subfield paths (`path.resolver.ts:431`). Before projection, each object in `ipsr_step_3.complementary_components` therefore maps to its row primary key (`result_by_innovation_package_id`). The match is exact, needs no extra id in the payload, and is gone after `project()`, which only copies the subfields (`values/projection.ts:13-23`).
- **Core**: the core lists are top-level path fields with no element object. The match is by the result id plus `ipsr_role_id = 1` and `is_active = 1`, which is the same filter as `CORE_ELEMENT_STEP`. If there is more than one active core row, use the lowest-PK one, as the form loads a single core row (design LEV-DD-6, OQ-2 → premise P-10).
- **One statement**: `SELECT result_by_innovation_package_id, result_innovation_package_id, ipsr_role_id, <4 legacy columns> FROM result_by_innovation_package WHERE result_innovation_package_id IN (:ids) AND is_active = 1 AND ipsr_role_id IN (1,2)`. It goes through the counted `run` (the generic 500 boundary applies) and is skipped when no evidence field was read.
- **Rule**: an item is added only when the list is an empty array and the trimmed link is non-blank. Lists with items are never touched.

## 11. Risks, Dependencies, And Open Questions

| ID | Item | Handling |
|---|---|---|
| R-1 | Statement-count tests (QRF NFR) change for IPSR batches | Update their expected counts. The count stays constant per batch, so the NFR still holds |
| R-2 | A legacy link that is really a SharePoint file URL is shown as a `Link` source | Same as the form (`is_sharepoint: false`). Accepted |
| R-3 | Element deactivated but its row still read | The reader filters `is_active = 1`, the same as the relation filter (`ipsr-step-3.ts:707`) |
| R-4 | Branch base | AGENTS.md: spec branches merge into `staging`. Plan to branch `bugfix/itsm-1833-qa-ipsr-legacy-evidence` from `staging`. The current branch has uncommitted `innovation-use-2026…` files that will be left untouched (OQ-1) |
| OQ-1 | Base branch: `staging` (recommended) or `qa-development-2026-ss`? | Owner, before `/akili-execute` |
| OQ-2 | More than one active core row for a package: does it happen in PROD? | Moved to design P-10: read-only TEST/PROD query at the LEV-T-3 HITL pause; meanwhile the lowest-PK active core row, as the form (LEV-DD-6) |
| OQ-3 | `description` when the details column is blank: `null` or `""`? | Recommend `null`, as the form does with `?? null` |

There is no kaizen log (`docs/specs/kaizen-log.md` is absent). Two related kaizen entries were read for context only: `bugfix--itsm-1833-qa-readiness-level-number` and `bugfix--p2-3939-qa-catalog-level-numbers`.

## 12. Success Criteria

- Unit tests: (a) legacy column only → 1 item with link and description; (b) new rows present → output identical to today; (c) neither → `[]`; (d) core and complementary; (e) readiness and use independent (one filled, the other not).
- Fixture or TEST check of 28866: core readiness and use = the core's SharePoint link; complementary #2..#9 = the cimmyt.org/blogs links from `readinees_evidence_link` / `use_evidence_link` of rbip 2450 and 2509-2517. *(Corrected 2026-12-09 by the PROD query: core rbip 2448, 9 complementary elements 2509–2517; the core link is a personal SharePoint share link.)*
- CSV cross-check for the 8 packages, written up in `validation-report.md`.
- Snapshot test green with **no** `catalog_version` change; the rest of the qa-catalog suite green; `npm run migration:check:ci` reports no pending migrations; lint clean.

## 13. Next Step

```text
/akili-specify bugfix/itsm-1833-qa-ipsr-legacy-evidence   (Bug Mode, Lite)
```
