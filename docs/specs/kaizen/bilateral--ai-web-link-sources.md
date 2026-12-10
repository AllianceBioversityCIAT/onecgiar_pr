# Kaizen Entry — bilateral/ai-web-link-sources

## Document Control

| Field | Value |
|---|---|
| Spec Path | `bilateral/ai-web-link-sources` (ITSM-1831) |
| Date | 2026-12-10 |
| Branch | `feature/itsm-1831-ai-web-link-sources` (spec branch, not apply-capable; apply on `staging`) |
| Archive Run | 1 |
| Approval Mode | gated |

## Metrics

| Signal | Value | Source |
|---|---|---|
| Tasks executed | 9 | tasks.md |
| Reviewer FAIL rework attempts | 2: T-3 attempt 1 (`html-to-text` 10 needs Node ≥ 20.19 and P-12 names Node 14) · T-8 attempt 1 (folder `CLAUDE.md` Verified line not re-stamped) | execution.md |
| HALTs / FATAL_FAILs | 0 | execution.md |
| Pivots | 1: AWL-T-9, P-11 egress refuted on TEST, closed on alternative A by PROD evidence | execution.md — Pivot Record: AWL-T-9 |
| PRODUCT_BUGs | 1: PB-1, the link-pass warn could log part of a URL (R-12). Fixed | test-report.md / execution.md |
| Judgment-day severe findings | 0 open (approved with I-1..I-18; INFO items not built) | judgment.md |
| Validation FAIL / WARN | First pass 1 FAIL (missing change-log row, fixed) plus WARNs · re-validation 0 FAIL, WARN archive-ready | validation-report.md |
| Tasks closed under `REVIEW_WAIVED` (by flag) | 0 | execution.md |
| Tasks closed under `REVIEW_SKIPPED` (by task) | 0 | execution.md |
| Escaped defects | 0 found after release | validation-report.md |
| Budget | Tripwire at T-3 (773 prod LOC vs ~720 for the whole spec). User rebaselined to ~1,300 LOC / ~15 rounds | execution.md — Budget Tripwire |

## Lessons

- **KZ-bilateral--ai-web-link-sources-1 — A new runtime dependency was picked without checking its `engines` field against every Node runtime the spec's own Premise Ledger names.** (Product, Medium)
  - Root cause: `design.md` DD-3 chose `html-to-text` at its latest major. P-12 already stated that the API runtime is unpinned (`serverless.yaml` says `nodejs14.x`, the Dockerfile says Node 20). v10 declares `engines: node >= 20.19`, so it could not run on one of the two named runtimes. The Reviewer caught it at T-3 attempt 1 and the fix pinned ^9.0.5. Design and judgment both had the P-12 row; neither applied it to the dependency choice.
  - Evidence: execution.md — AWL-T-3 attempt 1 Reviewer FAIL (verbatim issue 1) and the attempt 2 pin; design.md §8 "Bundle" and DD-3 Consequences.
  - Standardization: → P1

## Noted, not a lesson

- TEST was not a faithful stand-in for PROD on network egress: the PRtest container reaches fao.org and little else, while PROD reaches public hosts. Logs (no HTTP status) and an in-container `wget` settled it. Folded into P2 as the environment facet of a feasibility premise left to the last task.
- The ticket's own example (ifpri.org) is behind an Imperva JS challenge and is unreadable from any server-side fetch. The spec's save-as-PDF guidance covered it. This is a product limitation that was told to the customer, not a process miss.
- The release reached PROD before AWL-T-9 closed, by an explicit user decision. The refusal path made that safe. Recorded as a process WARN in validation; it was an informed trade-off, not a lesson.
- The `.agents/` persona drift (leader, tester) recorded in Constitution Impact is already pending on `staging` from earlier specs, so it is not a new item here.
- First-try P-4 evidence was misleading: three FAO pages gave "no results". A pasted-text control on the same article separated "the AI ignores links" from "this content is not a project result". Worth reusing as a HITL pattern for AI-quality checks.

## Pending Items

### P1

