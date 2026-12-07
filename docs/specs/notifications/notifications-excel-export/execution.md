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

### NEX-T-2 — Visible request ids for the export (inbox parity) — PASS

- Final status: **PASS** (attempt 1 of 1). Date: 2026-12-07.
- Skills: `nestjs-feature`, `nestjs-testing`, `tdd` (deviation: `nestjs-expert` retired, see run-level notes). Effort: high (authorization surface).
- **Attempt 1**
  - Files changed: `onecgiar-pr-server/src/api/results/share-result-request/share-result-request.service.ts` (+64: exported type `ExportRequestDirection`, public `getExportRequestIds`, private `findExportRequestIds`), `share-result-request.service.spec.ts` (+224: `describe('NEX-T-2 …')`, 8 tests; fake `find` evaluates the where-array against fixture rows). No constructor change; builders untouched (disqualifier not fired).
  - Implementer verification (Node v26): target spec 207 passed; `tsc --noEmit` clean; eslint clean; full folder 1 failed / 7 passed suites — `primary-program-request.load-order.spec.ts` `TypeError: Cannot read properties of undefined (reading 'prototype')` at `buffer-equal-constant-time/index.js:37` while loading `@nestjs/jwt`.
  - Evidence re-run (Leader-inline, non-author, Node v20.20.2 from `C:\nvm4w\nodejs`): `npx jest src/api/results/share-result-request --silent --reporters=summary --forceExit` → `Test Suites: 8 passed, 8 total` / `Tests: 375 passed, 375 total`; `npx tsc --noEmit -p tsconfig.json` → no output; `npx eslint "src/api/results/share-result-request/**/*.ts" --quiet` → clean → **VERIFIED**. The Implementer's single red is a Node v26 environment failure, not this diff (probe: same tree green under Node v20).
  - Red run: stub returning an empty `Map` → 6 of 8 tests red (e.g. `Expected length: 2 / Received length: 0`, `Expected: 250 / Received: 0`); the Center-only and empty-phase tests are trivially green against the stub, so falsifier (f) is their proof.
  - Falsifier reds (each mutation applied then restored, file byte-identical after):
    - (a) where `[{ is_active: true }]` → `expect(received).toHaveLength(expected)` "Expected length: 5 / Received length: 1"
    - (b) `take: 20` → `expect(Object.keys(arg).sort()).toEqual(['select', 'where'])` `+ "take",`
    - (c) admin no early return → `expect(jest.fn()).not.toHaveBeenCalled()` "Expected number of calls: 0 / Received number of calls: 1"
    - (d) sent overwrites received → `- "7": "received", / + "7": "sent",`
    - (e) phase dropped from sent call → `toHaveBeenCalledWith` `- "version_id": 8,`; `version_id` stripped from first where entry → `expect(entry.obj_result.version_id).toBe(VERSION)` "Expected: 8 / Received: undefined"
    - (f) Center-only scope bypass → `- Map {} / + Map { 1 => "received", 2 => "received", 3 => "received", 5 => "received", 7 => "received", 8 => "received", }`
  - Reviewer verdicts (parallel lens mode, authorization surface): **conformance + RISK: PASS** (no issues; phase filter reaches every where entry; non-admin scoping by `In(initiatives)` and `requested_by`; admin parity keeps the `primary`-in-preparation exclusion; no-role user falls to the scoped path; no string interpolation). **conformance + RELIABILITY/READABILITY: PASS** (no issues; tests not tautological; `jest.clearAllMocks()` keeps spy results per test).
  - runtime events: none.
