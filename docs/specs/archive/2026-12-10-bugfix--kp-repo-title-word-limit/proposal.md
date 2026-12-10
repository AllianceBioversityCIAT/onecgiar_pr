# Proposal — KP title from the repository blocked by the 30-word cap (ITSM-2132)

## Document Control

| Field | Value |
|---|---|
| Spec Path | `bugfix/kp-repo-title-word-limit` |
| Slug | `kp-repo-title-word-limit` — derived from free-text argument (screenshot + ticket link) |
| Type | Bug |
| Deliverable | software |
| Stack (detected) | Angular 21 (`onecgiar-pr-client/package.json`) → `angular-developer`, `tailwind-design-system`, `spartan` · NestJS 11 (`onecgiar-pr-server/package.json`) → `nestjs-expert` (not touched) |
| Approval Mode | gated |
| Requirement source | ITSM-2132 (Jira MCP refused: cloud id not granted to this session) + user screenshot of the "Report result" drawer |
| Date | 2026-12-10 |

## Intent

Let a user report a Knowledge Product whose repository title (CGSpace) is longer than 30 words. Today the drawer blocks creation and asks them to shorten a title they cannot edit.

## Problem / Current Behavior

- In the Result Framework "Report result" drawer, a KP title is shown as a read-only box filled from the repository sync (`lab-report-form.component.html:596-600`).
- `missingFields` still applies `titleWordCount() > 30` to every non-impact result, KPs included (`lab-report-form.component.ts:1308`). The KP branch hides the word gauge (`.html:582`) but not the rule.
- Result: "1 field left before you can create — Result title exceeds 30 words" and a red "Shorten the title to 30 words or fewer." The user has no way out. Screenshot: CGSpace item `2aa7cf58-…` (SP04, Bioversity), Spanish title of **33 words**.
- The server does not enforce a 30-word cap on create (`grep` for word-count rules in `onecgiar-pr-server/src` found only the bilateral QA score and IPSR) — the block is client-only.

## Bug Diagnosis

### Observed Symptom
Create and continue stays disabled for a KP synced from CGSpace when its title has more than 30 words.

### Reproduction Steps
1. Result Framework → indicator with category Knowledge product → Report result.
2. Manual entry → paste `https://cgspace.cgiar.org/items/2aa7cf58-ce49-4251-b99b-56a99fb7df8f` → Sync.
3. Fill contribution. Expected: create enabled. Actual: blocked by "Result title exceeds 30 words".

### Root Cause (confirmed)
The 30-word validation in `missingFields` (`lab-report-form.component.ts:1308`) is not gated by `currentResultIsKnowledgeProduct()`, while the title for a KP is read-only repository metadata. The `focusFirstMissing` helper (`:229`) has the same ungated check and tries to focus `titleInput`, which does not exist in the KP branch.

### Blast Radius

| Check | Recorded as | Result |
|---|---|---|
| **Already fixed?** | `git log --all --oneline -i --grep="ITSM-2132"` → no hits; `git log --all -S"titleWordCount() > 30" -- onecgiar-pr-client` → only the commits that introduced the rule (5fab7cdaa, f839169f0, d32ed78b9, a42959101, b1ca9ef1f) | Not fixed |
| **Live path?** | Drawer → `lab-report-form` → `missingFields` (`:1296`) non-impact branch → `:1308` → `canSave` (`:1316`) false → footer disabled | On path, confirmed |
| **Siblings on the same state** | (a) `lab-report-form.component.ts:229` focus helper, same ungated check. (b) `bilateral-manual-create-form.component.ts:155` — KP title is `[readonly]="titleReadOnly()"` (`.html:169`) after sync (`.ts:259/290`) and the same 30-word rule applies → same dead end on the bilateral manual create drawer. (c) Impact mode (`:1302`) is not a KP path — out of scope | (a) in scope; (b) in scope — UX recommends one rule for both |
| **Downstream consumers** | Specs `lab-report-form.component.spec.ts:1304`, `bilateral-manual-create-form.component.spec.ts:98` (non-KP cases, must stay green). Server create endpoints: no 30-word rule. Bilateral QA score `bilateral-quality-rules.ts:307` counts words for a quality flag, not a block — unchanged | No payload change |

### Fix Strategy
Skip the 30-word rule when the title comes from the repository (KP with synced metadata): in `missingFields`, in the focus helper, and in the `border-red-400` / error text binding. Same gate in the bilateral manual create form. The "Result title" empty check stays. Regression tests: a synced KP with a 33-word title → `missingFields` empty and create enabled; a non-KP with 31 words still blocked.

## Scope

- `lab-report-form` (Result Framework report drawer): gate the 30-word rule on non-KP.
- `bilateral-manual-create-form`: same gate for the synced, read-only KP title.
- Unit regression tests in both specs.

## Non-Goals

- Changing the 30-word cap for non-KP results, impact mode, IPSR, or the result-detail General information page.
- Truncating repository titles (PRMS must keep the title as CGSpace has it).
- Server changes.

## Affected Users, Systems, And Specs

- Submitters reporting KPs against indicators (SP04 case in the ticket); bilateral manual create users.
- Client only. `/api/bilateral/*` payload unchanged → per AGENTS.md §6, the PR says "no payload change" for the bilateral form.
- Related archived specs: `archive/2026-09-14-bilateral--manual-create-drawer` (introduced the bilateral rule).

## Visual Reference

- Source: screenshot in the request (Report result drawer, SP04).
- Notes: no new UI; the error text and red border disappear for KP titles.

## Approach Options

| Option | What | Trade-off |
|---|---|---|
| A (recommended) | Skip the word cap for KP titles in both forms | Smallest; matches that the title is not user-owned |
| B | Make the KP title editable so users can shorten it | Breaks the "title from repository" contract; QA mismatch with CGSpace |
| C | Fix only `lab-report-form` | Leaves the same dead end in the bilateral drawer |

## Recommended Approach

Option A. Two forms, a few lines each, plus tests.

## Risks, Dependencies, And Open Questions

- **OQ-1:** Confirm with the PO that KP titles are exempt from the 30-word cap (the legacy result creator never capped them). Jira ticket text could not be read from here — check it says nothing else.
- Low risk: client-only, no payload or DB change.

## Success Criteria

- The ticket's CGSpace item can be reported from the drawer without editing the title.
- Non-KP titles over 30 words stay blocked in both forms.

## Next Step

The fix touches validation logic, so the methodology routes it to Bug Mode, not `/akili-quick`:

```text
/akili-specify bugfix/kp-repo-title-word-limit
```

Pragmatic alternative if you accept the deviation: `/akili-quick kp-repo-title-word-limit` with the two regression tests mandatory — the change is ~6 lines across 2 files.
