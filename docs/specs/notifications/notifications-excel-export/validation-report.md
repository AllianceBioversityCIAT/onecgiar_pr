# Validation Report — Notifications Excel Export

> **Verdict: WARN — code conforms, archive after the HITL checks.** All 4 tasks PASS. Every requirement clause has an owning task, code and automated evidence. No FAIL. Before archiving, the user still has to run 6 checks on TEST, which the spec itself sends to this pause (§8 "No automated check" rows, P-17, P-18, A-1, A-3). Until they run, NEX-R-3 file parity and the NFRs (performance, accessibility) stay **BLOCKED (HITL)**.

## 1. Document Control

| Field | Value |
|---|---|
| Spec path | `docs/specs/notifications/notifications-excel-export/` |
| Ticket | [P2-4275](https://cgiarmel.atlassian.net/browse/P2-4275) |
| Branch / HEAD | `qa-development-2026-ss` @ `5a327fe19` (base `60909b200`) |
| Commits audited | `210ee9120` (T4), `58baccf97` (T2), `ab7c72bf5` (Pivot), `fb2e34338` (T1), `cd45582d5` (T3), `5a327fe19` (docs) |
| Auditor | Claude Code, `opus` (T3), with no edits to production code. Implementer was `akili-implementer` (T2 `sonnet`), so author ≠ auditor holds |
| Deliverable / AI Agent | software / no, so there is no eval gate and no final look |
| `test-report.md` | absent (`/akili-test` not run). Coverage below comes from `execution.md` evidence plus the re-runs in §5 |
| Date | 2026-12-07 |

## 2. Summary

| Area | Result | Note |
|---|---|---|
| Task completion | PASS | 4/4 `[x]`, each with reds quoted and a non-author evidence re-run |
| File existence | PASS | Every file in design §7/§8 and tasks "Files (expected)" exists |
| Build integrity | PASS | Auditor re-ran all 6 commands, all green: server 434 tests, client 1 221 tests, tsc, eslint, ng lint, ng build |
| Requirement coverage | WARN | All clauses owned and tested. File-level parity, Lambda limits, SR announcement and A-1/A-3 are open at HITL |
| Code quality (4R) | WARN (advisory) | 1 doc-vs-code contradiction (500 message, design §6). The rest are advisories |
| Design conformance | PASS with drift recorded | Pivot (NEX-DD-4 rev 3) and the service split are documented. Two stale doc fields |
| Constitution impact | WARN | TRD has no entry for the new endpoint. This is pending work for `/akili-archive` |
| **Remediation items** | **8** (0 FAIL · 2 doc fixes · 6 HITL checks) | §11 |

## 3. Task Completion

| Task | Status | Evidence in `execution.md` | Result |
|---|---|---|---|
| NEX-T-1 rows SQL + mapper | `[x]` | Pivot Record (PROD diff 924/924), falsifiers (a)–(h) reds quoted, Leader re-run 9/407, Reviewer PASS | PASS. Falsifier (f) is guarded only by the SQL text, so the TEST check is owed (H-5) |
| NEX-T-2 visibility ids | `[x]` | Falsifiers (a)–(f) reds quoted, Node 20 re-run 8/375, two lens Reviewers PASS | PASS |
| NEX-T-3 endpoint + service | `[x]` | Falsifiers (a)–(f) reds quoted, re-run 11/434, boot smoke 401/400/200, Reviewer PASS | PASS. The DoD item "PR states `/api/bilateral/*` + Fetcher unaffected" stays open by design until the PR exists |
| NEX-T-4 button + workbook | `[x]` | Falsifiers (a)–(f) reds quoted, re-run 24/1221, Reviewer PASS | PASS. The visual placement check is owed at HITL (task disqualifier) |

## 4. File Existence

| Expected (design / tasks) | Present |
|---|---|
| `share-result-request/utils/notification-export.mapper.ts` + `.spec.ts` | ✅ |
| `share-result-request.repository.ts` (`getExportRows`, `getExportProjects`) + spec additions | ✅ |
| `share-result-request.service.ts` (`getExportRequestIds`) + spec additions | ✅ |
| `share-result-request/services/notifications-export.service.ts` + `.spec.ts` | ✅ |
| `share-result-request.controller.ts` (`@Get('export')`) + spec, `share-result-request.module.ts` (+ new `.module.spec.ts`) | ✅ |
| `results-api.service.ts` (`GET_notificationsExport`) + spec | ✅ |
| `internationalization/notifications-export.copy.ts` | ✅ |
| `results-notifications/notifications-export.workbook.ts` + `.spec.ts` | ✅ |
| `results-notifications.component.{ts,html,spec.ts}` | ✅ |
| Migration | none expected, none added ✅ |

The diff covers 20 code files (+2 235 / −2). No file outside the design's tree was touched.

## 5. Build Integrity

Auditor re-run on 2026-12-07 at HEAD `5a327fe19`. The server ran on Node 20 (`C:\nvm4w\nodejs`, per the run-level note), the client on Node 26.

| Command | Result |
|---|---|
| `npx jest src/api/results/share-result-request --silent --reporters=summary --forceExit` (server) | PASS: `Test Suites: 11 passed, 11 total` / `Tests: 434 passed, 434 total` |
| `npx tsc --noEmit -p tsconfig.json` (server) | PASS: no output |
| `npx eslint "src/api/results/share-result-request/**/*.ts" --quiet` (server) | PASS: no output |
| `npx jest …/results-notifications …/results-api.service.spec.ts --silent --reporters=summary --no-coverage` (client) | PASS: `Test Suites: 24 passed, 24 total` / `Tests: 1221 passed, 1221 total` |
| `npx ng lint --quiet` (client) | PASS: `All files pass linting.` |
| `npx ng build` (client) | PASS: `Application bundle generation complete. [95.481 seconds]`, exit 0 |
| Boot smoke (local → TEST) | PASS: recorded in NEX-T-3 (route mapped, no DI cycle, 401/400/200). Not repeated: it needs the user's token |

## 6. Requirement Coverage

Coverage is checked clause by clause. "Auto" means a Jest assertion named in `execution.md` that was seen red under its falsifier.

### NEX-R-1 — Export action

| Clause | Task | Code | Evidence | Result |
|---|---|---|---|---|
| Downloads `PRMS_Notifications_<phase>_<YYYY-MM-DD>.xlsx` | T4 | `results-notifications.component.ts` `onExportToExcel`, `notifications-export.copy.ts` `fileName` | Auto (filename test; build gate (f)) | PASS. Date is UTC (advisory A-2) |
| Loading state, disabled until done/failed | T4 | `exporting` signal, `[disabled]`, spinner, `finally` | Auto (e) | PASS |
| BUT NOT another phase | T4 | `phaseFilter` passed to `GET_notificationsExport` | Auto (b) | PASS |
| AND IT MUST be on the list view (Received and Sent), both directions | T4 + T2 | Button in the shared header row inside `@if (!isSettingsRoute)`; server merges both directions | Auto (d) + T2 tests | PASS. Visual placement is HITL **H-6** |
| BUT NOT on Settings | T4 | `@if (!isSettingsRoute)` | Auto (d) | PASS |
| Failure: toast, back to idle | T4 | `catch` → `PrToastService.add` (`globalUserNotification` is mounted in `app.component.html:91`), `finally` | Auto (c) | PASS |
| BUT NOT an empty or partial file | T4 | `saveAs` only on the success path; payload shape checked before the build | Auto (c) | PASS |

### NEX-R-2 — Rows are what the user can see

| Clause | Task | Evidence | Result |
|---|---|---|---|
| Admin: every Received-view request, `direction = all`, all statuses, `primary` per the view | T2 | Auto (c), identity test on the builder objects (a); `primary`-after-preparation is protected by builder identity, not by a row-level test (T2 advisory) | PASS |
| BUT NOT rows the admin view would not show | T2 + T3 | No re-filter downstream (T3 Reviewer, pointer 1); builders reused verbatim. The deep-merge of `obj_result` keeps `is_active` (`share-result-request.service.ts:1105-1118`, auditor read) | PASS |
| Non-admin: union of Received + Sent, overlap is `received` | T2 | Auto (d) | PASS |
| BUT NOT another program's requests | T2 | Auto (a). Scoping comes from `In(inits)` / `requested_by` | PASS |
| AND IT MUST NOT be limited to the first history page | T2 | Auto (b) (`select`/`where` only, no `take`/cursor) | PASS |
| Center-only: header-only workbook | T2 + T4 | Auto (f): empty map. Client builds the header from `columns` | PASS |
| Sender and receiver: 11484, `primary`, 10828, requester = receiver, BUT NOT a blank sender when a lead Center exists | T1 | Auto (a)(b)(c). The PROD diff agrees on 924/924. The requester = receiver branch has no PROD row (accepted, Pivot) | PASS |
| Empty phase: header only | T3 + T4 | Smoke 200 with `rows: 0`, `columns: 24` | PASS |

### NEX-R-3 — Columns

| Clause | Evidence | Result |
|---|---|---|
| One sheet `Notifications`, 24 headers in order | Server auto (e) + T3 (d). Client workbook read-back (a1) | PASS |
| Status ∈ Pending/Accepted/Rejected | Mapper tests. Statuses are pinned in a T3 service test. Any other id would pass its name through, which is unreachable today (advisory A-4) | PASS |
| `funding_source` ∈ W1/W2, W3/Bilaterals | SQL `IF(r.source = 'Result', …)` plus mapper test | PASS |
| Date cells; `response_date`/`responded_by_user` empty while Pending | Mapper tests; client (a2) `ValueType.Date` | PASS |
| `sender_type` ∈ Program/Center | Mapper type plus tests | PASS |
| BUT NOT emails, internal ids other than `notification_id`, or tokens | Auditor read: `NotificationExportRow` has no email, no `result_id` and no initiative ids. User names are `first_name last_name` | PASS |
| File opens in Excel and matches the manual export (§8 "No automated check") | — | **BLOCKED (HITL H-1)** |

### NEX-R-4 — Projects and owning Centers

| Clause | Evidence | Result |
|---|---|---|
| `short_name` list with owner acronyms in the same order, `; `-joined | Auto (h), (d). PROD 45/45 by content | PASS |
| Unresolvable owner keeps an empty slot and does not fail | Auto (d) (`IWMI; ; AfricaRice`, trailing `IWMI; `) | PASS |
| No project: both cells empty | Mapper test (`null`). Workbook writes `null` as a blank cell | PASS |
| A-1 meaning of "Center who mapped the project" (P-18 UNVERIFIED) | — | **BLOCKED (HITL H-3)** |

### NEX-R-5 — Auth and phase

| Clause | Evidence | Result |
|---|---|---|
| Missing or bad `version_id` → HTTP 400, not an envelope | Auto (a)(b). Smoke: 400 on missing and on `0` | PASS |
| BUT NOT a fallback to all phases | Validation throws before any read | PASS |
| No token → 401 | Smoke 401 (middleware property, §8) | PASS |

### NFRs

| NFR | Result |
|---|---|
| Performance < 10 s p95, payload < 6 MB, no N+1 | No N+1: PASS (T3 (c)). Time and payload on a real admin export: **BLOCKED (HITL H-2)**. The smoke ran on 0 rows only (1.42 s, 584 B) |
| Backwards compatibility | PASS: only new symbols were added. Existing endpoints and builders are unchanged (T2 disqualifier did not fire) |
| Security | PASS: JWT-gated, inbox visibility, ids bound as parameters. WARN on the 500 body (§7, D-1) |
| Accessibility | WARN: accessible name and `aria-busy` are present. The announcement is unverified (**H-4**) |
| Observability | PASS: one log line `user= version= rows= durationMs=`, no token or names (T3 (e); smoke log) |

## 7. Linting & Code Quality

The lint result is in §5. The 4R findings below are **advisory**, except D-1, which contradicts design §6.

| # | Lens | Finding | Source |
|---|---|---|---|
| D-1 | Risk | Design §6 says the 500 path returns "no internals", but `returnErrorRes` returns `error.message`. For a `QueryFailedError` that can carry SQL text. This is the project-wide pattern, not a regression. **Doc and code disagree**: correct the §6 wording or wrap the error | T3 Reviewer; auditor confirmed in `notifications-export.service.ts:121-123` |
| A-1 | Reliability | `aria-busy` on a button is often not announced. The text swap to "Exporting..." is not in a live region | T4 Reviewer; auditor read of the template |
| A-2 | Reliability | The filename date uses `toISOString().slice(0,10)` (UTC), so an evening export in the Americas gets tomorrow's date. `phase_name` is not sanitized for `/ \ : * ?` | T4 Reviewer; auditor confirmed |
| A-3 | Readability | Two `from 'rxjs'` imports in the component. The response is typed `any` | T4 Reviewer |
| A-4 | Reliability | `STATUS_BY_ID[...] ?? row.status_name` could print `Draft` if visibility ever widens. `directions.get(...) ?? 'received'` hides an id/row mismatch | T1/T3 Reviewers |
| A-5 | Readability | Ids are chunked in both the service and the repository | T3 Reviewer |
| A-6 | Performance | The received and sent finds run in series. EXPLAIN the admin unpaged OR query on TEST | T2 Reviewer |
| A-7 | Reliability | The client's ISO regex turns any string cell shaped like an ISO date-time into a date cell, including free text such as a title. Negligible in practice | auditor |
| A-8 | Reliability | Dates reach Excel as UTC instants (exceljs). The manual export may show DB-local time. Compare at H-1 | auditor |

## 8. Design Conformance

| Item | Result |
|---|---|
| NEX-DD-1 JSON + client workbook | Conforms |
| NEX-DD-2 reuse builders, ids only, unpaged | Conforms (`share-result-request.service.ts:1043-1085`) |
| NEX-DD-3 one SQL + bulk projects + pure mapper | Conforms. Lead Center is a single pick per result (N-2, `rn = 1`) |
| NEX-DD-4 rev 3 approving/requester + Center fallback | Conforms. The drift from rev 2 is recorded (Pivot Record, user decision) |
| NEX-DD-5 required `version_id` | Conforms |
| Service split (`NotificationsExportService`) | Recorded in tasks §2A and applied to design §4/§7 at T3 |
| Proposal alignment | Intent, scope and non-goals hold. The deviations (client-built workbook, 24 columns) are recorded in the proposal's "Superseded in part" row |
| Visual reference | None was supplied (proposal), so the UI is judged against `docs/ux-ui/design.md` only |

**Cross-document figure check**

| Figure | Documents | Finding |
|---|---|---|
| 24 columns = 22 + `direction` + `bilateral_project_centers` | requirements, design, proposal (superseded row), code | Consistent |
| Manual export "938 rows × 22 cols" (req §4) vs "937 rows" (execution, Pivot) | requirements, execution | Consistent if 938 counts the header row. Not stated; low risk |
| 584 / 924 vs 639 rows | design P-15 and §14, execution | Consistent: 584 of the common rows, 639 over the whole draft phase |
| "45 / 45 match … except 4 multi-project rows" | requirements A-5, design P-16 | Wording only: the 4 match by content, not by order. Not a contradiction |
| Budget ~1 080 LOC (design §13) / ~1 200 (tasks) vs **2 235** actual | design, tasks, execution | Overrun escalated and approved by the user ("si continua") |
| Ticket "none yet" | `requirements.md:18`, `proposal.md:16` vs tasks/execution P2-4275 | **Stale field (D-2)**: fix `requirements.md` |

**Design Review (UI)**

| Field | Value |
|---|---|
| Scope | One secondary button in an existing header row (Operate page mode, existing tokens, `hlmBtn variant="outline"`) |
| Skill source / engine | Not probed. Detector rows read `Unevaluated (engine not run at this validation)` |
| First-visit pass | None: no browser automation was run, so the gate reads **WARN (unverified first visit)** until the user does the manual check in H-6 |
| Critique | Code read only. The button uses existing tokens and Spartan `hlmBtn`. It replaces the empty `flex-1` spacer, so on narrow widths the button and toggle wrap (`flex-wrap`). Spinner is `aria-hidden` |

## 9. Test Evidence Summary

| Suite | Tests | Source |
|---|---|---|
| Mapper (`notification-export.mapper.spec.ts`) | 21 | T1 |
| Repository additions | 13 | T1 |
| Service `getExportRequestIds` | 8 | T2 |
| `NotificationsExportService`, controller, module metadata | T3 additions (folder total 434) | T3 |
| Client workbook, component, API | 24 suites / 1 221 tests (dir run) | T4 |
| Coverage of touched client files | copy 100, workbook 100, component lines 89.73 / branches 69.09 (≥ 50/60/60/60) | T4 |
| Manual | Boot smoke 401/400/200 (T3) | T3 |

No `PRODUCT_BUG` and no `AUTOMATION_DEFERRED` entries. `test-report.md` is missing, which is acceptable for this spec: each task carried its own falsifiers, and §8 of the requirements names the manual checks.

## 10. Agent Guide / Constitution Impact

| Item | Result |
|---|---|
| `## Constitution Impact` in `execution.md` | None recorded. The change adds no module and moves no boundary |
| Public surface | New endpoint `GET /api/results/request/export`. `docs/trd/trd.md` has no entry for it → **WARN, pending for `/akili-archive`** (TRD sync) |
| Pending items for `staging` (from execution) | `akili doctor --agents --fix`; Skill Map `nestjs-expert` → `nestjs-feature` + `nestjs-testing` (+ `nestjs-data`) |

## 11. Remediation

| # | Kind | Action | Owner | Blocks archive? |
|---|---|---|---|---|
| D-1 | Doc fix | Design §6 Errors: change "no internals" to the real behavior (`error.message` from `returnErrorRes`, project-wide), or wrap the error in the service | dev | No (WARN) |
| D-2 | Doc fix | `requirements.md:18` Ticket → P2-4275 | dev | No |
| H-1 | HITL | TEST, admin, Reporting 2026: export and compare with a fresh run of the manual query. Check the `notification_id` set, sender/receiver per id, the 24 headers, that the file opens in Excel, and date cells (A-8) | Santiago | **Yes** |
| H-2 | HITL | Same run: endpoint time < 10 s and payload < 6 MB (P-17). Optional EXPLAIN on the admin OR query (A-6) | Santiago | **Yes** |
| H-3 | HITL | Confirm A-1 (P-18, meaning of the project Center) and A-3 (column positions) with Nicoleta | Santiago + Nicoleta | **Yes** |
| H-4 | HITL | Screen reader: is "Exporting..." / busy announced? If not, add a polite live region (A-1) | Santiago | No (WARN) |
| H-5 | HITL | TEST: run `getExportRows` logic for results with ≥ 2 active lead/primary `results_center` rows (`lead_center_candidates` in `t1-parity/p15_p16_draft_export.sql`). Check row count = distinct ids | Santiago | No (unit test guards the SQL text; read-verified) |
| H-6 | HITL | Look at the button in the header row on desktop and a narrow width (task disqualifier, design gate first visit) | Santiago | No (WARN) |

Advisories A-2..A-8 are optional and can go in a follow-up. A-2 (UTC date, filename sanitizing) is the one worth doing before release.

## 12. Archive Readiness Recommendation

**Not yet. Archive after H-1, H-2 and H-3 are recorded here as done.** The code is conforming, and D-1/D-2 are two-line doc fixes. Once the three blocking HITL checks pass (and H-4/H-6 are recorded or accepted as WARN), run:

```text
/akili-archive notifications/notifications-excel-export
```

At PR time, the NEX-T-3 DoD still requires the PR description to say that `/api/bilateral/*` and the Fetcher are unaffected (AGENTS.md §6).
