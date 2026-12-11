# Proposal — ITSM-2153 Portfolio Overview adjustments

## Document Control

| Field | Value |
|---|---|
| Ticket | ITSM-2153 "Adjustments in PRMS" (alliance-ti service desk), reporter: CGIAR portfolio focal point, raised 2026-12-10, priority Low |
| Requirement source | Ticket description + 4 inline screenshots (image001–004), read in the browser 2026-12-10. No comments yet |
| Spec Path | `changes/itsm-2153-portfolio-overview-adjustments` — Slug derived from free-text argument (Jira URL + instruction) |
| Type | Change (4 asks: 2 features, 1 data question, 1 explanation that may end as a copy fix) |
| Deliverable | software |
| Stack (detected) | Angular 21 (`onecgiar-pr-client/package.json`) → angular-developer, tailwind-design-system, spartan · NestJS 11 (`onecgiar-pr-server/package.json`) → nestjs-expert |
| Approval Mode | gated |
| Status | Draft — waiting for approval and for the ticket answers in §12 |
| Depends on | none |

## 1. Intent

The admin-only **Portfolio Overview** (`/portfolio-overview`) shows figures the PMU cannot take away or drill into. The reporter asks for four things, one per screenshot. Answer each one, and build only what needs code.

## 2. Problem / Current Behavior

