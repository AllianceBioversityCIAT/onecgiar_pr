# Requirements — Selection breakdown counts W3 results by project owner Center (ITSM-2153, child 4)

## 1. Document Control

| Field | Value |
|---|---|
| Spec path | `changes/itsm-2153-portfolio-overview-adjustments/breakdown-w3-owner-center` |
| Parent | `changes/itsm-2153-portfolio-overview-adjustments` (`family.md` row 4) · intent in the parent `proposal.md` (P2, OQ-2, R-4) |
| Module | result-framework-reporting → `portfolio-overview` / `selection-breakdown` (client) · `results-framework-reporting` dimensions read (server) |
| Ticket | ITSM-2153 |
| Type | Change |
| Deliverable | software |
| AI Agent | no |
| Depth | Lite+ (one server field, one client aggregate change) |
| Approval Mode | gated |
| Status | draft |
| ID prefix | `BOC` |
| Owner default | OQ-2 settled by the owner on 2026-12-10 (`family.md` §4): for W3/Bilateral results, the breakdown counts by the Center that owns the project. It is stated in the ticket reply and changes if the reporter disagrees |

## 2. Executive Summary

The reporter asked what "By lead Center" means in the Selection breakdown, because a lead Center is not an indicator for W3/Bilateral results. Today the column counts each W3 result under the `lead_center` its API payload flagged. This spec re-bases the column on the **Center that owns the linked bilateral project** (the same owner Center the W3/Bilateral projects block's "By Center" tab uses), renames it "By project owner Center", and says so in the block note.

## 3. Glossary

| Term | Meaning |
|---|---|
| Owner Center | The Center that owns a CLARISA project: `organization_code` → Center by institution id, else the W3 acronym alias (`resolveProjectOwnerCenter`, `project-owner-center.util.ts:60-80`) |
| W3 row | A filtered page row whose funding is bilateral (`fundingOf(row) === 'bilateral'`, `selection-breakdown.aggregate.ts:76`) |

## 4. System Context & Scope

**Today**
- The Selection breakdown keeps the W3 rows of the current selection and buckets them by `row.lead_center`, one bucket per row, with a "No lead Center" bucket (`selection-breakdown.aggregate.ts:78-101`). Heading "By lead Center", note "Counts use the lead Center of each result…" (`portfolio-overview.copy.ts:256-257, 266`).
- A Center bucket is clickable when its acronym maps to exactly one Center code that is a Center filter option; clicking toggles the global Center filter, which matches lead **and** contributing Centers (`aggregate.ts:96-100`, copy `:256`).
- The dimensions map (`GET portfolio/result-dimensions`) carries per project only `id`, `shortName`, `fullName` (`portfolio-result-dimensions.dto.ts:6-15`, service `:1568-1572`), and result→project links. It has no owner Center.
- The owner Center is already resolved server-side for the W3 projects block (`results-framework-reporting.service.ts:1141-1145, 1213-1225`).

**In scope**
- The Selection breakdown's Center list, for W3 rows: count by the owner Center of each linked project.
- The project's owner Center code in the dimensions map.
- Heading, empty-bucket label and note copy.

**Out of scope**
- The Centers chart elsewhere on the page ("W3/Bilateral results by lead Center, status and result type", copy `:57-62`). Its own wording is unchanged; the ticket reply mentions it.
- The global Center filter's semantics. `/api/bilateral/*` (unchanged). The "By project" and "By lead P/A" lists.

## 5. Functional Requirements

### BOC-R-1 — W3 results count under their project owner Center

The Selection breakdown SHALL count each W3 row under the owner Center of each project it is linked to, once per distinct owner Center.

#### Scenario BOC-S-1.1: One project
- GIVEN a W3 result linked to one project owned by Center A, whose `lead_center` is Center B
- WHEN the admin views the Selection breakdown
- THEN the row counts 1 under A
- BUT it must NOT count under B

#### Scenario BOC-S-1.2: Projects of two owners
- GIVEN a W3 result linked to two projects owned by A and C
- WHEN the admin views the breakdown
- THEN the row counts 1 under A and 1 under C
- AND the block note says a result linked to projects of two Centers counts under both (BOC-R-3)

#### Scenario BOC-S-1.3: Two projects of the same owner
- GIVEN a W3 result linked to two projects both owned by A
- THEN the row counts 1 under A, not 2

#### Scenario BOC-S-1.4: No project or unknown owner
- GIVEN a W3 result with no linked project, or whose projects all have no resolvable owner Center
- THEN it counts once under "No owner Center", the last entry

#### Scenario BOC-S-1.5: Dimensions map not ready
- GIVEN the dimensions map is loading or failed
- THEN the Center list shows the same loading / unavailable state the "By project" list shows
- BUT it must NOT fall back to `lead_center` counts

### BOC-R-2 — Owner Center entries are not filter toggles

Owner Center entries SHALL render as plain (non-clickable) entries, because the global Center filter matches lead and contributing Centers, not owner Centers (parent R-4).

#### Scenario BOC-S-2.1: Click an owner Center entry
- GIVEN the Center list shows "A 12"
- WHEN the admin clicks or presses Enter on it
- THEN no filter changes
- AND IT MUST NOT be exposed as a button to assistive technology

### BOC-R-3 — Copy says what is counted

- Heading: "By project owner Center".
- Empty bucket: "No owner Center".
- Note: "W3/Bilateral results are counted under the Center that owns each linked project. A result linked to projects of two Centers counts under both."

## 6. Non-Functional Requirements

| ID | Requirement |
|---|---|
| BOC-NFR-1 | The dimensions response stays one call per version; the new field is additive (`ownerCenterCode: string \| null` on each project). Existing readers compile and their specs stay green |
| BOC-NFR-2 | `/api/bilateral/*` unchanged |
| BOC-NFR-3 | All strings in `portfolio-overview.copy.ts` |
| BOC-NFR-4 | Every owner Center code in `projects` also appears in `centers` (label lookup never misses) |
| BOC-NFR-5 | No logging of project data; coverage thresholds not lowered |

## 7. Defect classes and their gates

| Defect class | Gate | Automated? |
|---|---|---|
| Wrong owner resolved, or not the same as the projects block | Server Jest: the dimensions service uses `resolveProjectOwnerCenter` with the same `buildCenterIndex` input as `:1141`; fixture with org code, alias fallback and null | yes |
| Owner code missing from `centers` | Server Jest on the same fixture | yes |
| Row double-counted under one owner, or not counted under a second owner | Client Jest on the pure aggregate (S-1.1..S-1.4) | yes |
| Fallback to lead Center when the map is not ready | Client Jest (S-1.5) | yes |
| Owner entry still toggles the Center filter | Client component Jest (S-2.1) | yes |
| Existing readers break on the new field | `npm run build` both packages; consumer specs | yes |
| Owner Center differs from the projects block for the same project | HITL on prtest: spot-check 3 projects have the same owner Center in both blocks (totals differ by design: the breakdown counts results, the projects block counts mapped projects) | no: human check |

## 8. Requirement ID Index

| ID | Scenarios |
|---|---|
| BOC-R-1 | S-1.1 – S-1.5 |
| BOC-R-2 | S-2.1 |
| BOC-R-3 | copy |
| BOC-NFR-1..5 | — |

## 9. Supersedes (Judgment Day J-2 / B-1)

For the Center list only, this spec replaces these approved scenarios of `changes/portfolio-selection-breakdown`: PSB-S-4.1 ("Center … counts sum to the W3 rows"), PSB-S-4.2 (a Center entry toggles the page Center filter), PSB-S-4.5 (Center counts render while the map loads) and the PSB-DD-7 lead-vs-filter note. The project and P/A lists keep those scenarios.