- spawns: implementer 29 calls, 154 640 tokens, ended complete; reviewer (risk) 11 calls, 70 587 tokens, ended complete; reviewer (reliability) 12 calls, 70 821 tokens, ended complete.
- Implementer assumptions (carried): a Center-only non-admin still runs both finds with the builders' `In([])` (matches the inbox; empty map, no short-circuit). `ExportRequestDirection` is exported for NEX-T-3.
- ADVISORY (not gating):
  - RISK: the builders' pending entries carry no `request_type` filter, so pending `primary` rows appear exactly as in today's inbox (parity). **Forward pointer to NEX-T-3:** do not re-filter rows downstream of `getExportRequestIds`; parity depends on it.
  - RELIABILITY: the fake `find` ignores `obj_result.is_active` and the `status_id: Not(In(PRIMARY_PREPARATION_STATUS_IDS))` condition; the `primary`-after-preparation rule is protected by the identity test, not the row-level test.
  - PERF: received and sent finds run in series; the inbox convention (PERF-DD-1) is `Promise.all`. **Forward pointer to NEX-T-3 / rollout:** EXPLAIN the admin unpaged OR query on TEST.
  - READABILITY: `findExportRequestIds(built: { pendingOwner: any; … })` could use `ReturnType<…buildWhereReceivedConditions>`.
  - RISK: `jest.spyOn(service, 'buildWhere*')` not restored inside the describe (harmless with `clearAllMocks` + per-test module).
- Requirements covered: NEX-R-2 admin, non-admin, Center-only scenarios, empty phase at id level.
- Decisions made: none.
- Issues encountered: Node v26 on the default PATH breaks `@nestjs/jwt` loading in one suite; server verification runs on Node v20.
- Running totals vs budget (4 tasks / ~1 080 LOC / 6 review rounds): tasks closed 2; LOC 612 (T4 324 + T2 288); review rounds 3 (T4 1, T2 2 parallel lenses). Within budget.

## Pivot Record: NEX-T-1

- Date: 2026-12-07. Task NEX-T-1 marked `[~]` before any code change (step 1 only ran). No rework attempt consumed.
- **Evidence run.** The user ran `t1-parity/p15_p16_draft_export.sql` read-only on **PROD** (the task text says TEST; a read-only SELECT on PROD compares like with like, since the manual export also came from PROD). `[0a]` returned exactly one row: `version.id = 8`, `Reporting 2026`, `phase_year 2026`, active. `[0c]`: `version_id 8`, `active_requests_in_phase 982`. `[1]` exported to `Notifications_20261207.csv` (982 rows). `[2]` probe `W-D-0523`: project 1168 `short_name = 'W-D-0523'`, `external_project_id = 1577`, `external_code = 'W-D-0523'`, IWMI; project 208 `short_name = 'W-D-0523-DIWASA - Phase II'`, `external_code = 'W-D-0523'`.
- **Diff.** Leader-inline Node script (scratchpad `cmp.js`/`cmp2.js`/`cmp3.js`), manual `Notifications_20260103_SS.csv` (937 rows, Reporting 2026, exported 2026-12-03) vs draft (982 rows, 2026-12-07), per `notification_id`. All ids of the phase on both sides → the disqualifier's "inconclusive" clause does not apply.
  - Id set: 924 common, 13 only manual (all `contribution`/Pending), 58 only draft (54 Pending, 3 Draft, 1 Accepted; earliest `sent_date` 2026-10-30). Consistent with a 4-day gap plus the `primary`/Draft scope note; not a rule mismatch.
  - **P-15 / sender-receiver (N-3, whole rule): REFUTED, systematic.** `receiver_program_code` differs on **584 / 924**, `sender`/`sender_program_code` on 585. All 584 are `contribution`, `is_map_to_toc = 0`, `requester = shared`, `approving = owner`. The manual export uses **receiver = `approving_initiative`, sender = `requester_initiative`** on 924 / 924 common rows. The draft (design P-11, inbox rule) uses receiver = `shared` when `!is_map_to_toc`, which agrees only when the owner requested (325 rows) and on the 14 `primary` + 1 other row.
  - Whole phase (draft, 982): `requester = shared, approving = owner` on 639 rows (596 Pending, 39 Accepted, 4 Rejected); `requester = owner, approving = shared` on 325; `is_map_to_toc = 0` on every row, so the ToC branch of P-11 never fires in Reporting 2026.
  - Center fallback: 15 Center rows, 14 agree. 10828 (requester NULL, owner SP09, shared SP06): manual `Center`, draft `Program` (the N-1 case).
  - **P-16 / project code: CONFIRMED = `clarisa_projects.short_name`.** All 45 manual rows with projects match `short_name` except 4 multi-project rows that differ only in order (manual order is not project-id order). `external_code` also fails on 10173 (`N-343005-GAIA Phase II` vs `N-343005`); `external_project_id` fails on 42.
  - Other: 8 statuses Pending→Accepted (time gap); 3 `lead_center` blank in manual, filled in draft (10900, 10452, 10453: N-2 picks a lead where the manual query found none).
