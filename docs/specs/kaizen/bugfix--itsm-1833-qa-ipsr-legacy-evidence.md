# Kaizen Entry — bugfix/itsm-1833-qa-ipsr-legacy-evidence

## Document Control

| Field | Value |
|---|---|
| Spec Path | `bugfix/itsm-1833-qa-ipsr-legacy-evidence` |
| Date | 2026-12-09 |
| Branch | bugfix/itsm-1833-qa-ipsr-legacy-evidence |
| Branch Context | spec (apply-capable branch: `staging`) |
| Archive Run | 1 |
| Approval Mode | gated |

## Metrics

| Signal | Value | Source |
|---|---|---|
| Tasks executed | 3 | tasks.md |
| Reviewer FAIL rework attempts | 1 (LEV-T-3 attempt 1, Leader-authored evidence) | execution.md — LEV-T-3 closing record |
| HALTs / FATAL_FAILs | 0 | execution.md |
| Pivots | 0 | execution.md |
| PRODUCT_BUGs | 0 (no test-report.md) | — |
| Judgment-day severe findings | round 1 applied, re-judgment APPROVED | judgment.md |
| Validation FAIL / WARN | 1 / 9 first pass → 0 / 1 after remediation | validation-report.md §1, §13 |
| Tasks closed under `REVIEW_WAIVED` (by flag) | 0 | execution.md |
| Tasks closed under `REVIEW_SKIPPED` (by task) | 0 | execution.md |
| Escaped defects (§3) | 0 against a `REVIEW_SKIPPED` task; 1 defect escaped a Reviewer PASS (S-1, found at validate in LEV-T-3) | validation-report.md §7 |
| Budget | LOC ≈1372 vs ~380 (3.6×, tripwire at LEV-T-1, accepted); review rounds 5 vs 4 | execution.md §3, design.md §12 |
| Runtime events | 3 session ends (T-1 ×1, T-2 ×2), recovered at rungs 3–4, 0 attempts consumed | execution.md |

## Lessons

- **KZ-bugfix--itsm-1833-qa-ipsr-legacy-evidence-1 — A real-data fixture task was written "copy the rows exactly as in the file", so a PROD SharePoint share link with its token and a person's OneDrive path was committed in a test.** (Product + Methodology, Medium)
  - Root cause: `tasks.md` LEV-T-3 step 2 ("Build … from the returned 28866 rows") and the Leader's brief ("Copy their 4 legacy columns exactly as in the file") asked for PROD values, not PROD shape; neither the task template nor the brief carried the `.cursorrules` rule for PROD-derived fixtures, and the T-3 Reviewer audited conformance and passed it.
  - Evidence: validation-report.md §7 S-1; execution.md §5 (remediation, `54b94bc7a` amended to `75a84853e`).
  - Standardization: → P1 (local), P2 (upstream)

- **KZ-bugfix--itsm-1833-qa-ipsr-legacy-evidence-2 — The Leader wrote derived-evidence counts in `execution.md` by reading the raw CSV export, so a multi-line cell turned 72 records into "77 rows" and a superseded verdict line stayed beside the new one.** (Product + Methodology, Medium)
  - Root cause: counts and per-package figures in a HITL evidence table were tallied by eye from the export instead of computed by a script whose command is recorded, and the entry was appended in pieces without re-reading the whole block.
  - Evidence: execution.md — LEV-T-3 closing record, attempt 1 Reviewer FAIL (a)–(d).
  - Standardization: → P3 (local), P4 (upstream)

## Noted, not a lesson

- Budget priced the tests as one regression spec while the falsifiers demanded a behavioural case plus a mutation per enumerated case at two levels — the same root cause as `KZ-bugfix--p2-3939-qa-catalog-level-numbers-1` → recorded as `digest-update` P5, not a new lesson.
- Three session ends in one spec; the runtime ladder (probe → resume-by-message → fresh worker on the partial diff) recovered every one without consuming an attempt. A resumed worker once made no progress before dying again (T-2), which made rung 4 the effective recovery.
- Local environment: server Jest is red on Node 26 (`qa-catalog.module.spec.ts`, `jsonwebtoken`), green on Node 20; a fresh Windows worktree checkout makes `__snapshots__/qa-catalog.snapshot.json` CRLF and reds `qa-catalog.snapshot.spec.ts`. Both cost re-runs; a candidate for `docs/infrastructure.md` §6 if it recurs.
- `migration:check:ci` is named as a test gate in root `CLAUDE.md` but no GitHub workflow runs it (`grep migration:check .github/workflows` → 0); the script needs a live DB from `.env`. Candidate factual-sweep if another spec hits it.
- Skill Map names `nestjs-expert`, which is not installed — already recorded as pending in `bugfix--contribution-decision-authorization.md` and `changes--complete-metadata-export--lead-center.md`; not duplicated.
- An LF line left in a CRLF working copy by an edit (T-2) surfaced only as an eslint `Insert ␍` in a later task's run; the committed blob was clean (autocrlf).

## Pending Items

### P1

| Field | Value |
|---|---|
| Kind | standardization |
| Target | `AGENTS.md` — §6 Cross-cutting constraints |
| Edit | `- **PROD-derived fixtures**: a test built from real rows reproduces their *shape* (ids, counts, which values repeat or differ), never their values — replace every URL, name and free text with placeholders (no share tokens, no personal OneDrive paths); the real-data evidence lives in the spec's execution.md. Rule from ITSM-1833 validation S-1, 2026-12-09.` |
| Severity | Medium |
| Status | pending |

### P2

| Field | Value |
|---|---|
| Kind | upstream |
| Target | methodology |
| Edit | `/akili-specify` task template and `/akili-execute` brief contract: a task that builds a fixture from owner-provided production rows must say "reproduce the shape, replace values with placeholders"; the Leader never briefs "copy exactly as in the file" for production data, and the Reviewer brief for such a task names the secret/PII check as a conformance item. |
| Severity | Medium |
| Status | pending |

### P3

| Field | Value |
|---|---|
| Kind | standardization |
| Target | `.agents/leader.md` — Primary Instructions §4, after the HITL behavioural-evidence bullet (append-only) |
| Edit | `* Counts and per-group figures in a derived-evidence table (records, matches, per-package tallies) come from a script or query whose command is cited beside the table — never from reading the raw export; after appending to an evidence block, re-read the whole block and strike any line the new one supersedes. (bugfix/itsm-1833-qa-ipsr-legacy-evidence)` |
| Severity | Medium |
| Status | pending |

### P4

| Field | Value |
|---|---|
| Kind | upstream |
| Target | methodology |
| Edit | `.agents/leader.md` template: the HITL-evidence rule gains "counts are computed by a cited script, never tallied from the export; re-read the whole evidence block after each append and strike superseded lines". |
| Severity | Medium |
| Status | pending |

### P5

| Field | Value |
|---|---|
| Kind | digest-update |
| Target | KZ-bugfix--p2-3939-qa-catalog-level-numbers-1 |
| Edit | Add source spec `bugfix/itsm-1833-qa-ipsr-legacy-evidence` (tests ≈960 LOC vs ≈250 budgeted: a behavioural case + mutation per scenario at unit and e2e level); recurrence 2 in qa-catalog bug specs; raise severity to Medium if lower. |
| Severity | Medium |
| Status | pending |
