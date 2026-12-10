# Validation Report — KP repository title exempt from the 30-word cap (ITSM-2132)

## Document Control

| Field | Value |
|---|---|
| Spec Path | `bugfix/kp-repo-title-word-limit` |
| Branch / HEAD | `feature/itsm-2132-kp-title-word-limit` @ `6c3be73f7` (4 commits on `origin/staging` `53a72a23f`) |
| Date | 2026-12-10 |
| Auditor | Claude Code `opus` (T3). The Implementers were `sonnet`, so author ≠ auditor holds |
| Inputs | `proposal.md`, `requirements.md`, `design.md`, `tasks.md`, `execution.md`. No `test-report.md` exists (Lite / Bug Mode); the test evidence comes from `execution.md` plus the Leader re-runs |

## Summary

**Verdict: PASS with 1 WARN. Ready to archive.**

| Area | Result |
|---|---|
| Tasks | PASS: 2 of 2 `[x]`, each with a Reviewer PASS on its first attempt |
| Files | PASS: only the files the design names were touched |
| Build integrity | PASS: lint clean. A build is not needed because no typed contract changed (requirements → *Defect classes*) |
| Requirement coverage | PASS, with 1 WARN: KTW-S-2's "title-check-failed" clause is backed by reading the code, but no test covers it |
| Design conformance | PASS: DD-1 to DD-4 are implemented as written |
| Constitution impact | PASS: no module was reshaped, and both folder guides are updated (`5770ed7c0`) |

## Task Completion

| Task | Status | Evidence |
|---|---|---|
| KTW-T-1 Report drawer | PASS `[x]` | Red quoted for tests 1–3, then green at 9 suites / 291 tests. The falsifier ran. The Leader re-ran the tests and they matched (VERIFIED). Reviewer PASS |
| KTW-T-2 Bilateral drawer | PASS `[x]` | Red quoted for tests 1–3, then green at 47 tests. Both falsifier variants ran. The Leader re-ran the tests and they matched (VERIFIED). Reviewer PASS |

## File Existence

| Expected (design / tasks) | Found |
|---|---|
| `lab-report-form.component.ts` + `.spec.ts` | Modified (`cf740629b`) |
| `bilateral-manual-create-form.component.{ts,html}` + `.spec.ts` | Modified (`da80da493`) |
| Report drawer template unchanged (P-3, DD-1) | Unchanged |
| No server, DTO or copy file | None touched |
| Folder guides (client convention `CLAUDE.md:496`) | Both updated and re-stamped (`5770ed7c0`) |

## Build Integrity

| Check | Command | Result |
|---|---|---|
| Lint | `npx ng lint --quiet` (client) | `All files pass linting.` |
| Jest, Report drawer folder | Leader re-run, `--maxWorkers=2` | 9 suites / 291 tests passed |
| Jest, Bilateral form folder | Leader re-run, `--maxWorkers=2` | 47 tests passed |
| Build | Not run | Not needed: no typed-contract change (requirements → *Defect classes*) |

The jest results were not re-run during validation. The code tree has been identical since the re-runs (only documentation commits came after), following the lean local verification practice.

## Requirement Coverage

Coverage was checked one clause at a time.

| Clause | Code | Test | Result |
|---|---|---|---|
| KTW-S-1: the cap message is not among the missing fields, and create is enabled | `lab-report-form.component.ts:259` (`titleExceedsCap`) read by `:1316` | T-1 test 1 | PASS |
| KTW-S-1 AND IT MUST show no "Shorten the title…" message | follows `fieldInvalid('title')` → `missingFields` | T-1 test 2 (with `revealValidationErrors()`; the rendered-title guard prevents a vacuous pass) | PASS |
| KTW-S-1 AND auto-create after Sync | `canSave()` is now true for a KP with a long title | T-1 test 3 (`POST_createResult` called 1 time, 0 before the fix) | PASS |
| KTW-S-2: `titleTooLong` is not among the missing fields | `bilateral…component.ts:146`, `:158` | T-2 test 1 | PASS |
| KTW-S-2 AND IT MUST keep the exact-title-exists rule | `else if` chain unchanged | T-2 test 3 (red before the fix: the chain hid that rule) | PASS |
| KTW-S-2 AND IT MUST keep the title-check-failed rule | same `else if` chain, `titleCheckFailed` branch unchanged | **No test** | **WARN**: backed only by reading the code (the Reviewer advisory) |
| KTW-S-2 AND IT MUST keep the empty-title rule | `if (!title().trim())` unchanged, and it runs before the cap check | existing empty-title tests | PASS |
| KTW-S-2 AND IT MUST NOT paint the field invalid, set `aria-invalid` or show the gauge | `.html` invalid class, `aria-invalid`, `@if (!titleReadOnly())` | T-2 test 2 | PASS |
| KTW-S-3: a non-KP typed title of 31 words is blocked | Report drawer gate is "not KP" | T-1 test 4 + existing `:1290` | PASS |
| KTW-S-3: Bilateral KP before sync, or after the handle is edited | gate is `!titleReadOnly()` | T-2 test 4; falsifier B (KP-type gate) turns it red | PASS |
| KTW-S-3 BUT the empty-title rule must not change | empty-title clauses untouched on both forms | existing tests in both spec files | PASS |
| NFR: no payload, DTO or DB change | no server file in the diff | — | PASS |