- **Disqualifier fired** (copied): "the TEST diff shows the manual export's sender/receiver differ from the inbox rule on more than isolated rows … Stop, Pivot, ask the user, and do not patch the mapper to fit."
- **Leader hypothesis (UNVERIFIED — confirm at source before relying on it):** for the 639 rows where the shared program is the requester, the inbox `pendingOwner` entry (`shared_inititiative_id ∈ my inits AND is_map_to_toc = false`, `share-result-request.service.ts:~1126`) puts the request in the **requester's** Received tab, and the approving owner sees it only under the ToC branch, which never fires in 2026. If so, the export question exposes an inbox scoping question, possibly related to P2-4259 (request creation does not check who is requesting). Not investigated further; out of this spec's scope until the user decides.
- **Alternatives presented to the user:** (A) receiver = `approving_initiative`, sender = `requester_initiative` (manual parity, 924/924); (B) keep the inbox rule P-11 (parity with what the user sees in the inbox; 584 rows disagree with the manual file Nicoleta used); (C) investigate the inbox first (spike), then decide.
- Status: **stopped, awaiting the user's decision.** No spec documents amended yet; NEX-T-3 stays blocked behind NEX-T-1.
- **User decision (2026-12-07):** "Approving/requester (manual)" — receiver = `approving_initiative`, sender = `requester_initiative`, lead Center fallback when the requester is NULL or equals the receiver.
- **Spec amended (Pivot step 3, by an Implementer spawn, 47 calls, 131 439 tokens, ended complete):** `requirements.md` (Glossary, §4 cite `:1029-1143` = N-4, NEX-R-2 "Sender and receiver" with cases 11484/10828, NEX-R-4 `short_name`, §8 row, A-4/A-5, amendment row), `design.md` rev 3 (P-11 = visibility only, P-12 + 10828, P-15 replaced/VERIFIED 924/924, P-16 VERIFIED, count 16/2, §7 repository/projects/mapper rows, NEX-DD-4 rewritten with Rule/Why/Rejected/History, §12, §14 open gaps incl. the inbox `~:1126` hypothesis), `tasks.md` (pre-flight T1 step 1 `[x]`, §2A N-1 superseded, N-3/N-4 done, NEX-T-1 description/implements/falsifiers (a)–(c) rewritten + new (h) `short_name` vs `external_code` case 10173, disqualifier, DoD 1 and 3 `[x]`). Correction Closure: forward sweep (`P-15|N-1|bilateral-created|owner program|receiver = shared|shared side|deciding side|external_project_id|external_code|1029-1110|who must act|UNVERIFIED`) and backward sweep (`NEX-DD-4|NEX-R-2|P-11|P-15|P-16`) clean except historical `judgment.md` lines 16/42/82/84/85 (not edited) and the `t1-parity/` run artifacts (old rule, kept as evidence). Leader read the `git diff` (51+/42−): every removal intended.
- Leader-added, `[advisory-grade]`: approving NULL → receiver falls back to the P-11 side (none in Reporting 2026). Not evidence-backed: the "requester equals receiver → Center" branch (no PROD row exercises it).
- Status: **awaiting the user's approval of the amended spec** (Pivot step 4).
- **Pivot approved by the user (2026-12-07):** "Approve and resume T1", including both Leader additions. NEX-T-1 resumes.

