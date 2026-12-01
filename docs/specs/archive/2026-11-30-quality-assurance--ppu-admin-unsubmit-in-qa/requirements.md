# Requirements: PPU (global admin) edits a result under QA review

## 1. Document Control

| Field | Value |
|---|---|
| Module | `quality-assurance` |
| Sub-feature | `ppu-admin-unsubmit-in-qa` |
| Type | Change |
| Deliverable | software |
| Depth | Standard |
| Approval Mode | gated |
| Status | approved (implemented; validated 2026-11-30) |
| Owner | Santi (business, QA). Implementation: PRMS back + front |
| Source | `proposal.md` (this folder), option A. Business rule: Santi, 2026-11-30 |
| Extends | archived `quality-assurance--qa-intake` (QIN-R-6, unsubmit refused while In QA) and the QA review edit lock (`shared/guards/qa-review-lock.guard.ts`) |
| Requirement IDs | `PAU-R-<n>` |

## 2. Executive Summary

A PRMS **global admin** (the PPU, today Nicoleta) can unsubmit, edit and submit again a result that QA holds (`in_qa = 1`, open phase). `in_qa` is never changed, so the result stays in QA and the QA Platform's final `qaed` release still applies. Every other user keeps today's lock. Implementation discovery since the proposal: the lock is not only on unsubmit; section saves are refused too (server guard on the user save routes, client read-only for admins included), so both must open for the global admin.

## 3. Glossary

| Term | Meaning |
|---|---|
| In QA | `result.in_qa = 1` on a result whose version is open (`version.status = 1`) |
| QA lock | Every place that refuses change while In QA: unsubmit, section saves (guard and the General Information service), read-only form and sidebar buttons (client); listed in `design.md` § 3 |
| Global admin | An active PRMS user whose lowest active role with no initiative, center or action area is the admin role (1); one definition, `design.md` DD-1 |
| PPU | Step 5 of QA round 2: applies the required changes in Reporting, then marks them Done in QA |
| `qaed` release | QA Platform call that ends a result Quality Assessed; Reporting applies it only to a Submitted **and** In QA result |

## 4. System Context & Scope

Today (all cited at `onecgiar_pr` HEAD `58aa2474b`):

- Unsubmit refuses a result In QA for every role: the UPDATE carries `NOT (r.in_qa = 1 AND v.status = 1)` (`onecgiar-pr-server/src/api/results/result.repository.ts:281-290`), used by the W1/W2 and IPSR paths (`submissions.service.ts:217, 282`), message at `submissions.service.ts:38-39`.
- User section-save routes answer 409 while In QA, admins included (`shared/guards/qa-review-lock.guard.ts`, `@LockedWhileInQa` on 48 routes in 24 files: `grep -rn "@LockedWhileInQa" --include=*.ts onecgiar-pr-server/src | grep -v spec`), and the General Information save refuses it inside the service (`api/results/results.service.ts:797-806`).
- The sidebar also locks Submit, Unsubmit, the notice and AI review on the `in_qa` global variable (`result-sections.service.ts:243, 273-276`).
- The client sets the form read-only while In QA, "admins included" (`shared/services/current-result.service.ts:112-116`, `shared/services/api/api.service.ts:158-170` for IPSR), disables *Unsubmit result* (`result-sections.service.ts:273-276, 303-305`) and *Submit* (`:283`), and shows the QA notice (`result-sections-sidebar.component.html:193-195`).
- The `qaed` release only updates a row with `status_id = 3 AND in_qa = 1` (`api/qa-catalog/qa-intake.repository.ts:150-160`).

### In scope
- Server: global admin passes the unsubmit QA guard (W1/W2 and IPSR) and the section-save QA guard.
- Client: for a global admin, a result In QA is editable, *Unsubmit result* and *Submit* are enabled, and an admin-only notice explains the state.
- A read-only follow-up query: results In QA left unsubmitted.

### Out of scope
- Any QA Platform change.
- Writing `in_qa` anywhere in these flows.
- Restricting the admin bypass to results Pending PPU (proposal option C).
- Program-level admins, members, and system processes (unchanged).

## 5. Stakeholders / Personas

| Persona | What changes |
|---|---|
| PPU (global admin) | Can unsubmit, edit, submit a result In QA |
| Other global admins | Same power (risk accepted, proposal R1) |
| Program users, program-level admins | Nothing: still locked while In QA |
| QA Platform | Nothing: final `qaed` keeps working |

## 6. Functional Requirements

### PAU-R-1: Global admin may unsubmit a result In QA

The system SHALL let a global admin unsubmit a result In QA, in the W1/W2 and the IPSR paths, without changing `in_qa`.

#### Scenario: PPU unsubmits a result under QA review
- GIVEN result R with `status_id = 3`, `in_qa = 1`, version open
- AND user U is a global admin
- WHEN U unsubmits R with a justification
- THEN R reads `status_id = 1` and the response is 200
- AND one `submission` row records U, `status_id = 1` and the justification
- AND IT MUST leave `in_qa = 1`
- BUT it must NOT accept the call without a justification (400, as today)

