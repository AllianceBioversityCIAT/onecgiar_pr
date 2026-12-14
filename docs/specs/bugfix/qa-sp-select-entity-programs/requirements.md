# Requirements — QA "Select Entity" must be a working dropdown for every program user

## 1. Module / Feature

| Field | Value |
|---|---|
| Module | `quality-assurance` (client page `pages/quality-assurance`) |
| Ticket | P2-3911 (new QA Science Program view) |
| Type | Bug |
| Deliverable | software |
| AI Agent | no |
| Depth · Mode | Lite · Bug Mode |
| Approval Mode | gated |
| Requirement prefix | `QSE` |
| Proposal | `./proposal.md`, approved by Santiago Sanchez on 2026-12-14. Root cause confirmed in its §Bug Diagnosis |
| Status | draft |

## 2. Context

For every non-admin, the "Select Entity" control on the Quality Assurance page renders as **read-only text** of the first program, so users with several Science Programs cannot switch. The cause: `app-pr-select` is not given `[editable]="true"` (`quality-assurance.component.html:2-12`), and the page's `rolesSE.validateReadOnly()` without a result leaves `rolesSE.readOnly = true` for non-admins (`roles.service.ts:88`, `:135-142`). Introduced by `fd716f1c2` (2026-07-14). The red run was observed at `ef9ea8c3d`: rendering the real `app-pr-select` with `readOnly = true` gives no `.custom_select`, and adding `[editable]="true"` makes it render.

The list itself also accepts any role (Guest included) (`user.service.ts:1280-1290`), while the code route `GET api/qa/sp-link` accepts only Lead, Co-Lead, Coordinator and Member (`qa-sp-access.constants.ts`, `RoleByUser.repository.ts:364-383`).

Baseline: `docs/prd.md` AC-3 (the backend enforces roles; the UI only mirrors them). This change touches no API, data or contract.

## 3. In Scope / Out of Scope

**In scope:** the QA page selector is interactive for every logged-in user in both embed modes; in `new` mode its non-admin options are limited to programs with a program role (deduplicated); regression tests are added.
**Out of scope:** any server, QA-platform or shared-state change (`rolesSE.readOnly`, `validateReadOnly`, `myInitiativesListReportingByPortfolio`), renaming `?programCode=`, and re-implementing the code-per-load or reload behavior (already shipped, P2-3911).

## 4. Personas Affected

| Persona | Change |
|---|---|
| Program staff (non-admin) with ≥2 programs | Can pick any of their programs in QA |
| Program staff with 1 program | Same program, auto-selected as today. The read-only text becomes a dropdown with one option |
| Platform admin | No change (already had the dropdown with every program) |

## 6. Functional Requirements

### Requirement QSE-FR-1: Select Entity is interactive for non-admins

The QA page SHALL render "Select Entity" as an interactive dropdown for every logged-in user, whatever the global read-only flag says.

#### Scenario QSE-FR-1.S1: Multi-program non-admin (the reported case)

- GIVEN `qaSpEmbed = 'new'` and a non-admin whose `rolesSE.readOnly` is true, with program roles in SP01, SP02, SP06 and SP09
- WHEN the Quality Assurance page renders
- THEN "Select Entity" is a dropdown (not plain text) that offers those four programs
- AND SP01 (the first one) is auto-selected and loaded as today
- BUT it must NOT render the read-only text branch of the select

#### Scenario QSE-FR-1.S2: Picking another program

- GIVEN the page loaded with SP01
- WHEN the user picks SP06
- THEN `GET api/qa/sp-link` is called with `SP06` and the iframe src gets the new code
- AND IT MUST ask for a new code on every pick, never reuse an earlier one (existing behavior, kept)

### Requirement QSE-FR-2: Options match what the code route accepts

When the page embeds the new QA (`qaSpEmbed = 'new'`), the selector SHALL list for non-admins only programs where the user's role is Lead, Co-Lead, Coordinator or Member (the set `sp-link` accepts). In every mode, each program is listed once. Admins keep today's full list. Legacy mode keeps today's list (decision by Santiago Sanchez, 2026-12-14; judgment C-1).

#### Scenario QSE-FR-2.S1: Guest-only program

- GIVEN a non-admin with Member in SP01 and only Guest in SP02
- WHEN the page renders
- THEN the options contain SP01 only
- BUT it must NOT list SP02, which `sp-link` would answer with 403

#### Scenario QSE-FR-2.S2: Single program, unchanged

- GIVEN a non-admin with one program role (Lead in SP03)
- WHEN the page renders
- THEN exactly SP03 is listed and auto-selected, as today

#### Scenario QSE-FR-2.S3: No program role

- GIVEN a non-admin with no program role in the current portfolio, or whose roles have not loaded yet (no `initiative` rows)
- WHEN the page renders in `new` mode
- THEN no option is listed, no code is requested, and the existing "Select an Initiative…" placeholder shows
- AND IT MUST fill the options, without a page reload, as soon as the roles arrive

#### Scenario QSE-FR-2.S5: Legacy mode unchanged

- GIVEN `qaSpEmbed = 'legacy'` and a non-admin with Member in SP01 and only Guest in SP02
- WHEN the page renders
- THEN both SP01 and SP02 are listed, in an interactive dropdown
- BUT it must NOT apply the program-role filter in legacy mode

#### Scenario QSE-FR-2.S6: One entry per program

- GIVEN a non-admin with both Guest and Member rows on SP01
- WHEN the page renders (in either mode)
- THEN SP01 appears exactly once

#### Scenario QSE-FR-2.S4: Admin unchanged

- GIVEN an admin
- WHEN the page renders
- THEN the options are `GET_AllInitiatives` for the active portfolio, as today

## 7. Non-Functional Requirements

| ID | Requirement |
|---|---|
| QSE-NFR-1 | No change to the global `rolesSE.readOnly` or to the shared `myInitiativesListReportingByPortfolio`. Other pages render exactly as before |
| QSE-NFR-2 | No new logging. The code, the API key and the response body are never logged (`.cursorrules`) |

## 8. Defect Classes → Gates

| Defect class | Gate |
|---|---|
| Select renders read-only for non-admins (the bug) | Jest: renders the **real** `app-pr-select` (CustomFieldsModule) with `RolesService.readOnly = true` and asserts `.custom_select` exists. Red observed at `ef9ea8c3d` |
| Wrong options (guest-only listed, or a program role dropped) | Jest: component options for a mixed-role fixture |
| Template binding to an input the stub/real component lacks (compile) | `npx ng build` (Angular templates are not type-checked by Jest/tsc) |
| Real-session visual (dropdown opens, lists 4, iframe header switches) | **No automated check against real roles.** Substitute: a human check at the HITL pause (TEST, Justin's account or an impersonated multi-program user) |
| Justin's `role_by_user` rows incomplete in the DB | Not a code defect. Accepted risk: confirmed in the HITL check (proposal OQ-1) |

## 9. Dependencies & Assumptions

- **Upstream:** `GET role-by-user/get/user/:id` returns `initiative[]` rows with `role_id` and `initiative_id` (`RoleByUser.repository.ts:111,115`, `role-by-user.service.ts:110-112,170-175`).
- **Downstream:** none outside the page (see design Premise Ledger).

## 10. Open Questions

- QSE-OQ-1: whether all four of Justin's role rows are active in the DB of the environment he uses. Settled at the HITL check.

## Requirement ID Index

| ID | Title |
|---|---|
| QSE-FR-1 | Select Entity is interactive for non-admins |
| QSE-FR-2 | Options match what the code route accepts |
| QSE-NFR-1 | No shared-state change |
| QSE-NFR-2 | No new logging |
