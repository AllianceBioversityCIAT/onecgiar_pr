# Validation Report — Contribution decision authorization (ITSM-1529 E)

**Verdict: PASS with 2 WARN, both accepted. Ready for `/akili-archive bugfix/contribution-decision-authorization`.**

## 1. Document Control

| Field | Value |
|---|---|
| Spec Path | `bugfix/contribution-decision-authorization` |
| Type | Bug (security / authorization), Bug Mode |
| Validated at | `qa-development-2026-ss` @ `9eb9ea318` (fix `d7eef5a1b`, docs `73a1fe371`); `staging` @ `551f87bfe` contains all three |
| Date | 2026-12-02 |
| Validator | Leader session on `opus` (T3). The Implementer ran on `sonnet` and the Reviewers on `opus` (execution.md), so author ≠ auditor holds for the implementation |
| AI Agent | no (absent row → `no`) |
| Deliverable | software |
| Inputs | proposal, requirements, design, tasks, execution (incl. *Gate closure*). No `test-report.md`; coverage evidence comes from the CDA spec cases and the PRTest manual checks |

## 2. Summary

| Area | Result |
|---|---|
| Tasks | PASS: T-1 and T-2 `[x]` with execution entries and evidence |
| Files | PASS: every design file exists and is changed as planned |
| Build integrity | PASS: eslint quiet, `tsc --noEmit` exit 0, CI green on Node 20 |
| Requirement coverage | PASS: R-1..R-8 and AC-1..AC-14 owned by named tests, and the env-dependent ones were also run on PRTest |
| Design conformance | PASS: guard order, messages and the conditional write match design §2/§4/§5 |
| Rollout | WARN: delivered by direct merge to `staging` instead of a PR (team practice: PRs go `staging` → `master` only) |
| Local suite | WARN: one untouched load-order spec fails locally on Node 26. Environment only; green on CI |

## 3. Task Completion

| Task | Status | Evidence | Result |
|---|---|---|---|
| CDA-T-1 Regression and matrix tests | `[x]` | Red on `d437b2089` per behavioural assertion; clause map in execution.md | PASS |
| CDA-T-2 Guard plus conditional write | `[x]` | Reviewer PASS ×2 (lens mode); CI on Node 20 green at `8f9a6e548`; PRTest *Gate closure* | PASS |

## 4. File Existence

| File | Expected | Present |
|---|---|---|
| `share-result-request.service.ts` | modified: guard, 404, conditional write | ✅ |
| `share-result-request.controller.ts` | modified: Swagger 404/409 | ✅ (also confirmed live in PRTest `api-json`) |
| `share-result-request.service.spec.ts` | modified: CDA cases | ✅ |
| `contribution-decision-notification.spec.ts` | modified: mocks only | ✅ |
| Migrations, DTO, entity | none (design: no schema change) | ✅ none |

## 5. Build Integrity

| Check | Command | Result |
|---|---|---|
| Lint (touched files) | `npx eslint <4 files> --quiet` | PASS, no output |
| Type-check | `npx tsc --noEmit -p tsconfig.json` | PASS, exit 0 |
| Folder tests (local, Node 26.13.1) | `npx jest src/api/results/share-result-request` | 366/367. The failure is `primary-program-request.load-order.spec.ts`, which loads `app.module` and hits the Node 26 `SlowBuffer` error recorded in the T-2 deferral. Untouched by this spec |
| Full suite and coverage (CI, Node 20.13.1) | `reporting-tool-dev-cicd` backend job: eslint + `npm run test:cov -- --ci` | PASS at `8f9a6e548` (contains `d7eef5a1b`) |
| Migrations | n/a | No entity change |

## 6. Requirement Coverage