#### Scenario: Non-admin is still refused
- GIVEN the same R
- WHEN a program member, a program-level admin or any non-global-admin unsubmits it
- THEN the response is 409 with "This result is under QA review and cannot be unsubmitted until QA releases it."
- AND R is unchanged and no `submission` row is written

#### Scenario: IPSR path
- GIVEN an Innovation Package In QA and a global admin
- WHEN the admin unsubmits it through the IPSR route
- THEN the same outcome as the W1/W2 scenario, `in_qa` unchanged

### PAU-R-2: Global admin may save sections of a result In QA

The system SHALL let a global admin save any section of a result In QA through the user save routes.

#### Scenario: PPU saves a section
- GIVEN R In QA and unsubmitted by a global admin (`status_id = 1`, `in_qa = 1`)
- WHEN the global admin saves a section of R
- THEN the save succeeds as it would for a result not In QA

#### Scenario: Non-admin save still refused
- GIVEN R In QA
- WHEN a non-global-admin saves a section of R
- THEN the response is 409 "This result is under QA review and cannot be edited until QA releases it."
- BUT it must NOT depend on the route: every route marked with the QA lock behaves the same

### PAU-R-3: Global admin may submit a result In QA, `in_qa` kept

The system SHALL let a global admin submit again a result In QA that was unsubmitted, leaving `in_qa = 1`, so a later `qaed` release applies.

#### Scenario: Resubmit and final release
- GIVEN R unsubmitted by the PPU (`status_id = 1`, `in_qa = 1`) with its changes saved
- WHEN the PPU submits R
- THEN R reads `status_id = 3`, `in_qa = 1`, and a `submission` row records the PPU
- AND a later `qaed` release from QA ends R Quality Assessed (`status_id = 2`, `in_qa = 0`)

### PAU-R-4: Client shows the result editable to a global admin only

The client SHALL, for a result In QA:
- for a global admin: open the form editable, enable *Unsubmit result* (when Submitted) and *Submit* (when Editing and the sections are complete), and show an admin-only notice: "Under QA review. As admin you can unsubmit to apply the PPU changes; submit again when done."
- for anyone else: keep today's read-only form, disabled buttons and QA notice.

#### Scenario: Admin view
- GIVEN R In QA and Submitted, opened by a global admin
- THEN *Unsubmit result* is enabled and the admin notice is shown
- BUT it must NOT show the non-admin text "This result is part of a QA process and cannot be un-submitted for editing."

#### Scenario: Member view unchanged
- GIVEN R In QA and Submitted, opened by a program member
- THEN *Unsubmit result* is disabled and the QA notice is shown, as today

### PAU-R-5: Follow-up of results unsubmitted while In QA

The system SHOULD provide a read-only query that lists results In QA (`in_qa = 1`, open version) whose status is Editing, with the user and date of their last unsubmit, so the QA admin can chase a missing resubmit.

#### Scenario
- GIVEN R unsubmitted by the PPU and not submitted again
- WHEN the QA admin runs the query
- THEN R is listed with the PPU and the unsubmit date
- AND a result unsubmitted and submitted again is NOT listed

## 7. Non-Functional Requirements

| ID | Requirement |
|---|---|
| PAU-NFR-1 | "Global admin" has one definition on the server (one helper, `design.md` DD-1) used at every server lock site; the client uses the role signal it already has (`rolesSE.isAdmin`) for the UI only, the server decides |
| PAU-NFR-2 | No migration; `in_qa` is never written by unsubmit, save or submit |
| PAU-NFR-3 | System processes keep today's behavior (the guard only sits on user routes) |
| PAU-NFR-4 | Every unsubmit and submit keeps writing its `submission` row (audit trail, proposal R1) |

### Defect classes and their gates

| Defect class | Gate |
|---|---|
| A non-admin gets through (authorization leak) | Server Jest: guard and unsubmit with a non-admin user → 409 |
| Admin still blocked on one path (IPSR, a save route) | Server Jest on both unsubmit paths and on the guard (one test covers every route, the guard is shared) |
| `in_qa` changed by the bypass | Server Jest asserting the unsubmit SQL keeps the `in_qa` predicate out of the SET; manual SELECT on qatest |
| Client lifts the lock for a non-admin, or keeps it for the admin | Client Jest on `current-result.service`, `api.service` (IPSR) and `result-sections.service` with `isAdmin` true/false |
| Async role refresh re-applies or undoes the lock (known race, `api.service.ts:162-168`) | Client Jest with deferred role resolution; plus the manual end-to-end check |
| Type errors | `npm run build` (server and client) |
| End-to-end: final `qaed` works after the PPU path | No automated check across systems: manual check on qatest with 8591 at the HITL pause |

## 8. Requirement ID Index

| ID | Title |
|---|---|
| PAU-R-1 | Global admin may unsubmit a result In QA |
| PAU-R-2 | Global admin may save sections of a result In QA |
| PAU-R-3 | Global admin may submit a result In QA, `in_qa` kept |
| PAU-R-4 | Client editable for a global admin only |
| PAU-R-5 | Follow-up query of results unsubmitted while In QA |
| PAU-NFR-1…4 | Non-functional |
