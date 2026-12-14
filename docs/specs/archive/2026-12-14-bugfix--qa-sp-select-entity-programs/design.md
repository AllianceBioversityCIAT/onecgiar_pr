# Design — QA "Select Entity" interactive + program-role options

## Document Control

| Field | Value |
|---|---|
| Spec | `bugfix/qa-sp-select-entity-programs` · Lite · Bug Mode · gated |
| Requirements | `./requirements.md` (QSE-FR-1, QSE-FR-2, QSE-NFR-1/2) |
| Verified at | `ef9ea8c3d` |
| Stack skills | `angular-developer` (Skill Map). No backend route (client only) |
| Design route | `impeccable-bridge` not needed: no new UI. The control is the existing `app-pr-select` admins already see. Page mode unchanged |
| Review | judgment-day round 1 (`./judgment.md`): C-1, C-2, W-1..W-3 and I-1..I-4 applied. Legacy-mode decision by Santiago Sanchez, 2026-12-14: "Only in new mode" |

## Executive Summary

Two client-only changes on `pages/quality-assurance`:

1. The select opts out of the global read-only lock with its documented `editable` input, in **both** embed modes.
2. In `qaSpEmbed = 'new'` mode only, non-admin options are limited to program roles 3–6, the exact set `sp-link` accepts. Legacy mode keeps today's list, because its token route has no role check.

There is no server, contract, data or shared-state change.

## Architecture Overview

`ngOnInit` subscribes to an Observable that calls `observer.next()` **immediately** (`quality-assurance.component.ts:81-88`), so `GET_AllInitiatives()` runs once after `getCurrentPhases`. At that point the roles and lists may still be the copies cached in localStorage. The same Observable fires again each time `updateUserData` finishes (`api.service.ts:108`), but a roles refresh through `rolesSE.updateRolesList` (`roles.service.ts:121-122`) does not fire it (P-5, P-10). The options are therefore recomputed on **both** signals: every observer fire, and every change of `rolesSE.rolesVersion`. After that, the flow is unchanged: auto-select → `loadIframe()` → `sp-link` (new) or `GET_ClarisaQaToken` (legacy) → iframe.

## Extended Directory Structure

| File | Change |
|---|---|
| `onecgiar-pr-client/src/app/pages/quality-assurance/quality-assurance.component.html` | `app-pr-select`: add `[editable]="true"`; `[options]` binds `entityOptions()` |
| `onecgiar-pr-client/src/app/pages/quality-assurance/quality-assurance.component.ts` | Exported constant of the program role ids (3–6); signal `entityOptions`; one private method that rebuilds it, called from `GET_AllInitiatives` and from an effect on `rolesSE.rolesVersion`; `allInitiatives` **kept** (admin catalog, read by `component.spec.ts:100`) |
| `.../quality-assurance.component.spec.ts` | Regression test (real `app-pr-select`), options tests, and an FR-1.S2 test. Existing assertions stay valid: `allInitiatives` is kept, and the non-admin fixtures must gain `rolesSE.roles.initiative` rows with program roles so their current expectations (SP01/SP02 listed) still hold in `new` mode |
| `.../quality-assurance.zoneless.spec.ts` | The stub gains an `editable` input, and the mock gains `roles` / `rolesVersion` (consumer, P-8) |

## Data Model · API Design · Backend

None. No change to the API, DTO, migration or `/api/bilateral/*`.

## Frontend / UX Component Architecture

**Editability (QSE-FR-1):** `[editable]="true"` makes `app-pr-select` skip both `readOnly()` and `rolesSE.readOnly` (P-2). This is the documented pattern for selects outside result editing (`onecgiar-pr-client/CLAUDE.md` §5; sibling `share-request-modal`). It applies in both embed modes.

**Options (QSE-FR-2):** `entityOptions` is a `signal<any[]>`, so a delayed write renders under zoneless change detection (P2-3322; zoneless spec).

- **Admin:** the `GET_AllInitiatives(activePortfolio)` response, as today (`allInitiatives` is kept).
- **Non-admin, `new` mode:** `myInitiativesListReportingByPortfolio`, keeping only entries whose `initiative_id` matches at least one `rolesSE.roles.initiative` row with `role_id` in {3, 4, 5, 6}. Ids are compared by numeric value (P-3, P-4, P-7).
- **Non-admin, `legacy` mode:** `myInitiativesListReportingByPortfolio` unfiltered, as today (DD-5).
- **Every case:** deduplicated by `initiative_id`, keeping the first entry (W-3, P-11).

**Selection on recompute:**

