# Requirements — Bilateral ToC: "Keep default linkage" as the default

## Document Control

| Field | Value |
|---|---|
| Spec Path | `changes/bilateral-toc-default-linkage` |
| Module | `bilateral` / ToC default linkage (`BIL-TOC`, extends `archive/2026-09-18-bilateral--toc-default-linkage`) |
| Ticket | ITSM-1766 (requested by Pascale Sabbagh, IFPRI) |
| Type | Change |
| Deliverable | software |
| AI Agent | no |
| Depth | Lite |
| Approval Mode | gated |
| Proposal | none: specified directly from the `/akili-propose` triage done in this session (2026-12-03) |
| Status | done (archived 2026-12-04) |

## Executive Summary

When a W3/Bilateral result's lead project has a default ToC linkage and the user hasn't chosen yet, the form shows neither "Keep default linkage" nor "Customize linkage" as selected. ITSM-1766 asks for "Keep default linkage" to be the default. The user decided on 2026-12-03 that it is **selected and saved**, not just shown as selected.

## System Context & Scope

- Today: `loadTocState()` sets `linkageMode` to `null` when a project default with nodes exists, no mode is persisted, and the result has no saved ToC data (`onecgiar-pr-client/src/app/pages/bilateral/components/section-toc/section-toc.component.ts:292-294`). No toggle button is pressed (`section-toc-default.component.html:133,146`).
- Choosing "Keep default linkage" already persists `{ toc_linkage_mode: 'project_default', planned_result: true }` (`section-toc.component.ts:372-381`). The server accepts this value (`onecgiar-pr-server/src/api/bilateral/dto/save-bilateral-toc-mapping.dto.ts:66,100`).
- Out of scope: the server, the Fetcher, the `/api/bilateral/*` payload, and the toggle markup and copy.

## Functional Requirements

### Requirement BIL-TDL-R-1: The default linkage is preselected and persisted

The form SHALL treat "Keep default linkage" as the chosen option when a project default exists and nothing has been chosen or saved yet.

#### Scenario: Editable result with no prior choice

- GIVEN a result whose lead project has default ToC nodes, with no `toc_linkage_mode`, no `planned_result`, and no saved ToC result or indicator
- WHEN the ToC section loads in edit mode
- THEN "Keep default linkage" is the selected option and the detail cascade stays hidden
- AND `{ toc_linkage_mode: 'project_default', planned_result: true }` is saved once, exactly as a click on that button saves it
- AND IT MUST still allow switching to "Customize linkage" afterwards

#### Scenario: Read-only viewer

- GIVEN the same result opened read-only
- WHEN the ToC section loads
- THEN nothing is saved
- BUT it must NOT write any ToC mapping on behalf of a read-only viewer

#### Scenario: Existing choices are respected

- GIVEN a result with a persisted `toc_linkage_mode`, or `planned_result = false`, or saved custom ToC data
- WHEN the ToC section loads
- THEN the loaded mode is exactly what it is today (persisted mode, unplanned path, or `custom`)
- BUT it must NOT overwrite or re-save any existing choice

## Non-Functional Requirements

- BIL-TDL-NFR-1: No change to the `/api/bilateral/*` contract. The PR description states this, per the W3/Bilateral rule in `AGENTS.md` §6.
- Accepted side effect (user, 2026-12-03): older results with no choice get `project_default` saved the first time someone opens them in edit mode.

## Defect classes → gate

| Defect class | Gate |
|---|---|
| Wrong branch fires (overwrites persisted or unplanned or custom state) | Jest: `section-toc.component.spec.ts`, BIL-TOC-T-7 block |
| Save fires for a read-only viewer | Jest: the same block, read-only case |
| Template or type break | `npx ng build` is not needed (no template or type change); `npx ng lint --quiet` on the file |
| UI shows the wrong pressed button | Manual check at the HITL pause (`aria-pressed` on `toc-default-yes-btn`); the Jest suite overrides the template |

## Requirement ID Index

| ID | Title |
|---|---|
| BIL-TDL-R-1 | The default linkage is preselected and persisted |
| BIL-TDL-NFR-1 | No API contract change |
