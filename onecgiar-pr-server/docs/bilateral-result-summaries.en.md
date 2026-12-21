# Bilateral / list API — result payload summaries (English)

This document describes the **type-specific summary objects** attached to a **Result** when it is returned through the bilateral list flow (after enrichment). It is written for a **mixed audience**: programme staff, data consumers, and engineers.

---

## How to read this

- Each PRMS **result type** (indicator family) can expose one **summary** object on the result’s `data` object, in addition to a **large set of shared “core result” fields** (identity, status, geography, TOC, centres, evidence, DAC, links, etc.). Those commons are documented in the next section.
- Summaries are **curated views**: they favour **labels and readable structures** over internal database IDs, where the product already has that pattern.
- Field names below match the **JSON** property names returned by the API (`camelCase` unless noted).

---

## Wrapper shape (list entry)

Each item in a list response typically looks like:

| Property       | Meaning |
|----------------|---------|
| `type`         | String discriminator, e.g. `knowledge_product`, `capacity_sharing`, `innovation_development`, `innovation_use`, `innovation_package`, `policy_change`. |
| `result_id`    | Numeric id of the result row. |
| `data`         | Full enriched result document: common PRMS fields **plus** the summary for that type (when applicable). |

## Review-decision webhook

When an external platform has registered a webhook, the APPROVE/REJECT callback adds event fields around the same enriched result returned by `BilateralService.findOne`:

| Property | Meaning |
|----------|---------|
| `result_id` | Internal id of this result version. |
| `external_reference` | Platform's per-result reference, or `null`. |
| `decision` | `APPROVE` or `REJECT`. |
| `decided_at` | Timestamp when the webhook payload was assembled. |
| `reviewed_by` | `{ id, first_name, last_name, email }` of the user who made this decision, or `null` if review history cannot be resolved. The email is read from the PRMS user record; credentials are never included. |
| `justification` | Trimmed review comment, omitted when empty or unavailable. |
| `data` | Complete enriched bilateral result. It already includes `id`, `result_code`, `version_id`, `reported_year_id`, and `obj_version` (`id`, `phase_year`, `phase_name`), alongside the other result fields and type-specific summary. |

The reviewer is read from the most recent history entry matching this delivery's decision that predates the queued delivery. A later review cycle cannot change the reviewer of an earlier callback. The `data` object is reused as returned by the bilateral reader; its fields are not copied into another wrapper.

---

## Common fields on `data` (core result — all or many types)

These fields sit on the same object as the type-specific `*_summary` (when present). They describe **the result record in PRMS**: what it is, where it applies, who leads it, how it scores on cross-cutting markers, and how to open it in reporting tools. They are **not** replaced by the type summary; the summary **adds** type-specific detail.

### Identity, lifecycle, and reporting links

| Property | Technical | Plain language |
|----------|-----------|----------------|
| `created_date` | Timestamp when the result row was created. | When this record first entered PRMS. |
| `last_updated_date` | Timestamp of last structural/metadata update. | Last change to the result. |
| `last_update_at` | Often mirrors last update; used for display/sorting. | “As of” moment for freshness. |
| `result_code` | Stable public-facing numeric code for the result. | The number users see in reports and URLs. |
| `is_active` | Soft-delete / validity flag. | Whether this version of the result is current. |
| `year` | Reporting year context for the result. | Which reporting cycle it belongs to. |
| `status_id` | Numeric workflow status id. | Where the result is in the submission workflow. |
| `pdf_link` | URL to the PRMS PDF / report view for this result code. | One-click “report” view. |
| `prms_link` | URL to the PRMS web UI for general information. | Deep link into the full result editor. |

### Title, narrative, level, and indicator family

| Property | Technical | Plain language |
|----------|-----------|----------------|
| `result_title` | Short title string (bilateral-friendly name). | Headline title of the result. |
| `description` | Long text description. | What was achieved and how. |
| `result_level` | `{ code, name, description }` from result level reference. | How “high” in the results chain this is (output, outcome, etc.). |
| `indicator_category` | `{ code, name }` — maps to result type family for display. | Which indicator family this belongs to (e.g. Innovation use). |

### Theory of change and primary initiative

| Property | Technical | Plain language |
|----------|-----------|----------------|
| `toc_alignment[]` | Per contributing initiative: `entity` (official_code, name), `initiative_role` (e.g. primary submitter), `toc_results[]` with level, `sub_entity`, `result_name`. | How the result is tied to initiatives and ToC outcome statements. |
| `primary_entity` | `{ official_code, name }` of the main initiative. | Which initiative “owns” or leads this result in the UI sense. |

### Geography

| Property | Technical | Plain language |
|----------|-----------|----------------|
| `geographic_focus` | `{ code, name, description }` — geographic scope type. | Whether work is national, regional, multi-national, etc. |
| `regions[]` | Region objects (structure depends on data). | Broader geographic areas when used. |
| `countries[]` | e.g. `{ code, name }` ISO-style country entries. | Countries where the result applies. |

### Centres and partners

| Property | Technical | Plain language |
|----------|-----------|----------------|
| `contributing_centers[]` | `{ code, name, acronym, is_lead }` per centre. | CGIAR centres involved; `is_lead` marks the lead centre. |
| `contributing_partners[]` | Partner objects (structure depends on data). | Non-CGIAR or additional partners when captured. |
| `leading_result` | `{ lead_kind, id, code, name, acronym }`. If `is_lead_by_partner` is true: **partner** lead from `results_by_institution` (Clarisa institution `id`, `code` null). If false: **centre** lead from `result_center_array` (`code` = Clarisa center code, `id` = linked Clarisa institution when present). | Who leads the result (partner vs centre), with stable Clarisa identifiers. |
| `last_submission` | Present when `status_id` is **2** (Quality assessed) or **3** (Submitted): latest active `submission` row — `id`, `created_date`, `comment`, `status`, `status_id`, `submitted_by` (`user_id`, `first_name`, `last_name`). | When and by whom the result was last submitted in that workflow state. |
| `lead_contact_person` | Contact object or `null`. | Named focal point when stored. |

**May also appear (bilateral enrichment):** `result_by_institution_array` — slim partner list for bilateral contexts; `obj_results_toc_result` — raw ToC mapping rows before or alongside `toc_alignment`, depending on serializer.

### DAC cross-cutting scores

| Property | Technical | Plain language |
|----------|-----------|----------------|
| `dac_scores` | Object with keys `gender`, `climate_change`, `nutrition`, `environmental_biodiversity`, `poverty`. Each: `tag_title` (e.g. significance level text) and `impact_area_names[]` when applicable. | How the result targets SDG-aligned themes; nutrition can list impact areas such as “Food Security”. |

### Workflow status object

| Property | Technical | Plain language |
|----------|-----------|----------------|
| `obj_status` | `{ result_status_id, status_name, status_description }`. | Human-readable submission state (e.g. Submitted). |

### Evidence (main links)

| Property | Technical | Plain language |
|----------|-----------|----------------|
| `evidences[]` | `{ link, description }` per main evidence row. This slim list is the **Fetcher's output**, not PRMS's: PRMS itself does not emit `evidences[]`. | Proof or references attached to the result. |
| `evidence_array[]` | The richer per-row list PRMS returns on `/api/bilateral/*` reads. Each row carries `is_public` (see below). | What the Fetcher maps into the slim `evidences[]` above. |

#### Per-item visibility: `is_public` (P2-4110)

Each evidence item holds its own visibility, independent of the other items of the same result.

**Input (`POST /create`, `evidence[]`)**

| Rule | Behaviour |
|------|-----------|
| `is_public` | Optional boolean. `true` = public, `false` = private, absent or `null` = untagged. Untagged is read as public. |
| Wrong type | A non-boolean value (for example `"no"`) is a 400 naming `is_public`. |
| Never required | An item is not refused for lacking `is_public`. A payload with no `is_public` anywhere is accepted as before. |
| Storage-link exception | A link on a file-storage platform (Google Drive, Dropbox, SharePoint, OneDrive) is accepted **only** when `is_public` is the JSON boolean `false`. With `true`, absent or `null` it is refused with the same 400 and the same message as before, before the first write. |

**Output (`/api/bilateral/*` reads)**

| Item | `is_public` |
|------|-------------|
| Link row (`evidence_array[]`) | `true`, `false`, or `null`. `null` means untagged and is to be treated as public. |
| File (SharePoint) row | `true` or `false`, from the item's SharePoint file flag. It fails closed: `false` if any active SharePoint row of that item is private, or if the item has no active SharePoint row. |

The change is additive: no key was removed or renamed, and `evidenceSharepointArray` is unchanged.

**Rewrite rule.** The payload is the source of truth when evidence is rewritten, as in the replace rule of the resubmission table below. A resubmission that sends a link **without** `is_public` stores it **untagged**, even if the item was private before. Send `is_public` on every resubmission to keep a private item private. A phase copy of a result carries each item's `is_public` over unchanged, and a save from the centre form preserves it.

### Bilateral projects and who created the record

| Property | Technical | Plain language |
|----------|-----------|----------------|
| `bilateral_projects[]` | Bilateral grant / project summaries tied to the result. Each item carries `short_name` (CLARISA project short name), `organization_code` (acronym of the project's owning institution) and `external_code` (the project's CLARISA external code, `null` when it has none). | Which bilateral-funded projects are linked. |
| `created_by` | `{ first_name, last_name, email }` (submitter / creator). | Who created or owns the record in PRMS. |
| `source` | Source enum string (e.g. `Result`). | Where the data came from (PRMS vs API). |
| `source_definition` | Human-readable source qualifier (e.g. W1/W2). | Funding / reporting stream label when set. |

### Reference fragment (realistic shape)

The following is an **illustrative fragment** of `data` showing how commons compose (values are examples only):

```json
{
  "created_date": "2026-03-20T07:29:33.151Z",
  "last_updated_date": "2026-03-24T13:08:43.000Z",
  "result_code": 28738,
  "status_id": 3,
  "year": 2025,
  "pdf_link": "https://reporting.cgiar.org/reports/result-details/28738?phase=6",
  "prms_link": "https://reporting.cgiar.org/result/result-detail/28738/general-information?phase=6",
  "last_update_at": "2026-03-24T13:08:43.000Z",
  "is_active": true,
  "result_title": "…",
  "description": "…",
  "result_level": { "code": 3, "name": "Outcome", "description": "…" },
  "indicator_category": { "code": 2, "name": "Innovation use" },
  "toc_alignment": [
    {
      "entity": { "official_code": "SP09", "name": "Scaling for Impact" },
      "initiative_role": "Primary submitter",
      "toc_results": [
        {
          "level": "2030 Outcome",
          "sub_entity": { "official_code": "SP09", "description": null },
          "result_name": "2030-OC 2: …"
        }
      ]
    }
  ],
  "geographic_focus": { "code": 3, "name": "Multi-national", "description": "…" },
  "regions": [],
  "countries": [{ "code": "BD", "name": "Bangladesh" }],
  "contributing_centers": [
    {
      "code": "CENTER-15",
      "name": "WorldFish",
      "acronym": "WorldFish",
      "is_lead": true
    }
  ],
  "contributing_partners": [],
  "dac_scores": {
    "gender": { "tag_title": "(1) Significant", "impact_area_names": [] },
    "climate_change": { "tag_title": "(0) Not targeted", "impact_area_names": [] },
    "nutrition": {
      "tag_title": "(2) Principal",
      "impact_area_names": ["Food Security"]
    },
    "environmental_biodiversity": {
      "tag_title": "(0) Not targeted",
      "impact_area_names": []
    },
    "poverty": { "tag_title": "(1) Significant", "impact_area_names": [] }
  },
  "obj_status": {
    "result_status_id": "3",
    "status_name": "Submitted",
    "status_description": null
  },
  "bilateral_projects": [],
  "evidences": [{ "link": "https://…", "description": null }],
  "primary_entity": { "official_code": "SP09", "name": "Scaling for Impact" },
  "created_by": {
    "first_name": "Justin",
    "last_name": "Dela Rueda",
    "email": "j.delarueda@cgiar.org"
  },
  "source": "Result",
  "source_definition": "W1/W2",
  "leading_result": {
    "lead_kind": "center",
    "id": 12345,
    "code": "CENTER-15",
    "name": "WorldFish",
    "acronym": "WorldFish"
  },
  "last_submission": {
    "id": 901,
    "created_date": "2026-03-22T10:00:00.000Z",
    "comment": null,
    "status": true,
    "status_id": 3,
    "submitted_by": {
      "user_id": 42,
      "first_name": "Jane",
      "last_name": "Doe"
    }
  },
  "lead_contact_person": null
}
```

Exact field set can vary slightly by **result type**, **phase**, and **serializer**; type-specific summaries are documented in the sections below.

---

## 1. Knowledge product — `knowledge_product_summary`

**When:** `type === "knowledge_product"` (result type id = Knowledge product).

**Purpose:** Exposes the stable **handle** only for bilateral / discovery consumers.

| Field | Technical | Non-technical |
|-------|-----------|----------------|
| `handle` | CGSpace / product handle. | Stable public identifier string. |

**Note:** The heavy `result_knowledge_product_array` tree is **removed** from `data` after enrichment and replaced by this summary.

---

## 2. Innovation development — `innovation_development_summary`

**When:** `type === "innovation_development"`.

**Purpose:** Innovation profile (typology, readiness, who develops it) plus **anticipated user demand** and **budget / evidence** blocks aligned with PRMS.

### Core (innovation card)

| Field | Meaning |
|-------|---------|
| `short_name` | Short title of the innovation. |
| `characterization` | `{ id, name, definition }` from Clarisa characteristic. |
| `typology` | `{ id, code, name, definition }` — Clarisa innovation type (`id` matches `code`, the table primary key). |
| `innovation_user_to_be_determined` | Boolean: totals TBD vs detailed demand captured. |
| `innovation_developers` / `innovation_collaborators` | Free text fields from PRMS. |
| `innovation_readiness_level` | `{ id, level, name, definition }` — TRL-style scale. |
| `evidences_justification` | Text justification for evidence. |
| `has_scaling_studies` | Boolean flag. |

### `anticipated_user_demand`

Structured demand **without** internal ids:

- **`actors[]`**: actor type name, optional `other_actor_type`, `sex_and_age_disaggregation` flag (**`true` means the disaggregation does NOT apply**), `addressing_demands`; when the flag is `false` (disaggregated), boolean flags `has_women`, `has_women_youth`, `has_men`, `has_men_youth`.
- **`organizations[]`**: institution type name, `addressing_demands`, optional `other_institution` for “Other” type.
- **`measures[]`**: `unit_of_measure`, `quantity`, `addressing_demands`.

### Budgets and evidence (shared pattern with Innovation use budgets)

The three budget arrays use the **same row shape** everywhere in bilateral summaries (Innovation development, Innovation use, and IPSR `step_four`): Clarisa-facing ids and amounts only — no PRMS join PKs, audit columns, or role flags on the row.

