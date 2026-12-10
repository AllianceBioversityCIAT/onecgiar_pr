# Design — KP repository title exempt from the 30-word cap (ITSM-2132)

## Document Control

| Field | Value |
|---|---|
| Spec Path | `bugfix/kp-repo-title-word-limit` |
| Depth | Lite (Bug Mode) |
| Verified at | `4474f65e3` |
| Skills | `angular-developer` (Skill Map, client) |

## Executive Summary

Client-only. Each form gets one "does the cap apply?" condition and every 30-word check reads it: in the Report drawer the cap applies when the result is not a KP; in the Bilateral drawer it applies while the title is not read-only. No server, payload, or DB change.

## Premise Ledger

Verified 11 · UNVERIFIED 1 (High 1, Low 0)
Blast-radius triggers: `live-path` (user action: create from drawer), `shared-state` (`titleWordCount` read by several template blocks), `consumer` (missing-field labels and gauge test id pinned by specs).

| # | Claim | Class | Citation (as run) | Verified at | If false | Settled by |
|---|---|---|---|---|---|---|
| P-1 | Report drawer blocks KPs through the ungated cap in `missingFields` | live-path | Drawer → `lab-report-form.component.ts:1296` `missingFields` → non-impact branch → `:1308` `titleWordCount() > 30` → `canSave` `:1316` → footer disabled | `4474f65e3` | Root cause wrong; spec reopens (High) | — |
| P-2 | The KP title in the Report drawer is a read-only box, never `#result-title-input` | existence | `lab-report-form.component.html:596-600` (`@if (currentResultIsKnowledgeProduct())` → `<div>`), textarea only in `@else` `:602-617` | `4474f65e3` | KTW-T-1 must also handle an editable KP title (High) | — |
| P-3 | Report drawer template readers of the cap: `:52`/`:58` (impact-mode block), `:612` border (non-KP textarea only), `:621` message inside `@if (fieldInvalid('title'))` `:619` | shared-state | `grep -n "titleWordCount()" lab-report-form.component.html` → 4 hits as listed | `4474f65e3` | KTW-T-1 needs template edits (Low) — today none: the message shows only via `fieldInvalid('title')`, which follows `missingFields` | — |
| P-4 | Focus helper also applies the ungated cap and targets `titleInput` | shared-state | `lab-report-form.component.ts:229` | `4474f65e3` | Task drops that site (Low) | — |
| P-5 | Impact mode is not a KP path; its cap stays | other | `lab-report-form.component.ts:1301-1304` returns before the KP rule `:1309` | `4474f65e3` | Impact branch would need the gate (Low) | — |
| P-6 | Bilateral title becomes read-only only after KP sync | shared-state | `bilateral-manual-create-form.component.ts:143` `titleReadOnly = isKnowledgeProductType() && kpHandleSynced()`; `.html:169` `[readonly]` | `4474f65e3` | KTW-T-2 gate key changes (High) | — |
| P-7 | Bilateral readers of the cap: `.ts:155` missingFields, `.html:154` gauge, `.html:166` invalid class, `.html:174` aria-invalid | shared-state | `grep -n "titleWordCount() > 30\|titleWordCountClass" bilateral-manual-create-form.component.{ts,html}` | `4474f65e3` | Missed site keeps the red state (Low) | — |
| P-8 | Server create paths have no 30-word rule | existence | `grep -rn "> 30\|30 words\|wordCount\|split(' ').length" onecgiar-pr-server/src --include=*.ts` → only `bilateral-quality-rules.ts:307` (word counter for the QA score), `ipsr/utils/innovation-package-title.util.ts:33`, `qa-catalog/.../ipsr-step-2.ts:204`; `result.entity.ts` `title` is `text`; bilateral create DTO requires title only for non-KP (`create-bilateral.dto.ts:1308-1311`, judge B) | `4474f65e3` | Create still fails at the API → server task needed (High) | — |
| P-9 | Test files pinning the cap labels / gauge | consumer | `grep -rln "exceeds 30 words\|titleTooLong\|title-word-gauge\|Shorten the title" src cypress` (client) → `lab-report-form.component.spec.ts`, `lab-report-form.component.impact-mode.spec.ts`, `bilateral-manual-create-form.component.spec.ts` (+ source files); no Cypress hit | `4474f65e3` | Extra suites to run (Low) | — |
| P-10 | PO accepts that repository titles are exempt (OQ-1) | other | UNVERIFIED — confirm at source before relying on it | — | DD-1..DD-4 invalid; re-specify (editable title, or QA-only warning) (High) | HITL before `/akili-execute` starts KTW-T-1 — Santiago with PO / ITSM-2132 text, `user-stated` |
| P-11 | Report drawer auto-creates a KP right after Sync when `canSave()` is true; today the long title makes it fall back to the "N fields still need your input" hint | live-path | `lab-report-form.component.ts:1060-1080` `autoCreateIfKnowledgeProduct` → `:1064` `canSave()` → `createResult()`; called from Sync success `:1231` | `4474f65e3` | After the fix a long-title KP with contribution filled is auto-created, same as a short-title KP — intended; KTW-T-1 asserts it (Low) | — |
| P-12 | Result-detail General information shows the KP title read-only with `[maxWords]="30"`; `pr-input` paints `hasError` on the field card when > 30, but save is gated only on a non-empty title | consumer | `rd-general-information.component.html:36-38`, `:399` `[disabled]="!this.generalInfoBody.result_name"`; `pr-input.component.html:12` `hasError` | `4474f65e3` | If it blocked save/submit the dead end would move downstream (High) — it does not; the red card is pre-existing for every long KP title → follow-up, out of scope | — |