- If the current `official_code` is still among the options, nothing changes and no new code is requested. A recompute is not a user action, so it neither reloads nor resets the automatic-reload allowance.
- If it is gone, or nothing is selected yet, the first option is selected through the existing `selectOptionEvent`. That resets the automatic-reload allowance, which is intended and matches today's first-load behavior.
- If the options are empty, `official_code` is set to null and the selection is cleared through `loadIframe()`. That cancels any in-flight code request, hides the iframe, clears the error and Reload state, and returns before requesting a code (`quality-assurance.component.ts:127-136`), so the existing "Select an Initiative…" placeholder shows (`quality-assurance.component.html:26`).

**States:** loading, error, Reload and the empty placeholder are unchanged. No copy is added. No logging is added (QSE-NFR-2): the code, the key and the response body are never logged.

## Shared Contracts

None. The role-id constant is local to the page. The client has no mirror of the server's `RoleEnum` program roles; P-7 cites the server values.

## Design Decisions

| ID | Decision | Covers | Rejected |
|---|---|---|---|
| DD-1 | Use `app-pr-select [editable]="true"` in both modes | QSE-FR-1 | Setting `rolesSE.readOnly = false` on this page: a global signal that leaks into other views (QSE-NFR-1) |
| DD-2 | In `new` mode, filter on the page from `rolesSE.roles.initiative`, keyed by numeric `initiative_id` | QSE-FR-2 | Filtering the shared server query: changes Result Creator, the results list and AoW (proposal, Option C) |
| DD-3 | **Fail closed:** in `new` mode, when the roles carry no `initiative` rows, a non-admin gets no options. The `rolesVersion` recompute fills them as soon as the roles arrive | QSE-FR-2.S3 | Falling back to the unfiltered list: it contradicts "SHALL list only" (judgment W-2). Its only reachable case is a first login whose roles request fails, because cached roles survive a failed fetch (`roles.service.ts:94`) |
| DD-4 | `entityOptions` is a signal, rebuilt by one method on every observer fire and on every `rolesSE.rolesVersion` change. The effect is created in an injection context (a field initializer or the constructor, since the component uses constructor DI and `ngOnInit` is not one). It reads only `rolesVersion` and runs the rebuild under `untracked(...)`, so the `isAdmin` reads and the signal writes inside the rebuild do not become triggers | QSE-FR-1, QSE-FR-2 | A template-bound getter: it recomputes on every change-detection pass. Rebuilding only on the observer: it misses role refreshes (judgment W-1) |
| DD-5 | The role filter applies **only in `qaSpEmbed = 'new'`**. Legacy keeps today's (unfiltered) list, deduplicated (DD-6) | QSE-FR-2.S5 | Filtering in both modes would remove legacy QA from Guests in PROD; the legacy token route has no role check (P-12; decision by Santiago Sanchez, 2026-12-14) |
| DD-6 | Deduplicate options by `initiative_id` | QSE-FR-2.S6 | Leaving duplicates: one program would appear twice when the user has two rows for it (P-11) |

**Reversion challenge (Step 2.3): n/a.** Nothing delivered on purpose is removed. The read-only rendering was an accidental side effect of `fd716f1c2`, whose commit message says "preserving … behavior". DD-5 keeps the legacy behavior.

## Budget (tripwire)

| Expected tasks | Expected LOC | Expected review rounds |
|---|---|---|
| 1 | ~210 (≈40 prod, ≈170 tests) | 1–2 |

The depth still matches Lite (one task).

## Premise Ledger

