# Tasks — KP repository title exempt from the 30-word cap (ITSM-2132)

## 1. Scope

| Field | Value |
|---|---|
| Spec | `bugfix/kp-repo-title-word-limit` (Lite, Bug Mode) |
| Tasks | 2, independent (parallel-safe: different components, no shared file) |
| Budget | design.md → 2 tasks · ~60 LOC · 2 review rounds |
| Pre-flight | **P-10 settled first**: PO / ITSM-2132 text confirms repository titles are exempt. If refuted → Pivot, do not start KTW-T-1 |

## 2. Task list

### KTW-T-1 — Report drawer: exempt KP titles from the cap + regression tests

- **Status:** [x] done (PASS 2026-12-10) · **Size:** S · **Depends on:** P-10 settled
- **Implements:** KTW-R-1 (KTW-S-1, incl. AND IT MUST no message, AND auto-create), KTW-R-2 (KTW-S-3 non-KP clause, BUT empty-title unchanged)
- **Design:** DD-1, DD-3, P-1..P-5, P-11
- **Scope:** `lab-report-form.component.ts` only — one computed "title exceeds cap" (`!isImpact` branch: not KP and count > 30); use it at `:1308` and in the focus helper `:229` (cap clause only; the empty-title clause stays as is, focus no-op for KP unchanged). Leave impact `:1303` and template `:52/:58/:612/:621` raw. Tests in `lab-report-form.component.spec.ts`.
- **Design route:** n/a — no visual change, validation logic only
- **Tests (write first, red before fix):**
  1. KP indicator (`result_type_id: 6`), `mqapJson` set, `result_name` = 33 words, contribution 1 → `missingFields()` excludes `Result title exceeds 30 words`, `canSave()` true.
  2. Same state, `revealValidationErrors()` + `detectChanges` → no `#title-error` element.
  3. Auto-create: Sync success path with a 33-word title and contribution filled → `createResult` called (spy, pattern at spec `:1625`), `autoCreateHint()` null.
  4. Non-KP, 31 typed words → still blocked (existing test `:1290` stays green, unchanged).
- **Falsifier:** remove the KP gate (restore raw `titleWordCount() > 30` at `:1308`) → tests 1–3 red on the `missingFields`/`canSave`/`createResult` assertions. Test 2 alone is vacuous without `revealValidationErrors()` — that call is mandatory.
- **Red run:** to be observed and quoted in `execution.md` as the first step (test-first, before the fix) — expected: test 1 `expect(received).not.toContain('Result title exceeds 30 words')`. Not pre-observed at specify time (see Review Handoff).
- **Disqualifier:** a red caused by setup (missing provider, unresolved `preselectCentersP`, async not flushed) is not a red; test 3 must await the auto-create promise.
- **Consumers:** `lab-report-form.component.spec.ts`, `lab-report-form.component.impact-mode.spec.ts` (`:107` impact cap must stay green).
- **Review:** `checklist` — scoped validation change with a regression test.
- **Verification:** `cd onecgiar-pr-client && npx jest src/app/pages/result-framework-reporting/pages/dashboard-lab/components/lab-report-form --silent --reporters=summary --no-coverage --maxWorkers=2` · `npx ng lint --quiet`
- **Done:** red quoted, then green; impact spec green; lint clean.
- **Skills:** `angular-developer`, `tdd`

### KTW-T-2 — Bilateral drawer: exempt the read-only KP title + regression tests

- **Status:** [x] done (PASS 2026-12-10) · **Size:** S · **Depends on:** P-10 settled
- **Implements:** KTW-R-1 (KTW-S-2 incl. AND IT MUST keep other title rules, AND IT MUST NOT paint invalid / aria-invalid / gauge), KTW-R-2 (KTW-S-3 Bilateral before sync / after handle edit)
- **Design:** DD-1, DD-2, DD-4, P-6, P-7
- **Scope:** `bilateral-manual-create-form.component.{ts,html}` — one computed "title exceeds cap" = `!titleReadOnly()` and count > 30; use it at `.ts:155`, `.html:166`, `.html:174`; wrap the gauge `.html:154` in `@if (!titleReadOnly())`. Payload unchanged (PR says "no payload change" per AGENTS.md §6). Tests in `bilateral-manual-create-form.component.spec.ts`.
- **Design route:** n/a — hides an existing element, no new UI
- **Tests (write first, red before fix):**
  1. Type KP, sync (pattern at spec `:300-318`) returning a 33-word title → `missingFields()` excludes `titleTooLong`.
  2. Same, `showValidationErrors` true + `detectChanges` → textarea has no `bmcf-textarea--invalid`, no `aria-invalid`, no `[data-testid="title-word-gauge"]`.
  3. Same synced state with the exact-title check blocking → `titleExists` still listed (AND IT MUST keep other rules).
  4. After sync, `onKpHandleInput('x')` → title editable, 33 words → `titleTooLong` listed again.
  5. Existing `blocks create when title exceeds 30 words` (`:98`) stays green.
- **Falsifier:** drop the `!titleReadOnly()` gate → tests 1–2 red; gate on `isKnowledgeProductType()` instead → test 4 red.
- **Red run:** to be observed and quoted in `execution.md` first (test-first) — expected: test 1 `not.toContain(MISSING.titleTooLong)` fails. Not pre-observed at specify time.
- **Disqualifier:** a red from the sync stub (title-check request not mocked, `tick` missing) is not a red.
- **Consumers:** `bilateral-manual-create-form.component.spec.ts`; copy `bilateral-manual-create.copy.ts` (`titleTooLong`, `wordGauge`) unchanged.
- **Review:** `checklist` — scoped validation + template gate.
- **Verification:** `cd onecgiar-pr-client && npx jest src/app/pages/bilateral/components/bilateral-manual-create-form --silent --reporters=summary --no-coverage --maxWorkers=2` · `npx ng lint --quiet`
- **Done:** red quoted, then green; lint clean.
- **Skills:** `angular-developer`, `tdd`

## 3. Coverage

| Clause | Task |
|---|---|
| KTW-S-1 main / no message / auto-create | T-1 tests 1 / 2 / 3 |
| KTW-S-2 main / other rules kept / no invalid-aria-gauge | T-2 tests 1 / 3 / 2 |
| KTW-S-3 non-KP / Bilateral pre-sync & post-edit / BUT empty-title | T-1 test 4 / T-2 tests 4–5 / existing empty-title tests in both specs |

## 4. Follow-ups (out of scope)

- P-12: General information paints the read-only KP title red when > 30 words (cosmetic, pre-existing).
- Post-deploy: reply on ITSM-2132.
