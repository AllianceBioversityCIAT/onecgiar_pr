# Tasks — Innovation Development readiness level number (ITSM-1833)

## 1. Scope of this task list

- **Module / feature:** QA field catalog (`onecgiar-pr-server/src/api/qa-catalog/`) — Bug Mode, Lite
- **Linked spec:** `requirements.md` (IRN-R-1, IRN-R-2, IRN-NFR-1..3) + `design.md` (DD-1..5, P-1..10) + `judgment.md` (APPROVED, J-1..J-8 applied)
- **Owner / driver:** Santiago Sanchez (ticket assignee)
- **Status:** done (2026-12-06, PASS — see execution.md)

## 2. Pre-flight checklist

- [x] `requirements.md` approved (2026-12-06)
- [x] `design.md` approved — judgment-day APPROVED (2026-12-06)
- [x] No migration (IRN-NFR-1)
- [x] Work on `qa-development-2026-ss` (spec branch); keep the user's uncommitted IU26 files (`docs/specs/changes/innovation-use-2026-total-and-new-users/cleanup.sql`, `execution.md`, `prod-run-20261204/`) out of every commit

**Baseline (observed 2026-12-06 at `6f43ad863`, `npx jest src/api/qa-catalog --silent --reporters=summary --forceExit`, Node 20):** `Test Suites: 1 failed, 56 passed, 57 total · Tests: 1 failed, 1328 passed, 1329 total`. The one red is **environmental**: `qa-catalog.snapshot.spec.ts` "committed snapshot is current", because `git ls-files --eol` shows `i/lf w/crlf` for `__snapshots__/qa-catalog.snapshot.json` (Windows working copy), the same as the P2-3939 baseline. **That red may stay locally; any other red is a regression.** CI (LF) is the authority for the snapshot.

## 3. Task list

### [x] IRN-T-1 — Readiness level number (regression first), version and contract

- **Type:** server + tests + docs
- **Description:**
  1. Write `src/api/qa-catalog/qa-catalog.readiness-level-number.spec.ts` (DD-4) and observe it red **before** any definition change.
  2. Add `innovation_dev.readiness_level_number` right after `innovation_dev.readiness_level` in `definitions/sections/innovation-development.ts` (DD-1), `order: 11` (DD-2).
  3. Update `qa-catalog.innovation-development.spec.ts:39-61`: key list + sort by `order` then `key` + contiguity over form fields with the one level-number exemption (DD-3).
  4. Bump `definitions/versions.ts` revision 39 → 40 after checking `origin/staging`, `origin/master` and `origin/performance-refactor` for a higher revision (P-7; take the next free one); update the pins `qa-catalog.controller.spec.ts:134`, `qa-catalog.service.spec.ts:173`, `qa-catalog.shape.spec.ts:1029`.
  5. Regenerate the snapshot with `npm run qa-catalog:snapshot` and commit it with LF line endings.
  6. Add the v1.40 change-log row to `onecgiar-pr-server/docs/qa-catalog.en.md` (DD-5: ITSM-1833, the key, the reason, "no key renamed or removed", 2026.39 had no row).
  - Backend route: lead `nestjs-expert` · test-first (`tdd`) · stack `nestjs-expert` (Skill Map)
