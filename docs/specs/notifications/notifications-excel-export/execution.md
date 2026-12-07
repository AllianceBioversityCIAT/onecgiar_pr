# Execution Log — Notifications Excel Export

## 1. Document Control

| Field | Value |
|---|---|
| Spec path | `docs/specs/notifications/notifications-excel-export/` |
| Ticket | [P2-4275](https://cgiarmel.atlassian.net/browse/P2-4275) (User Story, created 2026-12-07 by the Leader at the user's request) |
| Branch | `qa-development-2026-ss` |
| Approval Mode | gated |
| Leader | Claude Code, `opus` (T1) |
| Implementer / Reviewer | `akili-implementer` (T2) / `akili-reviewer` (T3), Step 8E wrappers |
| Started | 2026-12-07 |

### Run-level notes

- **Persona drift** (`akili doctor --agents`, akili-specs v2.47.0, 2026-12-07): `leader.md` `primary-instructions` OUTDATED (matched 2.36.0); `tester.md` `prove-behavior` OUTDATED, `context-alignment` CUSTOM-EDITED; implementer and reviewer CURRENT. Not fixed here: `.agents/` is a shared file, and this is not the apply-capable branch (`staging`). Pending item: run `akili doctor --agents --fix` on `staging`.
- **Skill deviation (all server tasks):** `nestjs-expert` is reported RETIRED by `akili doctor` (`AGENTS.md:270`); replaced by `nestjs-feature` + `nestjs-testing` (+ `nestjs-data` for SQL work). Pending item for `staging`: update the `## Skill Map` row.
- **Environment:** Node is not on the Bash PATH in this session. `C:\Program Files\nodejs` is Node v26.13.1, under which `@nestjs/jwt` → `buffer-equal-constant-time` fails to load (`primary-program-request.load-order.spec.ts`). `C:\nvm4w\nodejs` is Node v20.20.2, under which the server folder suite is green. Use `export PATH="/c/nvm4w/nodejs:$PATH"` for the server.
- **Ordering:** pre-flight item "T1 step 1 TEST SQL" is open. The user chose (2026-12-07) to run NEX-T-2 and NEX-T-4 first in parallel, and to have the Leader prepare the T1 parity SQL for them to run on TEST.

## 2. Task Execution History

### NEX-T-1 — step 1 prepared (task still `[ ]`)

- Date: 2026-12-07. Scope narrowed by the Leader to step 1 only (read-only; no `.ts` edits), because the TEST run is the user's.
- Files written: `t1-parity/p15_p16_draft_export.sql`, `t1-parity/p15_p16_compare.md`.
- spawns: implementer 23 calls, 143 918 tokens, ended complete.
- Status: waiting for the user's TEST output (P-15/P-16). Open points the user must judge when comparing: `primary` rows in preparation (inbox hides them), `clarisa_projects.is_active` not filtered, `sender_program_code` NULL for Center rows, no numeric threshold for "isolated rows".

### NEX-T-4 — Export to Excel button, API method, workbook builder — PASS

- Final status: **PASS** (attempt 1 of 1). Date: 2026-12-07.
- Skills: `angular-developer`, `tailwind-design-system`, `spartan`, `impeccable-bridge` (as listed). Effort: medium.
- **Attempt 1**
  - Files changed: `onecgiar-pr-client/src/app/shared/services/api/results-api.service.ts` (+ `.spec.ts`), `src/app/internationalization/notifications-export.copy.ts` (new), `pages/results/pages/results-outlet/pages/results-notifications/notifications-export.workbook.ts` (+ `.spec.ts`, new), `results-notifications.component.{ts,html,spec.ts}`.
  - Implementer verification: jest (results-notifications dir + `results-api.service.spec.ts`) 24 suites / 1221 tests pass; `npx ng build` OK (pre-existing CommonJS warnings only); `npx ng lint --quiet` clean.
  - Evidence re-run (Leader-inline, non-author, Node v26): `npx jest src/app/pages/results/pages/results-outlet/pages/results-notifications src/app/shared/services/api/results-api.service.spec.ts --silent --reporters=summary --no-coverage` → `Test Suites: 24 passed, 24 total` / `Tests: 1221 passed, 1221 total`; `npx ng lint --quiet` → `All files pass linting.` → **VERIFIED**.
  - Falsifier reds (Implementer, each mutation applied then restored):
    - (a1) swap two headers → `expect(headers).toEqual(COLUMNS)` "Expected - 1 / Received + 1"
    - (a2) dates as strings → `expect(sent.type).toBe(ExcelJS.ValueType.Date)` "Expected: 4  Received: 3"
    - (b) hard-code first phase → `expect(exportMock).toHaveBeenCalledWith(31)` "Expected: 31  Received: 30"
    - (c) `saveAs` in `finally` → `expect(saveAs).not.toHaveBeenCalled()` "Expected number of calls: 0  Received number of calls: 1"
    - (d) `@if (true)` → "does NOT render on the Settings route" received `<button aria-busy="false" data-testid="notifications-export" ...>`
    - (e) remove `[attr.aria-busy]` → `Expected: "true"  Received: null`
    - (f) `fileName(Number(phaseId), …)` → `ng build` "TS2345: Argument of type 'number' is not assignable to parameter of type 'string'." (the Jest filename test also went red — Jest was not fully green here, contrary to the falsifier's prediction; the build gate holds)
  - Coverage (touched): copy 100/100/100/100; workbook 100/100/100/100; component.ts stmts 86.73 / branches 69.09 / funcs 79.46 / lines 89.73 (≥ 50/60/60/60).
  - Environment class (`impeccable-bridge`): application list view (Operate), polish on an existing screen, existing tokens only; no detector run.
  - Reviewer verdict: **PASS** (lens checklist, medium). Summary: meets NEX-R-1, NEX-R-3 (file side) and design §6/§8/§9/NEX-DD-1; falsifiers trace to behavioural assertions; strings in the copy file; `auth` header via the existing interceptor; visual placement left to validation per the disqualifier.
  - runtime events: none.
- spawns: implementer 36 calls, 186 577 tokens, ended partial (assumptions-only `Not Done / Assumptions` field, no owed item, no blocker); reviewer 14 calls, 83 212 tokens, ended complete.
- **Not Done / Assumptions (verbatim from the Implementer):**
  - The workbook spec mocks `uuid` because exceljs pulls the ESM browser build, which this Jest setup cannot parse. It also reads the Blob with `FileReader` because jsdom's `Blob` has no `arrayBuffer()`.
  - The component spec mocks `./notifications-export.workbook` and `file-saver`. The workbook itself is verified in its own spec.
  - The phase name in the filename is `phase_name` from `phaseList`, falling back to the phase id if no match. The spec does not settle which name to use, so this is my reading.
  - Falsifier (d) mutated the outer `@if` rather than relocating the button; the assertion it exercises is the same.
  - Leader adjudication: no owed item and no blocker → not a continuation; carried here. The `phase_name` reading is surfaced to the user at the gate.
- ADVISORY (Reviewer, not gating):
  - Validation gap: `aria-busy` on a button is often not announced; confirm the busy state with a screen reader at `/akili-validate` (the visible "Exporting..." label likely carries it).
  - RELIABILITY: filename date uses `toISOString().slice(0,10)` (UTC); evening exports in the Americas get tomorrow's date. Suggest local date parts.
  - RELIABILITY: `phase_name` is not sanitized for `/ \ : * ?` before going into the filename.
  - READABILITY: two separate `from 'rxjs'` imports in the component.
  - READABILITY: response typed `any`; a typed `{ columns; rows: NotificationsExportRow[] }` envelope would match `src/CLAUDE.md` §21.3.
  - RISK (low): a 500 is detected only through the shape check; also check `status`/`statusCode`.
- Requirements covered: NEX-R-1 (both scenarios), NEX-R-3 file-level header/date cells, NFR accessibility (attribute level; announcement at validation).
- Decisions made: none beyond the assumptions above.
- Issues encountered: none.
- Running totals vs budget (design §13: 4 tasks / ~1 080 LOC / 6 review rounds): tasks closed 1; LOC 324 (T4); review rounds 1. Within budget.