| Requirement | Clauses | Automated | Manual (PRTest, 2026-12-02) | Result |
|---|---|---|---|---|
| R-1 Authorized users only | non-member 403 + `BUT` no writes/notification + status 3; member; admin | CDA-TEST-1, TEST-2, TEST-6 (V1+V2) | 403 from a non-admin account with no role on INIT-13 (req 1066 stayed pending); admin decline 200 (req 192) | PASS |
| R-2 Deciding initiative from the stored row | owner-side ToC, `BUT` shared-only 403; NULL id; inactive role/initiative | CDA-TEST-1, TEST-2 | — (logic only) | PASS |
| R-3 Decided once | re-decide 409 `BUT` nothing written; cancelled/draft | CDA-TEST-3 | 409 on accepted req 4977 (stayed status 2); repeat and flip on 192 → 409 ×2 | PASS |
| R-4 Only 2 or 3 | 1/4/missing → 400, `AND IT MUST NOT` write | CDA-TEST-3 | status 99 → 400 on V1 and V2 | PASS |
| R-5 Stored row decides | unknown id 404; mismatched result → 400 | CDA-TEST-4 | unknown id → 404 on V1 and V2 | PASS |
| R-6 Concurrency | exactly one wins, `BUT` loser has no side effects/notification | CDA-TEST-5 (conditional write) | parallel V1+V2 on req 409 → one 200, one 409. Confirms P-9 (mysql2 `affected`) on the real driver | PASS |
| R-7 V1/V2 parity | every rule on both | every CDA case runs twice | 404, 400, 409 and the race on both versions | PASS |
| R-8 Nothing else changes | member happy path, primary flow | existing specs (TEST-6), CI green | — | PASS |
| NFR Security | checks before any write (PRD AC-3) | guard before `update` | 403/409 left rows unchanged | PASS |
| NFR Privacy | refusal messages name no initiative, user or title | message literals in design §4 | observed messages match | PASS |

Every scenario and `BUT` / `AND IT MUST` clause is owned by a named task (tasks.md §5 clause table). No `test-report.md` was produced; no `/akili-test` run was required by the spec.

## 7. Linting & Code Quality

No spec violations. **Advisory (4R, carried from execution.md, not gating):**

| Lens | Note | Disposition |
|---|---|---|
| Risk | A missing id returns 404 before authorization, so an authenticated user can probe whether an id exists | Accepted (design §5 amendment); low |
| Risk | The create path (`POST request/create/:resultId`) has no requester check | Open follow-up, tasks §7 → new ticket |
| Reliability | `handleRequestApproval` after the winning write is not transactional | Deferred by design (DD-3) |
| Reliability / Resilience | `not_found` is logged for both the 404 and the inactive-result 400 | Not split; would need a design amendment |
| Readability | Two message literals could be constants; the reason union could be a type alias | Optional cleanup |

## 8. Design Conformance

- Guard order (400 invalid → 403 → 409 not pending → 400 result not found), messages and status codes match design §4 word for word. The PRTest responses confirm the order: an admin got 400 before 409 on a pending row given status 99.
- The conditional write `update({id, request_status_id: 1, is_active: true}) → affected === 1` matches DD-3/§5. The real-driver race confirms it.
- The DD-2 deciding initiative is confirmed live: request 1066 (`is_map_to_toc = 0`) is decided by `shared_inititiative_id` 13, and a caller without INIT-13 got 403.
- Proposal alignment: intent ("only addressees or admins decide; a decision is final") and non-goals (create path, schema) hold.
- Cross-document figures: 8 requirements, 14 ACs, 2 tasks and the 74 CDA cases agree across requirements, tasks and execution.md. The LOC overrun (+1080 against the revised ~1000) is recorded and was accepted by the user at the T-2 gate.

## 9. Test Evidence Summary

| Source | What it proves |
|---|---|
| CDA cases (74, V1+V2) | Every AC, red before the fix, green after |
| CI Node 20 at `8f9a6e548` | Full server suite and coverage thresholds green with the fix |
| PRTest Swagger | The deployed build contains the fix |
| PRTest manual checks | 404, 400, 409, 200, the race and the 403 against the real database. Data written: requests 192 and 409 declined (declared in execution.md) |

## 10. Agent Guide / Constitution Impact

No `## Constitution Impact` notes. No module boundary or public payload changed: the endpoint and DTO are the same, and only refusal codes were added. No guide sync is pending.

## 11. Remediation

| # | Item | Severity | Action |
|---|---|---|---|
| 1 | Rollout box "One PR targeting `staging`" | WARN | Delivered by direct merge to `staging` (`551f87bfe`), per the team's flow. Mark it as satisfied-by-merge at archive |
| 2 | Local Node 26 load-order failure | WARN | Environment only; no action in this spec. Developer tooling: install Node 20 locally (nvm-windows) |
| 3 | Create-path requester check | Follow-up | Open a separate ticket (tasks §7) |
| 4 | Reporter's SP07/SP09/SP12 memberships | Admin, not code | Remove before replying on ITSM-1529 |

## 12. Archive Readiness Recommendation

**Ready.** All tasks are `[x]`, there is no FAIL, and both WARNs are accepted with a disposition. Next:

```text
/akili-archive bugfix/contribution-decision-authorization
```