### NEX-T-1 — Export rows SQL, projects read, and pure row mapper — PASS

- Final status: **PASS** (attempt 1 of 1 after the Pivot; step 1 recorded above and in the Pivot Record). Date: 2026-12-07.
- Skills: `nestjs-data`, `nestjs-testing`, `tdd` (deviation: `nestjs-expert` retired; `nestjs-data` fits raw-SQL repository work). Effort: high (post-Pivot, rule refuted twice).
- **Attempt 1**
  - Files changed: `onecgiar-pr-server/src/api/results/share-result-request/utils/notification-export.mapper.ts` (new) + `.spec.ts` (new, 21 tests); `share-result-request.repository.ts` (+159, methods `getExportRows`, `getExportProjects` and an import; nothing removed); `share-result-request.repository.spec.ts` (+13 tests). 991 insertions total.
  - Implementer verification (Node 20): folder jest 9 suites / 407 tests pass; `tsc --noEmit` exit 0; eslint exit 0.
  - Evidence re-run (Leader-inline, non-author, Node 20): `npx jest src/api/results/share-result-request --silent --reporters=summary --forceExit` → `Test Suites: 9 passed, 9 total` / `Tests: 407 passed, 407 total`; `npx tsc --noEmit -p tsconfig.json` → exit 0; `npx eslint "src/api/results/share-result-request/**/*.ts" --quiet` → exit 0 → **VERIFIED**.
  - Falsifier reds (each mutation applied, then restored byte-identical):
    - (a) old P-11 receiver rule → 11484 test `Expected: "SP12"  Received: "SP08"` (also requester=receiver test `Expected: "Center"  Received: "Program"`); 2 failed
    - (b) `senderIsCenter = false` → `Expected: "Center"  Received: "Program"` (`primary`, 10828, requester=receiver, no-lead-Center tests); 4 failed
    - (c) superseded N-1 (owner program as sender when requester NULL) → 10828 `Expected: "Center"  Received: "Program"`; 3 failed
    - (d) `centers.filter(Boolean)` → `Expected: "IWMI; ; AfricaRice"  Received: "IWMI; AfricaRice"`; trailing slot `Expected: "IWMI; "  Received: "IWMI"`; 2 failed
    - (e) swap `sender` / `sender_program_code` in the constant → "lists the 24 headers in the spec order" `- Expected - 1 / + Received + 1`
    - (f) remove `WHERE l.rn = 1` → `Expected pattern: /WHERE l\.rn = 1/` (SQL-text assertion; see open gap below)
    - (g) `string` into `sent_date` → `tsc` `error TS2322: Type 'string' is not assignable to type 'Date'.`; ts-jest also fails to compile (Jest NOT green: stricter than the falsifier predicted)
    - (h) mapper reads `external_code` → 10173 `Expected: "N-343005-GAIA Phase II"  Received: "N-343005"`; SQL select with `cp.external_code` → `Expected pattern: not /external_code|external_project_id/`
  - Reviewer verdict: **PASS** (lens checklist, high). Summary: matches design rev 3 and requirements as amended 2026-12-07; NEX-DD-4 implemented exactly; real PROD cases 11484 / 10828 / `primary` / 10173 agree; NEX-R-3 and NEX-R-4 met; ids bound and chunked at 1 000 with no status/type/version filter (NEX-T-2 parity pointer met). Named conformance check on the Pivot amendments: passed.
  - Reviewer adjudications: (1) falsifier (f) is a **spec gap**, not a defect (no DB in unit tests); the property was checked by reading the SQL (every other join 1:1 on a PK; `rn = 1`). (2) Status pass-through for ids other than 1/2/3 never reaches the export (builders yield only 1 and 2/3). (3) `null` empty cells conform; the Leader checked `notifications-export.workbook.ts:11-12` writes `null` as a blank cell.
  - runtime events: none.