## Linting & Code Quality

Lint is clean. The ADVISORY findings below come from the 4R lens and do not gate the verdict. They are carried over from `execution.md`.

| Lens | Finding | Source |
|---|---|---|
| Reliability | T-1 test 3 drains a fixed number of microtasks and macrotasks. A truly async `preselectCentersP` could make it go falsely red or falsely green | Reviewer, KTW-T-1 |
| Readability | T-1 test 3 relies silently on the KP contribution default of 1 (`ts:956`) | Reviewer, KTW-T-1 |
| Coverage | No test exercises the focus-helper change at `:229`. It is a no-op for a KP (P-2 / P-4) | Reviewer, KTW-T-1 |
| Reliability | No test covers title-check-failed with a long synced title (the same gap as the WARN above) | Reviewer, KTW-T-2 |
| Risk | The PR description must say the `/api/bilateral/*` payload is unchanged (AGENTS.md §6) | Reviewer, KTW-T-2 |

The validation sweep found nothing new.

## Design Conformance

| Decision | Implementation | Result |
|---|---|---|
| DD-1: one computed per form; the impact branch and Report template reads stay raw | `titleExceedsCap` in both forms. Impact `:1311` and the template remain raw | PASS |
| DD-2: the Bilateral gate is `titleReadOnly()` | `!this.titleReadOnly()` | PASS |
| DD-3: the Report drawer gate is "is KP" | `!this.currentResultIsKnowledgeProduct()` | PASS |
| DD-4: hide the Bilateral gauge when the title is read-only | `@if (!titleReadOnly())` | PASS |
| P-10: the PO accepts the exemption | settled `user-stated` 2026-12-10 (`execution.md` → Pre-flight) | PASS |
| Proposal intent | A long-title KP can now be reported from the Report drawer | PASS |

**Cross-document figure check.**

| Figure | Where it appears | Notes |
|---|---|---|
| 33-word title | proposal, requirements, tasks | Same figure everywhere |
| Cap of 30 words | every document | Same figure everywhere |
| Budget ~60 LOC | `design.md` and `tasks.md` | Actual size is 177 LOC. The overrun is recorded in `execution.md` (tripwire, accepted by the user). The design budget was not rewritten: it is a forecast, and the actual size lives in the log |

**UI design review.** Not run, because this spec is not UI-heavy. The only visual change hides an existing gauge on a read-only field, with no new markup or tokens. Recorded as a deliberate scope choice, not as `Unevaluated`.

## Test Evidence Summary

| Suite | Before fix | After fix |
|---|---|---|
| `lab-report-form` new describe | 3 failed / 1 passed (behavioural assertions) | Folder total 291 / 291, including `impact-mode.spec.ts` |
| `bilateral-manual-create-form` | 3 failed / 44 passed | 47 / 47 |

There is no Cypress coverage, and the spec does not require any (P-9: no Cypress hit). No manual browser check was recorded. The behaviour is fully covered by the Jest DOM assertions.

## Agent Guide / Constitution Impact

No `## Constitution Impact` block was needed: no module was created or reshaped. Both folder guides are current (`5770ed7c0`). The CodeGraph re-index can wait for `/akili-archive`'s usual check.

These items stay pending on the apply-capable branch (`staging`), as recorded in `execution.md`:

- run `akili doctor --agents --fix`
- swap `nestjs-expert` in the Skill Map at `AGENTS.md:270`

## Remediation

| # | Finding | Severity | Recommendation |
|---|---|---|---|
| R-1 | KTW-S-2's title-check-failed clause has no test | WARN | Accept as is (the code path is unchanged), or add a `titleCheckFailed.set(true)` assertion to the existing synced-KP describe, about 5 LOC |

## Archive Readiness Recommendation

**Ready to archive** once the user accepts R-1. All other conditions are met:

- both tasks are `[x]` with a Reviewer PASS
- there are no FAIL findings
- the tripwire is accepted
- the folder guides are synced

Follow-ups outside this spec:

- P-12: General information paints long KP titles red (cosmetic).
- Release path: merge to `staging`, then the `staging` → `master` release. The PR states the bilateral payload is unchanged.
- After the production deploy: reply on ITSM-2132.