Since 2026-09-09 (P2-3390) these arrays are **populated for results reported through the centre form too**, not only for ingested ones: the Innovation use and Innovation development full metadata now carries the same three "Investment (USD)" tables W1/W2 has. The shape is unchanged — only the likelihood of a non-empty array is. The amounts are optional and count for nothing in the MDS or the green check.

| Field | Meaning |
|-------|---------|
| `initiative_budget[]` | Each row: `current_year`, `next_year`, `kind_cash`, `is_determined`, **`initiative`** `{ id, official_code, name }` — `id` is the Clarisa initiative id. |
| `bilateral_project_budget[]` | Each row: `in_cash`, `in_kind`, `kind_cash`, `is_determined`, **`project`** `{ id, short_name, full_name }` — `id` is the Clarisa project id. |
| `partner_budget[]` | Each row: `kind_cash`, `in_cash`, `in_kind`, `is_determined`, **`institutions_id`** (Clarisa institution id), **`institution`** `{ id, name, acronym, institution_type_name }` (`id` matches Clarisa). |
| `reference_materials[]` | `{ link }` from evidence type “materials”. |
| `evidence_of_user_need_user_demand[]` | `{ link }` from evidence type user need / demand. |
| `scaling_study_urls[]` | URLs when readiness is high enough to require scaling studies. |

### `innovation_development_summary.innovation_development_questionnaire`

**When:** same as above (`type === "innovation_development"`). Nested **inside** `innovation_development_summary` (not a sibling on `data`). If the core summary is `null` (e.g. inactive dev object), the API still returns an object that contains **only** `innovation_development_questionnaire` so the key remains discoverable.

**Shape:** four arrays (one per thematic block). Each element is **`{ question, question_id, answer, selected_sub_options? }`**. Catalogue **option lines** (radio / checkbox labels) are **not** `question`; the PRMS **sub-question** or **section** prompt is `question`. **`answer`** may use `{ text }`, `{ boolean }`, and/or **`{ selections: string[] }`** (megatrends multi-select: one array element per ticked option). Macro blocks may join several labels in `answer.text` when applicable.

| Field | Meaning |
|-------|---------|
| `responsible_innovation_and_scaling[]` | One row per answered **`q1`–`q4`** block: `question` / `question_id` = level-2 prompt; `answer.text` = label(s) of **selected** options only (`answer_boolean` true / `1`, or free text); optional `selected_sub_options` under those branches. |
| `intellectual_property_rights[]` | Same pattern as responsible innovation (macro `q1`–`q4`). |
| `innovation_team_diversity[]` | One row: parent section prompt + `answer.text` = **selected** row label(s); `selected_sub_options` only under selected rows. |
| `megatrends[]` | At most **one** row: parent megatrends prompt + **`answer.selections`**: string array with **one entry per checked** megatrend (multi-select), not a single joined `text` field. |

**`selected_sub_options`:** nested catalogue rows **selected** for this result (`answer_boolean` true / `1`, or non-empty `answer_text` on sub-rows). Omitted when empty. **Unselected** options (e.g. `false` only) are omitted from the payload.

Portfolio **P25** uses the **V2** question set; otherwise legacy P22. On load failure, all four arrays are **empty** `[]`.

---

## 3. Innovation use — `innovation_use_summary`

**When:** `type === "innovation_use"`.

**Purpose:** Current vs 2030 use sections, **use level** from Clarisa, links to other results, budgets — **without** the Inno Dev–style reference / user-need evidence links (those two arrays are **omitted** here by design).

### Linkage and flags

| Field | Meaning |
|-------|---------|
| `has_innovation_link` | Whether the result is flagged as linked to another innovation. |
| `linked_results[]` | `{ result_id, title, result_type_id, result_type_name }` for linked CGIAR results. |
| `innov_use_to_be_determined` | If `true`, headline counts only; if `false`, detailed `current_section` is populated. |
| `current_core_innovation_use_supported_by_evidence` | When “to be determined” is **true**: `{ male_using, female_using }`. |
| `current_section` | When “to be determined” is **false**: actors, organisations, quantitative measures for **reporting year** (`section_id = 1`). |
| `innovation_use_level` | `{ id, level, name, definition }` — evidence-based use level. |
| `readiness_level_explanation` | Free text. |
| `has_scaling_studies` / `scaling_study_urls` | Same idea as Inno Dev when use level ≥ threshold. |
| `innov_use_2030_to_be_determined` | If **false**, `innovation_use_2030_section` holds 2030 block (`section_id = 2`). |

### `current_section` / `innovation_use_2030_section` (when present)

- **`actors[]`**: when `sex_and_age_disaggregation` is `true` (the disaggregation does NOT apply) → `how_many`; when it is `false` → `women`, `women_youth`, `men`, `men_youth`. Plus type, `addressing_demands`, and the follow-up answers `count_unit` and `use_nature` (see below).
- **`organizations[]`**: type name, `how_many`, `graduate_students`, `addressing_demands`, optional `other_institution`.
- **`other_quantitative[]`**: `unit_of_measure`, `quantity`, `addressing_demands`.

### Actor follow-up answers: `count_unit` and `use_nature` (P2-4106)

Two optional answers on each Innovation Use actor, in the `POST /create` input (`innovation_use.current_innovation_use_numbers.actors[]`) and in the read output (`actors[]` of `current_section` and `innovation_use_2030_section`).

| Field | Type | Allowed values (exact case) | Asked of | Meaning |
|---|---|---|---|---|
| `count_unit` | string \| `null` | `households`, `individuals` | Farmers only (`actor_type_id` 1) | Unit of the number reported. |
| `use_nature` | string \| `null` | `information_received`, `innovation_applied` | Every actor type | Nature of the use reported. |

- **Input:** both are optional. Absent, `null` and `''` all count as empty. What happens to a missing, misplaced or invalid answer is in "Ingestion — actor follow-up" below.
- **Read:** every actor object carries both fields, as a string or `null`, in every section where actors are returned (webhook/list `innovation_use_summary` and the detail read). Bilateral ingestion stores `use_nature` on every actor type and `count_unit` only on Farmers rows, so a non-Farmers actor sent through `POST /create` reads `count_unit: null` and carries the `use_nature` it was sent (INC-168062). The key set is otherwise unchanged. `count_unit: "households"` means the actor carries one `how_many` total and no sex/age breakdown.
- **Not in the AI QA payload:** showing the answers to the AI quality assessment is deferred (BIF-R-8, design BIF-DD-6). It needs an additive label agreed with the AI QA owner, and the payload feeds a content hash. Until then the answers are available through the read above only.

### Budgets (same structure as Inno Dev)

`initiative_budget`, `bilateral_project_budget`, `partner_budget` only — **no** `reference_materials` or `evidence_of_user_need_user_demand` on Innovation use bilateral summary.

---

## 4. Capacity sharing for development — `capacity_development_summary`

**When:** `type === "capacity_sharing"`.

**Purpose:** Training / cap dev numbers, delivery mode, training length, and **implementing organisations** (same business rules as the summary service).

| Field | Meaning |
|-------|---------|
| `male_using`, `female_using`, `non_binary_using`, `has_unkown_using` | Participant counts (numbers or null). |
| `is_attending_for_organization` | Whether trainees attended on behalf of an organisation. |
| `delivery_method` | `{ name, description }` resolved from cap dev delivery methods (no raw FK in the payload). |
| `training_length` | `{ name, term, description }` from the cap dev **term** catalogue (length of training). |
| `on_behalf_organizations[]` | `{ id, name, acronym, institution_type_name }` for **implementing** org rows (PRMS role 3); `id` is the Clarisa institution id. |

---

## 5. Policy change — `policy_change_summary`

**When:** `type === "policy_change"`.

**Purpose:** Policy type and stage as **readable Clarisa objects**, financial amount status, links to innovation flags, **“Is this result related to”** selections from the question engine, and implementing organisations.

| Field | Meaning |
|-------|---------|
| `amount` | Policy-related USD amount when applicable (number or null). |
| `amount_status_label` | Human label: `Confirmed`, `Estimated`, or `Unknown` (from internal status code). |
| `policy_type` | `{ id, name, definition }` from Clarisa policy type. |
| `policy_stage` | `{ id, name, definition }` from Clarisa policy stage. |
| `linked_innovation_dev` / `linked_innovation_use` | Booleans: user indicated linkage to those result families. |
| `result_related_to[]` | Each `{ parent_question, option_text }` for options ticked under **“Is this result related to”** (backed by `result_questions` + `result_answers`). Empty array if none. |
| `policy_implementing_organizations[]` | `{ id, name, acronym, institution_type_name }` for **implementing** org rows (PRMS role 4); `id` is the Clarisa institution id. |

**Note:** Internal audit timestamps are **not** included on this summary; use core result fields elsewhere if needed.

---

## 6. Innovation package (IPSR) — `ipsr_pathway_summary`

**When:** `type === "innovation_package"` (PRMS result type id 10 — Innovation Package / IPSR).

**Purpose:** Exposes the **four IPSR pathway steps** in one object for bilateral list consumers. **Steps one–four** use **bilateral-specific** shapes below (steps one–three aligned with PRMS IPSR UI; step four is a slim investments/materials/scaling slice).

| Field | Meaning |
|-------|---------|
| `step_one` | See **Step one shape** below, or `null` if step one could not be loaded. |
| `step_two` | Array of complementary innovations — see **Step two shape**; or `null` if not loaded. |
| `step_three` | See **Step three shape**; or `null` if not loaded. |
| `step_four` | See **Step four shape**; or `null` if not loaded. |

### Step one shape (`ipsr_pathway_summary.step_one`)

| Field | Meaning |
|-------|---------|
| `result_id` | Package result id. |
| `coreResult` | Core innovation row from step-one SQL **plus** `year`: reporting year from the result’s `reported_year_id`. |
| `specify_aspired_outcomes_impact` | Former `eoiOutcomes` list from pathway step one. |
| `target_innovation_use` | Same structure as innovation use bilateral **`current_section`**: `actors[]`, `organizations[]`, `other_quantitative[]` (mapped with the same rules as innovation use). |
| `scalig_ambition` | Scaling ambition object from pathway step one (unchanged key spelling). |
| `result_ip_expert_workshop_organized` | Workshop participants; each item only `result_id`, `first_name`, `last_name`, `email`, `workshop_role`. |

### Step two shape (`ipsr_pathway_summary.step_two`)

Array of complementary innovation rows (same base data as `getStepTwoOne`), with these bilateral adjustments on **each** item:

| Change | Meaning |
|--------|---------|
| `official_code` | Clarisa initiative **official_code** (from the step-two query join, or resolved from `initiative_id` when the join code is missing). **`initiative_id` is not returned.** |
| (removed) | **`result_by_innovation_package_id`** is omitted. |
| `result_type_name` | Human-readable **`result_type.name`** from PRMS. **`result_type_id` is not returned.** |
| Other fields | Unchanged from the pathway response when present (e.g. `result_id`, `result_code`, `title`, `description`, `version_id`, `is_active`, …). |

### Step three shape (`ipsr_pathway_summary.step_three`)

Structured like PRMS **Step 3: Scaling readiness assessment** (not the raw `getStepThree` ORM dump).

| Field | Meaning |
|-------|---------|
| `result_core_innovation` | `{ core_result_code, core_title, core_result_current_phase }` (unchanged from pathway). |
| `result_innovation_package` | `is_expert_workshop_organized` only. Evidence-based readiness/use levels are on **`evidence_based_assessment`** (core + complementary rows), matching how PRMS step 3 saves data — not on the package row. |
| `expert_workshop` | `null` if no expert workshop was organized. Otherwise: `is_expert_workshop_organized`, `what_was_assessed_during_expert_workshop` `{ id, name }` from catalog `assessed_during_expert_workshop`, `assessment_mode` (`none_of_above` \| `current_only` \| `current_and_potential` \| `null`), and `workshop_level_assignments` — see below. |
| `evidence_based_assessment` | `core_innovation` and `complementary_innovations[]`: each row has **Innovation Readiness level evidence-based** and **Innovation use level evidence-based** as Clarisa slim objects, plus **`readinees_evidence_link`**, **`readiness_details_of_evidence`**, **`use_evidence_link`**, **`use_details_of_evidence`** (same concepts as step 3 in PRMS and as innovation use bilateral level blocks). |
| `target_innovation_use` | Current use block: `actors[]`, `organizations[]`, `other_quantitative[]` (same mappers as innovation use bilateral / step one `target_innovation_use`). |

**Expert workshop `workshop_level_assignments`:** `null` when `assessment_mode` is `none_of_above`, unknown, or not organized (equivalent to hiding the readiness/use table in PRMS for “None of the above”). When `current_only` (id **1** in catalog): `core_innovation` and `complementary_innovations[]` each include **`current`** only — `innovation_readiness_level` and `innovation_use_level` as Clarisa slim objects (workshop self-assessed **current** levels). When `current_and_potential` (id **2**): each row also includes **`potential`** with the same two Clarisa slim fields (12‑month potential levels).

### Step four shape (`ipsr_pathway_summary.step_four`)

Only these keys appear, in this order (same data sources as `getStepFour`, without pictures, PDF, unit times, publish flags, etc.):

| Field | Meaning |
|-------|---------|
| `initiative_budget` | Initiative budget lines from step 4, **same row shape** as Innovation development / Innovation use `initiative_budget[]` (see §2 budgets table). |
| `bilateral_project_budget` | Bilateral / Clarisa project budget lines — same shape as Inno Dev / Inno Use `bilateral_project_budget[]`. |
| `partner_budget` | Partner institution budget lines — same shape as Inno Dev / Inno Use `partner_budget[]`. |
| `ipsr_materials` | Evidence rows with type **materials** (source `evidence_type_id` 4 in PRMS); each item omits audit/typing flags (`creation_date`, `last_updated_date`, `description`, cross-cutting booleans, `is_supplementary`, `is_sharepoint`, `evidence_type_id`, etc.). |
| `has_scaling_studies` | Boolean from the innovation package record. |
| `scaling_studies_urls` | URLs linked to scaling studies for the package. |

**Note:** Steps one–four are tailored for bilateral consumers.

---

## Types without a dedicated summary in this flow

Other bilateral-supported types (e.g. other output / other outcome) may **not** add a `*_summary` object; they still receive the **shared** enrichment on `data`.

---

## `data.result_code` on `POST /create` — continuing an existing result

Send `data.result_code` — either a string of digits (`"28565"`) or a JSON integer (`28565`), both accepted — on `POST /create` to continue a result that already exists in PRMS instead of always creating a new one. Omit it and `create` behaves exactly as it always has.

### The three operations

| `result_code` says… | Operation | Status today |
|---|---|---|
| absent | `created` | Ships — unchanged behaviour |
| matches a result **Approved** in an earlier phase, with no row for it in the open phase | `versioned` | **Ships.** A brand-new row is created in the open phase from this payload, then stamped with the source's code. |
| matches a result that already has a row in the **open phase**, and that row is **Rejected** (a **Knowledge Product** is also corrected from **Editing**) | `updated` | **Ships** (resubmission). Replaces the data on the same record and returns it to review. See "Resubmitting a rejected result" below; a Knowledge Product follows "Correcting a Knowledge Product". Any other status in the open phase is `409`. |