- spawns: implementer 45 calls, 178 665 tokens, ended partial (assumptions-only, no owed item, no blocker); reviewer 18 calls, 97 234 tokens, ended complete.
- **Not Done / Assumptions (verbatim from the Implementer):**
  1. Active-result filter. `getExportRows` keeps `INNER JOIN result r ... r.is_active = 1`, as in NEX-R-2 and the PROD-validated draft SQL. There is no status, type or version filter (asserted in the spec), per the forward pointer. An active request on an inactive result would not return a row.
  2. Mapper signature. `mapNotificationExportRow(row, projects, direction, { centerIndex, centerAcronymByCode })`; `direction` comes from the caller. Dates are `Date | null` (the raw row accepts `Date | string`).
  3. Status mapping. Request status ids 1/2/3 map to Pending/Accepted/Rejected; any other id passes the status name through (for example a draft). `response_date` and `responded_by_user` are null only when the status is Pending.
  4. Lead-Center subquery. The lead-Center CTE is restricted to the requested results through a subselect on `share_result_request`, so `getExportRows` binds the id chunk twice: `[chunk, chunk]`.
  5. Owner Center without an acronym. A project whose owner resolves to a code with no acronym in the injected map gets an empty slot. NEX-T-3 must load `ClarisaInstitution` acronyms into that map.
  6. Empty cells are `null`. No linked projects gives `null` in both cells, not an empty string.
  7. Line endings. The new files and the appended spec use CRLF to match the working tree.
  - Leader adjudication: no owed item, no blocker → not a continuation; carried here.
- **Open gap (falsifier (f)):** "one row per request id" is guarded by the SQL text only. **Forward pointer to validation:** on TEST, run `getExportRows` for ids whose result has two or more active lead/primary `results_center` rows (find them with `lead_center_candidates` from `t1-parity/p15_p16_draft_export.sql`) and assert row count = distinct ids.
- ADVISORY (not gating):
  - RELIABILITY: `STATUS_BY_ID[...] ?? row.status_name` could print `Draft` if visibility ever widens. **Forward pointer to NEX-T-3:** pin visible statuses to 1/2/3 in a service test (or map unknown ids to null).
  - RESILIENCE: `getExportProjects` does not filter `clarisa_projects` by an active flag (matches design §7 and the PROD diff 45/45).
  - RISK — **forward pointer to NEX-T-3:** `centerAcronymByCode` must come from `ClarisaCenter` ⨝ `ClarisaInstitution`; if missing, every owner slot is silently empty. Add a NEX-T-3 test with a populated map.
  - [advisory-grade] approving-NULL fallback implemented as written, covered by two tests; unexercised by Reporting 2026 data.
  - READABILITY: the lead-Center subselect does not filter `sr0.is_active` (the outer WHERE does); add a comment.
- Requirements covered: NEX-R-3 (all clauses), NEX-R-4 (three scenarios), NEX-R-2 "Sender and receiver" (rev 3).
- Decisions made: none beyond the Pivot (recorded above).
- Issues encountered: none.
- Running totals vs budget (design §13: 4 tasks / ~1 080 LOC / 6 review rounds; tasks.md §7: ~1 220 LOC, T1 ≈ 450): tasks closed 3 of 4; **LOC 1 603** (T4 324 + T2 288 + T1 991) with NEX-T-3 (≈ 210) still open; review rounds 4 of 6. **Budget tripwire fired on LOC:** +48 % over design (~1 080) and +31 % over the tasks estimate (~1 220) before NEX-T-3. Cause: T1 is 991 vs ≈ 450 estimated — 34 tests (21 mapper + 13 repository) carrying the eight falsifiers and the four real PROD cases added by the Pivot, plus about 160 production lines of SQL. Escalated to the user at this gate; not auto-approved.
