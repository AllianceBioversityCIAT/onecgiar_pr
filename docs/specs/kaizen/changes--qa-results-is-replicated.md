# Kaizen Entry — changes/qa-results-is-replicated

## Document Control

| Field | Value |
|---|---|
| Spec Path | `changes/qa-results-is-replicated` |
| Date | 2026-12-15 |
| Branch | feat/qa-results-is-replicated |
| Archive Run | 1 |
| Approval Mode | gated |

## Metrics

| Signal | Value | Source |
|---|---|---|
| Tasks executed | 1 | tasks.md |
| Reviewer FAIL rework attempts | 1 (T-1, out-of-scope comment deletion) | execution.md — T-1 attempt 1 |
| HALTs / FATAL_FAILs | 0 | execution.md |
| Pivots | 0 | execution.md |
| PRODUCT_BUGs | n/a (no `/akili-test` run) | — |
| Judgment-day severe findings | J-2, J-3 (fixed in design as P-7, P-8) | design.md § 4 |
| Validation FAIL / WARN | 0 / 1 (process) | validation-report.md |
| Tasks closed under `REVIEW_WAIVED` | 0 | execution.md |
| Tasks closed under `REVIEW_SKIPPED` | 0 | execution.md |
| Escaped defects (§3) | 0 | validation-report.md |
| Runtime events | 1 idle-without-report (prior worker died) → rung 4 | execution.md — T-1 attempt 1 |
| Budget | 1 task, +46/−1 LOC vs ≈ 70, 2 review rounds vs 1 | execution.md — Budget |

## Lessons

- **KZ-changes--qa-results-is-replicated-1 — The server's `npm run lint` is `eslint --fix`, so using it as a verification step mutates the tree.** (Product, Medium)
  - Root cause: `onecgiar-pr-server/package.json` `"lint"` ends in `--fix`. `onecgiar-pr-server/AGENTS.md` (Lint: `npm run lint`) and the spec's T-1 Verification both name it as a check. The root `AGENTS.md` agent-lean table already gives the non-fixing `npx eslint … --quiet`, but the package guide does not warn about `--fix`, so the spec author copied `npm run lint`. Running it deleted an unrelated `eslint-disable` comment and edited an unrelated spec, and the Reviewer failed the task as out of scope.
  - Evidence: execution.md — T-1 attempt 1 (Implementer verification; Reviewer FAIL, Violated Rule: tasks.md T-1 Scope). validation-report.md — WARN-2.
  - Standardization: → P1

## Noted, not a lesson

- A Windows CRLF checkout makes `qa-catalog.snapshot.spec.ts` fail locally ("committed snapshot is current") while Linux CI passes. First occurrence noted; it cost one investigation step.
- On TEST there were 0 replicated Submitted 2026 results, so the live `true` path needed a forced DB value (8674). A spec whose manual gate needs a data state should check in `/akili-specify` that the state exists on TEST.
- QA's loader skips results already in a timeline, so the first forced candidate (10188) was unusable. This was cross-team coordination friction.

## Pending Items

### P1

| Field | Value |
|---|---|
| Kind | standardization |
| Target | `onecgiar-pr-server/AGENTS.md` (the `Lint: npm run lint` line) |
| Edit | Append: "— note: this runs `eslint --fix` and rewrites files; for verification use `npx eslint \"{src,apps,libs,test}/**/*.ts\" --quiet` (or scoped to the touched folder)." |
| Severity | Medium |
| Status | pending |