## Architecture Overview

| Form | Cap condition | Sites that read it |
|---|---|---|
| Report drawer | non-impact and not KP (`!currentResultIsKnowledgeProduct()`) | `missingFields` `:1308`, focus helper `:229` |
| Bilateral drawer | `!titleReadOnly()` | `missingFields` `:155`, gauge `:154` (hidden when read-only, parity with Report drawer `:582`), invalid class `:166`, aria-invalid `:174` |

Data model, API, backend, shared contracts: no change.

## Design Decisions

| DD | Decision | Why | Rejected |
|---|---|---|---|
| DD-1 | One computed "title exceeds cap" per form, true only when the cap applies; the non-impact sites in the Architecture table read it. Impact reads (`ts:1303`, `html:52`, `html:58`) and the non-KP textarea reads (`html:612`, `:621`) stay raw on purpose | A single condition prevents a missed site (P-3, P-7) | Patching each `> 30` inline — easy to miss one |
| DD-2 | Bilateral key is `titleReadOnly()`, not KP type | Before sync the KP title is typed and keeps the cap (KTW-S-3) | Gate on `isKnowledgeProductType()` |
| DD-3 | Report drawer key is "is KP" | KP title is never typed there (P-2) | Gate on `mqapJson()` — unsynced KP already blocked by empty title/handle |
| DD-4 | Hide the bilateral gauge when read-only (traced to KTW-S-2) | Parity with Report drawer; a red "33/30" on a locked field is the same dead end | Keep gauge neutral-colored |

**Reversion challenge (Step 2.3):** DD-1/DD-4 remove the cap for repository titles. *What does removing it break?* Long KP titles reach the result; result-detail General information keeps the title read-only and paints a cosmetic red counter but does not block save (P-12, follow-up); the server accepts them (P-8). The KP auto-create now fires for long titles too (P-11) — intended. Bilateral QA score may flag long titles (`bilateral-quality-rules.ts:307`) — intended, it is a quality signal, not a block. No concrete breakage.

## Notes

- Supersedes the proposal's Fix Strategy: no template edit in the Report drawer (P-3); the gate there is "is KP", not "synced" (DD-3). The proposal's LOC estimate was pre-design.
- Bilateral: editing the handle after sync resets `kpHandleSynced` (`ts:232-236`) and keeps the title, so the cap re-applies to an editable title — consistent with DD-2 / KTW-S-3.

## Budget

| Expected tasks | Expected LOC | Expected review rounds |
|---|---|---|
| 2 | ~60 (≈15 prod + ≈45 tests) | 2 |