A `versioned` result is **not** a copy of the earlier-phase row — it is a fresh result built entirely from this payload, which then inherits the old `result_code`. See "What a version does not carry" below.

### Rejections

A `result_code` is checked against two different candidate rows depending on where it is found, and each candidate is checked on its own branch — a condition flagged **(version path)** below is checked only when the code has **no** row in the open phase; one flagged **(update path)** is checked only when it **does**. Nothing is written for the result once one of these fires:

| Status | When | Message |
|---|---|---|
| `409` | No reporting phase is currently open. Checked first, before any code lookup, whenever `result_code` is present. | `There is no open reporting phase, so no result can be carried forward right now.` |
| `404` | No active result anywhere carries this code. | `No active result found for result_code {code}.` |
| `403` | The result was reported by a different platform than the caller (the version path and the update path, Knowledge Products included — this is the same ownership rule `POST /version` enforces). | `Result {code} was reported by a different platform. Only the platform that reported a result can carry it forward.` |
| `403` | The API key did not resolve to any platform. | `The calling platform could not be identified from the API key.` |
| `403` | The result has no originating platform recorded, and the caller's platform has no centre scope configured to claim it. | `Result {code} has no originating platform, and {platform} has no centre scope configured to claim it.` |
| `409` | **(version path)** The code belongs to a **Knowledge Product** whose only row is in an earlier phase. Carry-forward stays closed for Knowledge Products. A Knowledge Product that has a row in the open phase is not refused here: see "Correcting a Knowledge Product". | `Result {code} is a Knowledge Product. Knowledge Products cannot be carried into a new phase; report the new knowledge product with its own CGSpace handle instead.` |
| `409` | **(version path)** Rows for this code are looked at most-recent-phase-first, and the first one found outside the open phase is not **Approved**. An Approved row sitting in an *older* phase does not help if a more recent, non-open phase holds a later, non-Approved row for the same code. | `Result {code} is not approved (status_id {n}). Only an approved result from a previous phase can be carried forward.` |
| `409` | **(update path)** The open-phase row's status is not Rejected. The full resubmission rules and errors are in "Resubmitting a rejected result" below. | `Result {code} cannot be resubmitted: its status is {status name}. Only rejected results can be resubmitted.` |
| `409` | **(update path, Knowledge Product)** The open-phase row's status is neither Rejected nor Editing. See "Correcting a Knowledge Product" below. | `Result {code} cannot be corrected: its status is {status name}. Only rejected or editing knowledge products can be corrected.` |
| `400` | **(version path only — this check does not run on the update path)** The most-recent non-open-phase row for this code is not a W3/Bilateral result (e.g. a pool-funded result). | `Result {code} is not a W3/Bilateral result, so it cannot be carried forward through this flow.` |

**Per-result write guarantee (amended 2026-09-30):** a rejected result never writes its own row. The guarantee is **per result** — in a request carrying several results, results processed before the rejected one stay written. But the request as a whole still fails on the first rejection: later results in the same request are never attempted, and — see below — the response for a failed request carries no `outcomes[]` at all, so a producer cannot read back the codes of the earlier, already-written results from that response.

### `response.outcomes[]`

`outcomes[]` is present **only on a successful response** — a request that rejects any one of its results returns the error envelope for that rejection instead, with no `outcomes[]` on it. On success, the array carries one row per result in the request:

| Field | Meaning |
|---|---|
| `result_code` | The result's code (numeric). |
| `operation` | `created`, `versioned`, or `updated` (a resubmission of a Rejected result, see below). |
| `status_id` / `status` | The resulting workflow status. |
| `external_reference` | Echoed from the request when the producer sent one. |
| `warnings` | Always an array; empty when nothing needs attention. Each entry is either a `contributing_partners[]` entry that was **not linked** ("Contributing partners on `POST /create`" below; `field: "contributing_partners"`) or an Innovation Use actor follow-up notice ("Ingestion — actor follow-up" below; `field: "innovation_use.actors"`). Partner warnings come first. The result itself was still written. |

**Why `outcomes`, not `results`:** the Fetcher's ingestion client (`external-api.mjs:139-157`) special-cases a `response` that is itself an array, or that carries `response.results[]`, when counting what it sent. Naming this array `outcomes` keeps that counting logic from misreading it. Nothing already on `response` was removed or renamed.

### Contributing partners on `POST /create`

Send each partner with its **CLARISA institution id** (`institution_id`). `name` / `acronym` are a fallback only.

| What you send | What happens |
|---|---|
| `institution_id` of an existing CLARISA institution | Linked to exactly that institution. |
| No `institution_id` (or one that does not exist), with `name` and/or `acronym` | Matched **exactly** (case-insensitive, either value against either column: name or acronym). One match is linked; no partial or "contains" matching. |
| A value that matches several institutions | **Not linked.** `warnings[]` gets `partner_ambiguous` with `candidate_institution_ids`. |
| Nothing matches | **Not linked.** `warnings[]` gets `partner_unresolved`. |
| An institution that is a **CGIAR center** | **Not linked as a partner** — centers are reported only through `lead_center` / `contributing_center`. `warnings[]` gets `partner_is_cgiar_center` with `resolved_institution_id`. |

A warning never fails the request. Each entry carries `field: "contributing_partners"`, `index` (position in your `contributing_partners[]`), `code`, `message`, and the `institution_id` / `name` / `acronym` you sent. Fix the entry and resend (for a Rejected result, through the resubmission below).

### Ingestion — actor follow-up

Applies to Innovation Use results sent to `POST /create` (also the `updated` resubmission path). Each actor in `innovation_use.current_innovation_use_numbers.actors[]` is checked, in this order, using its resolved actor type (`actor_type_id`, or the name resolved against the catalogue). `i` is the position in `actors[]`.

| Step | Condition | Effect |
|---|---|---|
| 1 | Field absent, `null` or `''` | Counts as empty. |
| 2 | Field non-empty and not an allowed code (exact case), **on any actor type** | `400`. |
| 3 | `count_unit` non-empty and the type is not Farmers | Dropped; warning `actor_count_unit_not_applicable`. |
| 4 | Retired (INC-168062) | `use_nature` is never dropped: it is kept on every actor type. The warning `actor_use_nature_not_applicable` is no longer emitted. |
| 5 | Farmers and `count_unit` empty | Stored empty; warning `actor_count_unit_missing`. |
| 6 | `use_nature` empty, **any actor type** | Stored empty; warning `actor_use_nature_missing`. |
| 7 | Farmers, `count_unit = households`, `how_many` empty | `400`. |
| 8 | Farmers, `count_unit = households` | `women`, `men`, `women_youth`, `men_youth` and the matching `has_*` flags are discarded; `sex_and_age_disaggregation` is stored as `true` (single `how_many` total). |
| 9 | Two rows without `result_actors_id` with the same identity, **on every actor type**: `actor_type_id` + `other_actor_type` (type 5 only) + `count_unit` + `use_nature` (empty = empty; `count_unit` is always empty off Farmers) | Stored as one row, the later one wins; warning `actor_duplicate_merged` on the later index. Rows of the same type that differ in `use_nature` (or `count_unit` on Farmers) are separate rows. |

A row with `is_active: false` skips the follow-up rules (no follow-up check, no warning, not counted in step 9); its actor type is still resolved and its youth figures are still checked, so an unknown type on an inactive row is still a `400`. To send a mixed group (for example 25 Researchers who received information and 12 who applied it), send one row per `use_nature`; the numbers are not summed.

**400 messages** (nothing is written for the result):

| Case | Message |
|---|---|
| Invalid `count_unit` | `actors[<i>].count_unit must be one of: households, individuals; received "<v>".` |
| Invalid `use_nature` | `actors[<i>].use_nature must be one of: information_received, innovation_applied; received "<v>".` |
| Households without a total | `actors[<i>].how_many is required when count_unit is households.` |

**Warnings** go on `response.outcomes[].warnings`, in the same array as the partner warnings, which come first. Entry shape: `{ field: "innovation_use.actors", index, code, message }`, where `index` is the position in `current_innovation_use_numbers.actors[]`. A warning never fails the request.

| Code | Message |
|---|---|
| `actor_count_unit_missing` | `count_unit was not provided for this actor; it was stored empty.` |
| `actor_use_nature_missing` | `use_nature was not provided for this actor; it was stored empty.` |
| `actor_count_unit_not_applicable` | `count_unit does not apply to this actor type and was ignored.` |
| `actor_use_nature_not_applicable` | Retired, no longer emitted (INC-168062). The code stays declared; the former text was `use_nature does not apply to this actor type and was ignored.` |
| `actor_duplicate_merged` | `Another actor of the same type with the same count_unit and use_nature was sent; the rows are stored as one and the later one wins.` |

**Behaviours worth knowing**

- **Wrong type vs unknown code.** A value of the wrong JSON *type* (for example `count_unit: 1`) gets the generic validation `400` ("must be a string"), not the `actors[<i>]…` message above. A string that is not an allowed code gets the message above.
- **Order of 400s.** Across one payload, actor-type and follow-up `400`s are reported before the youth-within-gender `400`s: all actor types are resolved first, then the follow-up rules, then the youth check per actor. The messages themselves are unchanged. Within each of these checks, the first failing actor in index order is reported — so an unknown `actor_type_name` on actor 1 is reported before an invalid `count_unit` on actor 0.
- **Nothing is written first.** Actor-type and follow-up `400`s fire before anything is written for that result (no orphan header), on both the no-code create and the `updated` resubmission path.
- **Inactive rows.** An inactive (`is_active: false`) row sent with codes and no `result_actors_id` is matched against the stored rows of its type by its `use_nature` (and `count_unit` on Farmers, `other_actor_type` on type 5).
- **Batches.** In a request with several results, a `400` on result N leaves results 1..N-1 already committed. This is pre-existing behaviour (see the per-result write guarantee above), not new.

**Field alignment (Fetcher schema and PRMS Normalizer Technical Field Documentation).** Use these exact names, case and codes on both sides:

| Path | Type | Allowed (exact case) | Applies to | Missing | Not applicable | Invalid |
|---|---|---|---|---|---|---|
| `innovation_use.current_innovation_use_numbers.actors[].count_unit` | string \| null | `households`, `individuals` | Farmers only (`actor_type_id` 1) | warning `actor_count_unit_missing` | ignored + warning `actor_count_unit_not_applicable` | 400 |
| `innovation_use.current_innovation_use_numbers.actors[].use_nature` | string \| null | `information_received`, `innovation_applied` | Every actor type | warning `actor_use_nature_missing` | n/a (retired `actor_use_nature_not_applicable` is no longer emitted) | 400 |
| Row identity | n/a | `actor_type_id` + `use_nature` (+ `count_unit` on Farmers, + `other_actor_type` on type 5); the same identity twice is merged with warning `actor_duplicate_merged` | All actor types | n/a | n/a | n/a |
| Rule | n/a | `households` means send `how_many`; any breakdown is discarded; no `how_many` is a 400 | Farmers | n/a | n/a | n/a |
| Rule | n/a | Mixed groups: one actor row per `use_nature` (any type); numbers are not summed | All actor types | n/a | n/a | n/a |
| Warning entry | `{ field: "innovation_use.actors", index, code, message }` on `response.outcomes[].warnings` | n/a | n/a | n/a | n/a | n/a |

### What a `versioned` result does not carry

A version-with-data result is created **only** from this payload — it is not a copy of the earlier-phase row plus edits. Two different things happen to what the earlier phase held and this payload does not repeat:

- **Can be resent, and will be carried if you send them:** contributing-program share requests (from `contributing_programs`) and the lead/contributing budget rows (`initiative_budget`, `bilateral_project_budget`, `partner_budget`).
- **Cannot be sent through `create` at all, for any result type, old or new:** links to other results (e.g. Innovation Use `linked_results` — the ingestion handler always writes an empty list here, regardless of payload). If the new version needs those links, add them afterwards in the reporting tool.

Only the `result_code` itself is inherited automatically; everything else must be in the payload or added later in PRMS.

### Known limitations

- Two concurrent `create` requests versioning the same code can both pass the "no row in the open phase yet" check before either one writes — the same race `POST /version` already has. A producer that cannot tolerate a duplicate open-phase row should serialize retries of the same code.
- If a request fails partway through, **after** the open-phase row has been created but before the request completes, that row is left in place. Retrying with the same `result_code` then resolves to that open-phase row. Unless the row is Rejected, it gets the status `409` of "Resubmitting a rejected result"; it does not create a duplicate, and it does not retry the version.

---

## Resubmitting a rejected result

**Answer first.** Send the same `POST /create` with `data.result_code` set to the code of a result that a Science Program **rejected**. PRMS replaces the result's data **on the same record** (same `id`, same `result_code`) and returns it to review. The outcome row says `operation: "updated"`. A result in any other status is refused with `409` and nothing changes.

### Quick path

1. Resend the corrected `create` body with `data.result_code` of the rejected result. The result must be in the open phase and reported by your platform.
2. Read `response.outcomes[]`: your row has `operation: "updated"`, `status_id: 5`, `status: "pending review"`.
3. On a `5xx` or a timeout, read "Retrying safely" below before you resend.

### What happens by status

The open-phase row for the code decides. In the message, the status name is lower case, with spaces instead of hyphens.

| Status of the result | Outcome |
|---|---|
| **Rejected** (7) | Resubmitted. Ends in **Pending Review** (5), whatever `keep_editing` says. |
| Editing (1), Quality assessed (2), Submitted (3), Discontinued (4), Pending review (5), Approved (6), Draft (8) | `409` naming the code and the status. Nothing is written. |
| A **Knowledge Product**, in Rejected (7) or Editing (1) | Corrected, not resubmitted as above: see "Correcting a Knowledge Product". Any other status is refused with its own `409`. |

Other rules, all checked before anything is written:

- **Same platform.** A result reported by another platform is refused (`403`, see the Rejections table above).
- **A Knowledge Product follows its own rules.** See "Correcting a Knowledge Product" below; the `409` of the Rejections table above now applies only to carry-forward.
- **Same type.** `result_type_id` in the payload must equal the stored type (`409`, below). A different type means a new result.
- **Open phase only.** A Rejected result whose only row is in an earlier phase is not an update target. It follows the `versioned` path and gets that path's `409` ("is not approved").
- **`keep_editing` is ignored.** A resubmission always ends in Pending Review. The one exception is a Knowledge Product corrected from Editing.
- **A title equal to the result's own title is accepted.** A title equal to **another** result's title in the phase is still refused. A Knowledge Product takes its title from CGSpace, so the payload title is ignored and not compared.

### Errors specific to a resubmission

Every other refusal reuses the Rejections table above (`404` code not found, `403` platform, `409` no open phase, and, for a code that exists only in an earlier phase, `409` Knowledge Product) and the payload messages of a regular `create` (geography, evidence, Science Program codes, projects, type-specific blocks). Every `4xx` below is raised **before the first write** to the result: the stored result stays as it was.

