# Validation Report — Selection breakdown by project owner Center (ITSM-2153, child 4)

## 1. Document Control

| Field | Value |
|---|---|
| Spec path | `changes/itsm-2153-portfolio-overview-adjustments/breakdown-w3-owner-center` |
| Validated | 2026-12-11, at HEAD `1b558b60b` (branch `feature/itsm-2153-contribution-requests-export`) |
| Validator | Claude Opus 5.5 (T3). The Implementers were `akili-implementer` (T2), so author ≠ auditor |
| Inputs | `requirements.md`, `design.md` (with §7 amendments), `tasks.md`, `execution.md`, `judgment.md`; no `test-report.md` |
| AI Agent / Deliverable | no / software |

## 2. Summary

**Verdict: PASS WITH WARNINGS. Archive-ready.**

| Area | Result |
|---|---|
| Tasks | PASS: BOC-T-1 (1 attempt) and BOC-T-2 (2 attempts) are `[x]` |
| Build integrity | PASS |
| Requirement coverage | PASS: BOC-R-1..R-3 and NFR-1..5 are covered, and the owner spot-check on prtest matches |
| Design conformance | PASS: design §3–§4 and amendments A-1..A-11 are implemented |
| Open WARNs | 3 |

## 3. Task Completion

| Task | Status | Evidence |
|---|---|---|
| BOC-T-1 Server `ownerCenterCode` | PASS `[x]` | Reds F1/F2/F4/F6 quoted; F5 judged a valid A-7 guard; Reviewer PASS; 372 tests |
| BOC-T-2 Client aggregate and UI | PASS `[x]` | Attempt 1 FAIL (`CLAUDE.md` supersede list); attempt 2 PASS with an owner-vs-lead fixture. HITL on prtest PASS |

## 4. File Existence

All files named in the tasks exist in `5b15f3937` and `3ae9f3697` (14 code files, +474/−162):
- **Server:** `result.repository.ts` + spec; `results-framework-reporting.service.ts` + spec; `dto/portfolio-result-dimensions.dto.ts`.
- **Client:** `portfolio-result-dimensions.interface.ts`, `selection-breakdown.{aggregate,component}.ts`, `.html` and specs, `portfolio-selection-breakdown.integration.spec.ts`, `portfolio-overview.copy.ts`, folder `CLAUDE.md`.

No `api/bilateral` file is in the diff.

## 5. Build Integrity

| Check | Result |
|---|---|
| Server Jest (validator, HEAD): `results-framework-reporting.(service\|controller)\|result.repository` | PASS: `6 passed / 372 passed` |
| Client Jest (validator, HEAD): `selection-breakdown\|portfolio-selection-breakdown.integration\|results-detail\|portfolio-filters` | PASS: `6 passed / 152 passed` |
| Lint and build | PASS. Server eslint and `nest build` passed in T-1; client `ng lint` and `npm run build` passed in T-2 attempt 1, and attempt 2 changed only specs, comments and docs; CI run 48789958892 is green |

## 6. Requirement Coverage

| Requirement | Scenarios and clauses | Result | Evidence |
|---|---|---|---|
| BOC-R-1 Count by owner | S-1.1 (· BUT must NOT count under the lead Center), S-1.2 (both owners · note), S-1.3 (once per owner), S-1.4 (No owner Center last), S-1.5 (loading/unavailable · BUT must NOT fall back to the lead Center) | PASS | T-1 F1–F4; T-2 F1–F5. The integration fixture row 2 (lead CIAT, owner IRRI) would fail under lead bucketing |
| BOC-R-2 Not clickable | S-2.1 (no filter change · AND IT MUST NOT be a button) | PASS | T-2 F6. prtest: 0 buttons, 10 `breakdown-row` in the Center list |
| BOC-R-3 Copy | heading, empty label, note | PASS | Copy strings match exactly; seen on prtest |
| NFR-1 additive, one call | — | PASS | Optional field; the named consumers were updated (A-1, A-2) |
| NFR-2 bilateral unchanged | — | PASS | Diff check |
| NFR-3 copy file | — | PASS | |
| NFR-4 owner codes in `centers` | — | PASS | T-1 F2/F4 (alias code missing from the index is labelled by the code) |
| NFR-5 no logging, coverage | — | PASS | CI coverage green; the catch logs only the error code |
| HITL (owner per project) | 3 projects | PASS | A-AG10156 → AfricaRice 62, B-A1080 → Bioversity 44, C-A171 → CIAT 3, each matching the projects block |

## 7. Linting & Code Quality

Lint is clean. **Advisory (4R, carried from `execution.md`):**
- Owner-only codes are appended to `centers` in no fixed order. This is harmless because the client sorts.
- A non-numeric `organization_code` becomes NaN and falls back to the alias, which is consistent with the projects block.
- There is one extra ~15-row `clarisa_center` read per dimensions call, accepted by design.
- The shared-label check is case-insensitive, consistent with `byLabel`.
- The "sums to total" assertion is now P/A only, per requirements §9.

## 8. Design Conformance

| Item | Result |
|---|---|
| §3 server and §4 client as designed; amendments A-1..A-11 | PASS |
| §9 Supersedes (PSB-S-4.1/4.2/4.5 and DD-7 for the Center list only) | PASS: the project and P/A assertions keep their meaning (re-traced by the Reviewer); `CLAUDE.md` names the same four items |
| Out of scope respected | PASS: the separate Centers chart keeps its "lead Center" wording (copy `:57-62`), as requirements §4 states, and the ticket reply was scoped to the Selection breakdown |

**Cross-document figures:**
- Budget ~350 LOC against ~633 actual (tripwire ~550), recorded and accepted by the owner.
- Task count: 2 = 2.
- No contradicting figures across the documents.

**Proposal alignment:** P2 (OQ-2 owner Center default) is delivered, and R-4 is handled by the non-clickable entries.

**Design review (UI):**
- `impeccable-bridge` was not run, so detector rows are unevaluated.
- Heading ink for real entries and muted ink for empty buckets use tokens only, as A-3 requires.
- prtest was checked at 1280 px; 390 px was not checked. Design gate: **WARN (unverified at 390 px)**.

## 9. Test Evidence Summary

| Kind | Evidence |
|---|---|
| Server unit | 372 green at HEAD |
| Client unit and integration | 152 green at HEAD, including the owner-vs-lead discrimination and the exact-duplicate acronym case |
| Manual (prtest 2026-12-11) | New heading and note, non-clickable entries, 3-project owner spot-check |
| Not run | 390 px |

## 10. Agent Guide / Constitution Impact

The folder `portfolio-overview/CLAUDE.md` Selection breakdown section was updated with the owner rule and the supersede list, and re-stamped. No `## Constitution Impact` note.

## 11. Remediation

| # | Level | Item | Action |
|---|---|---|---|
| W-1 | WARN | 390 px not checked | Phone-width pass |
| W-2 | WARN | Budget overrun (~633 against ~550) | Accepted by the owner 2026-12-11 |
| W-3 | WARN | Release steps: staging → master PR (`/api/bilateral/*` unchanged), PROD deploy | 2026-12-12 |

No FAIL.

## 12. Archive Readiness Recommendation

**Ready to archive.**

```text
/akili-archive changes/itsm-2153-portfolio-overview-adjustments/breakdown-w3-owner-center
```