| Field | Value |
|---|---|
| Kind | standardization |
| Target | `onecgiar-pr-server/CLAUDE.md` (dependencies / runtime section) |
| Edit | Before adding a runtime dependency, check its `engines.node` against every Node runtime the repo still names (`serverless.yaml` `nodejs14.x`, the Dockerfile, and the deployed container: TEST runs v22.23.4). Record the result in the spec's Premise Ledger; when one runtime is out of range, pin a compatible major. |
| Severity | Medium |
| Status | pending |

### P2

| Field | Value |
|---|---|
| Kind | digest-update |
| Target | `KZ-bugfix--p2-4129-innovation-use-level-threshold-1` (a feasibility-deciding data-env premise left unverified until late) |
| Edit | Add source spec `bilateral/ai-web-link-sources`. P-11 (outbound egress to arbitrary hosts) decided whether the feature could work at all, yet it was assigned only to the last task (AWL-T-9) and checked only on TEST, whose egress differs from PROD. A one-line `wget` from each environment's container at specify time would have settled it and avoided the Pivot. Second occurrence: raise severity to High. |
| Severity | High |
| Status | pending |

### P3

| Field | Value |
|---|---|
| Kind | digest-update |
| Target | `KZ-bilateral--center-overview-pa-contribution-2` (a Reviewer advisory named the defect but advisories cannot gate) |
| Edit | Add source spec `bilateral/ai-web-link-sources`. At T-5 the Reviewer's ADVISORY said the link-pass warn ends with the raw driver `${message}`, which can quote part of a URL. That touches the R-12 MUST-NOT, yet it was recorded "no action". `/akili-test` then found it as PRODUCT_BUG PB-1. Recurrence: an advisory that touches a `BUT it must NOT` clause should be routed to rework, not parked. Raise severity to High (security-adjacent). |
| Severity | High |
| Status | pending |

### P4

| Field | Value |
|---|---|
| Kind | digest-update |
| Target | `KZ-bilateral--resubmit-followups-1` (consumer-visible changes not traced to the contract change log) |
| Edit | Add source spec `bilateral/ai-web-link-sources`. `design.md` §4.3 stated that no change-log row was needed, while `bilateral-result-summaries.en.md` already logged `center/ai` changes as precedent (`:775`, `:790`, `:803`, `:809`). Validation raised it as a FAIL. Recurrence noted; keep the severity. |
| Severity | Medium |
| Status | pending |

### P5

| Field | Value |
|---|---|
| Kind | digest-update |
| Target | `KZ-changes--innovation-use-nature-all-actors-1` (client tasks fail first review on the folder `CLAUDE.md` re-stamp) |
| Edit | Add source spec `bilateral/ai-web-link-sources`: AWL-T-8 attempt 1 FAILed on exactly this (`ai-job-card` folder guide edited, Verified line not re-stamped). Recurrence noted. |
| Severity | Medium |
| Status | pending |

### P6

| Field | Value |
|---|---|
| Kind | guide-sync |
| Target | `docs/trd/trd.md` — W8 "AI helpers", plus the dependency list in §7/§8 |
| Edit | W8: "AI screening may fetch user-supplied public URLs (http/https, public unicast only, redirects re-checked, 10 s / 5 MB per link) behind the SSRF guard in `api/bilateral-ai/services/web-link/`; unreadable pages are refused with nothing stored." Dependencies: add `ipaddr.js` ^2 and `html-to-text` ^9.0.5 (v10 needs Node ≥ 20.19). |
| Severity | Low |
| Status | pending |

### P7

| Field | Value |
|---|---|
| Kind | factual-sweep |
| Target | `docs/infrastructure.md` (runtime drift note near line 20) |
| Edit | Stale: "the Dockerfile and README target Node 20". Add: "Observed 2026-12-10: the PRtest API container runs Node v22.23.4, which is not the Dockerfile's `node:20.13.1-alpine`. The PROD runtime is unconfirmed. The PRtest container's outbound HTTPS reaches only some hosts (e.g. fao.org); PROD reaches public hosts." |
| Severity | Low |
| Status | pending |