| Status | When | Message |
|---|---|---|
| `409` | The result is not Rejected. | `Result {code} cannot be resubmitted: its status is {status name}. Only rejected results can be resubmitted.` |
| `409` | The payload's type differs from the stored type. | `Result {code} is a {stored type}; the payload is a {payload type}.` Type names are lower case with spaces, for example `policy change`, `other output`. |
| `400` | No primary Science Program: `toc_mapping.science_program_id` is missing or blank. | `Result {code} cannot be resubmitted without a primary Science Program (toc_mapping.science_program_id).` |
| `400` | The payload names no lead project: no project, or several with none flagged `is_lead`. A single project is the lead without the flag. | `Result {code} cannot be resubmitted without a lead bilateral project (one project, or one flagged is_lead).` |
| `400` | More than one project is flagged `is_lead`. One flagged project among several, or a single project without the flag, is accepted. | `Result {code} cannot be resubmitted: {n} bilateral projects are flagged is_lead; flag exactly one.` |
| `400` | The primary Science Program is not allocated to the payload's lead project, or CLARISA does not know it. | `{SP code} is not allocated to the lead project of result {code}.` |
| `400` | `lead_center` is sent but matches no CGIAR center (by `acronym`, `name` or `institution_id`). A payload without a `lead_center` object is not refused. `{value}` is the acronym you sent (else the name, else the institution id), never the whole object. | `Result {code} cannot be resubmitted: lead_center {value} does not match a CGIAR center.` |
| `409` | Another resubmission of the same result holds the lock. | `Result {code} is already being resubmitted.` |
| `409` | The result left Rejected between the check and the final write. | `Result {code} cannot be resubmitted: its status changed while the resubmission was being processed.` |
| `404` | The result disappeared between the check and the lock. | `Result {code} was not found.` |
| `503` | The lock could not be taken because of a fault (not a concurrent attempt). | `Result {code} could not be locked for resubmission. Retry the request.` |
| `503` | The primary assignment step failed with an internal error (a changed primary is assigned directly, inside the final transaction). | `Result {code} could not be resubmitted: the primary Science Program could not be assigned. The result stays rejected; resend the same request to retry.` |

The allocation rule is the one the Reporting Tool applies: the Science Program needs a confirmed mapping with allocation above zero on the lead project. A Science Program that exists only in CLARISA is refused.

### Retrying safely

The data writes are not one database transaction. The **status flips last**, in one transaction with the history entry (and with the primary assignment, when the primary changes). A failure therefore leaves the result in a known state.

| What you see | What it means | What to do |
|---|---|---|
| `400`, `403`, `404`, `409` (not Rejected, type, Knowledge Product, handle), or `422` / `502` (CGSpace read) | Refused before any write. | Fix the payload or the target. Do not resend unchanged. |
| `5xx`, or a timeout, and no later `409` | Failed before the commit. The result is still **Rejected**, keeps its **previous primary**, may hold partial data, and is **retryable**. | **Resend the same request.** The reset cleans up the partial data and the writers rewrite it. |
| `409` with `its status is pending review`, after a timeout | Your earlier attempt **committed**. | **Do not resend.** The resubmission is done. Any other status in the message means someone moved the result afterwards. |
| `409` with `is already being resubmitted` | A concurrent attempt holds the lock. | Wait, then send again. If that attempt succeeded you get the `pending review` `409`. If it failed, the resend goes through. |
| `503` (lock or primary assignment) | A transient fault. The result stays Rejected, with its previous primary. | Resend after a short wait. |

**The outcome row is authoritative.** After the commit, the usual result body is read back from the database. If that read fails, the request still returns `201` with a valid `outcomes[]`, and `response` can be `{}`. Do not treat an empty `response` as a failure and do not resend.

**Two status spellings exist, as they do today.** `updated` rows carry `status: "pending review"` (with a space). `created` and `versioned` rows carry `status: "pending-review"` (with a hyphen). Match on `status_id` (`5`) when you need a stable value.

### What a resubmission replaces

The payload is the new truth. A section you send replaces the previous one. A section you leave out is **not kept**.

| Part of the result | When sent | When omitted |
|---|---|---|
| `title`, `result_level_id` | Replaced. | Not specified here. |
| `description` | Replaced. | **Cleared** (`NULL`). |
| `submitted_by.submitted_date`, `submitted_by.comment` | Replaced. | **Cleared** (`NULL`). |
| `external_reference` | Replaced. | Not specified here. |
| `lead_contact_person` | Resolved as in a regular create. | **Stored value kept.** The columns are not sent. |
| Evidence, contributing bilateral projects with their budgets, non-lead contributing centres, Theory of Change mapping with its indicators and targets, subnational areas | Previous rows deactivated, then the payload's rows written. | Previous rows stay deactivated: **none remains active**. Evidence `is_public` follows the payload: an item sent without it is stored untagged (see "Per-item visibility"). |
| Contributing partners | Replaced by the partners that resolve in CLARISA (`{A, B}` then `{C}` leaves exactly `{C}`). | **None remain active.** The same holds when you send partners but none resolves. |
| Innovation Use actors, organisation types and measures (Innovation Use only) | Previous rows deactivated, then rewritten. | **None remain active.** |
| Lead centre | The previous lead is demoted and the payload's lead is written. | The stored lead row is not reset. |
| Lead program investment (`toc_mapping.usd_budget`, Innovation types) | Written on the lead program's row. | Innovation Use: recorded as **to be determined**. |
| Contributing programs (`contributing_programs`) | Written as draft contribution requests (`request_status_id = 4`), exactly as `create` does. | Earlier draft, pending and declined requests are deactivated. Replaced by the payload: an accepted contributor (active role 2) the payload no longer lists is deactivated; one still listed keeps its row. No contributor is created here; new ones still go through draft requests. The primary is not affected. |

Never changed by a resubmission: the result's `id`, `result_code`, `created_by`, creation date, phase, `source`, `creation_method`, result type, and the review history. Earlier history entries are never edited or deleted.

### Primary and contributing Science Programs

The primary named in `toc_mapping.science_program_id` is the one that persists, **at once**. A resubmission that changes the primary assigns it directly; there is no acceptance round and the named Science Program is never sent an ownership request.

| Payload's primary | What PRMS does |
|---|---|
| **The current owner** | It stays owner. The result goes straight back into **its** queue, and the "result submitted" announcement is sent once, after the commit. |
| **A different allocated Science Program**, or the result has **no owner** (for example after an ownerless decline) | The named Science Program becomes owner and the result goes to Pending Review **in its queue**. The old owner's role and its accepted primary request are retired. The "result submitted" announcement is sent once, after the commit, exactly as for the current owner. |

For the second row:

- The result is **not hidden** from review queues and is never ownerless: review decisions work as soon as the response returns. The `This result is awaiting the primary Science Program's acceptance.` refusal no longer applies to a resubmission.
- The lead program investment you sent is visible at once, and the draft contribution requests you sent are released (sent to their Science Programs) in the same step.
- The assignment, the status change and the history entry commit together. If the assignment fails, the result stays Rejected with its previous primary (`503` above) and you can resend.

Contributing programs are written as draft contribution requests owned by the requested primary. When the primary changes they are released at once, together with the assignment; when the primary stays the same, Science Program approval releases them, as for any API-created result.

### History

A successful resubmission, or Knowledge Product correction, adds one `RESUBMIT` entry to the result's review history. Its Science Program is the **requested primary** and its user is the external submitter. The earlier rejection stays, so three cycles read `REJECT`, `RESUBMIT`, `REJECT`, `RESUBMIT`, `REJECT`, `RESUBMIT` in order.

### Correcting a Knowledge Product

A Knowledge Product is corrected through the same call: send `POST /create` with `data.result_code` of a Knowledge Product that has a row in the **open phase**. The record is updated in place (same `id` and `result_code`); no second result is created. CGSpace remains the source of the bibliographic data, so the correction rewrites what your platform owns and re-reads the rest from CGSpace.

| Status of the Knowledge Product | Outcome |
|---|---|
| **Rejected** (7) | Corrected. Ends in **Pending Review** (5), whatever `keep_editing` says. |
| **Editing** (1), `keep_editing: true` | Corrected. **Stays in Editing**; the result is not announced for review. |
| **Editing** (1), `keep_editing` absent or `false` | Corrected. Ends in **Pending Review** (5). |
| Quality assessed (2), Submitted (3), Discontinued (4), Pending review (5), Approved (6), Draft (8) | `409` naming the code and the status. Nothing is written. |

In every corrected case the outcome row is `operation: "updated"` with the resulting `status_id` and `status`, and the review history gains one `RESUBMIT` entry (also when the result stays in Editing).

**Who owns each field**

| Rewritten from your payload | Re-read from CGSpace (the payload value is ignored) |
|---|---|
| Lead centre and contributing centres | Title and description |
| Theory of Change mapping, contributing programs | Geography (countries, regions, scope) |
| Partners. Partners that CGSpace contributed are kept | The handle link (evidence) and the Knowledge Product metadata |
| Bilateral projects and budgets | |
| Users, including the primary Science Program | |

`geo_focus` is not required for a Knowledge Product correction.

**The handle rule.** `knowledge_product.handle` must be present (`400` otherwise) and must be the handle already stored for the result (`409` if it differs). The forms `https://hdl.handle.net/10568/175322`, `https://cgspace.cgiar.org/handle/10568/175322` and `10568/175322` count as the same handle. The handle of a Knowledge Product never changes through a correction.

**Reading CGSpace.** The record is read before anything is written. If the reporting-cycle rule refuses it, you get the `422` with its own message, unchanged. Any other failure of the read is a `502`; nothing was changed, so resend later.

| Status | When | Message |
|---|---|---|
| `409` | The status is not Rejected or Editing. | `Result {code} cannot be corrected: its status is {status name}. Only rejected or editing knowledge products can be corrected.` |
| `409` | The payload handle differs from the stored one. | `Result {code} is linked to handle {stored}; the payload sends {sent}. The handle of a knowledge product cannot change.` |
| `400` | The payload has no `knowledge_product.handle`. | `knowledge_product.handle is required for KNOWLEDGE_PRODUCT results to fetch metadata from CGSpace.` |
| `422` | CGSpace answers with the reporting-cycle rule. | The CGSpace rule message, unchanged. |
| `502` | Any other failure reading CGSpace. | `The DSpace record of result {code} (handle {stored}) could not be read. Nothing was changed; retry later.` |
| `403` | The result was reported by a different platform. | As in the Rejections table above. |
| `409` | The payload type differs from the stored type. | As in "Errors specific to a resubmission" above. |
| `409` | The result changed status between the check and the final write. | `Result {code} cannot be resubmitted: its status changed while the resubmission was being processed.` Nothing is written. |

Every refusal above is raised **before the first write**. The other checks of "Errors specific to a resubmission" (primary Science Program, lead project, lead centre, concurrent resubmission) apply to a Knowledge Product unchanged. A Knowledge Product that exists only in an earlier phase is still not carried forward: it gets the `409` Knowledge Product of the Rejections table.

### Known limitations of a resubmission

- A fault in the middle of the data writes (not a validation) leaves the result **Rejected with partial data**. It is retryable, but anyone who opens it in PRMS before the retry sees that partial data.

---

## Change log (maintainers)

