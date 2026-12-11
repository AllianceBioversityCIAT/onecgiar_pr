# Tasks — Selection breakdown by project owner Center (ITSM-2153, child 4)

## 1. Scope

| Field | Value |
|---|---|
| Linked spec | `./requirements.md` (BOC-R-1..R-3, NFR-1..5, §9 Supersedes) · `./design.md` (§3, §4, §7 amendments A-1..A-11) · `./judgment.md` (APPROVED) |
| Status | in-progress (T-1 done; T-2 code done, joint HITL pending) |
| Budget (tripwire) | 2 tasks · ~350 LOC incl. tests · 2 review rounds. Stop and escalate above 3 tasks, ~550 LOC or 4 rounds |
| Bilateral contract | Unchanged (`/api/bilateral/*` not touched): say so in the PR |

## 2. Task list

### [x] BOC-T-1 — Server: owner Center on each project of the dimensions map

- **Description:** design §3 with A-1, A-6, A-7, A-8. Repository `projectLabelsSql` adds `organization_code`, `source_center_acronym` (select + GROUP BY). Service loads `centerIndex` after the version guard, sets `ownerCenterCode` per project with `resolveProjectOwnerCenter`, and adds missing owner codes to `centers` with safe label lookup. DTO field `ownerCenterCode` (`nullable: true, type: String`), `centers` description updated.
- **Implements:** BOC-R-1 data, NFR-1, NFR-2, NFR-4, NFR-5.
- **Files:** `onecgiar-pr-server/src/api/results/result.repository.ts` (+ spec if it asserts the SQL) · `api/results-framework-reporting/results-framework-reporting.service.ts` + spec · `dto/portfolio-result-dimensions.dto.ts`
- **Depends on:** — · **Blocks:** BOC-T-2
- **Review:** full (shared read, payload field).
- **Verification:**
  - **Falsifiers:**
    1. Owner from `organization_code`: a project whose org code maps to a Center gives that Center's code.
    2. Alias fallback: org code null, `source_center_acronym` in the alias map → the alias code, even when the index has no Center for it; that code appears in `centers` labelled by the code itself (A-6).
    3. Unknown owner → `ownerCenterCode: null`.
    4. Owner code already in `centers` is not duplicated; an owner-only code is added with the institution acronym and name.
    5. 404 path: no reporting version → `_clarisaCenterRepository.find` not called (A-7).
    6. SQL: `projectLabelsSql` selects both columns and groups by them.
  - **Red run:** predicted — greenfield field. Write F1, F2 and F5 first and quote the failing lines.
  - **Consumers:** the dimensions `describe` of `results-framework-reporting.service.spec.ts` (A-1: fixture updated, own `find` mock); `result.repository.spec.ts` dimension cases; controller spec unchanged and green. Any other red stops the task.
- **Commands:** `cd onecgiar-pr-server && npx jest --silent --reporters=summary --forceExit --maxWorkers=2 --testPathPattern="results-framework-reporting.(service|controller)|result.repository"` · `npx eslint "src/api/results/result.repository.ts" "src/api/results-framework-reporting/**/*.ts" --quiet` · `npm run build`
- **Skills:** `nestjs-data`, `nestjs-testing`, `tdd`.

### [~] BOC-T-2 — Client: aggregate by owner Center, non-clickable entries, copy and docs

- **Description:** design §4 with A-2..A-5, A-9. Interface `ownerCenterCode?: string | null`. Aggregate: Center section keyed by owner code per W3 row (distinct owners per row), state shared with projects, `clickable: false`, "No owner Center" last, shared-label disambiguation, `centerOptions` removed from the aggregate input. `SelectionBreakdown.centers` becomes `{state, entries}`. Template: loading/unavailable for centers (`breakdown-centers-loading` / `-unavailable`), heading ink for non-empty non-clickable rows. Copy: `centersHeading`, `noOwnerCenter`, `note` per BOC-R-3. Docs: folder `CLAUDE.md` (re-stamp), aggregate header comment.
- **Implements:** BOC-R-1 (S-1.1..S-1.5), BOC-R-2 (S-2.1), BOC-R-3, NFR-3.
- **Files:** `shared/interfaces/portfolio-result-dimensions.interface.ts` · `.../selection-breakdown/selection-breakdown.{aggregate,component}.ts`, `.html`, specs · `internationalization/portfolio-overview.copy.ts` · `.../portfolio-overview/portfolio-selection-breakdown.integration.spec.ts` · `.../portfolio-overview/CLAUDE.md`
- **Depends on:** BOC-T-1 · **Blocks:** —
- **Review:** full (rewrites pinned scenarios).
- **Verification:**
  - **Falsifiers:**
    1. S-1.1: lead Center B, project owner A → A 1, no B entry.
    2. S-1.2: projects of A and C → A 1 and C 1.
    3. S-1.3: two projects both of A → A 1 (not 2).
    4. S-1.4: no project, and a project with `ownerCenterCode: null` → "No owner Center" 2, last.
    5. S-1.5: map loading → centers state `loading`, entries `[]`; error → `unavailable`; never lead-Center counts.
    6. S-2.1: owner entry renders as `breakdown-row` (no `button`), click does not emit a toggle.
    7. A-4: two codes with the same acronym → labels `X (CODE-1)` and `X (CODE-2)`.
  - **Red run:** predicted against the current aggregate. F1 and F3 fail on today's code (lead-Center bucketing); quote them.
  - **Consumers (rewritten, named):** integration spec (`:252-258, 430-461, 465-472, 487, 503-529`), `selection-breakdown.component.spec.ts` (`:72-82, 147`), `selection-breakdown.aggregate.spec.ts` Center cases. Other readers of `DimensionProject` unchanged and green. Any other red stops the task.
- **Commands:** `cd onecgiar-pr-client && npx jest --silent --reporters=summary --no-coverage --maxWorkers=2 --testPathPattern="selection-breakdown|portfolio-selection-breakdown.integration|results-detail|portfolio-filters|portfolio-overview"` · `npx ng lint --quiet` · `npm run build`
- **HITL (with children 2 and 3 on prtest):** spot-check 3 W3 projects: same owner Center in the breakdown and the projects block's "By Center" tab; entries not clickable; screenshot of the block.
- **Skills:** `angular-developer`, `tailwind-design-system`, `tdd`.

## 3. Dependency graph

```
BOC-T-1 (server) ──► BOC-T-2 (client) ── HITL (joint)
```

## 4. Coverage map

| Clause | Task | Gate |
|---|---|---|
| S-1.1..S-1.4 | T-1 (data), T-2 | T-1 F1–F4; T-2 F1–F4 |
| S-1.5 | T-2 | F5 |
| S-2.1 | T-2 | F6 |
| R-3 copy | T-2 | component spec on heading, note, empty label |
| NFR-1, NFR-4 | T-1 | F4, consumers, build |
| NFR-2 | both | no file under `api/bilateral` in the diff |
