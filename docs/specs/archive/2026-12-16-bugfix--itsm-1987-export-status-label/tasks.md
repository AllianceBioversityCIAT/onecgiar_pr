# Tasks — Pending Review label in the Portfolio results export (ITSM-1987)

## Document Control

| Field | Value |
|---|---|
| Spec Path | `bugfix/itsm-1987-export-status-label` |
| Type / Depth | Bug (Bug Mode) · Lite |
| Inputs | `requirements.md` (EXL-R-1..3), `design.md` (EXL-DD-1..4, P-1..P-12), `judgment.md` (APPROVED, JD-1..9 applied) |
| Branch | `bugfix/itsm-1987-export-status-label` from `origin/staging` @ `13ae4b476` |
| Baseline red | Observed 2026-12-16 with a throwaway probe (deleted): `Tests: 4 failed, 9 passed, 13 total`, each failure `Expected: "Pending review" / Received: "Submitted"` |

Abbreviation: `RD/` = `onecgiar-pr-client/src/app/pages/result-framework-reporting/pages/portfolio-overview/components/results-detail/`.

## Coverage (scenario / clause → task)

| Clause | Task |
|---|---|
| EXL-S-1.1 THEN row label · AND Excel cell · BUT not `Submitted` | T-1 (rows 1, export assertion) |
| EXL-S-1.2 name only, any case/spacing | T-1 (row 3) |
| EXL-S-1.3 string `'5'` · id 3 + name · BUT id 5 + `Approved` → `Approved` · AND IT MUST not throw / not `undefined` on missing fields | T-1 (rows 2, 4, 5, 12) |
| EXL-S-2.1 labels 1/2/3/4/6/7 · AND IT MUST rejection columns only for 7 | T-1 (rows 6–11; existing PRE-R-7 block in `results-detail.rows.spec.ts` stays green) |
| EXL-S-3.1 bucket stays `submitted` · BUT no new bucket/option/URL/segment | T-1 (bucket assertion; `portfolio-status-slot.ts`, `PORTFOLIO_STATUS_SLOTS`, `portfolio-overview.copy.ts` unchanged in the diff) |
| EXL-NFR-1 client-only, PR note | T-1 (diff scope), PR description at commit time |
| EXL-NFR-2 canonical label, no literal | T-1 (import `resultStatusLabel`; falsifier F-3) |
| Module guide accuracy | T-2 |

## T-1 · Regression test + label rule

| Field | Value |
|---|---|
| Status | `[x]` |
| Size | S (~15 LOC prod, ~45 LOC test) |
| Depends on | — |
| Requirements | EXL-R-1, EXL-R-2, EXL-R-3, EXL-NFR-1, EXL-NFR-2 |
| Design | §2, §8, EXL-DD-1..4, P-1, P-5, P-7, P-11, P-12 |
| Skills | `angular-developer`, `tdd` |
| Review | `checklist`: one pure function plus a table test, no template or service change |

**Scope**

1. **Red first.** In `RD/results-detail.rows.spec.ts`, add a `describe('ITSM-1987 row status label (EXL)')` block (header comment `// @akili-spec bugfix/itsm-1987-export-status-label (EXL-T-1)`). It is a table test through `toDetailRows` **and** `toExportRows`, with expected values hard-coded from the scenarios:

   | # | Input | Expected |
   |---|---|---|
   | 1 | `status_id 5`, `status_name 'Pending Review'` | `Pending review` |
   | 2 | `status_id '5'`, `'Pending Review'` | `Pending review` |
   | 3 | no `status_id`, `status_name '  pending REVIEW '` | `Pending review` |
   | 4 | `status_id '3'`, `'Pending Review'` | `Pending review` |
   | 5 | `status_id 5`, `'Approved'` | `Approved` |
   | 6–11 | 1 Editing · 2 Quality Assessed · 3 Submitted · 4 Discontinued · 6 Approved · 7 Rejected | same words |
   | 12 | no `status_id`, no `status_name` | `Editing` |

   Plus one assertion: `resolveStatusSlot({ status_id: 5, status_name: 'Pending Review' })` is `'submitted'`. Run it and confirm rows 1–4 fail on the label assertion.
2. **Fix.** In `RD/results-detail.rows.ts` `toDetailRows`: keep `slot = resolveStatusSlot(row)` as it is. Set `status` to `resultStatusLabel(5)` only when `slot === 'submitted'` and the row is Pending Review (`Number(row.status_id) === 5`, or the trimmed, lower-cased `status_name` contains `pending review`). Otherwise keep `statusLabels.get(slot) ?? NONE`. Import `resultStatusLabel` from `shared/constants/result-status-tokens`. Do not edit `portfolio-status-slot.ts`, `PORTFOLIO_STATUS_SLOTS`, `portfolio-overview.copy.ts` or any template.
3. Backend route: none (client-only).

**Verification** (from `onecgiar-pr-client/`)

