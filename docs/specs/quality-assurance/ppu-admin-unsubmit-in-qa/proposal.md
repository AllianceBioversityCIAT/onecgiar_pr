# Proposal: Let the PPU (admin) unsubmit a result under QA review in the Reporting Tool

| Field | Value |
|---|---|
| Spec Path | `quality-assurance/ppu-admin-unsubmit-in-qa` |
| Slug | `ppu-admin-unsubmit-in-qa`, derived from the free-text argument. QA-side record: `onecgiar_qa` `docs/specs/escalation/ppu-reporting-unlock/proposal.md` |
| Type | Change |
| Deliverable | software |
| Approval Mode | gated |
| Requirement source | Business rule given to Santi (2026-11-30): the PPU applies the required changes in the Reporting Tool, then marks Done in QA. Found while testing result 8591 on qatest (Santi and Cami, 2026-11-30) |
| Visual source | None (one button state and one notice in Reporting) |
| Where the code changes | **Reporting Tool (PRMS) only**, repo `onecgiar_pr`. The QA Platform does not change |
| Spec home | This folder (PRMS owns the change). Paths prefixed `QA` are in the `onecgiar_qa` repo |
| Depends on | `escalation/round-2-ppu` (P2-3917) |
| Parallel-safe | yes: no shared module, migration or API contract with QA work in progress |

## 1. Intent

A PPU user (a PRMS **admin**) can unsubmit a result **while it is In QA**, apply the required changes and submit it again. The result never leaves QA: `in_qa` stays `1`. When the PPU marks the last case Done in QA, the existing `qaed` release ends the result **Quality Assessed** in QA and in Reporting.

## 2. Problem / Current behavior

| Today | Evidence |
|---|---|
| Unsubmit checks the role first: a global admin (role 1) passes | PRMS `auth/modules/role-by-user/RoleByUser.repository.ts:203-217` |
| Then the unsubmit UPDATE refuses any result In QA, for every role, admin included: `WHERE ... NOT (r.in_qa = 1 AND v.status = 1)` | PRMS `api/results/result.repository.ts:281-290` |
| 0 rows → 409 "This result is under QA review and cannot be unsubmitted until QA releases it." | PRMS `api/results/submissions/submissions.service.ts:39, 217-225` (same guard in the IPSR path, `:282`) |
| The front disables *Unsubmit result* and shows "This result is part of a QA process and cannot be un-submitted for editing." whenever `lockedByQa`, with no admin exception | PRMS client `result-sections.service.ts:303-305, 321-323`; `result-sections-sidebar.component.html:193-195` |
| A round-2 result escalated to the TPB/PPU stays In QA until the PPU's last Done | QA `server/src/assessment/assessment.service.ts:976-999` |
| The final `qaed` release only applies to a result that is Submitted **and** In QA | PRMS `api/qa-catalog/qa-intake.repository.ts:150-160` |
| QA `docs/qa-context.md` says the **program** corrects the data in Reporting | QA `docs/qa-context.md:16` |

Observed on qatest (2026-11-30): 8591 reached Pending PPU; in Reporting, *Unsubmit result* was disabled with the QA notice. Nobody could apply the change; we cleared `in_qa` by hand in TEST to continue.

## 3. Proposed outcome

1. PPU (admin) opens the result in Reporting: *Unsubmit result* is enabled even though it is In QA.
2. Unsubmit: `status_id 3 → 1`, `in_qa` **unchanged (1)**, one `submission` row with the user and the justification (as today).
3. The PPU edits and submits again: `status_id 1 → 3`, `in_qa` still 1.
4. The PPU marks each case Done in QA (P2-3917, unchanged). The last Done sends `qaed`; Reporting accepts it (Submitted + In QA) → Quality Assessed.
5. Non-admin users keep today's behavior: no unsubmit while In QA.

## 4. Scope

- PRMS back: the unsubmit guard lets a global admin (role 1) through when the result is In QA, in both the Reporting and the IPSR unsubmit paths. `in_qa` is never written by unsubmit.
- PRMS front: *Unsubmit result* enabled for a global admin on a result In QA; the QA notice stays for everyone else.
- A check (report or query) that lists results unsubmitted while In QA with no submission after it, for the QA admin to follow up.
- Fix QA `docs/qa-context.md:16`: the PPU applies the change in Reporting (QA repo, branch `docs/ppu-reporting-unlock`).

## 5. Non-goals