| Date (approx.) | Change |
|----------------|--------|
| 2026-12-21 | **ITSM-2578 — bilateral external users are created in PRMS only; no request/response change** (spec `bugfix/itsm-2578-bilateral-external-user`, BEU-T-2). `POST /api/bilateral/create` resolves the creator/submitter/contact emails through `findOrCreateUser`; a new external user is now created in the PRMS database only (no Cognito registration), as that path never sends an invitation email. A blank, empty or missing `name` is stored as `(no name)`; a non-blank `name` is stored as sent. **Payload unchanged:** no field added, removed or renamed, no new error status or body; the `400 Unable to create user account for <email>. Please contact support.` text is unchanged. |
| 2026-12-10 | **`POST /api/bilateral/center/ai/jobs` accepts web links, and the job and draft responses report them (additive) (spec `bilateral/ai-web-link-sources`, ITSM-1831, AWL-T-1/T-4/T-6).** **Request:** `POST .../jobs` accepts an optional repeated multipart field `web_links` (0..6 strings); web links count toward the existing cap of 6 sources. **New errors:** `400 { code: 'WEB_LINKS_REFUSED', message, links: [{ url, reason }] }`, where `reason` is one of `invalid_address`, `blocked_address`, `unreachable`, `too_large`, `unsupported_content`, `not_enough_text` (the body is wrapped by `HttpExceptionFilter` as `{ response: {...}, statusCode, ... }`); and `429 { code: 'WEB_LINKS_RATE_LIMITED', message }` when the user already has 5 or more jobs with web links in the last 10 minutes. **Job:** `GET .../jobs/:jobId`, and the `job` relation inside `GET .../drafts` and `GET .../drafts/:id`, gain `web_links: [{ url, kind: 'text' \| 'pdf' }] \| null`; no storage key is ever returned, and `null` means an old job or a job without links. **List:** each item of `GET .../jobs` gains `web_link_count` (0 when none); the list item key set is now the previous set plus `web_link_count`. **Draft evidence:** rows can now have `source_type: 'WEB_LINK'`, with `object_key: null`, `file_name: null` and `source_url` set. `PATCH .../drafts/:draftId/evidence/:evidenceId` accepts `WEB_LINK` as formal evidence; the refusal message for other sources is now "Only document or web link sources can become formal evidence." **Promotion:** each formal `WEB_LINK` becomes a link evidence on the result (`is_sharepoint` 0, `is_public` 1). Everything is additive: every existing field keeps its name, type and position. The ingestion contract (`api/bilateral`, `create`, `list`, `results`, `:id`) and the Fetcher are unchanged. |
| 2026-12-04 | **Innovation Use — the fallback read of the PRMS bilateral detail now skips soft-deleted rows** (spec `changes/innovation-use-2026-total-and-new-users`, prerequisite of the IU26-T-8 cleanup). `ResultRepository.getInnovationUseBilateralResultById` is the fallback behind `GET /api/results/bilateral/:id` → `resultTypeResponse` when `InnovationUseService` is not injected (the main path, `getBilateralInnovationUseData`, already filtered `is_active`). Its LEFT JOINs on `result_actors`, `results_by_institution` and `results_innovations_use_measures` now require `is_active = 1` in the ON clause, so deleted rows, including the 2025 copies the IU26 cleanup deactivates, no longer come back. No shape change; `/api/bilateral/*` read payloads unchanged. |
| 2026-11-25 | **Behaviour change — from the 2026 phase, the phase copy and `POST /api/bilateral/version` no longer copy the current-use rows of an Innovation Use result** (spec `changes/innovation-use-2026-total-and-new-users`, IU26-T-3). From the 2026 phase, the phase copy and `POST /api/bilateral/version` no longer copy current-use actors, organizations or quantitative measures of an Innovation Use result; 2030 projection rows are still copied. A versioned result therefore starts without actors, and the API MDS reports actors as missing until the centre adds 2026 actors (an Actors error: missing actors when 'to be determined' is No, or the unanswered-question error when it is not answered). No measures error is raised for an empty measures list; investment checks are unchanged. Payload fields unchanged: no field added, removed or renamed in `/api/bilateral/*`; only the content of a `/version` copy changes. Partner organization rows (roles 1 and 2), the innovation-use answers and the legacy measures table are copied as before. |
| 2026-11-20 | **Evidence gains a per-item visibility, `is_public`, on `POST /create` and on read (P2-4110, spec `docs/specs/bilateral/evidence-privacy-tag`, EVP-T-10, `EVP-R-13`).** **Input (additive):** `evidence[].is_public` is an optional boolean; a non-boolean is a 400. **Partial reversal of the 2026-08-26 entry** ("Breaking — `POST /create`, `evidence[].link`"): that entry rejected every file-storage link and said confidential evidence had no route through this API. A file-storage link is now accepted **only** with `is_public: false`; with `true`, absent or `null` the refusal and its message are unchanged. The `http(s)` scheme rule from that entry is untouched. **Output (additive):** every `evidence_array[]` row on `/api/bilateral/*` reads carries `is_public` (`true`/`false`/`null` for links, null = untagged = public; `true`/`false` for file rows, fail-closed). No key removed or renamed; `evidenceSharepointArray` unchanged. Private links are withheld from the AI quality payload. **Rewrite rule (EVP-R-11):** a resubmission sending a link without `is_public` stores it untagged. **Core-fields row corrected:** `evidences[]` is the Fetcher's slim output; PRMS returns `evidence_array`. **Deploy order:** PRMS first, then the Fetcher. The new field is additive and ignored by an unchanged Fetcher, but a Fetcher that sends `is_public: false` for storage links needs PRMS already accepting them. |
| 2026-11-18 | **`use_nature` now applies to every Innovation Use actor type (INC-168062, spec `changes/innovation-use-nature-all-actors`, INA-T-9, `INA-R-12`).** **Additive, no shape change:** no field added, removed or renamed; `use_nature` (`information_received` \| `innovation_applied`) was already accepted, and it is now stored and read back on every actor type, not only Farmers. `count_unit` stays Farmers only. **Behaviour:** a missing `use_nature` gives the warning `actor_use_nature_missing` on any type; a non-empty `use_nature` is no longer dropped on non-Farmers rows. Rows of the same type without `result_actors_id` are one row only when type, `other_actor_type` (type 5), `count_unit` and `use_nature` all match; rows with different `use_nature` are stored separately (example: Researchers 25 `information_received` + 12 `innovation_applied` give two rows). Same-identity duplicates are merged, later wins, with `actor_duplicate_merged`, whose text is now `Another actor of the same type with the same count_unit and use_nature was sent; the rows are stored as one and the later one wins.` **Retired code:** `actor_use_nature_not_applicable` is no longer emitted but is still declared in the warning code list, so consumers must keep tolerating it. **Read:** non-Farmers actors may now carry a `use_nature` string. Same rules on the resubmission path. See "Actor follow-up answers" and "Ingestion — actor follow-up". Nothing removed or renamed. |
| 2026-11-11 | **Innovation Use actors gain `count_unit` and `use_nature` on `POST /create` and on read (P2-4106, spec `bilateral/innovation-use-actor-follow-up`, BIF-T-5, `BIF-R-10`).** **Input (additive, optional):** `innovation_use.current_innovation_use_numbers.actors[].count_unit` (`households` \| `individuals`) and `.use_nature` (`information_received` \| `innovation_applied`), exact case, asked of Farmers (`actor_type_id` 1). **Behaviour:** a code outside the list is a `400` on any actor type (`actors[<i>].count_unit must be one of: households, individuals; received "<v>".`, same form for `use_nature`); `households` without `how_many` is a `400` and discards any breakdown (single total, `sex_and_age_disaggregation` stored as `true`); a missing answer on a Farmers row, an answer on another type (ignored), and two Farmers rows with the same answer pair (merged, later wins) are **warnings**, never a failure. **Response (additive):** `response.outcomes[].warnings[]` may now hold `{ field: "innovation_use.actors", index, code, message }` with codes `actor_count_unit_missing`, `actor_use_nature_missing`, `actor_count_unit_not_applicable`, `actor_use_nature_not_applicable`, `actor_duplicate_merged`; partner warnings stay first. **Read (additive):** every Innovation Use actor object carries `count_unit` and `use_nature` (string or `null`). **Ordering:** actor-type and follow-up `400`s now fire before anything is written for the result (no orphan header), and before the youth-within-gender `400`s of the same payload. **Deferred:** the answers are not yet in the AI QA payload. Same rules on the resubmission path. See "Actor follow-up answers" and "Ingestion — actor follow-up". Nothing removed or renamed. |
| 2026-11-05 | **`POST /create`: `contributing_partners[]` are no longer dropped silently or matched loosely (P2-4067).** A partner is linked only on its CLARISA `institution_id` or an **exact**, unique name/acronym match; the previous `LIKE %x%` + first-row match (which linked e.g. `CIAT` to any "Association…") is gone. A CGIAR center sent as a partner is not linked as a partner (centers belong in `lead_center` / `contributing_center`). Every entry that is not linked is reported on the new **`response.outcomes[].warnings`** array (`partner_unresolved`, `partner_ambiguous` + `candidate_institution_ids`, `partner_is_cgiar_center` + `resolved_institution_id`); the result is still written. **Additive:** `warnings` is always present (empty when every partner was linked); nothing removed or renamed. A partner that used to resolve only through partial matching now comes back as `partner_unresolved` — send its `institution_id`. Same rules on the resubmission path. See "Contributing partners on `POST /create`". |
| 2026-11 | **`POST /create` corrects a Knowledge Product when `data.result_code` matches an open-phase Knowledge Product in Rejected or Editing (P2-4065, spec `changes/bilateral-kp-correction`, KPC-T-6, `KPC-R-14`; narrows the Knowledge Product `409` of 2026-08-26 and 2026-10-06).** The record is updated in place and returns `operation: "updated"` with the resulting `status_id` and `status`; no duplicate is created. **Status:** from Rejected the result ends in Pending Review; from Editing it stays in Editing when `keep_editing` is `true` and goes to Pending Review otherwise; any other status is `409 "Result {code} cannot be corrected: its status is {status name}. Only rejected or editing knowledge products can be corrected."`. A `RESUBMIT` history entry is written in every case. **Ownership of fields:** lead centre, Theory of Change, partners (those CGSpace contributed are kept), projects, contributing centres and users come from the payload; title, description, geography, the handle link and the Knowledge Product metadata are re-read from CGSpace and the payload values are ignored. `geo_focus` is not required. **New refusals, all before the first write:** `400` no `knowledge_product.handle`; `409` handle differs from the stored one (the forms `hdl.handle.net`, `cgspace.cgiar.org/handle/` and bare `10568/x` compare as equal); `422` CGSpace reporting-cycle rule, passed through unchanged; `502 "The DSpace record of result {code} (handle {handle}) could not be read. Nothing was changed; retry later."` for any other CGSpace read failure; `409` status changed during processing. **Unchanged:** a Knowledge Product found only in an earlier phase still gets `409 "Result {code} is a Knowledge Product. ..."` (carry-forward stays closed, on `POST /create` and `POST /version`); every non-Knowledge Product message is byte for byte the same. Additive: no field removed or renamed. See "Correcting a Knowledge Product" above. |
| 2026-10-26 | **`justification` on `PATCH /api/bilateral/center/change-type/:resultId` is now optional (spec `bilateral/change-type-optional-justification`, BIL-CTJ-T-2, `BIL-CTJ-R-2`, `BIL-CTJ-R-3`).** The body may omit `justification` or send it empty/blank; the change is processed exactly as with a reason. Without a reason the review-history comment is `Result type changed from level X, type Y to level A, type B.` (no reason text, no trailing space); with one, the trimmed reason follows after a single space. Input-side only: no read-payload change, no other validation change. |
| 2026-10-13 | **`GET /api/bilateral/center/ai/jobs` (list) and `GET .../jobs/:jobId` gain `program_name` (additive) (spec `results/program-full-names-labels-part-2`, PF2-T-3, `PF2-R-4`, DD-4).** Each job item in the list, and the single-job response, now carries `program_name: string \| null` immediately after `program_code`: the full name of the Program/Accelerator whose official code equals `program_code` (`clarisa_initiatives.official_code` -> `name`). It is resolved with **one** batched lookup per response (never one per job). When a code matches several initiatives (different portfolios) the active one is used; if that is still ambiguous (none active, or more than one active) or the code matches nothing, `program_name` is `null` (never a guess), and `program_code` is unchanged either way. Every existing job field keeps its name, type and position; `program_code` stays the identifier. The list item key set is now the §4.1 set above plus `program_name`. |
| 2026-10-07 | **`GET /api/platform-report/result/:code` (P25 result PDF), phase 2026+ only — Contributors and Partners (P2-3095).** The data sent to the PDF template gains two additive keys, both `null` for every phase before 2026 and for IPSR types: `contributors_split` (when the result is mapped to a ToC KPI: Science Programs, CGIAR Centers and External Partners split into `toc_*` and `other_*` lists by `from_toc`) and `toc_unplanned` (when it is not mapped: `program_invested_financial_resources` `Yes`/`No`/`null` and `why_reported`, with `show_*` flags; *why* is hidden for Program 41, same as the form). Built in the service after the SQL report function returns; the function is untouched. A failure reading them never blocks the PDF — it is logged and the PDF keeps today's data. No existing key changes. |
| 2026-10-07 | **Fix — `obj_results_toc_result` lists only active Science Programs of any role (spec `bilateral/resubmit-followups`, RSF-T-8, `RSF-R-12`; amends the 2026-10-06 RSF-T-2 row).** On `GET /api/bilateral/:id`, `GET /api/bilateral/results` and the list, `obj_results_toc_result` now returns only active Science Programs of any role. A contributor retired by a resubmission (RSF-R-7) or a declined one no longer appears as "Contributor". The history stays in `obj_result_by_initiatives` with `is_active: false`. No field is added, removed or renamed. |
| 2026-10-06 | **`POST /create` resubmission: a changed primary Science Program is assigned directly (spec `bilateral/rejected-result-correction`, RRC-T-6, `RRC-R-17`; amends `RSB-R-14`).** A resubmission that changes the primary SP assigns it directly; no acceptance round. When `toc_mapping.science_program_id` differs from the current owner (or the result has no owner), the named Science Program becomes owner inside the same transaction that returns the result to Pending Review, and the result is announced to it once after the commit, like a result whose primary did not change. It is no longer sent an ownership request, the result is no longer left ownerless and hidden from review queues, and `This result is awaiting the primary Science Program's acceptance.` no longer follows a resubmission. The draft contribution requests of the payload are released in the same step. A failure anywhere in that final transaction (the status change, the assignment or the history entry) rolls all of it back, so the result stays Rejected with its previous primary. The `503` for a failed primary step now reads `Result {code} could not be resubmitted: the primary Science Program could not be assigned. The result stays rejected; resend the same request to retry.`; the `500` answered for `not_aligned` is gone (the allocation is still refused with `400` before any write). Endpoint, payload and response shape are unchanged. A resubmission with the same primary behaves as before. |
| 2026-10-06 | **`POST /create` resubmission: accepted contributors follow the payload (spec `bilateral/resubmit-followups`, RSF-T-6, `RSF-R-7`; amends `RSB-R-15`).** An accepted contributor Science Program (active role 2) that `contributing_programs` no longer lists is deactivated during the resubmission; a contributor still listed keeps its row, and an empty or absent `contributing_programs` retires every accepted contributor. No contributor row is created (new ones still arrive as draft requests) and the primary (role 1) is untouched. The no-code `create` and `versioned` paths are unchanged. |
| 2026-10-14 | **Fix — an Innovation Use result rolled over to a new phase keeps its current-use data.** The phase copy (and `POST /api/bilateral/version`, which uses it) now carries the actors, the quantitative measures, both "to be determined" answers, the use level, the readiness explanation, the innovation-link answer and the 2030 justification, so the new phase opens pre-filled and editable. Before, the copy arrived with no actors or measures and with those answers empty, so `innovation_use_summary.current_section` came back empty for every rolled-over result. Not copied on purpose: the per-period update (`new_users_added`, `use_expansion_narrative`) and `has_scaling_studies`. Content fix only: no field added, removed or renamed. Results rolled over before this date are not corrected by this change. **Superseded for a 2026 or later phase by the 2026-11-25 entry above:** the current-use actors, organizations and measures are no longer copied, and only the 2030 projection rows travel. |
| 2026-10-13 | **Fix — an Innovation Use result sent without `innovation_use.innovation_use_level` is stored with NO level (NULL).** Since the level became optional (P2-3785) such a payload was stored as level 0 "Innovation is not used", because the catalogue lookup ran with an empty level and returned the first row. A level that is sent (0 to 9) is resolved exactly as before, and an unknown level is still a `400`. Results already created without a level keep level 0 until they are corrected. **Wording only:** the `actors[]` notes of this document now state explicitly that `sex_and_age_disaggregation: true` means the disaggregation does NOT apply (only `how_many` counts), as the create handler always treated it. No field added, removed or renamed. |
| 2026-10-06 | **`POST /create` resubmission: two new `400` refusals, both before the first write (spec `bilateral/resubmit-followups`, RSF-T-4).** (1) `lead_center` sent but matching no CGIAR center: `400 "Result {code} cannot be resubmitted: lead_center {value} does not match a CGIAR center."` (before, the resubmission silently kept the previous lead). (2) More than one project flagged `is_lead`: `400 "Result {code} cannot be resubmitted: {n} bilateral projects are flagged is_lead; flag exactly one."` (before, the last flagged project won). A single project, one flagged project among several, and a payload with no `lead_center` object are still accepted. **The no-code `create` and `versioned` paths are unchanged:** an unknown `lead_center` is still logged and the result is still created; several `is_lead` flags are still resolved last-wins. Additive for payloads that were already well-formed; no field removed or renamed. See "Errors specific to a resubmission". |
| 2026-10-06 | **Fix — `obj_results_toc_result` lists only the active primary (spec `bilateral/resubmit-followups`, RSF-T-2).** On `GET /api/bilateral/:id`, `GET /api/bilateral/results` and the list, a retired (inactive) role-1 row, for example a former owner after the primary changed, is no longer returned as the `Owner` entry, so the Science Program that now owns the result is the only `Owner`. A result with no active primary (pending primary request, or after a decline) has no `Owner` entry, and the result itself is still returned. The former owner remains visible in `obj_result_by_initiatives` with `is_active: false`. Contributor entries (role 2) are unchanged. The quality-assessment `primary_science_program` follows the same rule. Content correction only: no field added, removed or renamed. |
| 2026-10 | **Fix — the `password` field is no longer returned inside user objects (`obj_created`, `obj_external_submitter`) in bilateral responses (spec `bugfix/user-password-in-responses`, PWD-T-1).** `GET /api/bilateral/:id` and `GET /api/bilateral/results` serialised the whole `User` row of the result creator and of the external submitter, which included the stored `password` column. That field was a leak, not a designed part of the contract, and it is now removed; every other field of those user objects is unchanged. The column is excluded by default at the entity mapping, so no other TypeORM load of a user returns it either. Consumers must not have relied on it; no other field was added, renamed or removed. |
| 2026-10-06 | **`POST /create` resubmits a Rejected result when `data.result_code` matches a Rejected open-phase result (spec `bilateral/resubmit-rejected-result`, RSB-T-2..T-6, PR 2 of 2; supersedes the placeholder `409` of 2026-09-30).** The data is replaced **on the same record** (same `id` and `result_code`) and the result returns to Pending Review, whatever `keep_editing` says. `response.outcomes[]` gains `operation: "updated"` with `status_id: 5` and `status: "pending review"` (with a space; `created` and `versioned` rows keep `"pending-review"` with a hyphen). **Only Rejected is accepted:** Editing, Quality assessed, Submitted, Discontinued, Pending review, Approved and Draft get `409 "Result {code} cannot be resubmitted: its status is {status name}. Only rejected results can be resubmitted."` (this narrows the editable statuses of the 2026-09-30 row to Rejected only). **New refusals, all before the first write:** `409` type differs from the stored type; `400` no primary Science Program (`toc_mapping.science_program_id`); `400` no lead bilateral project in the payload (one project, or one flagged `is_lead`); `400` primary not allocated to the payload's lead project; `409` already being resubmitted; `409` status changed during processing; `503` lock fault or primary-request internal error; `500` primary request answered `not_aligned`. **Replace semantics:** a section the payload sends replaces the previous one, and a section it omits is not kept (a missing `description`, `submitted_by.submitted_date` or `submitted_by.comment` is cleared; a missing `lead_contact_person` keeps the stored value). **Primary:** the current owner stays owner and the result returns to its queue; a different allocated Science Program (or no owner) receives a pending primary request and the result is Pending Review with no owner, hidden from queues until that Science Program accepts; a decline rejects it again and it can be resubmitted. **Retry:** a `5xx` or timeout before the commit leaves the result Rejected and retryable (resend); a `409` "status is pending review" after a timeout means the earlier attempt committed (do not resend); the outcome row is authoritative and `response` can be `{}` if the read-back fails after the commit. Review history gains a `RESUBMIT` entry with the requested primary. Additive: no field removed or renamed; the no-code `create` and `versioned` paths are unchanged. See "Resubmitting a rejected result" above. |
| 2026-10-06 | **`bilateral_projects[]` items now carry `external_code`** (spec `docs/specs/bugfix/bilateral-project-codes/`, ticket #INC-164536). Each item is `{ short_name, organization_code, external_code }`; `organization_code` remains the owning institution acronym. `external_code` is the linked CLARISA project external code and is `null` when the project has none. Additive; `short_name` and `organization_code` are unchanged; applies to every phase. |
| 2026-10-01 | **`data.result_code` on `POST /create` accepts a JSON integer as well as a string of digits** (spec `changes/bilateral-create-upsert-by-code`, UBC-R-11). `28565` and `"28565"` (surrounding whitespace trimmed) are normalised to the same code before resolution, so a producer is not rejected for sending the code as a number. A decimal, a negative, a boolean, an object or a non-digit string still fails validation with `400`. Input-only and additive; nothing else changes. |
| 2026-09-30 | **`PATCH /api/bilateral/center/primary-assignment/:resultId` response: `tocCleared` (boolean) replaced by `primary_request` (object) — `PSR-T-5`, spec `notifications/bilateral-primary-sp-request`, DD-2/DD-4.** The chosen primary Science Program is no longer written as the result's owner (role 1) by this endpoint, or by `POST /center/create-header` / `POST /center/ai/drafts/:id/promote` — all three now send that SP a pending **primary request** instead (`share_result_request`, `request_type='primary'`); role 1 is written only when that SP accepts (a later task). On a result that already has an owner (swap), the current owner is left untouched here and stays the primary SP until the new SP accepts. Response shape: `primary_request: { state: 'none' \| 'pending' \| 'sent_back' \| 'accepted', program_code: string \| null, declined_by_codes: string[] }` — `state` combines the request lifecycle with a pre-existing (legacy) role-1 owner, so a result owned before this feature shipped still reports `accepted`, never `none`. A primary Science Program not aligned to the selected project still gets **400** with the same message as before. `POST /center/create-header` and `POST /center/ai/drafts/:id/promote` response shapes are **unchanged** — neither ever returned a primary-ownership field, so there is nothing to replace on those two; a failed primary request there is logged and swallowed, and result creation still succeeds (ownerless, retryable). |
| 2026-09-30 | **`POST /create` accepts optional `data.result_code` to continue an existing result instead of always creating a new one (UBC-T-1/T-2, spec `changes/bilateral-create-upsert-by-code`, PR 1 of 2).** Resolution runs before any user, contact or header write: a row for the code **in the open phase** makes it an **update** candidate; otherwise, the most recent row for the code outside the open phase (if any) makes it a **version** candidate. Rejections differ by candidate — see the new "`data.result_code` on `POST /create`" section above for the full `400`/`403`/`404`/`409` table, including which checks run only on one path (the non-Bilateral-result 400, for one, is never reached on the update path). Nothing is written for a rejected result. **Live in this PR:** `versioned` — an eligible earlier-phase code runs the normal create path in the open phase and is stamped with the source's code right after the header insert; the earlier-phase row is never touched; status follows `keep_editing`; links to other results (e.g. Innovation Use `linked_results`) are not carried and cannot be sent through `create` at all. **Superseded 2026-10-06:** an eligible **update** target (code already in the open phase) was rejected with a placeholder `409` in this PR; the 2026-10-06 row below replaces it with the resubmission of Rejected results. **Additive — `response.outcomes[]`**, present only on a successful response, one row per result in the request: `{ result_code, operation, status_id, status, external_reference }`, named `outcomes` (not `results`) so the Fetcher's own response-counting logic (`external-api.mjs:139-157`) is unaffected. A request that rejects any one result fails as a whole and carries no `outcomes[]`; the no-write guarantee on the rejected result itself is **per result** (earlier results in the same request stay written), but their codes are not reported back in that failed response. Ownership (`assertCallerMayVersion`) is now a single shared rule used by both `POST /version` and this resolution step; its behaviour and existing specs are unchanged. |
| 2026-09-29 | **New endpoint — `GET /api/bilateral/center/ai/jobs` (list), and `GET .../jobs/:jobId` gains `jobs_ahead`/`wait_reason`, with `queue_position` redefined (`AIQ-T-4`, spec `bilateral/ai-processing-queue`, `AIQ-D-15`).** **List:** the caller's active AI jobs (`PENDING`/`PROCESSING`) plus jobs finished in the last 24 h (max 10, newest first), scoped to `user_id = caller` — never another user's job. Each item: `job_id`, `status`, `stage`, `stage_updated_date`, `project_id`, `project_name` (joined from `clarisa_projects`), `program_code`, `center_id`, `center_acronym` (joined from `clarisa_institutions`), `document_count`, `audio_count`, `has_text`, `queue_entry_date`, `started_date`, `completed_date`, `result_count`, `error_code`, `attempts`, `max_attempts`, `retrying`, `jobs_ahead` and `wait_reason` (`PENDING` only, else `null`). Deliberately excluded from every item: `bucket_name`, `document_keys`, `audio_keys`, `text_context`, `response_snapshot`, `error_message`, `user_id`. Also carries a `summary`: `lanes_total` (global concurrency cap), `lanes_busy` (count of jobs `PROCESSING` across all users), `others_waiting` (count of `PENDING` jobs owned by users other than the caller). **`GET jobs/:jobId`, additive:** `jobs_ahead` (count of `PENDING` jobs — only `PENDING`, never `PROCESSING` — whose queue-entry clock is older than this job's) and `wait_reason` (`own_job_running` when the caller is already at the per-user concurrency cap, `no_free_lane` when the global cap is full, else `starting`), both `PENDING`-only, `null` otherwise. **`queue_position` is redefined** (kept, unchanged key) to equal `jobs_ahead` — it previously also counted older `PROCESSING` rows, which are never "ahead" in the two-lane dispatch model, so a `PENDING` job whose count used to include running jobs may now report a lower `queue_position` than before. One shared server-side computation feeds both the list and the single-job read, so they cannot disagree. The 24 h list cutoff is computed in SQL (`DATE_SUB(NOW(), INTERVAL 24 HOUR)`), never in Node, per the existing mysql2 timezone-skew rule for this table. |
| 2026-09-28 | **Additive — `toc_mappings[].indicators[]` on the webhook, `POST /create` response, and `GET` detail; new optional input `toc_mapping.target_contribution` (`BTC-T-1`/`BTC-T-2`, spec `bilateral/toc-indicator-target-contribution`).** Each ToC mapping now carries `indicators[]`, one element per active indicator × active target row of that mapping: `toc_results_indicator_id`, `indicator_description`, `indicator_type`, `number_target`, `target_date`, `target_contribution` (each absent as `null`; no active indicator on the mapping → `indicators: []`). Built by a correlated sub-select, so `toc_mappings[]` row count and its existing keys are untouched; `indicators[]` element order is not guaranteed (the aggregation has no `ORDER BY`). On the push, `toc_mapping.target_contribution` is optional, non-negative, at most 2 decimals: when the ToC match resolves an indicator with a target it is stored as that target's `contributing_indicator` (**default `1`**, unchanged, when the field is absent); when sent but the match has no indicator or the matched indicator has no target, the value is dropped — logged as a warning (result id only, never the payload) — without failing the push. A value that fails validation (negative, non-numeric, or more than 2 decimals) now gets **400**, where it was previously silently stripped by the whitelist. `contributing_programs[]` is unaffected — it never resolves a ToC indicator. **Fetcher note:** its `toc_mapping` schema already declares `target_contribution` as `integer`, so a producer sending through the Fetcher can only ever deliver a whole number here; sending directly to `POST /create` allows up to 2 decimals. |
| 2026-09-24 | **P2-3819 — Innovation Use budgets are optional on bilateral create, update, and submit.** Lead-program, bilateral-project, and partner amounts omitted or sent as zero are persisted as null with `is_determined: true`; positive values are retained. The MDS still requires at least one identified bilateral project, but no longer blocks submission for a missing project budget. This applies only to the bilateral API's Innovation Use flow; other result types and Reporting budget endpoints retain their existing behavior. |
| 2026-09-23 | **`POST /api/bilateral/version` now leaves the new version in Editing (`status_id = 1`).** The shared replication path already creates it in Editing; the API-specific update to Draft (`8`) was removed. The centre user completes the version and explicitly selects Submit for Review. The response reports Editing, matching the persisted row and the reporting tool path. |
| 2026-09-23 | **Additive review-decision webhook field:** `reviewed_by` identifies the deciding PRMS user by id, name, and email. The webhook still carries the complete enriched result in `data`, including its version object and reporting year. |
| 2026-09-23 | **Access rules on the bilateral review-time write surface (P2-3794, spec `bilateral/review-toc-only-editing`).** No `/api/bilateral/*` **read** payload shape changed — this row exists because it changes who can call these write endpoints and when. **(a) Center-write endpoints — seven in total: `PATCH api/results/bilateral/:id/title`, `/api/results/bilateral/general-info/:id`, `/api/bilateral/center/planned-result/:id`, `/center/toc-mapping/:id`, `/center/contributors/:id`, and both geography entries (`v1 update/geographic/:id`, `v2 update/geographic/:id`, bilateral results only).** A non-admin now gets **403** while the result is at status 5 (Pending Review) on each of these seven; previously only title/general-info were gated, and inverted — a **regression fix**: a non-admin Center user at status **1 (Editing) or 8 (Draft) now gets 2xx** on title/general-info, where it previously and incorrectly returned **409** ("Current status is not PENDING_REVIEW"). `center/planned-result`, `center/toc-mapping` and **`center/contributors`** now all return **404** ("Bilateral result not found") for an inactive or non-bilateral (W1/W2) result id — `contributors` previously matched on `source` alone and let an inactive-but-bilateral result through. Admins are unaffected at every status. **(b) ToC and Decision endpoints — `PATCH …/bilateral/review-update/toc-metadata/:id` and `PATCH …/bilateral/:id/review-decision` (`BIL-RTE-T-3`).** `toc-metadata`: a non-member of the payload's Science Program now gets **403** (previously any authenticated user could write); a non-admin item that names another program's `initiative_id`, points `result_toc_result_id` at a row owned by a different program, or points `results_id` at a different result now also gets **403** before any write. The existing 409 for a non-admin at a status other than 5 is unchanged. `review-decision`: a non-member now gets **403**. Previously a non-member could **approve or reject a status-5 result** (200, and the status actually changed) — only a failed status or justification check stopped them; membership is now checked first, and those existing checks are otherwise unchanged (reject still needs `justification`). |
| 2026-09-23 | **Innovation Use — current-use rows written by the centre form are now included (night sweep BIL-2).** The centre/W3 form stores current-use actors, organizations and measures with `section_id = NULL` (only the 2030 projection is stamped `2`), while `POST /create` writes `1`. `innovation_use_summary.current_section` and the PRMS bilateral detail (`GET /api/results/bilateral/:id` → `resultTypeResponse[0]`) used to read `section_id = 1` only, so form-added rows were missing. Both now read `NULL` or `1` as current use; `2` stays 2030-only. No shape change. |
| 2026-09-22 | **`POST /create` and the centre form derive owner Centers as contributing Centers (P2-3793, US P2-3792).** After the contributing bilateral projects are persisted, the owning Center of each active non-lead project (`organization_code` → CLARISA Center, else the W3 acronym alias) is stored as a contributing Center of the result, unless it is the reporting (lead) Center. The centre form's `PATCH /center/contributors/:resultId` does the same on every save that carries `contributing_bilateral_projects`. The derivation only adds or reactivates rows; it never deactivates one and never touches the lead row, and a failure in it never fails the save or the ingest. **No field added, removed or renamed** — `contributing_center` lists on reads may simply be longer. Spec: `docs/specs/notifications/bilateral-contributor-tagging/`. |
| 2026-09-21 | **`POST /create` — Innovation Use no longer requires the use LEVEL (P2-3785 AC1).** The MDS gate for `innovation_use` drops from four standards to three: Actors, quantitative measures and W3/bilateral-project investment. A payload whose `innovation_use.innovation_use_level` is absent or null is now **accepted** where it used to be refused with *"Innovation Use cannot be submitted until its minimum data standards are complete: Innovation Use level: select a level."* **Relaxation, not a shape change** — the field is still read, still stored and still returned; only the refusal is gone, so no producer has to change what it sends and none can start failing because of this. The same gate answers the centre form's `submit-for-review`, so results already stored without a level become submittable; nothing stored becomes invalid, because this validator only ever refused, it never wrote. Requested by Nicoleta Trifa after a round of manual W3/bilateral testing (Freshservice `#INC-163204`, point 4a: *"the use levels are not part of the MDS – pls remove"*), which reverses the rule P2-3428 introduced on 10-Sep-2026. |
| 2026-09-24 | **Innovation Use quantitative measures are optional in bilateral MDS.** `measures` may be omitted or empty on external create and when submitting a saved result for review. The centre form and MDS tracker show the field as optional; when current use is known (`innov_use_to_be_determined = false`), a non-empty measures list must contain at least one row with both unit and quantity. Measures do not block the gate while current use is marked yet to be determined. Actors (or the explicit yet-to-be-determined answer) and at least one identified bilateral project remain required. |
| 2026-09-21 | **Additive — the PRMS review list `GET /api/results/by-program-and-centers` gains `creation_method`, `external_platform_code` and `reporter_name`; `POST /create` now stamps `creation_method = 'EXTERNAL'` on ingestion (spec `bilateral/review-list-source-and-reporter`, `BSR-T-1/T-2`).** **No `/api/bilateral/*` output shape changed** — `GET /list`, the type summaries and every field documented above are untouched; this entry exists because `AC-4` requires any change to what a bilateral result exposes to be logged here. **(a) Three new keys on each review-list row**, all read from the same `result` row the list already returns: `creation_method` (`'MANUAL' \| 'AI' \| 'EXTERNAL' \| 'BULK' \| 'UNKNOWN'`, the enum migration `1784921547596` introduced), `external_platform_code` (the CLARISA MIS acronym the ingestion API key resolved to — `STAR`, `W3RU`, `FETCHER`, … — or `null`), and `reporter_name` — the **display name only** (`first_name last_name` of `external_submitter`, falling back to `created_by`; never the email or user id). The two `users` lookups are `LEFT JOIN`s under the query's existing `GROUP BY r.id`, verified on the TEST database over eight `(program, phase)` pairs: identical row counts with and without the joins, at both the aggregated and pre-aggregation level. The Science Program review tab derives the *Source* label client-side (`UNKNOWN` + a platform code still reads `Via API · <code>`; `UNKNOWN` alone is a placeholder). **(b) Stamped at both header-creation sites of the external ingestion, not one:** the default header save inside `BilateralService.initializeResultHeader` (`bilateral.service.ts`) and the knowledge-product handler's own `initializeResultHeader` (`handlers/knowledge-product.handler.ts`), which builds and saves its own header and is returned before the default save ever runs — without its own stamp, API-ingested Knowledge Products would keep falling through to the column's `UNKNOWN` default. **The other creation paths are untouched** (`BSR-R-3`): the AI-draft promotion (`bilateral-ai.service.ts`) still writes `AI` and the centre manual create still writes `MANUAL`, so an AI-promoted result keeps its AI badge in the review list rather than reading `Via API`. Rows ingested before this change keep `UNKNOWN` — **no backfill** (`BSR-DD-5`); consumers must keep treating `external_platform_code` as the provenance signal for those. Producers send nothing new; `CreateBilateralDto` is unchanged. |
| 2026-09-21 | **`POST /create` — contributing-project matching is scoped to the reporting phase, and the lead program and contributing partners now persist their USD investment.** Input-side only; **no output shape changes.** **(a) `contributing_bilateral_projects[].grant_title`.** The lookup matched `short_name`/`full_name` across all of `clarisa_projects`, which holds two generations of rows: pre-registry ones that migration `1786980549228` stamped `phase = 2025` wholesale and which store the code and title **concatenated** (`T-PJ-003772-TAAT Clearinghouse: …`) in BOTH name columns, and the W3 Registry catalogue carrying the current phase. A producer sending that concatenated string matched the stale row, so the result and its `non_pooled_projetct_budget` bound to a project `BilateralProjectsService` filters out of every catalogue by phase — stored correctly, invisible everywhere, and indistinguishable from "nothing was saved". Resolution is now scoped to the active reporting year and ordered `external_code` → `short_name` → `full_name`, with multi-row ties broken on the lowest id. **Producers should send the registry code, not the full title.** A `grant_title` that resolves to no project of the phase is now **rejected with 400** instead of silently skipped; the rejection is raised from a new pre-transaction preflight, because `dataSource.transaction` in `create` does not enrol these repositories (its manager parameter is unused) and a late throw left an orphan result. `hasProgramMapping` is deliberately **not** enforced here, unlike the read path: until both registry syncs re-run, registry-fed projects sit at `Pending`, and enforcing it would reject every ingest rather than hide a picker entry. **(b) New optional inputs `toc_mapping.usd_budget` and `toc_mapping.is_determined`** — the lead Science Program had no investment field at all. Written to `result_initiative_budget` against the role-1 `results_by_inititiative` row, updated in place rather than duplicated. **(c) `contributing_partners[].usd_budget` / `is_determined` are now persisted.** They were accepted by the DTO and dropped: `handleInstitutions` wrote its `result_institutions_budget` row with identifiers only and never read the amount. (b) and (c) are gated to Innovation Development / Innovation Use, follow the `is_determined: true` ⇒ null-amount rule the project block already used, and write **no row at all** when the payload states no investment, so a silent payload does not seed empty lines in the form. 🛑 **Contributing programs remain unwired on purpose.** They persist as `share_result_request` drafts and never as `results_by_inititiative` rows, so `result_initiative_budget.result_initiative_id` has nothing to point at until the contributing program accepts; creating that anchor would mean a role-2 row, which means "already accepted" and is deactivated by the approval flow when no request backs it. Where that amount lives before acceptance is a product decision. ⚠️ **Fetcher note for producers:** its `toc_mapping` schema declares `additionalProperties: false` and AJV runs with `removeAdditional: true`, so until `usd_budget`/`is_determined` are declared there, the Fetcher **silently strips them** and this endpoint never sees them. Sending directly to `POST /create` is unaffected. |
| 2026-09-18 | **Additive internal editor contract — `GET /api/bilateral/center/toc-state/:resultId` and `PATCH /api/bilateral/center/toc-mapping/:resultId` (`BIL-TOC-T-3`, `BIL-TOC-T-4`).** `getTocState` returns `toc_linkage_mode` (`'project_default'` \| `'custom'` \| `null`) and `project_default` (`{ project_id, project_name, nodes: [{ toc_result_id, category, title, toc_level_id, level_name, related_node_id, indicators: [{ id, description, type, targets: [{ year, value }] }] }] }`) dynamically derived from `Integration_information.toc_result_projects` for the lead project under the primary Science Program and phase; `saveTocMapping` accepts optional request-only intent flag `toc_linkage_mode`. In YES mode (`project_default`), default nodes are re-derived server-side and materialized with no indicator rows, while existing custom rows are softly deactivated; in custom/NO mode, candidate nodes are checked against `getTocResultTypologyVerdicts` and rejected with 400 on typology mismatch. Public bilateral result list payload shape (`GET /api/bilateral/results`) is unchanged. |
| 2026-09-15 | **`GET /api/bilateral/center/ai/jobs/:jobId` gains `retried_date` and `queue_entry_date` (additive), and two new endpoints ship alongside it — `APF-T-4`.** Combined with the additive fields `GET jobs/:jobId` already carried (`stage`, `stage_updated_date`, `retrying`, `queue_position`, `max_attempts`), the full additive set on that response is now: `stage`, `stage_updated_date`, `retrying`, `retried_date`, `queue_entry_date`, `queue_position`, `max_attempts`. `queue_entry_date = COALESCE(retried_date, created_date)` — the moment the job entered the queue in its current life. **New — `POST /api/bilateral/center/ai/jobs/:jobId/retry`** ("Try again"): re-enqueues the same stored S3 keys (no re-upload) for a `FAILED` job, owner-only. `2026 { jobId, jobStatus: 'PENDING' }` on success, resetting `attempts=0`, `retrying=false`, `error_code`/`error_message`=null, `started_date`/`completed_date`=null, `retried_date=now` (`created_date` untouched); `409 { code: 'JOB_ALIVE' }` while PENDING/PROCESSING or if another actor moved the job first; `409 { code: 'JOB_COMPLETED' }` for a completed job; `403` for a non-owner; `410 { code: 'SOURCES_GONE' }` when a stored S3 key no longer exists; `503` when the AI processing queue is not configured. **New — `GET /api/bilateral/center/ai/expectations?mix=documents\|audio`**: `{ mix, sampleSize, p25Minutes, p75Minutes }` — P25/P75 (whole minutes) of `completed_date - started_date` over `COMPLETED` jobs of the same source-mix class in the last 90 days, `p25Minutes`/`p75Minutes` `null` when `sampleSize < 5`; 10-minute in-memory cache per mix; `400` on an unrecognised `mix`. Declared under `center/ai/` (not `center/ai/jobs/`) so it is never shadowed by the `jobs/:jobId` parameter route. Both new routes are additive to the `/api/bilateral/*` surface; no existing shape changes. |
| 2026-09-15 | **New endpoints — `POST /api/bilateral/center/handoff` and `POST /api/bilateral/handoff/exchange` (Bulk Uploader handoff).** The centre form (session-authenticated) mints a short-lived code; the partner API (CLARISA API key) redeems it for claims. Payload contract maintained externally. |
| 2026-09-14 | **`POST /api/bilateral/center/create-header` accepts optional `title` (string).** When the centre reporting tool supplies it at manual create time, the server stores that title on insert and skips the `Bilateral Draft #<id>` rename. When omitted, behaviour is unchanged. Input-only — **no change to any bilateral list or type summary output shape**. |
| 2026-09-10 | **`POST /create`, new optional input `keep_editing` (boolean, default `false`) — P2-3428.** `true` creates the result in **Editing** (`status_id = 1`) instead of Pending Review (`5`), so the reporting user completes the non-MDS fields in PRMS and submits from the centre form; absent or `false` keeps today's behaviour. Input-only — **no change to any output shape**. **Send it per result, inside `data`**: the Fetcher's ingest handler rebuilds the envelope as `{tenant, op, jobId, results}` (`services/fetcher/src/server.mjs:154`) and drops top-level extras, and `ExternalApiClient.sendResult` forwards only `{type, data, idempotencyKey, tenant, op, received_at}`, so a batch-level flag never reaches this endpoint. It was previously accepted and **silently discarded** — not by the Fetcher, whose schemas declare `additionalProperties: true` and passed it through untouched, but here, by this endpoint's `whitelist: true` dropping a field the DTO did not declare. Declared now in both places, so a non-boolean is refused at the Fetcher with the row's `external_reference` rather than forwarded. Mapped in **two** places, not one: `bilateral.service.ts` and `handlers/knowledge-product.handler.ts`, which returns its own header and never reaches the generic one — a single-site mapping would have left Knowledge Products ignoring the flag. **The decision webhook is unaffected:** it is gated on `external_platform_id`, stamped at creation and untouched by `submitForReview`, so a result created in Editing still fires APPROVE/REJECT once the centre submits it and a Science Program decides. Two consequences for producers reconciling these results: `submitForReview` **overwrites** `external_submitter` and `external_submitted_date` with the PRMS user and the submit timestamp, so the payload's original `submitted_by` does not survive; and the result stays unsubmittable until someone holding the **Center User** role on its lead centre opens it (`assertCenterPermission`) and it has a Science Program assigned. The "submitted for review" notification to the SP correctly fires at submit time rather than at ingest (`emitBilateralSubmittedNotification` self-guards on Pending Review). |
| 2026-09-10 | **New centre-form endpoint — `PATCH /api/bilateral/center/change-type/:resultId` (P2-3233).** A W3 result that originated as an AI draft and has been promoted to **Editing** can be reclassified using `{ result_level_id, result_type_id, justification, handle? }`. The caller must have lead-centre permission, and the level/type pair must be valid. Type-specific data (including Innovation Use actors, measures and bilateral-project budgets) is reset; the result identity and common W3 associations — centres, projects, Science Programs, geography, ToC and existing evidence — remain intact. A Knowledge Product target requires a CGSpace handle and uses the same duplicate, MQAP and reporting-cycle validation as W1/W2; CGSpace metadata replaces the result title and description without invoking the destructive pooled-result conversion flow. This is a centre-authoring action, not an external `POST /create` input or an output-payload shape change. |
| 2026-09-09 | **`initiative_budget` / `bilateral_project_budget` / `partner_budget` are now written from the centre form** (P2-3390), for Innovation use and Innovation development alike. They were declared and read but only ever populated by ingestion, because the reporting tool rendered a read-only "Not available yet" panel — QA verified against the legacy PRMS that the three tables are editable there (P2-3361), so the gap was a regression, not scope. The full metadata of both sections now renders the same `app-estimates-cgiar` tables W1/W2 uses: one row per entity already linked to the result (its Science Programs, its W3/bilateral projects, its partner institutions), each taking an amount or "yet to be determined". **No payload shape change** — the arrays keep the row shape documented in §2, and an array that used to be empty may now carry rows. Investment is **optional** and deliberately outside the MDS and the green check (PO decision, Juan David Delgado, 2026-09-09), which departs from P2-3126 AC1 (it listed W3 investment among the mandatory fields) and from QA's "editable, mandatory" recommendation. Server-side the writer is a new leaf service (`ResultInvestmentService` in `api/results/result_budget`) reached by the legacy `summary/*` endpoints the form saves through; project rows are keyed by `results_by_projects` (`result_project_id`) with `non_pooled_projetct_id` forced to null, so the legacy `non_pooled_project`-catalogue writer — which silently drops a bilateral row — is never involved. Pooled-funding W1/W2 and IPSR behaviour is untouched: they keep sending the legacy `*_expected_investment` keys, handled by their own writer on the same endpoint. |
| 2026-09-04 | **`POST /api/bilateral/center/ai/drafts/:id/promote` response now carries `resultCode` and `versionId`** alongside the existing `resultId` (additive). The reporting tool uses them to land on the canonical editor URL (`/bilateral/:center/result/:result_code?phase=:versionId` — the shape the results list opens) instead of the bare internal id. |
| 2026-09-04 | **`contributing_programs[]` on `PATCH /api/bilateral/center/contributors/:id` now stages `share_result_request` DRAFTS (`request_status_id = 4`) — the exact rows `POST /create` writes — instead of `results_by_inititiative` role-2 rows.** A role-2 row means the program already ACCEPTED the contribution; writing it from the centre form skipped the contributor's consent and, worse, the Science Program's approval (`_updateTocMapping → updateResultByInitiative`) deactivated any role-2 row not backed by a request, silently wiping the form-added program. With drafts, both entry paths behave identically: on approval the draft converts in place into a PENDING request (status 1) — the contributor programme gets the contribution email and the in-app request card, and its acceptance (P2-3187) is what creates the role-2 row. Removing a program from the form cancels its draft/pending request and deactivates an already-accepted role-2 row (unchanged). The bilateral detail (`GET /api/results/bilateral/:id`) now returns those drafts under `contributingInitiatives.pending_contributing_initiatives` also while the result is in Editing/Draft (before: Pending Review only), so the form re-hydrates them on reload. Payload shape of the PATCH is unchanged. |
| 2026-09-11 | **`PATCH /api/bilateral/center/primary-assignment/:resultId` reassigns an editable centre-authored bilateral result atomically.** Body: `{ "project_id": number, "primary_science_program_id": number }`, where `primary_science_program_id` is the W3 project-mapping ID returned by the project catalogue. The project must belong to the result's lead centre and the program must be a confirmed, positive-allocation mapping of that project. Before writing, PRMS resolves that mapping's `programCode` to the internal active `clarisa_initiatives.id` required by `results_by_inititiative`; an unresolved code fails before the transaction, preserving the existing result. The endpoint replaces the lead project and role-1 primary program, preserves unrelated contributors, and never silently turns the former primary into a contributor. A primary-program change deactivates that program's active ToC mapping; the reporter must map the replacement program again. It is unavailable after submission/review. |
| 2026-09-03 | **`PATCH /api/bilateral/center/contributors/:id` accepts `contributing_programs[]`** (`{ science_program_id }`, official codes, same key as `POST /create`). The reporting tool's Contributors section can now list any P25 Science Program / Accelerator as contributing, whatever the project's mapping, and the choice persists (Nicoleta Trifa via Ángel Jarrín, 2026-09-03; it used to live in the browser only). Stored as `results_by_inititiative` role-2 rows — what the detail endpoint already returns under `contributing_and_primary_initiative` — so W1/W2 and bilateral leave the same data behind. Omitting the key leaves stored programs untouched; sending it replaces the set. The primary program is never touched from here. No change to `POST /create`. |
| 2026-09-03 | **`POST /create`, `innovation_development.innovation_developers` is now optional.** The Innovation Developer of a bilateral innovation is its Lead contact person (Nicoleta Trifa via Ángel Jarrín, 2026-09-03): the reporting tool no longer shows the field, and this surface no longer requires it. A payload may still send it and it is stored as sent; when omitted, the `lead_contact_person.name` is stored in its place so `innovation_development_summary.innovation_developers` keeps a value. Previously a missing or empty field failed the type-specific step with `innovation_developers is required`. |
| 2026-09-03 | **`innovation_development_summary.short_name` may now be `null`.** The Innovation Development handler no longer seeds `short_title` with the result title on create — neither on `POST /create` nor when an AI draft is promoted. Short title is full metadata, not MDS (P2-3122 AC1/AC2, P2-3391 AC8): the ingest DTO never carried it, and a result title (up to 30 words, usually naming the centre) is never a valid 10-word short name — the copy produced records that looked complete and failed the ceiling at Submit (NOST-456 QA, result 9005). The field stays empty until a user writes it in the reporting tool. No change to the MDS or to the green check: `short_name` never counted. No change to the input shape. |
| 2026-08-26 | **New endpoint — `POST /api/bilateral/version` (P2-3228).** Carries an approved W3/Bilateral result from a previous phase into the open reporting phase, so a centre reporting through STAR/MEL/TIP can continue a 2025 result in 2026 instead of submitting a new one and breaking the trace between phases. Body is `{ result_code, external_reference? }` — the code is the stable, business-facing identifier; the per-version internal id is never part of the contract, and the target Science Program is derived from the result's own role-1 initiative, so the caller sends nothing else. Replication reuses `VersioningService.versionProcessV2` (V2, not V1: V1 refuses any result whose primary submitter is P25, and every 2026 bilateral maps to a Science Program). Refused with a descriptive error when the result does not exist, exists only in the current phase, already has a version in the current phase, is not `source = API`, is a **Knowledge Product** (that block is platform-wide and stays — CGSpace owns their metadata), is not **Approved**, has no primary Science Program, or belongs to another platform. Ownership is `external_platform_id === mis.id`, falling back to the result's lead centre against the platform's declared centre scope when the result carries no originating platform. **Deviations from the story's ACs, deliberate:** the new version lands in **Draft**, not Pending review — this operation continues a result, it does not report on it; and Knowledge Products are excluded from "all result types". |
| 2026-08-26 | **Fix — phase replication keeps the result's origin.** `replicate()` now carries `source`, `creation_method`, `external_submitter`, `external_platform_id`, `external_platform_code` and `external_reference` into the new phase. It carried none of them before, and the consequences were silent: webhook dispatch decides by `external_platform_id`, so a phase-changed result logged "no webhook queued" and the Science Program's decision never reached the platform that reported it; without `source` the copy stopped reading as W3/bilateral in the reporting tool and in `GET /list`; and `external_reference` is the id reporting platforms correlate by. Affects the reporting tool's manual phase change too, not just the API. `status_id` is deliberately untouched — the copy still starts at Editing and each flow sets its own status afterwards. |
| 2026-08-26 | **Fix — `POST /create`, `lead_center` and `contributing_center`:** the two Alliance-descended centres now resolve to their own CLARISA centre. `CIAT` / `CIAT (Alliance)` → **CENTER-03**, `BIOVERSITY` / `Bioversity (Alliance)` → **CENTER-02**, matched case-insensitively and tolerant of extra whitespace, via `CENTER_ALIAS_TO_CLARISA_CENTER_CODE`. Resolution was wrong in both directions: every Alliance spelling — the canonical `CIAT (Alliance)` included — was normalised onto the single Headquarter institution and collapsed to CENTER-02, while the plain acronyms fell through to a `LIKE '%BIOVERSITY%'` that matches **both** institutions (both names contain "Bioversity") and then took whichever row the database returned first. Verified 2026-08-26: `lead_center.acronym = "BIOVERSITY"` was stored as CENTER-03, CIAT; CENTER-03 leads no results at all while CENTER-02 leads 5966. The alias table resolves straight to a centre code, so institution matching is skipped for these two and neither failure mode can recur. Legacy pre-split spellings (`ABC`, `CIAT-BIOVERSITY`) are ambiguous by nature and keep pointing at CENTER-02, where their existing data sits. Non-Alliance centres are untouched. |
| 2026-08-26 | **Breaking — `POST /create`, `evidence[].link`:** the link must now carry an `http(s)` scheme, and links hosted on file storage platforms (SharePoint, OneDrive, Google Drive, Dropbox) are rejected. Both rules already applied in the reporting tool; this surface accepted what the form refused. With class-validator's defaults a bare file name passed `@IsUrl()` (`.pdf` satisfies its TLD check), so `result-28808-Document-202607042143-8310.pdf` was stored as an evidence link. PRMS stores the URL and never copies the document, so a link behind a Centre's tenant permissions renders nothing on the Results Dashboard and cannot be reviewed. Confidential evidence has no route through this API — it accepts links only; use the reporting tool's "Upload file" with public = No. External producers sending such links will now get a 400. |
| 2026-08-26 | **`POST /create`, `innovation_use` actors:** `actor_type_name` is now resolved against the `actor_type` catalogue (case-insensitive, tolerant of spacing around slashes) instead of being ignored. Previously only `actor_type_id` was read, so an actor identified by name alone was **silently dropped** — the request still returned 200. An unresolvable name or id is now a 400 naming the valid options. |
| 2026-08-26 | **`POST /create`, `innovation_use` actors:** `women_youth` / `men_youth` are now validated against their sex total and rejected with a 400 when greater. Youth is a subset of each sex and non-youth is derived as the difference, so an inflated youth figure was previously stored and clamped to a non-youth of 0. Skipped when `sex_and_age_disaggregation` is `true` (that flag means the disaggregation does not apply and only `how_many` is reported). No change to the stored shape — youth stays split by sex; there is no total-youth field. |
| 2026-08-26 | **`PATCH /api/versioning/*` now accepts W3/Bilateral results, under the same rules as `POST /api/bilateral/version` (P2-3229).** The reporting tool's "Update result" action was hidden for bilaterals, so a centre user could only continue an approved 2025 result by creating a new one — duplicating the record and losing the link between phases. The eligibility rules that were written for the API path (previous phase, `source = API`, Approved, not a Knowledge Product, not already versioned in the open phase, has a primary Science Program) were **extracted to a leaf service** (`BilateralVersioningRulesService`, in a module that imports nothing) and are now the single source for both paths — `BilateralModule` imports `VersioningModule`, so sharing them any other way closes a cycle. `versionProcessV2` refuses a bilateral result unless the caller belongs to its **lead centre** (admins pass); `versionProcess` (V1) hands bilaterals to V2 with the entity derived from the result, since V1 refuses P25 primary submitters. **Deliberate divergence from the story's AC9:** the two paths produce the same structure but not the same initial status — Draft by API, **Editing** through the reporting tool (`replicate()` fixes `1 as status_id`, shared with W1/W2). That is what keeps a UI-continued result visible in Result Center while API-created Drafts stay confined to the centre's own list. |
| 2026-08-26 | **Fix — `POST /create`, `lead_contact_person` was never stored.** The contact was written by an `update()` that ran *after* `initializeResultHeader` had already re-read the row, so the later `save({ ...resultHeader, geographic_scope_id })` spread the stale nulls back over it and wiped both `lead_contact_person` and `lead_contact_person_id`. Verified live: results created with a contact in the payload came back with both columns null, and the reporting tool's Lead contact person field opened empty. The contact is now resolved before the header is created and written as part of it, so no later save can clobber it — the same fix covers the Knowledge Product branch, which had the identical pattern. Two behaviour changes come with it: when the directory matches the email, the stored name is now the directory's own `display_name` rather than the payload's `name` (producers routinely send the email in that field, so results showed `n.trifa@cgiar.org` where a person's name belongs); and when the directory has **no** match, the payload name is kept as free text with a null `lead_contact_person_id` instead of a directory row being invented from the payload. That invented row was indistinguishable from a real person — the user search is cache-first and filters only on `is_active` — so it surfaced in the reporting tool's contact picker as if it came from the directory. A null id costs nothing: no notification uses it and every reader is null-guarded. Contacts who legitimately sit outside CGIAR AD (consultants, partner staff) are therefore stored, not refused, and the reporting tool now counts a name-only contact as a complete MDS field. |
| 2026-08-25 | **New endpoints:** `POST /api/bilateral/webhook` and `GET /api/bilateral/webhook` — a platform registers the HTTPS URL PRMS calls back when a Science Program approves or rejects one of its results (P2-3166). Body is `{ url }` only: the recipient is taken from the `mis` CLARISA resolves from the API key, so a platform can only ever register its own destination. One destination per platform; POSTing again replaces the URL. No change to any existing payload. Registering is not a prerequisite for submitting results — what matters is that a destination exists before a decision is taken, since a decision taken with none registered is not delivered later. |
| 2026-07 | AI workflow spec ([bilateral-ai-workflow-spec.md](../../docs/specs/bilateral-ai-workflow/bilateral-ai-workflow-spec.md)) introduces: **secondary/contributing SPs** (multi-select from W3 Registry, expected field `contributing_programs[]`), **Draft (8) status** for AI-assisted results (internal — not in bilateral payload), and **`source` values** for W3/bilateral. Payload will be updated additively as implementation (P2-3100, P2-3101, P2-3122–3127, In Progress) lands. |
| 2026 | Policy change: `result_related_to` from `ResultQuestionsService`; removed duplicate engagement-only field from bilateral JSON. |
| 2026 | Policy change & capacity sharing summaries: omit `created_date` / `last_updated_date` on the **type summary** object only (core `data` still carries result-level dates). |
| 2026 | `leading_result` reflects `is_lead_by_partner` (partner vs centre); `last_submission` for status QA/Submitted; Clarisa `id` on policy type/stage, implementing orgs, innovation typology; KP summary = `handle` only; cap sharing `institutions` renamed to `on_behalf_organizations`; policy change implementing orgs as `policy_implementing_organizations`. |
| 2026 | Innovation package (IPSR): list `type` `innovation_package`; `ipsr_pathway_summary` with `step_one`–`step_four` from pathway services. |
| 2026 | IPSR bilateral `step_two`: `official_code`, `result_type_name`; drop `result_by_innovation_package_id`, `initiative_id`, `result_type_id`, `initiative_official_code`. |
| 2026 | IPSR bilateral `step_three`: expert workshop selection + conditional workshop levels; evidence-based readiness/use + links + details; `target_innovation_use`. |
| 2026 | IPSR bilateral `step_three`: `result_innovation_package` flags only (evidence-based levels under `evidence_based_assessment`); no `result_ip_expert_workshop_organized` on step 3. |
| 2026 | IPSR bilateral `step_four`: only initiative/bilateral/institution investments, `ipsr_materials`, `has_scaling_studies`, `scaling_studies_urls`. |
| 2026 | Bilateral budget rows unified: `initiative_budget` / `bilateral_project_budget` / `partner_budget` share one slim shape (Clarisa `initiative` / `project` / `institution` objects + amounts); IPSR `step_four` uses these **same keys and row shape** (replacing raw `initiative_expected_investment` / `bilateral_expected_investment` / `institutions_expected_investment` on the bilateral payload only). |
| 2026-08 | `POST /create` accepts an optional `lead_contact_person` object (`{ email, name }`, see `LeadContactPersonDto`). When present, the server matches or creates the AD/PRMS user record and stores it as the result's lead contact (same resolution used by the self-service reporting tool). Input-only — no change to the `data.lead_contact_person` **output** shape documented above. |
| 2026-08 | **Breaking:** `lead_contact_person` on `POST /create` is now **mandatory** (per P2-3227 — Lead Contact Person is an MDS field and must be requested/enforced transversally across all indicator types). `email` and `name` inside it were already required whenever the object was present; only the outer object itself changed from optional to required. External producers that previously omitted this field will now get a validation error and must start sending it. |
| 2026-08 | `GET /api/bilateral/list` now returns **all** results — active **and** inactive (soft-deleted, `is_active: false`) — so consumers (e.g. the sync/OpenSearch pipeline) can detect deletions. Items additionally include `version_id` (entity column, always present) and structured `pdf_link` / `prms_link` (previously documented but not populated by this endpoint). Links follow the `result.repository.ts` / fetcher convention: `${pdfBase}/${result_code}?phase=${version_id}` and `${frontendBase}/result/result-detail/${result_code}/general-information?phase=${version_id}`. |

---

*Generated from server implementation in `bilateral.service.ts` (`enrichBilateralResultResponse` and related builders). If the API diverges, treat this file as documentation debt and update it alongside code changes.*

# Innovation Use minimum data standard

For `POST /api/bilateral/create` Innovation Use results, the request must provide the bilateral MDS before
the result is created in `Pending Review`: actors (or `innov_use_to_be_determined: true`), one quantitative
measure with unit and quantity, and at least one identified contributing W3/bilateral project. Investment
amounts are optional for the lead program (`toc_mapping`), every bilateral project, and contributing partners.
For Innovation Use only, an omitted or zero `usd_budget` is stored as `kind_cash: null` with
`is_determined: true`; a positive amount is retained and is not marked as yet to be determined. The MDS
gate also applies to `submit-for-review`, where it requires the project link but does not require its budget.
