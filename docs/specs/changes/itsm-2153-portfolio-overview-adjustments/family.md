# Spec Family — ITSM-2153 Portfolio Overview adjustments

## 1. Document Control

| Field | Value |
|---|---|
| **Parent spec path** | `docs/specs/changes/itsm-2153-portfolio-overview-adjustments/` |
| **Date created** | 2026-12-10 |
| **Last updated** | 2026-12-11 |
| **Spec-family status** | open |
| **Source proposal** | `./proposal.md` · Jira ITSM-2153 (alliance-ti) |

## 2. Child specs (closed set)

| # | Spec Path | Depends on | Parallel-safe | Status |
|---|---|---|---|---|
| 1 | `changes/itsm-2153-portfolio-overview-adjustments/contribution-requests-export` | none | yes | done 2026-12-11 (archived `archive/2026-12-11-changes--itsm-2153-portfolio-overview-adjustments--contribution-requests-export`) |
| 2 | `changes/itsm-2153-portfolio-overview-adjustments/w1w2-contributing-projects-detail` | none | yes | done 2026-12-11 (archived `archive/2026-12-11-changes--itsm-2153-portfolio-overview-adjustments--w1w2-contributing-projects-detail`) |
| 3 | `changes/itsm-2153-portfolio-overview-adjustments/replicated-innovations-progress` | none | yes | **deferred to backlog** 2026-12-11 (see §4; no folder created) |
| 4 | `changes/itsm-2153-portfolio-overview-adjustments/breakdown-w3-owner-center` | none | yes | done 2026-12-11 (archived `archive/2026-12-11-changes--itsm-2153-portfolio-overview-adjustments--breakdown-w3-owner-center`) |

P2 ("By lead Center") became child 4 when the owner chose the owner-Center option on 2026-12-10 (see §4).

## 3. Ordering notes

- No child adds a migration or touches `/api/bilateral/*`.
- Children 2 and 4 both read W3 project facts (`clarisa-projects.repository.ts`, owner Center). Run them in series, child 2 first, so child 4 reuses whatever child 2 settles.
- Child 1 is client-only (data already in `GET portfolio/contribution-requests`). Child 2 adds a server read plus the client list; it touches `projects-block/`, not the contribution-requests block, so 1 and 2 can run in parallel.

## 4. Change log

| Date | Change | Approved by |
|---|---|---|
| 2026-12-10 | Family created from `proposal.md` (Option A) | Santiago Sanchez (owner), in chat |
| 2026-12-10 | Child 1 specified: requirements, design (judgment APPROVED), tasks (2 tasks, ~300 LOC) | Santiago Sanchez (owner), in chat |
| 2026-12-10 | Owner asked to address P2, P3 and P4 now without waiting for the reporter ("abordar como sea la 2, 3 y 4"). Defaults that stand in for her answers, to be stated in the ticket reply and changed if she disagrees: **OQ-2** → for W3/Bilateral results the breakdown counts by the Center that owns the project (new child 4). **R-1** → a project counts as "Contributing to W1/W2" only through non-Discontinued W1/W2 results, and the KPI and its list share the same predicate. **OQ-3** → "updated" means edited after replication (a last-update date later than the replication date, or a status change), grouped by the lead P/A. **OQ-4** → the list also covers the "Mapped" and "With W3/Bilateral results" figures if it costs one query. Child 3 is unblocked and child 4 is added | Santiago Sanchez (owner), in chat |
| 2026-12-11 | **Child 3 (P4) deferred to the product backlog.** The PROD check (2026 replicated W3 innovations, read-only) found that all 215 have `last_updated_date` on 2026-09-28 from one bulk write across many users. After that date only 2 were edited, 1 changed status and 1 has review history. `created_date` vs `last_updated_date` cannot tell edited from untouched, and "edited" is not "updated": one changed field would count even with 30 required fields empty. A sound measure needs a completeness or field-level criterion that PRMS does not record today, plus the reporter's definition. The ticket reply says so and gives the only reliable signal now: status (Submitted 1 · Editing 214), already on the card | Santiago Sanchez (owner), in chat |