Count: 11 verified · 1 UNVERIFIED (Impact: 0 High · 1 Low)
Blast-radius triggers: `live-path` fires (opening QA and picking a program, with the embed mode as the branch point) and `consumer` fires (the template's select bindings, the component's public members, the specs' mocks). `shared-state` does not fire: the design only **reads** `rolesSE.roles`, `rolesSE.rolesVersion` and `myInitiativesListReportingByPortfolio`, and writes none of them (QSE-NFR-1). The `data-env` rows below are admitted by the dependence test (they are not trigger classes).

| # | Claim | Class | Citation (as run) | Verified at | If false | Settled by |
|---|---|---|---|---|---|---|
| P-1 | Opening QA as a non-admin leaves `rolesSE.readOnly = true`, so the select renders its read-only branch | live-path | Route → `quality-assurance.component.ts:77` `validateReadOnly()` (no result) → `roles.service.ts:135` `validateApplication` → `:88` `readOnly = role_id != 1` (true for a non-admin) → `:140` `if (!result) return null` → `quality-assurance.component.html:2-12` (no `editable`) → `pr-select.component.html:20` `ngSwitch` true → `:23-30` text div. Orchestrator probe at `ef9ea8c3d`: real `CustomFieldsModule`, `RolesService.readOnly = true` → `querySelector('app-pr-select .custom_select')` = `null` (1 failed) | ef9ea8c3d | DD-1 does not fix the symptom (High) | — |
| P-2 | `editable = true` overrides both read-only sources | existence | `pr-select.component.ts:38` `editable = input(false)`; `pr-select.component.html:17,20` `editable() ? false : …`. Same probe with `[editable]="true"` added to the QA template → 1 passed (the template was reverted afterwards; `git status` clean) | ef9ea8c3d | DD-1 changes (High) | — |
| P-3 | Each `rolesSE.roles.initiative[]` row carries numeric `role_id` and `initiative_id` | data-env | `RoleByUser.repository.ts:111,115` (`r.id as role_id`, `rbu.initiative_id`); `role-by-user.service.ts:110-112` (`initiative` = rows with `role_level_name == 'Initiative'`); `:170-175` (`cleanRoleData` keeps `initiative_id`); client `api.service.ts:101` → `applyRolesResponse` | ef9ea8c3d | The DD-2 key changes (High) | — |
| P-4 | `myInitiativesListReportingByPortfolio` entries carry `initiative_id` and `official_code` | data-env | `user.service.ts:1297-1298`; the client sorts on `initiative_id` at `api.service.ts:104` | ef9ea8c3d | The DD-2 join changes (High) | — |
| P-5 | The observer fires immediately at subscribe, and again after each `updateUserData` | other | `quality-assurance.component.ts:81-88` (`observer.next()` inside the Observable factory); `api.service.ts:101` `applyRolesResponse` → `:103-107` lists → `:108` `$qaFirstInitObserver?.next()` | ef9ea8c3d | DD-4 misses a source (Low) | — |
| P-6 | No fix exists on any branch | existence | `git log --all --oneline -i --grep=P2-3911 --grep=sp-link --grep=sp-access --grep="science program view"` + `git log --all -- onecgiar-pr-client/src/app/pages/quality-assurance` → the last template change is `a957d9738` (toolbar), with no editable or options fix; `git diff HEAD origin/staging -- …/quality-assurance` is empty | ef9ea8c3d | The spec is unnecessary (High) | — |
| P-7 | Program roles are ids 3–6, and `sp-link` accepts exactly those | other | `role-type.enum.ts:11-14` (LEAD 3, CO_LEAD 4, COORDINATOR 5, MEMBER 6); `qa-sp-access.constants.ts:4-9` `QA_SP_PROGRAM_ROLES`; `RoleByUser.repository.ts:380` `rbu.role IN (?)`, with `role_id` = `r.id` = `rbu.role` (`:111`, `:121`) | ef9ea8c3d | The DD-2 role set changes (High) | — |
| P-8 | The only readers of what changes are the two specs in the folder | consumer | `grep -rn "quality-assurance\|QualityAssuranceComponent\|app-quality-assurance" onecgiar-pr-client/src onecgiar-pr-client/cypress --include=*.ts -l \| grep -v pages/quality-assurance/` → 9 files, all route or nav references (`routing-data.ts`, `reporting-nav-sidebar`, `footer`, `ai-assistant` tools and route reuse, `api.service(.spec)`); none reads the select, `allInitiatives` or `entityOptions`. In the folder: `quality-assurance.component.spec.ts` (`:100` asserts `allInitiatives`; its mock `rolesSE` has no `roles`) and `quality-assurance.zoneless.spec.ts` (stub `app-pr-select` without an `editable` input, `:26-37`). No `*.cy.ts` hit | ef9ea8c3d | A missed consumer breaks (Low) | — |
| P-9 | Justin's four `role_by_user` rows are active with program roles in the environment he uses | data-env | `UNVERIFIED — confirm at source before relying on it` | — | A program still missing after deploy is a data issue, not this fix (Low) | HITL check after T1 (Santiago, TEST), `user-stated` |
| P-10 | `rolesSE.rolesVersion` is a public signal, bumped whenever the roles are applied, including from the localStorage cache | existence | `roles.service.ts:32` `rolesVersionState = signal(0)`; `:70-71` public getter; `:96` bumped in `applyRolesResponse`; `:163` bumped in `updateRolesListFromLocalStorage` | ef9ea8c3d | DD-4 needs another trigger (Low) | — |
| P-11 | The list holds one entry per `role_by_user` row, concatenated across active versions, so it can repeat a program | data-env | `user.service.ts:1280-1312` (`find` on `role_by_user`, `map` per row, `groups[key].concat`) | ef9ea8c3d | DD-6 is unnecessary (Low) | — |
| P-12 | In legacy mode the page gets a CLARISA token, and that route checks no program role | live-path | `quality-assurance.component.ts:16-21` (a missing key resolves to `'legacy'`), `:139-141` → `:162-171` `GET_ClarisaQaToken`; server `clarisa-connections.service.ts:95-124`; orchestrator grep `role\|Role\|admin` over `:95-125` → 0 hits | ef9ea8c3d | DD-5 changes: filtering in legacy would be safe (High) | — |