- **Implements:** IRN-R-1 (all four scenarios: the ITSM-1833 case incl. `AND` level field still 18 and `BUT` value / `control_list` / label unchanged; level 0; no level incl. `AND IT MUST NOT` error or drop; listed in the catalog), IRN-R-2 (scenario incl. `BUT` no rename/removal), IRN-NFR-1, IRN-NFR-2, IRN-NFR-3
- **Files (expected):** `definitions/sections/innovation-development.ts`, `definitions/versions.ts`, new `qa-catalog.readiness-level-number.spec.ts`, `qa-catalog.innovation-development.spec.ts`, `qa-catalog.controller.spec.ts`, `qa-catalog.service.spec.ts`, `qa-catalog.shape.spec.ts`, `__snapshots__/qa-catalog.snapshot.json`, `onecgiar-pr-server/docs/qa-catalog.en.md`
- **Depends on:** — · **Blocks:** —
- **Estimate:** S (~130 LOC excl. snapshot)
- **Review:** `full` — changes a payload contract consumed by an external app
- **Verification:**
  - **Falsifier:** fixture `clarisa_innovation_readiness_level` rows `{id:18, level:7}`, `{id:11, level:0}`, `{id:13, level:2}` and a result with NULL id; values from the real `buildReadPlans(CATALOG_FIELDS, entityTableKeys()).deferred` filtered on the new key + `resolveLookups` over `fixtureRunner`. Expected: 18→7, 11→0, 13→2, NULL→null with the result still in the map, level field still 18, `run.calls.length === 1` on `clarisa_innovation_readiness_level`. Mutations, each executed against the post-change code: (a) `value_column: 'id'` → 18 reads 18 → red; (b) remove the entry → number undefined → red; (c) key `from` → a non-readiness field → red. Mutation (a) is the one that separates id from level, and only works because the fixture has id ≠ level.
  - **Red run:** `predicted — greenfield artifact (observed in IRN-T-1)`. Command: `npx jest src/api/qa-catalog/qa-catalog.readiness-level-number.spec.ts`. Predicted red at the assertion "18 → 7": expected `7`, received `undefined`, because the filtered deferred list is empty at baseline. Must be observed and quoted verbatim in `execution.md` before step 2. A throw (missing-field helper, import error) is not the red.
  - **Disqualifier:** a red from setup or a throw is not evidence; neither is a green on a fixture where id = level (mutation (a) would not diverge). If the real read plan does not defer the new key after step 2 (P-4 false), stop → Pivot. The local snapshot red (§2) is not attributable to this task; if the regenerated snapshot still differs only by line endings, CI decides.
  - **Consumers:** `qa-catalog.innovation-development.spec.ts:39-61,55,108`; version pins `qa-catalog.controller.spec.ts:134`, `qa-catalog.service.spec.ts:173`, `qa-catalog.shape.spec.ts:1029`; `__snapshots__/qa-catalog.snapshot.json` + `qa-catalog.snapshot.spec.ts`; generic enumerators `qa-catalog.display-rules.spec.ts`, `qa-catalog.required-follows-form.spec.ts`, `qa-catalog.completeness.spec.ts`, `qa-catalog.description-provenance.spec.ts` (expected unaffected); `qa-catalog.level-numbers.read-plan.spec.ts` (filters its own keys, expected unaffected); external QA app (`D:\PRMS\onecgiar_qa`, via the change log; follow-up outside this spec)
- **Definition of done:**
  - [x] Red observed and quoted (assertion-level), then green after step 2
  - [x] Mutations (a), (b), (c) executed against the post-change code → red, then reverted
  - [x] Definition diff vs `6f43ad863` (`git diff 6f43ad863 -- src/api/qa-catalog/definitions/`) shows only the added entry and the revision bump (IRN-R-2)
  - [x] `npx jest src/api/qa-catalog --silent --reporters=summary --forceExit` = baseline (only the §2 snapshot red, or none)
  - [x] `npx tsc --noEmit -p tsconfig.json` clean (falsifier: `type: 'numbr'` on the new entry → tsc red while jest may stay green)
  - [x] `npx eslint "src/api/qa-catalog/**/*.ts" --quiet` clean
  - [x] Revision free-check (P-7) recorded in `execution.md`
  - [x] No file under `docs/specs/changes/innovation-use-2026-total-and-new-users/` staged
- **Skills:** `nestjs-expert`, `tdd`

## 4. Traceability

| Requirement clause | Owned by |
|---|---|
| IRN-R-1 · ITSM-1833 case (18 → 7) | IRN-T-1 falsifier + red run |
| IRN-R-1 · `AND` level field still 18 / `BUT` value, `control_list`, label unchanged | IRN-T-1 falsifier (level field assertion) + definition diff DoD |
| IRN-R-1 · level 0 → 0 | IRN-T-1 falsifier (11 → 0) |
| IRN-R-1 · no level → null, `AND IT MUST NOT` error or drop | IRN-T-1 falsifier (NULL row present, number null) |
| IRN-R-1 · listed in the catalog (section, result types, phase scope, `required: false`) | IRN-T-1 step 3 (section test) + shape test |
| IRN-R-2 · one revision higher, change-log row | IRN-T-1 steps 4 and 6 + version pins |
| IRN-R-2 · `BUT` no rename/removal | IRN-T-1 definition diff DoD |
| IRN-NFR-1 no migration | IRN-T-1 files list (no migration) |
| IRN-NFR-2 batched | IRN-T-1 `run.calls.length === 1` |
| IRN-NFR-3 bilateral unchanged | IRN-T-1 files list (no `api/bilateral/**`) |
