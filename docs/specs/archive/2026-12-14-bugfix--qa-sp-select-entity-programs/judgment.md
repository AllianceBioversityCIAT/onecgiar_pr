# Judgment Day — design.md (bugfix/qa-sp-select-entity-programs)

| Field | Value |
|---|---|
| Target | `design.md` + `requirements.md` + `proposal.md` at `ef9ea8c3d` |
| Mode | judgment_day · round 1 |
| Judges | 2 blind read-only (`akili-reviewer`), identical prompt and scope |
| Skills passed | root `AGENTS.md`, `onecgiar-pr-client/CLAUDE.md`, `onecgiar-pr-client/src/CLAUDE.md` |
| State | **approved**: round 1 fixed; the scoped re-judgment by both judges found every item resolved and 0 new severe findings |

## Frozen ledger

| ID | Severity | Judges | Finding | Evidence |
|---|---|---|---|---|
| C-1 | **SEVERE · confirmed** | A J-1, B J-1 | The role filter is justified by `sp-link`'s 403, but with `qaSpEmbed = 'legacy'` (the default when the env key is missing, and PROD until the new QA is live) the page calls `GET_ClarisaQaToken`, which has **no role check**. Filtering in legacy would remove Guest programs that open today. No ledger row and no DD cover it | `quality-assurance.component.ts:16-21,139-141,161-171`; `clarisa-connections.service.ts:95-124`. Orchestrator re-check: grep `role\|Role\|admin` over `:95-125` → 0 hits |
| C-2 | **SEVERE · confirmed** | A J-4, B J-2 | Citation drift at `ef9ea8c3d`: `role-by-user.service.ts:105-108` → the `initiative` filter is at `:110-112` (+ `cleanRoleData` `:170-175`). Claims true, lines wrong | Both judges |
| C-2a | suspect (B only) | B J-2 | `roles.service.ts:139` → `:140`; `user.service.ts:1296-1297` → `:1297-1298`; `pr-select.component.html:24-29` → `:23-30` (A) | Folded into the C-2 re-pin |
| W-1 | WARNING · confirmed | A J-2, B J-3 | The observer fires **immediately** at subscribe (`quality-assurance.component.ts:81-88`), so the first options come from cached or late roles, and later role refreshes (`updateRolesList`) never recompute them. The Architecture sentence "after roles + lists load" is incomplete | `roles.service.ts:119-122,157-168`; `api.service.ts:108` |
| W-2 | WARNING · confirmed | A J-3, B J-4 | DD-3 (fall back to the unfiltered list) contradicts QSE-FR-2's "SHALL list only", and the proposal never mentions it; it is almost unreachable (cached roles survive a failed fetch, `roles.service.ts:94`) | requirements.md QSE-FR-2 |
| W-3 | WARNING / SUGGESTION · confirmed | A J-5, B J-6 | Duplicate entries: the list has one entry per `role_by_user` row across versions (`user.service.ts:1280-1312`), so Guest + Member on one program gives 2 options | Both |
| I-1 | info | A J-6 | Existing `component.spec.ts:100` asserts `allInitiatives`; the design must say whether it is kept | — |
| I-2 | info | A J-7 | The trigger line omits `data-env` (not a trigger class; its rows exist). Wording only | — |
| I-3 | info | A J-8 | The design never names NFR-2 or the FR-1.S2 test explicitly | — |
| I-4 | info | A J-9 | Requirements §4: a 1-program user does see a change (text → 1-option dropdown) | — |
| I-5 | info | A, B | Probes and git commands (P-1/P-2/P-6) `not re-run` by the judges (no shell). Record the probe output in `execution.md` | — |

Counts: 2 confirmed severe · 1 suspect · 3 confirmed warnings · 5 info · 0 contradictions.

## Proposed round-1 correction (pending user approval)

- C-1 → new premise row for the legacy path, plus DD-5: **apply the role filter only when `qaSpEmbed === 'new'`**; legacy keeps today's list (now editable). QSE-FR-2 gains a scenario for this.
- C-2/C-2a → re-pin every drifted line.
- W-1 → recompute `entityOptions` whenever `rolesSE.rolesVersion` changes (public signal, `roles.service.ts:70-71`), and on every observer fire; add a row.
- W-2 → drop DD-3 and fail closed (consistent with FR-2; reachable only on a first login whose roles GET fails).
- W-3 → deduplicate by `initiative_id`.
- I-1..I-4 → apply as wording.

## Round 1: decision, fix and scoped re-judgment

- **User decision (Santiago Sanchez, 2026-12-14):** C-1 → "Only in new mode"; round 1 → "Fix and re-judge".
- **Fix delta:** design.md rewritten (DD-3 fail-closed, DD-4 rolesVersion effect, DD-5 new-mode filter, DD-6 dedupe, P-10..P-12 added, re-pins); requirements.md QSE-FR-2 statement, S3 extended, S5 and S6 added, §3, §4 and §9; proposal.md re-pins and a scope note.
- **Scoped re-judgment (both judges, blind):** C-1, C-2, C-2a, W-1, W-2, W-3 and I-1..I-4 **resolved**; **0 new severe findings**. Judge A: PASS. Judge B reported FAIL only because of non-severe new findings, 0 SEVERE.
- **New non-severe findings (info), applied as wording, no further round:**
  - N-1 (A, B): clearing goes through `loadIframe()`.
  - N-2/N-3 (A N-2, B N-3): the effect is created in an injection context and uses `untracked`; the reload-allowance reset on auto-select is intended.
  - Dedupe scope (A N-3, B N-2): dedupe in every mode; S1 is qualified with `new`.
  - Proposal qualifiers and re-pins (A N-4).
- Probes and git citations (P-1, P-2, P-6, P-8) were `not re-run` by the judges (no shell); the orchestrator ran them. Record the probe output again in `execution.md`.

JUDGMENT: APPROVED ✅