- `npx jest --silent --no-coverage --maxWorkers=2 src/app/pages/result-framework-reporting/pages/portfolio-overview` → all green. This covers the rows, component, filters, status-slot and service specs, which are every consumer in P-6 and P-7.
- `npx tsc -p tsconfig.app.json --noEmit` → 0 errors. This is the compile gate. Jest's transform does not guarantee a type check, and `rows.ts` has no template.
- `npx ng lint --quiet` → 0 errors on the touched files.
- `git diff --stat origin/staging` → only `RD/results-detail.rows.ts` and `RD/results-detail.rows.spec.ts` (plus T-2's `CLAUDE.md`).

**Falsifier**

- **F-1:** revert the fix in `rows.ts` and leave the test in place. Rows 1–4 go red with `Expected: "Pending review" / Received: "Submitted"`. This was observed at baseline (see Document Control).
- **F-2:** drop the `slot === 'submitted'` guard. Row 5 goes red (`Received: "Pending review"`, expected `Approved`).
- **F-3:** replace `resultStatusLabel(5)` with the literal `'Pending Review'`. Rows 1–4 go red on case (`Pending Review` ≠ `Pending review`). The test pins the canonical wording, so a hand-typed variant fails.

**Red run** — Observed 2026-12-16 on `13ae4b476`: `Tests: 4 failed, 9 passed, 13 total`. Each failure read `Expected: "Pending review"` / `Received: "Submitted"`, which is the behavioural assertion, not setup. The probe had the same 13 cases as the table plus the bucket assertion. Re-observe in the real spec before the fix and quote it in `execution.md`.

**Disqualifier** — The evidence does not count if:
- the red comes from an import or compile error rather than the label assertion;
- a test file under `portfolio-overview/` is skipped or `.only`'d;
- the green run excludes `results-detail.rows.spec.ts`.

It also proves nothing about the real `.xlsx`. jsdom never opens the file, so that is a gap, covered by the HITL check after T-2.

**Consumers**
- `RD/results-detail.rows.spec.ts:110` asserts `Quality Assessed`; it must stay green.
- `RD/results-detail.component.spec.ts` has `status_id: 1` and 7 fixtures (`:21`, `:140`) and no `Submitted` assertion.
- `portfolio-overview.component.spec.ts:83` is the mixed fixture `'3'` + `Pending Review`. The page spec does not read the row label, so it is unaffected; verify it stays green.
- Cypress: 0 hits (P-7).

**Done when**
- The red was observed in the real spec and quoted in `execution.md`.
- All verification commands are green.
- F-2 and F-3 were executed against the post-fix code, observed red, and reverted.
- The diff matches the scope.

## T-2 · Module guide line

| Field | Value |
|---|---|
| Status | `[x]` |
| Size | XS (1 line + Verified stamp) |
| Depends on | T-1 |
| Requirements | EXL-R-1, EXL-R-3 (documentation of the rule) |
| Design | §4, EXL-DD-3, P-12 |
| Skills | `angular-developer` |
| Review | `skip-eligible`: prose only, in a file no code reads. The claim to prove at execute time is that the diff touches only that `CLAUDE.md`, and the line matches the T-1 code |

**Scope**
- In `portfolio-overview/CLAUDE.md`, under **Results detail + export**, add one bullet. It says the row/Excel `Status` is the per-status label: Pending Review (5) reads `Pending review` via `resultStatusLabel`, while buckets, filters and charts keep it under `Submitted`. It also says not to "align" the row label with the filter label `Submitted / Pending review` (EXL-DD-3, P-12).
- Re-stamp the `**Verified:**` line with `2026-12-16 · bugfix/itsm-1987-export-status-label EXL-T-2`. This is the client `CLAUDE.md` folder-docs rule, and the update must ship in the same commit as T-1.

**Verification**
- `git diff` shows one bullet plus the stamp.
- Grep `Pending review` in that `CLAUDE.md` → ≥ 1 hit under Results detail.

**Falsifier:** a stamp without the bullet, or a bullet that names a literal instead of `resultStatusLabel`, fails the grep or the read check.

**Red run:** n/a. This is a documentation task; there is no behaviour to turn red.

**Disqualifier:** none.

**Consumers:** none.

**Done when:** the bullet and the stamp are present, and the change is committed together with T-1.

## After T-2 (HITL, not a task)

- After deploying to TEST, export the P25 portfolio results and check that the `Status` cell of a status-5 code from Q2 reads `Pending review`.
- With the same code, run the full metadata export on TEST and read its `submission_status` cell (P-10 / OQ-3).
- Results go in `execution.md`.

## Estimate & PR

| Item | Value |
|---|---|
| Tasks | 2 (matches the design budget) |
| LOC | ~60 (15 prod + 45 test + 2 doc) |
| PR | Single PR. Per the branch rule it reaches `master` through the usual `staging → master` release. The PR notes "no `/api/bilateral/*` payload change" (EXL-NFR-1) |
