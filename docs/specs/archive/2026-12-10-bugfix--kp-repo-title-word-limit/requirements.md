# Requirements — KP repository title exempt from the 30-word cap (ITSM-2132)

## Document Control

| Field | Value |
|---|---|
| Spec Path | `bugfix/kp-repo-title-word-limit` |
| Type | Bug |
| Deliverable | software |
| AI Agent | no |
| Depth | Lite (Bug Mode) |
| Approval Mode | gated |
| Source | `proposal.md` (approved 2026-12-10) · ITSM-2132 · user screenshot |
| ID prefix | `KTW` |

## Executive Summary

A Knowledge Product's title is read-only metadata synced from the repository (CGSpace etc.). Two create forms still apply the 30-word title cap to it, so a KP with a long repository title can never be created. The cap SHALL apply only to titles the user types.

## Glossary

| Term | Meaning |
|---|---|
| Repository title | `result_name` filled by the KP handle sync; the user cannot edit it |
| Report drawer | Result Framework "Report result" form (`lab-report-form`) |
| Bilateral drawer | Bilateral manual create form (`bilateral-manual-create-form`) |

## System Context & Scope

- Report drawer: the KP title renders read-only (`lab-report-form.component.html:596-600`) but `missingFields` applies `titleWordCount() > 30` to every non-impact result (`lab-report-form.component.ts:1308`); the focus helper repeats it (`:229`).
- Bilateral drawer: after sync the KP title is `[readonly]` (`bilateral-manual-create-form.component.html:169`, `titleReadOnly` at `.ts:143`) and the same cap applies (`.ts:155`, `.html:166`, `.html:174`).
- Server create paths enforce no 30-word cap (`grep -rn "> 30\|30 words\|wordCount" onecgiar-pr-server/src --include=*.ts` → only bilateral QA score and IPSR hits).
- Out of scope: the cap for typed titles, impact mode, IPSR, result-detail General information, server, payloads.

## Stakeholders / Personas

| Persona | What changes |
|---|---|
| Result submitter (KP) | Can create a KP whose repository title has > 30 words |
| Bilateral consumer | Nothing — `/api/bilateral/*` payload unchanged |

## Functional Requirements

### KTW-R-1 — Repository title is not word-capped (MUST)

The system SHALL NOT block creation, highlight the title, or show the "exceeds 30 words" message when the title comes from a synced KP repository record, in both the Report drawer and the Bilateral drawer.

#### Scenario KTW-S-1: Long CGSpace title, Report drawer (the ITSM-2132 case)
- GIVEN a KP indicator in the Report drawer the user can report on (`canReport` true) and a synced repository record whose title has 33 words
- AND contribution to target is filled and validation errors are revealed
- WHEN the form evaluates required fields
- THEN `Result title exceeds 30 words` is NOT in the missing fields and create is enabled
- AND IT MUST show no "Shorten the title to 30 words or fewer." message
- AND the existing KP auto-create after Sync creates the result, same as for a short title

#### Scenario KTW-S-2: Long repository title, Bilateral drawer
- GIVEN the Bilateral drawer with type Knowledge Product and a synced handle whose title has 33 words
- WHEN the form evaluates required fields
- THEN the title-too-long label is NOT in the missing fields
- AND IT MUST still apply the empty-title, title-check-failed and exact-title-exists rules
- AND IT MUST NOT, with validation errors revealed, paint the title invalid (`bmcf-textarea--invalid`), set `aria-invalid`, or show the word gauge

### KTW-R-2 — Typed titles keep the cap (MUST)

#### Scenario KTW-S-3: Typed title over 30 words
- GIVEN a non-KP result (or a Bilateral KP before sync, or after its handle is edited post-sync) with a typed title of 31 words
- WHEN the form evaluates required fields
- THEN `Result title exceeds 30 words` IS in the missing fields and create is disabled
- BUT it must NOT change the empty-title rule for any result type

## Non-Functional Requirements

| Dimension | Target |
|---|---|
| Backwards compatibility | No payload, DTO or DB change |
| Accessibility | Error text / `aria-invalid` only when an error is shown (unchanged pattern) |

## Defect classes and gates

| Defect class | Gate |
|---|---|
| Cap still applied to KP (logic) | Jest regression tests KTW-S-1, KTW-S-2 (red before fix) |
| Cap lost for typed titles | Existing tests `lab-report-form.component.spec.ts:1290`, `bilateral-manual-create-form.component.spec.ts:98` + KTW-S-3 |
| Template still paints red/message | Jest DOM assertions with validation errors revealed: Report drawer no `#title-error` (KTW-S-1); Bilateral no invalid class / `aria-invalid` / gauge (KTW-S-2) |
| Type error | `npx ng build` not needed — no typed-contract change; `npx ng lint --quiet` |

## Requirement ID Index

| ID | Scenarios | Task |
|---|---|---|
| KTW-R-1 | KTW-S-1, KTW-S-2 | KTW-T-1, KTW-T-2 |
| KTW-R-2 | KTW-S-3 | KTW-T-1, KTW-T-2 |
