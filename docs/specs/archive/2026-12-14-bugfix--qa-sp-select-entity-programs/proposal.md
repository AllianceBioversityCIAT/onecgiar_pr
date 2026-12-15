# Proposal — QA "Select Entity" is read-only for non-admins

## Document Control

| Field | Value |
|---|---|
| Spec Path | `bugfix/qa-sp-select-entity-programs` |
| Slug | `qa-sp-select-entity-programs`, derived from the free-text argument |
| Type | Bug |
| Deliverable | software |
| Ticket | P2-3911 (new QA Science Program view) |
| Approval Mode | gated |
| Stack (detected) | Angular 21 (`onecgiar-pr-client/package.json`) → `angular-developer`; NestJS 11 (`onecgiar-pr-server/package.json`) → `nestjs-expert` (no server change expected) |
| Requirement source | The brief, plus a screenshot from the user (Justin Dela Rueda's session, QA page), plus the QA contract `onecgiar_qa-sp/docs/sp-view/reporting-integration.md` §1–3, §6 (in another repo, not read here) |
| Status | Root cause **confirmed** (2026-12-14) |
| Date | 2026-12-14 |

## Intent

A user with roles in several Science Programs must be able to pick each one in "Select Entity" on the Quality Assurance page and open the new QA view for it.

## Problem / Current Behavior

- In Justin's session, "Select Entity" is **not a dropdown**: it shows `SP01 - Breeding for Tomorrow - Breeding for Tomorrow` as plain text under the label (screenshot from the user, 2026-12-14). The QA iframe for SP01 works.
- That plain text is the **read-only branch** of `app-pr-select`. The component shows text instead of the dropdown when `editable()` is false **and** `readOnly() || rolesSE.readOnly` is true (`onecgiar-pr-client/src/app/custom-fields/pr-select/pr-select.component.html:20-30`).
- The QA page never passes `[editable]="true"` (`onecgiar-pr-client/src/app/pages/quality-assurance/quality-assurance.component.html:2-12`).
- The QA page calls `rolesSE.validateReadOnly()` with no result (`quality-assurance.component.ts:77`). For a non-admin that sets `readOnly = application.role_id != 1` = **true** and returns before any per-result check (`shared/services/global/roles.service.ts:88`, `:135-142`). So **every non-admin** gets read-only text there. Admins get a dropdown.
- The page then auto-selects the first entry of the list (`quality-assurance.component.ts:98`): SP01. That is all Justin can see or use.
- The options **are** loaded. The server returns every active role row of the user for the current portfolio (`onecgiar-pr-server/src/auth/modules/user/user.service.ts:1251-1310`, with no first-only or main-program logic). They are just never shown. The four rows for Justin are not checked against the database, and the fix does not depend on them (see *Success Criteria*).

**Brief items 2–4 are already in the code** (P2-3911 commits `6562b98d1`, `99db06857`, on staging). They will work once the dropdown is usable:

| Brief item | Where it is today |
|---|---|
| 2. New code on every entity change, never cached | `selectOptionEvent` → `loadIframe` → `GET_QaSpLink(official_code)` each time (`quality-assurance.component.ts:113-159`) |
| 3. Role check on the requested program; 403 without calling QA | `QaSpAccessService.getSpLink` → `hasRoleOnProgramByOfficialCode` (Lead/Co-Lead/Coordinator/Member) before `requestCode`; admin → `isReportingAdmin=true` (`onecgiar-pr-server/src/api/qa-sp-access/qa-sp-access.service.ts`, `RoleByUser.repository.ts:364`) |
| 4. `qa-sp:reload-required` listener, at most one automatic reload per user action | `handleQaMessage` + `autoReloadUsed` (`quality-assurance.component.ts:181-192`) |
| No secrets in logs | The service logs only status, the QA error code and the requestId |

Small difference from the brief: the route takes `?programCode=SP06` (the code QA expects), not `?programId=`. Keep it.

## Proposed Outcome

- Non-admins get a working "Select Entity" dropdown with every program they have a role in. Picking one loads that program's QA view with a fresh code.
- A single-program user sees one program, auto-selected, as today.
- Every listed program opens: in `new` mode the list shows only programs the `sp-link` route accepts (legacy keeps its list, see judgment C-1).

## Scope

- Make the QA page selector editable for every logged-in user (`[editable]="true"`, the documented pattern for `app-pr-select` outside result editing).
- Limit the QA selector options to the programs where the user is Lead, Co-Lead, Coordinator or Member, the same rule as `sp-link`. This filter applies on the QA page only; the shared list does not change. *Narrowed at specify (judgment C-1, decision 2026-12-14): the filter applies only in `qaSpEmbed = 'new'` mode, because legacy has no role check on its token route.*
- Regression tests (client): a non-admin with 4 programs gets an editable select with 4 options, picking SP06 calls `GET_QaSpLink('SP06')` and sets a new iframe src, and a guest-only program is not listed.

## Non-Goals

- Any QA-side change.
- Any server change. `sp-link` and the list query already behave correctly.
- Sending `isReportingAdmin=true` to show more programs.
- Changing `rolesSE.readOnly` or `validateReadOnly()`: they are global, and 200+ result-editing templates depend on them.
- Changing the shared `myInitiativesListReportingByPortfolio` query.

## Affected Users, Systems, And Specs

- Every non-admin who opens Quality Assurance (today they can use only their first program).
- Client only: `pages/quality-assurance` (component, template, spec).
- No open spec covers this page.

## Visual Reference

- Source: None (a user screenshot of the bug, Justin's session, 2026-12-14)
- Notes: Expected UI = the same `app-pr-select` dropdown admins already see on this page. No new design.

## Bug Diagnosis

### Observed Symptom

For a non-admin, "Select Entity" shows the first program as read-only text, so there is no way to switch to another program.

### Reproduction Steps

1. Any environment where the QA page loads (`qaSpEmbed` `new` or `legacy`: both use the same selector).
2. Log in as a non-admin with roles in two or more programs, for example Justin Dela Rueda (SP01, SP02, SP06, SP09).
3. Open Quality Assurance. Expected: a dropdown with his programs. Actual: plain text "SP01 - …" and no control.
4. Control: an admin gets a working dropdown on the same page.

### Root Cause (confirmed)

Commit `fd716f1c2` (2026-07-14, "migrate 7 bare p-select to custom app-pr-select") replaced the QA page's bare `<p-select>`, which was always interactive, with `<app-pr-select>` without `[editable]="true"`. `app-pr-select` falls back to read-only text when `rolesSE.readOnly` is true. The QA page's `validateReadOnly()` call (no result) leaves it true for every non-admin. Admins are not affected because `validateApplication` sets `readOnly = false` for them.

Evidence: the screenshot shows the read-only rendering (label plus plain text with the `full_name` HTML: bold short name), which only `*ngSwitchCase="true"` in `pr-select.component.html:23-30` produces. The editable dropdown has a bordered field and an arrow, and that is missing.

### Blast Radius

| Check | Recorded as | Result |
|---|---|---|
| **Already fixed?** | `git log --all --oneline -i --grep=P2-3911 --grep=sp-link --grep=sp-access --grep="science program view"` and `git log --all -- onecgiar-pr-client/src/app/pages/quality-assurance` (run 2026-12-14). The last template change is `a957d9738` (2026-11-18, toolbar). `git diff HEAD origin/staging` on the page is empty | **Not fixed** on any branch |
| **Live path?** | QA route → `QualityAssuranceComponent.ngOnInit` → `rolesSE.validateReadOnly()` (no result) → `validateApplication` → `readOnly = true` (non-admin) → template `app-pr-select` without `editable` → `ngSwitch` true → read-only `<div [innerHtml]>` | On the path. It matches the screenshot exactly |
| **Siblings on the same state** | Other `<app-pr-select>`s migrated in `fd716f1c2`: `share-request-modal` (already `[editable]="true"`); `rd-contributors-and-partners` (Submitter, Lead center, Lead partner), `step-n4-add-project` and `aow-hlo-create-modal` live inside result editing, where read-only for non-owners is intended (`roles.service.ts:141-145` sets it per result). `results-notifications` no longer has an `app-pr-select` | **Not in scope.** Only the QA page has a page-level selector with no result context. Record this as a check for `/akili-specify` |
| **Downstream consumers** | Template-only change plus a local options filter on `quality-assurance.component.*`. The shared `myInitiativesListReportingByPortfolio` and `rolesSE.readOnly` are not modified. Tests: `quality-assurance.component.spec.ts`, `quality-assurance.zoneless.spec.ts` | None outside the page |

Security: making the select editable shows nothing new. The options are the user's own programs, and `sp-link` still checks the role on the server (403, QA not called).

### Fix Strategy

1. In `quality-assurance.component.html`, add `[editable]="true"` to `app-pr-select`.
2. In `quality-assurance.component.ts`, for non-admins, build the options from `myInitiativesListReportingByPortfolio` filtered to the programs where the user's role (from `rolesSE.roles.initiative`) is Lead, Co-Lead, Coordinator or Member. Auto-select the first one as today. Check during `/akili-specify` which field of the roles payload carries the role id.
3. Regression tests, red before and green after: an editable select for a non-admin, 4 options for a 4-program user, a new `GET_QaSpLink` per pick, and a guest-only program left out.
4. Route: `/akili-specify` (Lite) in **Bug Mode**. This is a small change, but the options filter is logic and needs a regression test, so it does not go through `/akili-quick`.

## Approach Options

| Option | What | Pros | Cons |
|---|---|---|---|
| A. Only `[editable]="true"` | A one-line template fix | Smallest | A guest-only program would be listed and then return 403 |
| **B. `editable` plus a role filter on the QA page** (recommended) | A plus a local filter to the four program roles | Every listed option opens; stays on the QA page | A few more lines, with tests |
| C. Set `rolesSE.readOnly = false` on the QA page | Lower the flag | — | It is a global signal, and it leaks into other open views. Rejected |

## Recommended Approach

**Option B.** It restores the dropdown with the documented `editable` input and makes the list match the server's 403 rule, without touching any shared state.

## Risks, Dependencies, And Open Questions

- **OQ-1:** whether Justin's four rows are all active in `role_by_user` (database not checked). If one is missing, that program will still not show after the fix. Confirm in the environment he uses after deploy, or before if you want: the query is in the spec.
- **OQ-2:** param name: keep `?programCode=` (recommended) and not `?programId=`.
- Risk: none on other pages. This is a change to one page, with no server or shared-state change.

## Success Criteria

- Justin sees a dropdown with SP01, SP02, SP06 and SP09 (and nothing else unless he is an admin). Each one loads the QA iframe with that program in its header, and switching back and forth gives no "link expired".
- A single-program non-admin sees one program, auto-selected.
- In `new` mode, a user with no program role in a program does not see it (legacy keeps its list), and a direct `sp-link` call for it returns 403 without calling QA (already true; covered by the server spec).
- Admins see the same dropdown as today.

## Next Step

```text
/akili-specify bugfix/qa-sp-select-entity-programs
```

in **Bug Mode**.