| # | Screenshot | Ask (summarised) | Today |
|---|---|---|---|
| P1 | image001 — "Contribution requests by Program/Accelerator" (Pending 1070 · Accepted 47 · Declined 5, table Received/Sent per P/A) | Make this information easy to export | No export. The folder guide states "Monitoring only: no reminder, no export" (`portfolio-overview/CLAUDE.md:91`). The payload already carries `byProgram` counts **and** the list of pending requests (`requestId`, `resultCode`, `title`, `requesterCode`, `approvingCode`, `requestedDate`) — `portfolio-contribution-requests.dto.ts:77-106` |
| P2 | image002 — "Selection breakdown", column "By lead Center" | "What is this? Lead Center is not an indicator for W3/bilateral results" | The column counts W3 rows by `row.lead_center` (`selection-breakdown.aggregate.ts:91-95`). On the server, `lead_center` = the `results_center` row with `is_leading_result = 1 OR is_primary = 1` (`result.repository.ts:1207-1210`, `1718-1721`). Bilateral results get that flag from the API payload. Copy: "By lead Center" / "Counts use the lead Center of each result…" (`portfolio-overview.copy.ts:198-199`) |
| P3 | image003 — W3/Bilateral projects, KPI "Contributing to W1/W2 = 35 (3.5% of mapped)" | "Where can I get the details for this data?" | Only counts exist. `has_w1w2` = the project is linked (`results_by_projects`) to at least one active W1/W2 result (`source = 'Result'`) of the phase (`clarisa-projects.repository.ts:115-124`). The block has a per-P/A / per-Center table of counts (`projects-block.component.html:112-140`), but no list of the 35 projects or of the W1/W2 results behind them, and no export |
| P4 | image004 — W3/Bilateral card "Innovations replicated from 2025: 215 · Submitted 1 · Approved 0 · Editing 214" | "How many replicated innovations have been updated so far, and by which program?" | Only a status split. Rows carry `is_replicated` but no edit timestamp in the page model (`portfolio-overview.service.ts:52`). A replicated result is Editing (1) from the moment it is copied, so "Editing 214" does **not** tell edited from untouched. "Updated" has no definition in PRMS — UNVERIFIED — confirm at source before relying on it (needs the reporter's definition, §12 OQ-3) |

## 3. Proposed Outcome

| # | Outcome |
|---|---|
| P1 | An **Export** button on the Contribution requests block downloads one Excel file: sheet 1 = the per-P/A table on screen (Received / Sent × Pending / Accepted / Declined), sheet 2 = every pending request with result code, title, requester, approver, request date and a link to the result |
| P2 | A written answer in the ticket, plus a fix chosen by the reporter: rename the column so it says what it counts, **or** count by a different Center (the project's owner Center, already resolved for the Projects block by `resolveProjectOwnerCenter`), **or** remove the column |
| P3 | The "Contributing to W1/W2" figure can be opened as a list, and that list can be exported: project code and name, owner Center, mapped P/As, and the W1/W2 results that name the project (code, title, lead P/A, status) |
| P4 | Depends on OQ-3. Proposed default: per lead P/A, how many replicated W3 innovations were **edited after replication** (`last_updated_date > created_date`, or any status change after replication), with a link to that list in Results Center or an export |

## 4. Scope

- P1 export, client-only: the data is already on the page.
- P2 the reply text, plus whichever copy or dimension change the reporter picks.
- P3 a new admin-only server read (project → W1/W2 results), a drill-down list, and an export.
- P4 once OQ-3 is answered: a server count per P/A and the list behind it.

## 5. Non-Goals

- Reminders or actions on contribution requests (still monitoring only).
- Changing how `lead_center` is stored or sent through `/api/bilateral/*`. The payload is unchanged in every option here.
- Re-defining "Contributing to W1/W2" or the CLARISA mapping rule.
- Other Portfolio Overview blocks.

## 6. Affected Users, Systems, And Specs

| Item | Detail |
|---|---|
| Users | Platform admins / PMU (the route has `CheckAdminGuard`) |
| Client | `portfolio-overview/components/contribution-requests-block/`, `selection-breakdown/`, `projects-block/`, KPI deck (W3 card), `internationalization/portfolio-overview.copy.ts`, `ExportTablesService` |
| Server | `results-framework-reporting` (new admin reads for P3 and P4), `clarisa-projects.repository.ts` (P3 facts) |
| Bilateral contract | Unchanged (`/api/bilateral/*` not touched) — PR must say so (AGENTS.md §6) |
| Related specs | `changes/portfolio-overview-feedback-round/contribution-requests-by-pa`, `changes/portfolio-selection-breakdown`, `changes/portfolio-overview-revamp/w3-projects-section`, `changes/portfolio-graphs-clarity`, `changes/portfolio-overview-kpi-breakdown`, `changes/portfolio-overview-revamp/filtered-detail-export` (export pattern: `exactFileName`) |

## 7. Visual Reference

- Source: None (the ticket screenshots show the current screens only).
- Notes: P1 reuses the Results detail Export button pattern. P3 can be a drawer or an expandable table under the KPI. No mockup needed unless the reporter wants to review the P3 list layout.

## 8. Requirement Delta Preview

### ADDED
- P1: Excel export of Contribution requests (per-P/A sheet + pending list sheet).
- P3: Drill-down list and export behind "Contributing to W1/W2" (and, for free, behind "With W3/Bilateral results" if wanted).
- P4: "Replicated innovations updated" figure per lead P/A (definition pending).

### MODIFIED
- P2: the "By lead Center" column of Selection breakdown — renamed, re-based on the project owner Center, or removed (reporter's choice).
- Contribution requests block: no longer "no export".

### REMOVED
- Possibly the "By lead Center" column (P2 option c).

## 9. Approach Options

| Option | What | Pros | Cons |
|---|---|---|---|
| **A — one family, three children + one quick** | Child 1 `contribution-requests-export` (P1, client only) · Child 2 `w1w2-contributing-projects-detail` (P3, server + client) · Child 3 `replicated-innovations-progress` (P4, blocked on OQ-3) · P2 = ticket reply + `/akili-quick` copy fix (or a child, if the reporter picks the owner-Center option) | Each piece ships on its own; P1 can go out now; P4 does not block the rest | Four small reviews |
| B — one spec for everything | All four in one spec | One review | P4 blocks the whole release until the definition arrives; mixes a 1-day client change with server work |
| C — answer only | Reply explaining each figure, build nothing | Zero code | Does not satisfy P1 and P3, which ask for data the PMU cannot get today |

## 10. Recommended Approach

**Option A.** Build order (MoSCoW):

| Order | Piece | MoSCoW | Depends on | Parallel-safe |
|---|---|---|---|---|
| 1 | P2 reply (explain what the column counts) | Must | none | yes |
| 2 | Child 1 — Contribution requests export | Must | none | yes |
| 3 | Child 2 — W1/W2-contributing projects detail + export | Should | none | yes (no shared files with Child 1) |
| 4 | P2 fix (copy rename → `/akili-quick`; owner-Center → child) | Should | OQ-2 answer | yes |
| 5 | Child 3 — Replicated innovations progress | Could | OQ-3 answer | yes |

`family.md` is written only after you approve this split.

## 11. Risks, Dependencies, And Open Questions

| ID | Item |
|---|---|
| R-1 | `has_w1w2` does not exclude Discontinued results or check the W1/W2 result's own status, while `has_bilateral` excludes Discontinued (`clarisa-projects.repository.ts:113` vs `115-124`). The 35 may include projects linked only by discontinued W1/W2 results. Check it in Child 2 before the list shows numbers that differ from the KPI |
| R-2 | P3 list must equal the KPI count under the same phase (same rule as the Results detail count = deck total). Reuse the same SQL predicate, do not re-derive it |
| R-3 | Pending list has 1,070 rows. One Excel sheet is fine; keep the 32,767-char cell cap used by the Results detail export |
| R-4 | P2 option "owner Center" changes what a click does: the global Center filter matches lead + contributing Centers, not the owner. The existing note (PSB-DD-7) would need rewording |
| OQ-1 | P1: is the pending-request list wanted in the file, or only the per-P/A table? (Default: both) |
| OQ-2 | P2: for W3 results, which Center should the breakdown use — the Center that owns the bilateral project, the Center that reported it, or none (remove the column)? |
| OQ-3 | P4: what counts as "updated" for a replicated innovation — any edit after replication, a status change (Submitted/Approved), or specific fields? And "by program" = lead P/A (submitter)? |
| OQ-4 | P3: should the list also cover the other two KPIs ("Mapped", "With W3/Bilateral results")? Cheap to add in the same query |

## 12. Success Criteria

- P1: the downloaded file matches the on-screen table cell by cell and lists every pending request.
- P2: the reporter confirms the reply; the column label (or base) matches what she expects for W3.
- P3: the number of projects in the list equals the "Contributing to W1/W2" KPI for the same phase; each row shows the W1/W2 results that link it.
- P4: the per-P/A figures sum to the agreed definition's portfolio total and can be opened as a list.

## 13. Next Step

After approval and the ticket reply with OQ-1..OQ-4:

```text
/akili-specify changes/itsm-2153-portfolio-overview-adjustments/contribution-requests-export
```

Then `…/w1w2-contributing-projects-detail`, and `…/replicated-innovations-progress` once OQ-3 is answered. P2 copy rename → `/akili-quick portfolio-breakdown-center-label`.