- Any change in the QA Platform (release flow, worklist, PPU view).
- Clearing `in_qa` when the result becomes Pending PPU (the first draft of this proposal; see § 9, option B).
- Telling Reporting which QA step a result is in.
- Notifications to the PPU or the program.

## 6. Affected users, systems and specs

| Who / what | Effect |
|---|---|
| PPU (PRMS global admin) | Can unsubmit, edit and resubmit a result In QA |
| Other PRMS admins | Same power, on every result In QA (risk R1, accepted) |
| Science Program and other roles | Unchanged: still blocked while In QA |
| PRMS server | `result.repository.ts` unsubmit guard, `submissions.service.ts` (2 paths) |
| PRMS client | `result-sections.service.ts` (`unsubmitDisabled`, `showInQaNotice`) |
| QA Platform | None |
| Specs | `escalation/round-2-ppu` (who corrects), `docs/qa-context.md` |

## 7. Visual reference

- Source: None.
- Notes: the only visible change is the *Unsubmit result* button enabled for admins on an In-QA result. Optional: a short admin-only notice ("Under QA review: unsubmit only to apply PPU changes, then submit again").

## 8. Requirement delta preview

### ADDED
- A PRMS global admin SHALL be able to unsubmit a result that is In QA; the unsubmit SHALL NOT change `in_qa`.
- The system SHALL make it possible to list results unsubmitted while In QA with no later submission.

### MODIFIED
- QIN-R-6 (unsubmit refused while In QA) now applies to every role **except** the global admin.
- P2-3917 "the program corrects in Reporting" → the **PPU** corrects in Reporting.

### REMOVED
- None.

## 9. Approach options

| Option | How | Code changes | Trade-off |
|---|---|---|---|
| **A. Admin may unsubmit In QA, `in_qa` untouched (recommended)** | Admin exception on the unsubmit guard and the button | PRMS only, small | QA Platform untouched; the final `qaed` works as is. Any admin can unsubmit any result In QA (R1, accepted: the submission log shows who) |
| B. QA clears `in_qa` at Pending PPU | New release kind that unlocks without ending the membership; re-intake before the final `qaed` | QA server + migration | Larger. If done naively, the final `qaed` gets `not_in_qa`, QA counts it as sent and Reporting stays Submitted forever |
| C. Option A limited to results Pending PPU | QA tells Reporting which results are Pending PPU (new flag/column) | PRMS + QA + migration | Tightest control, most work; not needed if R1 is accepted |

## 10. Recommended approach

**Option A.** It follows the business rule (the PPU fixes it in Reporting), changes only PRMS, needs no migration and keeps `in_qa = 1`, so the existing `qaed` release ends the result Quality Assessed in both systems. The risk that any admin can unsubmit an In-QA result is accepted: every unsubmit and submit is already logged with its user (`submission` table).

## 11. Risks, dependencies, open questions

| # | Item | Status |
|---|---|---|
| R1 | Any PRMS global admin can unsubmit any result In QA, not only Pending PPU | **Accepted** (Santi, 2026-11-30): the `submission` log records who unsubmitted and who submitted |
| R2 | The PPU unsubmits and forgets to submit: the final `qaed` is refused `not_submitted` | **Mitigated** by the follow-up list (§ 4): unsubmit while In QA with no later submission (Santi, 2026-11-30) |
| R3 | `version.status` is part of today's guard (`v.status = 1`): confirm the admin exception keeps the closed-version rule | Open, for `/akili-specify` |
| Q1 | Who holds the PPU role? Are they PRMS **global** admins (role 1 with no program, center or action area)? A program-level admin does not pass `validationRolePermissions` as admin | **Partly answered** (Santi, 2026-11-30): the PPU has always been Nicoleta. Whether she is a global admin is still to be confirmed internally; the spec goes ahead meanwhile |
| Q2 | Should the button carry an admin-only notice so it is not used by mistake? | Open, Yeck / PRMS front |
| Q3 | Results already Pending PPU (8591 on qatest): after the change, set `in_qa` back to 1 by hand so the final `qaed` works | Open |

## 12. Success criteria

- 8591-like path on qatest with no SQL: Pending PPU → PPU (admin) unsubmits in Reporting → edits → submits → marks Done in QA → QA Quality Assessed **and** Reporting Quality Assessed (`status_id = 2`, `in_qa = 0`).
- A non-admin still cannot unsubmit a result In QA (regression test).
- The follow-up list shows a result unsubmitted while In QA and not submitted again.

## 13. Next step

```text
/akili-specify quality-assurance/ppu-admin-unsubmit-in-qa
```
