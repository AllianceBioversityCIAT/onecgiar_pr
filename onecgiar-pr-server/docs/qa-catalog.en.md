# QA field catalog API (English)

This document is the **contract** of `GET /api/qa/catalog` and, from v1.26, of the [results feed](#results-feed). The catalog is the read-only declaration of every result type, section and field that exists in a PRMS phase year. It is written for the **QA platform team** (consumer) and for PRMS engineers (maintainers). Spec: `docs/specs/quality-assurance/qa-field-catalog/`.

The catalog describes **which fields exist and how they behave** (type, control list, required, validity). It does **not** carry result values; those travel through the [results feed](#results-feed) (`GET /api/qa/results`, `POST /api/qa/results/details`), which uses the keys and shapes defined here.

---

## How to read this

- Property names are the **JSON** names returned by the API (`snake_case`).
- The contract is **additive-only**: a new revision may add result types, sections, fields, subfields and optional properties; it never renames or removes a key, and never changes the meaning of a property. Consumers MUST ignore properties they do not know.
- Every change to this contract is recorded in the [change log](#change-log-maintainers) at the end of this file.

---

## Endpoint

| Item | Value |
|---|---|
| Method / path | `GET /api/qa/catalog` |
| Query | `phase_year` (required, integer), for example `2026` |
| Auth | Header `x-api-key`: a CLARISA API key whose registered permissions include `/api/qa/catalog`. CLARISA must answer `endpoint_allowed: true` for the route called, which requires the route in the key's CLARISA `allowed_endpoints`; a valid key without that grant is a 401, so a key valid for another platform or for the bilateral routes does not pass. The PRMS user header `auth` is **not** accepted as a substitute. |
| Body of a 200 | The catalog object below, returned as-is (no `{ response, statusCode }` wrapper). |
| Caching | Content changes only on a PRMS deploy. `catalog_version` changes with it; use it to detect a new revision. It also changes when the response shape changes for the same catalog (a property added to or removed from what the endpoint returns). `generated_at` changes on every call and is not a revision signal. |

```
GET /api/qa/catalog?phase_year=2026
x-api-key: <CLARISA key registered for QA>
```

---

## Response shape

```json
{
  "portfolio": "P25",
  "phase": 2026,
  "catalog_version": "2026.38",
  "generated_at": "2026-10-06T12:00:00.000Z",
  "result_types": [
    { "key": "innovation_development", "label": "Innovation development", "level": "output" }
  ],
  "sections": [
    { "key": "general_information", "label": "General information", "order": 10, "result_types": ["*"] }
  ],
  "fields": [
    {
      "key": "innovation.readiness_level",
      "label": "Innovation readiness level",
      "description": "…",
      "type": "single_select",
      "control_list": "readiness_levels",
      "section": "innovation_development",
      "order": 1,
      "result_types": ["innovation_development"],
      "required": true,
      "valid_from": 2026,
      "valid_to": null,
      "subfields": [
        { "key": "justification", "label": "Justification", "type": "text", "required": true }
      ]
    }
  ]
}
```

(The example is illustrative of the shape; read the live response for real keys.)

### Top level

| Property | Type | Meaning |
|---|---|---|
| `portfolio` | string | Portfolio of the requested phase year (output only; QA never sends it). |
| `phase` | integer | The requested `phase_year`. |
| `catalog_version` | string | `<year>.<revision>`. The revision increases whenever that year's catalog changes. |
| `generated_at` | string | ISO-8601 UTC time the response was built. |
| `result_types` | array | Result types that have at least one field that year. |
| `sections` | array | Sections valid that year that contain at least one field, ordered by `order`. |
| `fields` | array | Top-level fields valid that year, ordered by section `order`, then field `order`. |

### `result_types[]`

| Property | Type | Meaning |
|---|---|---|
| `key` | string | Stable string key. It is **not** the PRMS database `result_type_id`. |
| `label` | string | Display name. |
| `level` | string | `output`, `outcome` or `impact`. |

Keys at revision 5: `policy_change`, `innovation_use`, `other_outcome`, `capacity_sharing`, `knowledge_product`, `innovation_development`, `other_output`, `impact_contribution`, `innovation_package` (nine, all present).

### `sections[]`

| Property | Type | Meaning |
|---|---|---|
| `key` | string | Stable key. |
| `label` | string | Display name. |
| `order` | integer | Sort position among sections. |
| `result_types` | string[] | Result types the section applies to, or `["*"]`. |

### `fields[]`

| Property | Type | Always present | Meaning |
|---|---|---|---|
| `key` | string | yes | Dotted (`section.name`) at creation. **Immutable** afterwards, even if the field later moves to another section. |
| `label` | string | yes | Display name. |
| `description` | string | no | Help text taken verbatim from the PRMS form. Omitted when the form has none. |
| `type` | string | yes | See [field types](#field-types). |
| `control_list` | string | for selects | Name of the list of allowed values (for example `countries`). Present on `single_select` and `multi_select`. The **contents** of the list are not part of this contract; only its name is. |
| `section` | string | yes | Key of the section the field belongs to. |
| `order` | integer | yes | Sort position inside the section. |
| `result_types` | string[] | yes | Result types the field applies to, or `["*"]`. |
| `required` | boolean | yes | See [what `required` means](#what-required-means). |
| `valid_from` | integer | yes | First phase year in which the field exists. |
| `valid_to` | integer or null | yes | Last phase year in which the field exists; `null` = still current. |
| `required_when` | condition | no | Condition under which the field is required (see [display rules](#display-rules)). Omitted when the field has none. |
| `visible_when` | condition | no | Condition under which the field is shown. Omitted = always shown for its `result_types`. |
| `subfields` | array | on `list`, composite fields and `single_select`; never on `multi_select` | Nested entries (on a `single_select`: one set for the chosen option); a subfield may have its own `subfields` (maximum depth 2 below the field, see [nested data](#nested-data-lookups-and-the-unit-of-selection)). |

### `subfields[]`

| Property | Type | Meaning |
|---|---|---|
| `key` | string | Key, unique inside its parent field. |
| `label` | string | Display name. |
| `type` | string | Same vocabulary as fields. |
| `control_list` | string, optional | Present on select subfields. |
| `required` | boolean, optional | Whether the subfield is required inside each row of the list. |
| `required_when` | condition, optional | Row-level requirement condition (see [display rules](#display-rules)). |
| `visible_when` | condition, optional | Row-level visibility condition. |
| `subfields` | array, optional | One more level of the same shape (`list` / `object` subfields). Maximum depth 2 below the top-level field. |

A subfield inherits the validity (`valid_from` / `valid_to`) and the `result_types` of its parent.

---

## Field types

| `type` | Meaning | Present at revision 5 |
|---|---|---|
| `text` | Free text | yes |
| `number` | Numeric value | yes |
| `date` | Calendar date | no (reserved) |
| `boolean` | Yes / No | yes |
| `single_select` | One value out of a `control_list` | yes |
| `multi_select` | Several values out of a `control_list` | yes |
| `list` | Repeatable group; its columns are the `subfields` | yes |
| `object` | Composite value with `subfields` | no (reserved) |

The vocabulary is closed for a given contract version; adding a type is an additive change recorded in the change log.

### `result_types: ["*"]`

`["*"]` on a section or field means **it applies to every result type** in the response, including result types added in the future. A consumer MUST NOT expand it into a fixed list at ingest time; evaluate it per result type when needed.

### What `required` means

Since v1.13 `required` follows **the 2026 form together with the live validation**: an entry is required when the form the reporter fills in marks it as required (including a conditional requirement), or when the live P25 validation also states a rule for it. QA therefore sees what the user had to fill in, not only what the green check reads. Where the two differ, the union is returned and the rule is recorded as stated by only one of them.

- `required: true` means the entry is required for the listed result types **unconditionally** (in every row of its parent list, for a subfield).
- `required_when` is the condition under which the entry is required; with `required: false` the entry is required only while the condition holds. A conditional rule the form states and the live validation does not is still returned.
- `required: false` without `required_when` means neither the form nor the live validation requires the entry. It does **not** mean the entry can be left empty in every case where a rule has not been transcribed (see [known gap 3](#known-gaps)).
- `required_confirmed` (internal, not returned by the endpoint) is `true` only when the live validation function **also** states the rule; `false` means the rule comes from the form alone (or the function states only part of it). It never changes what `required` / `required_when` say.
- A subfield may carry its own `required` or `required_when`, evaluated against its sibling subfields or top-level fields. Subfields have no `required_confirmed`.
- A requirement the model cannot express stays in the form (for example a rule that depends on reference data such as the centers a ToC returns). The catalog then errs in one of two directions, and each case is listed in the change log and in the known gaps: **over-required** (the entry is returned as required although the form moves the requirement elsewhere in some cases, for example `contributors.centers`) or **under-required** (the entry is returned as optional although the form requires it in some cases, for example `contributors.other_centers`).

### Display rules

`visible_when` and `required_when` state **when a field or subfield is shown and when it is required**, so a consumer can build the form and the query from the catalog alone (since v1.5, additive; fields and subfields that have no rule simply omit the property).

A condition is plain data, never evaluated by PRMS:

```json
{ "field": "linked.has_innovation_link", "operator": "eq", "value": true }
{ "all": [ { "field": "geo.scope", "operator": "in", "value": [3, 4, 5] },
           { "any": [ { "field": "$result_type", "operator": "eq", "value": "policy_change" } ] } ] }
```

| Form | Meaning |
|---|---|
| `{ "field", "operator": "eq", "value" }` | The answer of `field` equals `value`. |
| `{ "field", "operator": "in", "value": [...] }` | The answer of `field` is one of the listed values. |
| `{ "field", "operator": "not_null" }` | `field` has an answer. |
| `{ "all": [condition, ...] }` / `{ "any": [condition, ...] }` | Every / at least one nested condition holds. |

- `field` is the **key of another catalog entry that exists in the same year's catalog**, or a **result-header key** (see below). **Scope:** inside a `subfield`, `field` names a **sibling subfield of the same list element** (for example `kpi` inside `toc.entries`); a sibling wins over a top-level key of the same name, and a top-level key is also accepted there. Outside subfields, `field` is a top-level key. Any other value a condition needs is itself a catalog field; for example the replicated-innovation flag is the field `general.is_replicated`.
- **Scope limit:** a depth-2 subfield (e.g. inside a Science Program's ToC mapping) can reference its siblings or a top-level key, but not its parent element's subfields (e.g. the program's `from_toc`). No current condition needs it.
- **`$` = result header data, not a field.** The `$` prefix is reserved for data of the result's header. Today there is one: `$result_type`, the `key` of the result's type, as in `result_types[].key`. Future header keys (for example `$phase`) follow the same syntax. A condition naming any other `$...` key is invalid. (Before v1.9 this key was spelled `result_type`.)

**How a condition compares, by the type of the referenced field** (v1.9):

| Referenced field | `eq` | `in` (`value` is an array) |
|---|---|---|
| `boolean`, `number`, `text`, `date` | the stored value equals `value` (compared as is) | the stored value is one of the listed values |
| `single_select` | the selected option **id** equals `value` (a number) | the selected option id is one of the listed ids (numbers) |
| `multi_select` | **not allowed** (invalid; a future explicit `contains` operator may cover it) | true when **at least one** selected id is in `value` (numbers) |
| `$result_type` | the type key equals `value` (a string) | the type key is one of the listed keys (each must exist in `result_types[]`) |

- `not_null` (any type) is true when the field has an answer. An empty string `""` counts as **null**; an empty list `[]` (a `multi_select` or a `list`) counts as **null**; `false` and `0` are **not** null.
- When a `single_select` / `multi_select` is over a **closed control list** (a fixed set of ids defined by PRMS: `tag_levels` 1 Not Targeted, 2 Significant, 3 Principal; `result_types`; `assessed_workshop_options`; `capdev_training_lengths` 3 Short-term, 4 Long-term; `capdev_degrees` 1 PhD, 2 Master; `geographic_scopes` 1 Global, 2 Regional, 3 Country, 4 single-country package (legacy, read as Country), 5 Sub-national, 50 To be determined; `extra_geographic_scopes` (the scope of `geo.extra_scope`, the scopes the form offers in the extra block: 1, 2, 3 and 5, plus the stored legacy country scope 4 so that conditions can name 3, 4 and 5; without 50, because the form hides "This is yet to be determined" there); `ipsr_geographic_scopes` (the scope of `ipsr_step_1.geo_scope`: 1, 2, 3, 5 offered by the IPSR form plus the stored single-country id 4; never 50); `evidence_sources` 0 Link, 1 Upload file), every id in `value` must exist in that list. Reference lists (results, projects, directory users, institutions, initiatives, centers, countries, regions, CLARISA lists, ...) change at runtime and are not checked.
- `visible_when` absent means always shown for the entry's `result_types`.
- **Selecting a field includes the fields named in its `visible_when` (transitively); subfields always travel with their parent.** (Owner decision 2026-10-07; no new field. The rule governs what a consumer takes when it selects a field: the fields its display condition depends on come along, and so do theirs.)
- When both a `required_when` and `required: false` are present, the entry is required only while the condition holds.

### Geographic location notes

- **Only `geo.scope` is always required.** Every other `geo.*` field is required exactly when it is visible: its `required_when` equals its `visible_when`. `geo.has_extra_scope` (innovation development and innovation use only) is visible when the main scope is 2, 3, 4 or 5. Every `geo.extra_*` field is visible only when that holds and `geo.has_extra_scope` is Yes.
- **`geo.extra_scope` offers `extra_geographic_scopes`, not `geographic_scopes`.** The form offers 1, 2, 3 and 5 in the extra block; id 4 is in the list only as the stored legacy country scope, so that conditions can name 3, 4 and 5. The form hides "This is yet to be determined" (id 50) in the extra block, so a condition that names 50 on `geo.extra_scope` is invalid. The main scope `geo.scope` keeps `geographic_scopes` (with 50).
- **The form words the questions with the result level.** "Are there any regions that you wish to specify for this <level>?" and "Are there any countries that you wish to specify for this <level>?" (the labels of `geo.regions_specified` and `geo.countries_specified`) show the last word of the level of the result being edited in the form (`resultLevelWord`: Output, Outcome, ...; `geoscope-management.component.html` and `.ts`). The catalog labels use the generic word "result" in that position, because one catalog field serves every result level. The labels are the same text apart from that word; a consumer that wants the form's exact wording substitutes the level of the result.

### Stored values and shared values

- **`general.is_discontinued` describes the STORED value**, which is the **inverse** of the 2026 form question "Is this innovation active and receiving investment?": answering *Yes* stores `is_discontinued = false`, answering *No* stores `true`. The catalog label is therefore "Is this innovation discontinued?", and conditions that depend on it (for example `general.discontinued_reasons`) compare against the stored value (`eq true` = discontinued / inactive).
- **`general.primary_program` and `contributors.submitter` are the same stored value** (`results_by_inititiative`, role 1, active). It is edited only in Contributors & partners; in General information it is a read-only identity.
- **`innovation_use.linked_result.has_innovation_link` and `innovation_use.linked_result.linked_result` mirror `linked.has_innovation_link` and `linked.results`** (the question "Are you reporting the use of an innovation that has already been reported and quality assessed?" and its result picker). The linked rows are **shared storage**: both keys read the same rows, so the picker is a `multi_select` and several rows can exist (the Innovation Use page edits only the first one). The yes/no answer is stored in **two columns**: one on the Innovation Use row of the result (saved by the Innovation Use page) and a result-level copy (saved by Contributors & partners). For an Innovation use result **the authoritative answer is `innovation_use.linked_result.has_innovation_link`**: the Innovation Use page does not update the result-level copy, so for that type `linked.has_innovation_link`, and the `visible_when` of `linked.results` that depends on it, may be stale. Read the mirror keys for Innovation use; do not combine them with the `linked.*` keys.

- **Subfields are allowed on a `list`, on composite fields and on a `single_select` (one set of subfields for the chosen option), never on a `multi_select` (one value per element).** `contributors.centers`, `contributors.other_centers` and `general.discontinued_reasons` carry extra data per element (the CGSpace flag, the reason text), so they are lists whose first subfield is the identity of the element (`center`, `center`, `reason`: a single select over the same control list, on the same stored column, always required).
- **Length of training and Degree are two form questions over one stored column.** `capacity_sharing.length_of_training` offers `capdev_training_lengths` (3 Short-term, 4 Long-term) and its subfield `degree` offers `capdev_degrees` (1 PhD, 2 Master); `degree` is shown only for Long-term (`length_of_training` eq 4). Both bind the raw stored id, so read them through the normalization stated in [known gap 17](#known-gaps).
- **"This is yet to be determined" (`is_determined`).** In `innovation_dev.estimates_*` and `innovation_use.investment.*`, `is_determined` true means the row is marked "This is yet to be determined" (no USD value is given); false or NULL means a value is expected.
- **A block's lists are shown only while its "yet to be determined" tick is off.** For the current use and the 2030 projection of an innovation use, `actors`, `organizations` and `measures` are visible when the block's `yet_to_be_determined` is false; a NULL tick is "not ticked", so the lists are shown (known gap 11). Of the actor counters, `women`, `women_youth`, `men` and `men_youth` are shown while `sex_and_age_disaggregation` is false or NULL (NULL is "not ticked", known gap 11); `how_many` is always shown (read-only total while the breakdown is shown, typed when the tick is on).

### Knowledge product notes

- **Knowledge product author affiliations (`partners.kp_author_affiliations`) and M-QAP.** For a knowledge product, M-QAP (the matching service behind the CGSpace sync) reads each author affiliation CGSpace holds and suggests a CLARISA partner with a confidence percentage. One element of the list is one affiliation. `cgspace_affiliation` is the text CGSpace holds and `confidence` is M-QAP's confidence in its suggestion, as a percentage; `confidence` is shown only for a predicted match. **The suggested partner is copied into `clarisa_partner` only when the confidence reaches a global threshold** (a platform setting, not a catalog value); below it `clarisa_partner` starts empty and the reporter picks the partner by hand, or leaves it empty (it is optional). `is_predicted` is the **match type** and is **recomputed on every save**: it is `true` ("Predicted by M-QAP AI") only when the saved partner is exactly the one M-QAP suggested **and** its confidence reaches the threshold at the time of the save; any other partner, including the suggested one after a manual re-pick below the threshold, makes it `false` ("Manual match"). A QA reader should therefore treat `is_predicted = false` with a partner as a human decision, and a high `confidence` with `is_predicted = false` as a partner the reporter changed. `partner_type` is the CLARISA type of the chosen partner, and `roles` the delivery roles (Scaling, Demand, Innovation, Other) the reporter toggled for that partner; unlike the external partners block, the knowledge product block does not require them. A knowledge product that has no author affiliation matched has an empty list.
- **Knowledge product additional partners (`partners.kp_additional_partners`).** The picker shows, for each CLARISA partner chosen, its institution type and its partner roles, and the form marks the roles mandatory (at least one per partner), exactly as the external partners block does. The field is therefore a `list` with the same subfields as `partners.external_partners` (`institution`, `partner_type`, `partner_role`); the live validation counts the partners but does not check the roles, so the role requirement is form-stated. Its type changed from `multi_select` to `list` in this revision (pre-release, no consumer yet; same authorization as the owner's 2026-10-07 change of `partners.external_partners`); the key is unchanged.
- **`knowledge_product.online_date`, `issue_date_cg` and `issue_date_wos` are years.** The repository sync keeps only the year of these dates (columns `online_year` / `year`), so the values are numbers such as 2024 and the labels end with "(year)".
- **Knowledge product metadata is shown as stored by the repository sync.** `knowledge_product.repository` is the name of the repository the record comes from (the form prints it in the labels but has no label of its own for it, so the label is "Repository"). `knowledge_product.*_cg` fields carry the repository (CGSpace) value and `*_wos` the Web of Science value (`accessibility_wos` is labelled Unpaywall in the form; `accessibility_cg` is an object with the two stored values the form chooses between, `open_access` and `accessibility`, while the Web of Science one is a single value); the form paints a Web of Science value only when one exists, and the repository value of a type other than a journal article only when the record belongs to the reported phase. The numeric Altmetric score is not printed by the form (it is drawn in the badge) and is catalogued under `knowledge_product.altmetric`. `knowledge_product.fair` lists every current FAIR score row, the four dimension scores (F, A, I, R) and their checks; the overall `total` row is stored too but the form does not show it. "Reference to other knowledge products" has no stored value and is not catalogued.

### Innovation package notes

The innovation package (`innovation_package`, IPSR) is validated by the same live functions as the other types for its General information and Contributors & partners pages. Which common fields apply to it (read from the 2026 IPSR form):

- **Do not apply:** `evidence.items` (and so the whole Evidence section; the IPSR 2026 form has no Evidence tab), `contributors.submitter`, `general.primary_program`, `linked.has_innovation_link`, `linked.results` (the IPSR form has no link tab) and, by owner decision, `contributors.centers` and `contributors.other_centers`.
- **Contributing centers:** the package uses `contributors.ipsr_centers` instead, a list of centers that is every active `results_center` row of the result (no `from_toc` filter, because the IPSR form sends its centers without it). It is required by the form; the live function does not check it (`required_confirmed: false`). `contributors.lead_center` applies as for the other types.
- **Annual updating:** `general.is_replicated`, `general.is_discontinued` and `general.discontinued_reasons` also apply to the package, with the same conditions as for the innovation types (shown when replicated; the reasons when discontinued). The live function checks them only for innovation development and innovation use, so for the package they are a form rule; `required_confirmed` is one flag per field and stays true for those two types. The IPSR wording differs from the catalog label (header "Please indicate if the investment for this innovation package was continued or discontinued"). Merge and split targets are not shown on the IPSR form and stay innovation development only. The reason description box is shown for option 12 ("Other").
- **Not shown on the IPSR form:** the description of `contributors.science_programs` and its `from_toc` subfield are W1/W2-only (the IPSR multi-select shows neither).
- **Step 1 (all `ipsr_step_1.*` keys, innovation package only).** Rules are the 2026 form's (option B: form plus the live step-1 function). The live function does not test geography, so `ipsr_step_1.geo_scope` is required by the form only (`required_confirmed: false`) and `regions` / `countries` are required exactly when visible: `regions` for scope 2, `countries` for scope 3, 4 or 5 (4 is the stored single-country package, shown as Country), the sub-national areas of each country for scope 5. The IPSR form has no "regions / countries specified" questions, so those keys do not apply to the package. `ipsr_step_1.countries` is a `list` (element = country, subfield `country`; areas in the subfield `subnational`); the areas of a package carry no geographic-role filter. A consumer applying `subnational` as required must skip a country for which CLARISA lists no sub-national areas.
- **Step 1, outcomes and partners.** `ipsr_step_1.eoi_outcomes` (the outcomes the scaling is expected to contribute to) is required and confirmed by the live function; the form shows the picker only when the package has an initiative, which the catalog cannot state, so a consumer applies the rule to packages that have one. `ipsr_step_1.scaling_partners` is required by the form (at least one partner) but the live function accepts none (`required_confirmed: false`); every selected partner needs at least one role (`partner_role`, stated by both). `ipsr_step_1.scaling_ambition_blurb` is the auto-generated statement, read-only, optional.
- **Step 1, targeted innovation use.** The actors, organizations and measures lists use the rules of the shared innovation-use form as the IPSR page renders it: no "yet to be determined" tick and no age-fallback flags (`age_disaggregation_not_available`, `youth_split_applied_by_system` do not exist for the package). The live function needs at least one complete row across the three lists and every row complete; the first part cannot be expressed per list (each list is optional, `required_confirmed: true`), the second is carried by the row subfields (`actor_type`, `how_many` of organizations, `unit_of_measure` and `quantity` always required once the row exists; the four counters while "Sex and age disaggregation does not apply" is off; `how_many` of an actor while it is on; the "other" texts for actor type 5 and organization type 78).
- **Step 2 (QAC-T-29).** `ipsr_step_2_1.complementary_innovations` is a `list`: one element per active complementary row of the package (`ipsr_role_id` 2), required and confirmed by the live function (at least one). The identity subfield `result` is the element's result; `result_type` says what the element is. The modal "Add new complementary innovation/ enabler/ solution" creates a result of type 11, so the modal subfields (`short_title`, `title` and `description` of that result, `functions`, `other_functions`, `projects_organizations_working_on_innovation`, `specify_projects_organizations`) are shown only when `result_type` is 11; `short_title`, `title` and the aware-of-projects answer are required for those elements (the form marks them required; the live function states none of it); the specify text is shown for Yes. The form rule for `functions` is "at least one function or other functions", which the catalog cannot express, so both are optional in the catalog. Elements picked from the PRMS table are other results and carry none of the modal data. `ipsr_step_2_2.enabler_elements` (section `ipsr_s22_basic_info`) lists the same elements and is required and confirmed for the same reason (the live function for 2.2 is identical to 2.1); its subfields `enabler_type_level_1` and `enabler_type_level_2` (optional, control list `complementary_innovation_enabler_types`, a reference list) hold the types ticked at each level of the option tree. **The 2.2 tab is visible only to platform administrators**; this is a role rule, not a data condition, so it is not expressed in `visible_when`: the data of the tab exists whoever filled it.
- **Step 3 (QAC-T-30).** Rules are the 2026 form's (option B: form plus the live step-3 function). `ipsr_step_3.assessed_during_workshop` is shown and required only when a workshop was organized. The current-level table (`core.current_readiness_level`, `core.current_use_level` and the two current levels of each complementary element) is shown and required for the answers 1 and 2 of the workshop question; the live step-1 function tests the answer 1 only, so these are `required_confirmed: false`. `core.readiness_level` and `core.use_level` (evidence-based) are required by the form; the live step-3 function fails only when both are empty, so `required_confirmed: false` (the weaker rule stays here). The evidence of each level is a `list` per element: `core.readiness_evidences`, `core.use_evidences`, and the subfields `readiness_evidences` / `use_evidences` of every `ipsr_step_3.complementary_components` element (which also carries its own `readiness_level` and `use_level`, required by the form). An evidence item has `evidence_source` (0 link, 1 upload), `link` (link source), `is_public_file`, `file_name` and `file_url` (upload source), the five impact-area tags, `innovation_use_related` and `description`; `climate_related` is stored in the inherited column `youth_related`. The inventory key `file` is split into `file_name` and `file_url`, as for `evidence.items`. The tags are always shown (the form has no tag-level gate). At most 6 evidence items per element, readiness and use together (not expressible). **Level gates (P2-3939, catalog_version 2026.36).** The stored value of each level field is the level ROW id, and the ids are not the level numbers and differ by environment (on the test database use levels have ids 1 to 10 for levels 0 to 9, plus ids 13 to 20 for levels 2 to 9, and readiness levels ids 11 to 20 for levels 0 to 9). A rule on the level therefore never compares the id: it compares a read-only **level-number** entry that carries the number 0 to 9 of the row the level field points at (type `number`, label "Level number (read-only)", never shown by the form, same convention as `general.discontinued_reasons.requires_description`). The entries are `innovation_use.use_level.innovation_use_level_number`, `ipsr_step_3.core.readiness_level_number`, `ipsr_step_3.core.use_level_number` and, inside each `ipsr_step_3.complementary_components` element, the sibling subfields `readiness_level_number` and `use_level_number`. They are `required: false` and sit next to their level field (same `order`, ties sorted by key). With them the catalog now states: the four evidence lists (`core.readiness_evidences`, `core.use_evidences` and the subfields `readiness_evidences` / `use_evidences` of every complementary element) carry `required_when` on their level number `in [1, 2, 3, 4, 5, 6, 7, 8, 9]` (the form requires the evidence when the level is not 0); they carry no `visible_when`, because the form always renders them and only the required marker changes. The two core lists keep `required_confirmed: true` (the live step-3 function states the same rule); the complementary lists are relation subfields and carry no `required_confirmed`. `core.current_use.actors|organizations|measures` carry `visible_when` on `core.use_level_number` `in [1, ..., 9]` (the form hides the current use of the core innovation when the core use level is 0); their required flags and row rules do not change. The explanation of the Innovation Use level (`innovation_use.use_level.readiness_level_explanation`) is shown and required when `innovation_use.use_level.innovation_use_level_number` is in 5 to 9 (the form shows the control for the numbers 5 to 9, the live function requires it only from 6, so `required_confirmed: false`); before 2026.36 this rule compared the row id, which is not the number. **Residual NULL-level gap (documented, not a condition):** the form counts an unset level as not 0 and requires the evidence; for the complementary elements the live function also requires the evidence when the level is NULL. The condition vocabulary has no "is null", and the level-number entry of an unset level is empty, so `in [1..9]` does not hold: the catalog does not require the evidence (nor show the current use) for an unset level. The level field itself is `required: true`, so QA already flags the missing level; a consumer that wants the form's reading applies it on the empty level-number entry. The rules are only as true as the `level` column of the CLARISA level tables: a wrong or missing number there changes the result. The complementary-element rules (the NULL case and the level gate on the evidence) come from a read of the deployed step-3 function on 2026-10-09 that has not been re-verified since; the core rule is confirmed by migration `1769532691577-CreatIPSRGreen.ts`. The evidence cap and the any-of rule across the three current-use lists stay out of the catalog (not expressible, as stated in this note). `core.current_use.actors|organizations|measures` use the rows of the core element and the rules of the step 1 targeted use plus an evidence link required on every row; the live function also needs at least one complete row across the three lists (not expressible: there is no "at least one of the sibling lists" operator). An evidence uploaded as a file stores the repository URL as its link. The live function tests a legacy single-evidence column of the element row (`readinees_evidence_link`, `use_evidence_link`, plus the two `*_details_of_evidence`), which stays in `PENDING_CATALOG`: packages without step-3 link rows (saved before P2-3824, no backfill, or carried over to a new phase) hold their only readiness/use evidence there, the form shows it as the first "legacy" item and the function validates it. **Legacy evidence fallback.** The details feed now returns ONE Link item built from those columns when the evidence list of an element has no item, so these packages no longer show an empty list while the function passes. The rule is per list (readiness and use apart) and per element: a list that already has items is never touched, so the dual-written first evidence does not appear twice. The core uses the lowest-PK active core row (the one row the form loads); with several active core rows, a non-empty union of their new rows leaves the lowest-PK row's legacy link unused (accepted). A complementary element uses its own row's link only. The item has `evidence_source` 0 (Link), `link` (trimmed), `file_url: null` (a new-row Link item exports `file_url` equal to its link, because the `link` column is shared; `file_url` is hidden by `visible_when` (upload) in either case, so the QA view does not show the difference), `is_public_file` and `file_name` null, the five impact-area tags and `innovation_use_related` false, and `description` taken from the matching `*_details_of_evidence` column (null when blank). A blank link gives no item. Accepted divergence: inactive evidence rows behind a link row are not read, so a list the form would show as empty because of them can still receive the legacy item. The four columns stay `PENDING_CATALOG` as fields and are used only as a value fallback.
- **Step 4 (QAC-T-31).** The three anticipated-investment tables are `list`s over the active parent rows (the form iterates their budget rows): `ipsr_step_4.initiative_investment` (active `results_by_inititiative` rows, identity `program`), `ipsr_step_4.bilateral_investment` (active `results_by_projects` rows, identity `project`, added with the "Add project" dialog) and `ipsr_step_4.partner_investment` (active `results_by_institution` rows, identity `institution` plus the read-only `partner_type`). Each row has `kind_cash` (total USD, in-cash plus in-kind) and `is_determined` ("This is yet to be determined"). The live function requires, for every row, an amount or the "yet to be determined" mark, so `kind_cash` is required when `is_determined` is false; a NULL `is_determined` means not marked and counts as false. The form keeps the amount input visible but disabled while the mark is ticked, so there is no `visible_when`. The lists themselves are not required (the rows come from the linked programs, projects and partners) and are `required_confirmed: true` because the function states the row rule. The partner list is every active partner row of the package, of any role. The form lists only the roles partner and expected partner that have an active budget row; scaling partners (role 5, created in step 1 without a budget row) appear as elements with no budget row and carry no requirement. The live function flags a row of another role only if it has an active budget row. The P25 reader keeps partner rows without checking `is_active`, so an inactive partner with an active budget row is shown by the form but skipped by the catalog and by the live function. `ipsr_step_4.reference_materials` keeps its key and storage; its `link` subfield is now required per row (the form requires it, no live rule tests it). The scaling-studies question is retired from 2026 and is not catalogued.
- **Step 1, expert workshop.** `ipsr_step_1.is_expert_workshop_organized` is required and confirmed. The facilitators (`first_name`, `last_name`, `workshop_role` required per row, `email` optional), the participants link and the consent question are shown when it is Yes. The facilitators list itself is optional. The consent question is shown only when the participants link is also a valid web address, which the catalog cannot express, so it is optional in the catalog although the form requires an answer when it is shown.
- **Apply unchanged:** the ToC fields (`toc.*`), `contributors.science_programs`, `contributors.bilateral_projects`, `partners.*` and the five impact-area component fields (tag equal to 3).

### Nested data, lookups and the unit of selection

- **A stored row with no value is not an element.** Every `multi_select`, `single_select` and `list` field has one value per element, and a stored row whose value is empty is not part of the answer. For example, `partners.kp_author_affiliations` holds one element per author affiliation M-QAP matched, so a partner row of the result that has no M-QAP match is not an element of that list.
- A `list` / `object` field may have subfields that themselves have subfields (**maximum depth 2**; for example Contributing Science Program/Accelerator, each program with its own ToC mappings). A deeper structure is never returned.
- Some values are **lookups**: Reporting does not store them but reads them from a reference source by a stored id (for example the ToC statement, indicator typology, unit and target of a mapping; a CLARISA partner type). They appear as ordinary subfields or fields; they are read-only reference values. How they are resolved is internal and not part of this contract. Values read through the submitter's ToC rows (`toc.planned_result`, `toc.narrative`, `toc.program_invested_financial_resources`) and a Science Program's planned-result answer may come back **repeated once per ToC mapping** of that element; the consumer takes the distinct value.
- **QA's unit of selection is the top-level field.** Subfields describe the shape of each element of that field; the results feed returns the **whole object** of a selected field, never a single subfield.

---

## Status codes

| Request | Status | Notes |
|---|---|---|
| Valid key, `phase_year` with catalog content (e.g. `2026`) | **200** | Body as above. |
| `phase_year` missing, or not a plain integer (`abc`, empty, `2026.5`) | **400** | Validation error. |
| Valid key, `phase_year` with no catalog (e.g. `2023`, `2025`) | **404** | **Never an empty 200.** A year is either catalogued with at least one field, or it is a 404. |
| `x-api-key` missing, unknown, expired, or without permission `/api/qa/catalog` (`endpoint_allowed` not `true`) | **401** | Generic body; the reason is never disclosed. |

Notes:

- Authentication runs **before** validation: a request with a bad or missing key gets 401 even when `phase_year` is also invalid.
- Error bodies use the standard PRMS error envelope (`statusCode`, `message`, `timestamp`, ...); they are not part of the catalog shape.
- The endpoint is read-only and not rate limited by PRMS. The response for revision 5 is about 43 KB.

---

## Versioning and change rules

- `catalog_version` = `<phase_year>.<revision>`. Example: `2026.9` is the ninth revision of the 2026 catalog.
- **Keys are immutable.** A key, once published, always identifies the same field. A label, description, order, section or `required` flag may change in a later revision; the key does not.
- **Retirement is by validity, never by deletion.** A field that stops existing in year Y keeps its key, and gets `valid_to` = last year it existed. Requests for a year after `valid_to` no longer contain it; earlier years still do.
- A field valid in several years appears in each of those responses with the **same key**.
- Years are catalogued independently: **only 2026 is catalogued** at revision 5. Years 2022 to 2024 are out of scope and answer 404; 2025 may be added later from the legacy QA queries, with `valid_from` = 2025 for the fields that exist there.

---

## What QA must NOT assume

- **No table or column names.** PRMS stores the catalog and the result data internally; the storage layout is not part of the contract and is never returned. Do not infer it from keys.
- **Keys are not database ids and not column names.** A dotted key such as `section.name` is only an identifier.
- **`result_type_id` is not exposed.** Use `result_types[].key`.
- **Control-list contents are not provided here**, only their names. The [`labels`](#what-labels-holds) of `POST /api/qa/results/details` give the text of the option ids a result holds, and nothing else of the list.
- **A label is display text, not a key.** Do not store it as an identifier, join on it, compare it across years or parse it (for example by splitting on ` - `). Texts can change when PRMS data or the form changes; the option id in `values` is the stable reference.
- **`null` in `labels` means "no label for this id"**, not "empty" and not an error: the id has no row, or its text is blank, or (for a constant list) it is not a listed value. The id stays in `values`.
- **A label is the stored text as-is.** A text that holds `<` (for example a result title such as "yield < 5 t/ha") is returned unchanged, and the server adds no markup. Escape it when you render it.
- **Ids are matched the way the database matches them.** Matching is case-insensitive, and an id stored with trailing spaces gets `null`. Do not rely on two ids that differ only in case having different labels.
- **An inactive option still has its label.** `labels` does not say whether an option is currently offered by the form.
- **`labels` holds only what the result holds.** An id in no returned `values` has no entry, and a list that the result does not use is absent, not empty.
- **The catalog is not exhaustive of PRMS columns.** Fields that are internal, audit-only or derived are intentionally absent; fields that are for QA but not yet described are also absent (see [known gaps](#known-gaps)). Absence from the catalog does not mean absence from PRMS.
- **No result values** flow through this endpoint; they flow through the [results feed](#results-feed).
- **Order is meaningful only as sorted by the API** (section `order`, then field `order`); do not depend on key spelling for ordering.

---

## Catalog at revision 38 (2026.38)

Counts measured on the code catalog on 2026-10-09 (the same data the endpoint returns); revision 31 (QRF-T-9) changes no count, only value bindings; revision 33 (IFC-T-6) adds 4 subfields (2 per Innovation Use actor list) and 4 conditional subfield requirements; revision 34 (ITD-T-2) removes the team diversity field (1 field, 2 subfields, 2 conditional subfield requirements); revision 36 (P2-3939) adds 3 fields (all `number`: 1 for `innovation_use`, 2 for `innovation_package`), 2 subfields, 2 conditional field requirements and 2 conditional subfield requirements; revision 37 (IU26-T-15) removes 1 field (`innovation_use.current_use_update.new_users_added`) and adds 6 optional `number` subfields (`new_users`, 3 on `innovation_use.current_use` and 3 on `ipsr_step_3.core.current_use`); revision 38 (P2-4108) changes no count, only the value binding of the five impact-area component fields; counts below updated by hand:

| Item | Count |
|---|---|
| Result types | 9 |
| Sections | 25 |
| Catalogued fields (top level) | 162 |
| Catalogued subfields | 259 (of which 32 at the second level) |
| Fields with `required: true` (unconditional) | 53 |
| Fields with a conditional requirement (`required: false` plus `required_when`) | 49 |
| Subfields with `required: true` / with a conditional requirement | 64 / 74 |
| Fields by type | `single_select` 36 · `multi_select` 16 · `boolean` 25 · `text` 21 · `list` 46 · `number` 16 · `object` 2 · `date` 1 |
| Fields applying to every type (`["*"]`) | 30 |
| Fields naming a result type explicitly (the `["*"]` fields above are not repeated here) | `innovation_development` 39 · `innovation_use` 41 · `innovation_package` 37 · `knowledge_product` 39 · `capacity_sharing` 21 · `policy_change` 20 · `other_outcome` 13 · `other_output` 13 · `impact_contribution` 13 |
| `PENDING_CATALOG` entries (columns known, for QA, not yet described) | 52 columns across 14 in-scope tables |
| `NOT_FOR_QA` entries (columns that are never for QA, each with a reason) | 377 columns |

`PENDING_CATALOG` and `NOT_FOR_QA` are internal PRMS lists enforced by an automated completeness check: a column of an in-scope table that is in neither list and bound to no field fails the build. Only their counts are public.

The first boot of this revision wrote 9 result types, 21 sections and 167 field rows (106 fields + 61 subfields) plus 1 version row (revision 5, before the `toc_alignment` merge: see the change log); a second boot changed nothing.

---

## Results feed

Two read-only routes bring result **values** to QA: a paginated list of the results that are ready for QA, and a batch read of the catalog fields of chosen results. Spec: `docs/specs/quality-assurance/qa-results-feed/`. Everything below is what the shipped code does.

(Program codes and ids in the examples are illustrative.)

The flow: list (`GET /api/qa/results`), then read the values of the ids you want (`POST /api/qa/results/details`), then keep the keys and shapes of the [catalog](#response-shape) as the dictionary of what you received.

### Routes

| Item | `GET /api/qa/results` | `POST /api/qa/results/details` |
|---|---|---|
| Purpose | Eligible results of one phase year, paginated | Values of up to 50 results, for the fields you name |
| Input | Query string | JSON body |
| Success | **200** | **200** (a read, not a 201); ineligible ids are part of the body |
| Auth | Header `x-api-key`, as in the [catalog endpoint](#endpoint) | Same |
| Permission of the key | `/api/qa/results` | `/api/qa/results/details` |
| Body of a 200 | Returned as-is (no `{ response, statusCode }` wrapper) | Same |

Each route is registered in CLARISA on its own: a key granted `/api/qa/catalog` only is a **401** on both results routes. CLARISA must answer `endpoint_allowed: true` for the route called, which requires the route in the key's CLARISA `allowed_endpoints`; a valid key without that grant is a 401, so a key valid for another platform or for the bilateral routes does not pass. The PRMS user header `auth` is not accepted. Neither route is rate limited by PRMS.

```
GET /api/qa/results?phase_year=2026&program_ids=5,7&result_type_keys=policy_change&page=1&page_size=100
x-api-key: <CLARISA key registered for QA>

POST /api/qa/results/details
x-api-key: <CLARISA key registered for QA>
{ "phase_year": 2026, "result_ids": [900001, 900002], "field_keys": ["general.title"] }
```

### Which results are eligible

Both routes apply the **same** rule. A result is eligible for a `phase_year` only when all of these hold:

| # | Condition | `not_eligible` reason when it fails (details route) |
|---|---|---|
| 1 | The result exists and is active (a soft-deleted result counts as not existing) | `not_found` |
| 2 | Its status is **Submitted** | `not_submitted` |
| 3 | Its phase has that `phase_year` (Reporting and IPSR versions of the year both count, subject to OQ-4 of the spec) | `other_phase` |
| 4 | It is a W1/W2 result (not bilateral or SGP-02) | `not_w1w2` |
| 5 | Its result type has a catalog key. Capacity change and Complementary innovation have none | `type_not_catalogued` |
| 6 | It has an active **lead program** | `no_lead_program` |

`type_not_catalogued` and `no_lead_program` are the two conditions beyond status, phase and source.

### `GET /api/qa/results`

| Query | Type | Rule |
|---|---|---|
| `phase_year` | integer, **required** | 2000 to 2100. Never defaulted from the clock or the open phase. |
| `program_ids` | comma-separated integers | Optional. CLARISA ids, each 1 to 2 147 483 647. Matches the **lead** program only. Absent or empty = no filter. An unknown program is an empty page, not an error. |
| `program_codes` | comma-separated strings | Optional (v1.34). Program official codes, for example `SP01,SP06`, each at most 32 characters. Matches the **lead** program only, like `program_ids`. Absent or empty = no filter. An unknown code is an empty page, not an error. |
| `result_type_keys` | comma-separated strings | Optional. Keys of `result_types[]` of that year's catalog. Absent or empty = no filter. |
| `page` | integer | Optional, default 1, range 1 to 1 000 000. |
| `page_size` | integer | Optional, default **100**, range 1 to **200**. |

With more than one filter present the result is their intersection; `program_ids` and `program_codes` together keep only results whose lead program matches both. The order is total and fixed: `submitted_at` ascending, then `result_id` ascending, so a result never moves between pages of identical calls. `submitted_at` is the latest active submission of the result. A result with no submission history has `submitted_at: null` and sorts **first** in the ascending order (MySQL puts `NULL` first).

```json
{
  "phase": 2026,
  "page": 1,
  "page_size": 100,
  "total": 1,
  "breakdown": {
    "by_program": [ { "clarisa_id": 5, "code": "SP05", "count": 1 } ],
    "by_result_type": [ { "key": "policy_change", "count": 1 } ]
  },
  "items": [
    {
      "result_id": 900001,
      "result_code": 5120,
      "program": { "clarisa_id": 5, "code": "SP05" },
      "result_type_key": "policy_change",
      "submitted_at": "2026-09-30T14:03:12.000Z",
      "is_replicated": false
    }
  ]
}
```

| Property | Type | Meaning |
|---|---|---|
| `phase` | integer | The requested `phase_year`. |
| `page`, `page_size` | integer | Echo of the effective values (defaults applied). |
| `total` | integer | Count of the **filtered** eligible set, independent of `page`. |
| `breakdown` | object | Counts of the filtered set: `by_program` and `by_result_type`. |
| `by_program` | array | One entry per lead program, ordered by `code`: `clarisa_id` (CLARISA id), `code`, `count`. |
| `by_result_type` | array | One entry per result type: `key` (catalog key), `count`. Do not rely on its order. |
| `items[].result_id` | integer | PRMS result id. The id `details` takes. |
| `items[].result_code` | integer | The result code people see in URLs and tickets. It is **not** the id. |
| `items[].program` | `{ clarisa_id, code }` | Lead program. |
| `items[].result_type_key` | string | Catalog key, never the PRMS `result_type_id`. |
| `items[].submitted_at` | string or null | ISO-8601 UTC. `null` only for a Submitted result with no submission history. |
| `items[].is_replicated` | boolean | `true` when the result is a replicated one, `false` otherwise (a null column reads as `false`). Always present. |

A page past the end is a **200** with `items: []` and the real `total`. A filter that matches nothing is a **200** with `total: 0`, empty `items` and empty `breakdown` arrays.

### `POST /api/qa/results/details`

| Body | Type | Rule |
|---|---|---|
| `phase_year` | integer, **required** | 2000 to 2100. Must be a JSON number. |
| `result_ids` | integer[], **required** | 1 to **50** entries, each 1 to 2 147 483 647 (`result_id`, not `result_code`). The bound counts the array **as sent**: duplicates still count, then are answered once. |
| `field_keys` | string[], optional | **Top-level** catalog keys. At least one entry, each at most 200 characters. `[]` is a 400. A subfield key (`directory_user`) or an unknown key is a 400 that names it. Absent = every applicable field. |

An unknown property of the body is ignored.

Example for `phase_year` 2026, `result_ids` `[900001, 900002, 900003]` and `field_keys` `["general.status", "geo.scope", "geo.regions", "capacity_sharing.length_of_training", "policy_change.policy_type", "policy_change.amount_status"]`. All data is synthetic, and the label texts are illustrative: read the real ones from your own call.

```json
{
  "phase": 2026,
  "catalog_version": "2026.38",
  "results": [
    {
      "result_id": 900001,
      "result_code": 5120,
      "result_type_key": "capacity_sharing",
      "values": {
        "general.status": 3,
        "geo.scope": 2,
        "geo.regions": [202, 999],
        "capacity_sharing.length_of_training": { "value": 4, "degree": 2 }
      },
      "labels": {
        "result_statuses": { "3": "Submitted" },
        "geographic_scopes": { "2": "Regional" },
        "regions": { "202": "Sub-Saharan Africa", "999": null },
        "capdev_training_lengths": { "4": "Long-term" },
        "capdev_degrees": { "2": "Master" }
      }
    },
    {
      "result_id": 900002,
      "result_code": 5121,
      "result_type_key": "policy_change",
      "values": {
        "general.status": 3,
        "geo.scope": 1,
        "geo.regions": [],
        "policy_change.policy_type": 1,
        "policy_change.amount_status": "2"
      },
      "labels": {
        "result_statuses": { "3": "Submitted" },
        "geographic_scopes": { "1": "Global" },
        "policy_types": { "1": "Program, budget or investment" },
        "policy_amount_statuses": { "2": "Estimated" }
      }
    }
  ],
  "not_eligible": [ { "result_id": 900003, "reason": "not_submitted" } ]
}
```

In this example the details log line would read `labels=10`: six pairs in the first result and four in the second (the shared status counts once per result). `catalog_version` is the value the endpoint returns at revision 34.

| Property | Type | Meaning |
|---|---|---|
| `phase` | integer | The requested `phase_year`. |
| `catalog_version` | string | **Equal** to `catalog_version` of `GET /api/qa/catalog?phase_year=` for the same year. A different value means your copy of the catalog is stale; reload it. |
| `results` | array | Eligible ids, in request order, each id once. |
| `results[].result_id`, `result_code`, `result_type_key` | integer, integer, string | As in the list item. |
| `results[].values` | object | Keyed by catalog field key (top level). |
| `results[].labels` | object | The display text of the option ids in this result's `values`, grouped by control list: `{ "<list>": { "<id>": "<label>" or null } }`. Always present; `{}` when `values` holds no option id. See [What `labels` holds](#what-labels-holds). |
| `not_eligible` | array of `{ result_id, reason }` | Every requested id that is not eligible, in request order, each id once. |

`not_eligible[].reason` is a **closed** list, evaluated in the order of the [eligibility table](#which-results-are-eligible) (the first failing condition wins): `not_found`, `not_submitted`, `other_phase`, `not_w1w2`, `type_not_catalogued`, `no_lead_program`. A new reason is an additive change recorded in the change log. An ineligible id never fails the batch.

A database read that fails is **not** a per-id reason: it fails the **whole batch** with a generic **500** (`The QA results could not be read`). No table, column, SQL or id appears in it. Retry the batch; do not infer that one of the ids is at fault.

#### What `values` holds

- `values` holds every field that is valid in the `phase_year` **and** applies to the result's type (`result_types` contains it or `*`), narrowed to `field_keys` when given. A requested key that does not apply to a result's type is **absent** from that result's `values`; it is not `null`.
- A field with no stored value is **present**, never omitted. Its empty value depends on its shape: `null`; `[]` for `multi_select` and `list`; and, for a scalar type that declares subfields, `{ "value": null, "<subfield key>": null or [] }`, **never a bare `null`** (for example `general.lead_contact_person` with nothing stored is `{ "value": null, "directory_user": null }`). Absent keys therefore mean "does not apply"; an empty value (`null`, `[]` or that object) means "applies, no value".
- Objects carry only catalog keys at every depth, plus the single key `value` defined below.

| Catalog `type` | Value in `values` |
|---|---|
| `text` | string or `null` |
| `date` | string or `null`: `YYYY-MM-DD` for a date, ISO-8601 UTC for a date-time |
| `number` | number or `null` |
| `boolean` | boolean or `null` |
| `single_select` | the option id as stored (number, or string for a control list with text ids) or `null`. The contents of the control list are not served; the text of the id is in [`labels`](#what-labels-holds). |
| `multi_select` | array of option ids, each as stored (number, or string for a control list with text ids); `[]` when none |
| `list` | array of objects, one per element, keyed by subfield key; `[]` when none |
| `object` | object keyed by subfield key (no `value` key), or `null` when nothing is stored. At revision 31 two fields use it: `knowledge_product.accessibility_cg` and `knowledge_product.altmetric` |
| A **scalar** type with subfields | `{ "value": <scalar>, "<subfield key>": … }`; no stored value is `{ "value": null, "<subfield key>": null or [] }`, never bare `null` |

A scalar field that declares subfields (`text`, `date`, `number`, `boolean`, `single_select`) never returns the bare scalar. Its scalar is under `value`, and each subfield is keyed by its own key and shaped by its own type. Capacity sharing is the example: `capacity_sharing.length_of_training` returns `{ "value": 4, "degree": 2 }`.

#### What `labels` holds

`labels` makes `values` readable without a second call. Each option id found in a result's `values` is looked up in the label table of its control list, and the result carries `{ "<list>": { "<id>": "<label>" or null } }`.

- **Per result, and only what the result holds.** A result's `labels` has only the lists and ids present in that result's own `values` (as returned: `field_keys` and the result type already applied), at every depth, including subfields and list elements. A result whose `values` holds no option id has `labels: {}`; the property is never absent.
- **Keys are strings.** A numeric id `4` is the key `"4"`; a text id (`CENTER-02`, `households`, `"2"`) is the key as sent in `values`.
- **`null` means the id has no label.** The id is kept, never dropped. The reasons are in the last column of the [label table](#label-rules-per-list).
- **`values` is unchanged.** Ids stay in `values`; `labels` is additive, and `catalog_version` does not move.
- **One text per (list, id).** It is the option's canonical 2026 form text: the name the form shows, without decorations the form adds in some places only (ids, ISO codes, definitions, position numbers, program-specific prefixes), and with the composition the form uses consistently (a result is `code - title`). The label table names, per list, the places where the form shows something else.
- **One batch, no per-id reads.** The labels of a batch are read in one statement per source and are counted in the `statements=` of the log line. The count depends on the lists the batch touches, never on the number of ids or results.
- **A failed read fails the batch.** A label read that fails is the same generic **500** as any other read failure; no partial `labels` is returned.

The details log line is `route=<route> year=<year> eligible=<n> not_eligible=<n> statements=<n> labels=<n> duration_ms=<n>`. `labels=` is the sum over results of the (list, id) pairs each result holds, so an id that two results share counts once per result. It never logs an id, a field key or a label.

#### Label rules per list

One row per control list (55 for 2026). Kinds:

- `constant`: text that exists only in the form (or in a constant the form reads), mirrored by the server;
- `table`: one PRMS or CLARISA table, read by id;
- `chained`: a second table is read through a link of the first;
- `toc`: a table of the Theory of Change database.

No source filters on an active or deleted flag: an inactive option still has its label. Labels are the stored text as-is, trimmed and composed; the server adds no markup. Storage names are not part of the contract, so the rules name the content, not the columns.

| List | Kind | Label | The form shows something else | `null` when |
|---|---|---|---|---|
| `countries` | table | CLARISA country name | The dropdown prefixes the ISO2 code | no row, or blank text |
| `regions` | table | CLARISA region name, keyed by the UN M49 code | — | no row, or blank text |
| `subnational_areas` | table | First non-blank of name, local name, romanization name; keyed by the CLARISA code (text) | The form appends the other names | no row, or blank text |
| `geographic_scopes` | constant | 1 Global · 2 Regional · 3 Country · 4 Country · 5 Sub-national · 50 This is yet to be determined | The server folds 4 into 3 on read; the CLARISA name of 4 is not used | id not in the constant |
| `extra_geographic_scopes` | constant | Same constant as `geographic_scopes` (the field only holds 1 to 5) | As `geographic_scopes` | id not in the constant |
| `ipsr_geographic_scopes` | constant | Same constant as `geographic_scopes` | As `geographic_scopes` | id not in the constant |
| `institutions` | table | CLARISA institution name | The selects show `(Id:n) ACR - name - HQ country` (capacity development, policy change, lead partner, knowledge product partner) | no row, or blank text |
| `institution_types` | table | CLARISA institution type name, keyed by its code | A sub-type id appears in the form's Sub-type select | no row, or blank text |
| `partner_delivery_types` | constant | 1 Scaling · 2 Demand · 3 Innovation · 4 Other | — | id not in the constant |
| `centers` | chained | `acronym - name` of the center's institution; the id is the CLARISA center code (text), read in two steps | 2026 chips show the acronym; IPSR chips show the name | center code unknown, center without an institution, or blank text |
| `initiatives` | table | `official code - name` | The Submitter select adds the short name | no row, or blank text |
| `projects` | table | Full name, falling back to the short name when blank | The investment tables show the short name; contributors appends ` (Center: …)`; the dropdown text comes from the ToC | no row, or blank text |
| `innovation_types` | table | CLARISA innovation type name, keyed by its code | The select adds the definition | no row, or blank text |
| `innovation_characteristics` | table | CLARISA innovation characteristic name | The select adds the definition | no row, or blank text |
| `innovation_use_levels` | table | Use level name by id. Repeated level rows carry the same name as the base row (checked on test and prod) | The IPSR workshop table shows the list position, not the name | no row, or blank text |
| `use_levels` | table | Same source and rule as `innovation_use_levels` | As `innovation_use_levels` | no row, or blank text |
| `readiness_levels` | table | Readiness level name by id | The IPSR workshop table shows the list position, not the name | no row, or blank text |
| `results` | table | `result code - title`; the title is the stored text as-is | Linked results prefix `(ACR - year)` and the type; IPSR cards show the title only | no row, or blank text |
| `qa_innovation_dev_results` | table | Same rule as `results` | As `results` | no row, or blank text |
| `ipsr_bundle_candidates` | table | Same rule as `results` | As `results` | no row, or blank text |
| `users` | table | Trimmed `first name last name` (person-bearing) | — | no row, or both names blank |
| `directory_users` | table | Directory display name; never the email (person-bearing) | The form adds `mail - title` on a second line, and falls back to the free text when the directory user is inactive | no row, or blank text |
| `result_types` | table | Result type name, except id 9, which is "Impact result" (the form's own text) | The IPSR card shows "Created in IPSR" or "PRMS result" | no row, or blank text; never for id 9 |
| `result_statuses` | table | Result status name | — | no row, or blank text |
| `result_levels` | table | Result level name | The type-9 header shows `Impact · Impact Area …` | no row, or blank text |
| `discontinued_reasons` | table | Reason text | The form hides a reason that is inactive or from another generation; the id still gets its label | no row, or blank text |
| `tag_levels` | table | Tag level title | The segmented control prefixes a digit 0 to 2 (id minus 1) | no row, or blank text |
| `impact_area_components_gender` | table | Impact-area component name. The list holds only the Gender components (1 Gender equality, 2 Youth, 3 Social Inclusion), and the field only returns those ids | — | no row, or blank text |
| `impact_area_components_climate` | table | As `impact_area_components_gender`, for the Climate components (4 Adaptation, 5 Mitigation) | — | no row, or blank text |
| `impact_area_components_nutrition` | table | As `impact_area_components_gender`, for the Nutrition components (6 Nutrition, 7 Health, 8 Food Security) | — | no row, or blank text |
| `impact_area_components_environmental` | table | As `impact_area_components_gender`, for the Environmental components (9 Environmental health, 10 Biodiversity) | — | no row, or blank text |
| `impact_area_components_poverty` | table | As `impact_area_components_gender`, for the Poverty components (11 Poverty Reduction, 12 Livelihoods, 13 Jobs) | — | no row, or blank text |
| `question_options_gesi_stage` | table | Question text of the answer option | The `related_to` ids differ per environment (known gaps 15 and 18) | no row, or blank text |
| `question_options_risk_stage` | table | Same rule as `question_options_gesi_stage` | As `question_options_gesi_stage` | no row, or blank text |
| `question_options_ipr` | table | Same rule as `question_options_gesi_stage` | As `question_options_gesi_stage` | no row, or blank text |
| `policy_related_questions` | table | Same rule as `question_options_gesi_stage` | As `question_options_gesi_stage` | no row, or blank text |
| `policy_types` | table | CLARISA policy type name | — | no row, or blank text |
| `policy_stages` | table | CLARISA policy stage name | The select adds ` - definition` | no row, or blank text |
| `policy_amount_statuses` | constant | 1 Confirmed · 2 Estimated · 3 Unknown; the id is the stored text "1" to "3" | — | any other stored text |
| `assessed_workshop_options` | table | Option name | — | no row, or blank text |
| `complementary_functions` | table | Function name | — | no row, or blank text |
| `complementary_innovation_enabler_types` | table | Enabler group name | The level-0 parent's group is shown as a header | no row, or blank text |
| `actor_types` | table | Actor type name | — | no row, or blank text |
| `actor_count_unit` | constant | households "Households" · individuals "Individual actors" | — | id not in the constant |
| `actor_use_nature` | constant | information_received "Actors who received information, advice or inputs" · innovation_applied "Actors who applied the innovation" | — | id not in the constant; the field is required for every actor type, not only Farmers (2026.35) |
| `capdev_training_lengths` | table | Capacity-development term name, read from the normalized value (length 4 is "Long-term") | — | no row, or blank text |
| `capdev_degrees` | table | Same source as `capdev_training_lengths` (1 PhD, 2 Master) | — | no row, or blank text |
| `capdev_delivery_methods` | table | Delivery method name | — | no row, or blank text |
| `evidence_sources` | constant | 0 Link · 1 Upload file | — | id not in the constant |
| `melia_types` | table | CLARISA MELIA study type name | — | no row, or blank text |
| `toc_melia_studies` | toc | MELIA study title, matched on the ToC text id; rows sharing an id carry equal titles (checked on test and prod), the lowest primary key is read | — | no row, or blank text |
| `toc_levels` | constant | 1 High Level Output · 2 Intermediate Outcome · 3 2030 Outcome | AVISA uses other names on the result's own mappings ([known gap 20](#known-gaps)) | id not in the constant |
| `eoi_outcomes` | toc | ToC result title | — | no row, or blank text |
| `toc_results` | toc | ToC result title | Levels 1 and 2 prefix the work-package acronym | no row, or blank text |
| `toc_results_indicators` | toc | Indicator description, matched on the node's related id or on the row id; when several rows match, the active row first, then the lowest primary key ([known gap 22](#known-gaps)) | A legacy numeric id shows nothing in the form | no row, or blank text |

#### Capacity sharing: normalization applied

[Known gap 17](#known-gaps) is **applied by the feed**: the raw stored value is normalized before it is returned, so the `visible_when` of `degree` holds on what you receive.

| Stored raw value | `value` | `degree` |
|---|---|---|
| 1 (PhD) or 2 (Master) | 4 (Long-term) | the stored 1 or 2 |
| 3 (Short-term) or 4 (Long-term) | the stored value | `null` |
| none | `null` | `null` |

#### Question answers and stored NULL

- **Question-backed fields read only the answers to their own question.** `innovation_dev.gesi_stage`, `innovation_dev.risk_stage` and `innovation_dev.ipr_consideration` bind to the result's active, ticked answers. A binding whose field names a **closed** control list reads only the rows whose value is one of that list's ids (an `IN (...)` term of the same batched statement, QRF-DD-13), so an answer to another question is never returned as the value. A result with no answer to the question has `null` (`[]` for `actions`).
- **`linked.has_innovation_link` stays `null` when the stored value is NULL.** The 2026 form shows a stored NULL as "No" (the client model defaults it to `false`); the feed sends `null`, the stored value, not the form's display. Read `null` as "not answered", and do not treat it as `false`.

### Errors

| Case | Status |
|---|---|
| `x-api-key` missing, unknown, expired, or without the permission of that route (`endpoint_allowed` not `true`) | **401** (generic body). Authentication runs before validation. |
| `phase_year` missing, not an integer, or outside **2000 to 2100** | **400** |
| `page`, `page_size`, `program_ids`, `program_codes`, `result_ids` or `field_keys` outside the ranges above | **400** |
| `result_type_keys` with an unknown key | **400** naming the keys |
| `field_keys` with an unknown or non-top-level key | **400** naming the keys |
| `phase_year` in range with no catalog (for example 2023, 2025) | **404**, the same as `/api/qa/catalog` |
| A read failed | **500**, generic message |

Notes:

- **The range differs from the catalog endpoint.** `phase_year=1999` is a **400** on the results routes and a **404** on `/api/qa/catalog`. A year in 2000 to 2100 with no catalog is a 404 on all three.
- The 404 comes before the key checks: an unknown `result_type_keys` or `field_keys` value on an uncatalogued year answers 404.
- Error bodies use the standard PRMS error envelope; they are not part of the feed shape.

### Person-bearing keys

The feed returns a field only when you request it, but without `field_keys` it returns every applicable field. These top-level keys hold or point to a person; request them knowingly. Derived by searching `CATALOG_FIELDS` (key and label, every subfield level) for person, contact, author, email, name, facilitator, developer, collaborator, user and submitter terms, then keeping the ones that hold a person.

| Key | Holds | Value | Label in `labels` |
|---|---|---|---|
| `general.lead_contact_person` | The lead contact's name or email as entered, plus `directory_user` (id of the directory user) | `{ "value": text, "directory_user": id }` | `directory_users` (the id of `directory_user`; the free text `value` has no label) |
| `general.created_by` | The user who created the result | user id | `users` |
| `innovation_dev.developers` | Free text: names or emails | text | — |
| `innovation_dev.collaborators` | Free text: names, emails and affiliations | text | — |
| `ipsr_step_1.workshop_facilitators` | Facilitators: `first_name`, `last_name`, `email` | list | — |
| `knowledge_product.authors` | Author names (public CGSpace data) | list (`name`) | — |

The `users` and `directory_users` lists in [`labels`](#what-labels-holds) identify people (the person's name; never an email). They appear only when the field that holds the id is returned: `users` with `general.created_by`, `directory_users` with `general.lead_contact_person`. With `field_keys` that names neither, `labels` holds neither list; without `field_keys`, both fields are returned and so are both lists.

`contributors.submitter` is a program, not a person, and the author affiliations of `partners.kp_author_affiliations` are institutions. Neither is listed.

## Intake and release

Two write routes let QA mark results In QA and end that review. Spec: `docs/specs/quality-assurance/qa-intake/`. Everything below is what the shipped code does. (Ids and codes in the examples are illustrative.)

The flow: read the feed, **intake** the results you will review (`POST /api/qa/results/intake`), then **release** each one with an outcome (`POST /api/qa/results/release`).

**What PRMS does:** intake sets a result's In QA flag; release clears it and, for `qaed`, moves the result to Quality Assessed. While the flag is set, the program cannot unsubmit the result (see [Unsubmit while In QA](#unsubmit-while-in-qa)). The calls write nothing else.

### Write routes

| Item | `POST /api/qa/results/intake` | `POST /api/qa/results/release` |
|---|---|---|
| Purpose | Take a batch of eligible results into QA | End QA on a batch, one outcome per result |
| Input | JSON body | JSON body |
| Success | **200** (a write that answers 200, not 201); refused ids are part of the body | Same |
| Auth | Header `x-api-key`, as in the [catalog endpoint](#endpoint) | Same |
| Permission of the key | `/api/qa/results/intake` | `/api/qa/results/release` |
| Body of a 200 | Returned as-is (no `{ response, statusCode }` wrapper) | Same |

Each route is registered in CLARISA on its own: a key granted the feed routes only is a **401** here. CLARISA must answer `endpoint_allowed: true` for the route called, which requires the route in the key's CLARISA `allowed_endpoints`; a valid key without that grant is a 401, so a key valid for another platform or for the bilateral routes does not pass. The PRMS user header `auth` is not accepted. Neither route is rate limited by PRMS. The calling platform is the one CLARISA resolves from the key; the body never names it.

### Limits

| Limit | Value | Applies to |
|---|---|---|
| `phase_year` | integer, **2000 to 2100** | both routes |
| Batch size | **1 to 50** entries, counted as sent | `result_ids` (intake), `items` (release) |
| `result_id` / `result_ids` value | integer, **1 to 2147483647** | both routes |
| Unknown body key (for example `platform_id`) | **400**, never silently dropped | both routes |

### Request

```
POST /api/qa/results/intake
x-api-key: <CLARISA key registered for QA>
{ "phase_year": 2026, "result_ids": [900001, 900002] }

POST /api/qa/results/release
x-api-key: <CLARISA key registered for QA>
{ "phase_year": 2026, "items": [ { "result_id": 900001, "outcome": "qaed" }, { "result_id": 900002, "outcome": "not_qaed" } ] }
```

| Property | Route | Type | Rule |
|---|---|---|---|
| `phase_year` | both | integer | Required. No catalog for that year: **404**, as `/api/qa/catalog` |
| `result_ids` | intake | integer[] | Required, 1 to 50. A repeated id is **not** an error: it is collapsed, the first appearance wins |
| `items` | release | object[] | Required, 1 to 50, unique by `result_id`. A repeated `result_id` is a **400** (not collapsed) |
| `items[].result_id` | release | integer | Required |
| `items[].outcome` | release | string | Required: `qaed` or `not_qaed` |

Outcomes:

| `outcome` | Effect |
|---|---|
| `qaed` | In QA flag cleared and the result moves to **Quality Assessed** |
| `not_qaed` | In QA flag cleared; the result goes back to the program and **stays Submitted** |

### Response

Every requested id is in exactly one list, in request order (for intake, after the duplicates are collapsed).

```
// intake, 200
{ "phase_year": 2026,
  "taken":     [ { "result_id": 900001, "result_code": 5001, "changed": true } ],
  "not_taken": [ { "result_id": 900002, "result_code": 5002, "reason": "not_submitted" } ] }

// release, 200
{ "phase_year": 2026,
  "released":     [ { "result_id": 900001, "result_code": 5001, "outcome": "qaed" } ],
  "not_released": [ { "result_id": 900002, "result_code": 5002, "reason": "not_in_qa" } ] }
```

| Property | Type | Meaning |
|---|---|---|
| `phase_year` | integer | Echo of the request |
| `taken[]` | list | Intake: results now In QA |
| `taken[].result_id`, `taken[].result_code` | integer | The result and its public code |
| `taken[].changed` | boolean | `true` when this call set the flag; `false` when the result was already In QA (nothing was written) |
| `not_taken[]` | list | Intake: results refused |
| `not_taken[].result_code` | integer or `null` | `null` only for `not_found` |
| `not_taken[].reason` | string | One of the intake reasons below |
| `released[]` | list | Release: results whose QA ended |
| `released[].outcome` | string | The outcome applied, `qaed` or `not_qaed` |
| `not_released[]` | list | Release: results refused |
| `not_released[].result_code` | integer or `null` | `null` only when the id has no row |
| `not_released[].reason` | string | One of the release reasons below |

### Reasons

**Intake** uses the feed's [eligibility rule](#which-results-are-eligible) and its reasons, checked in this order:

`not_found`, `not_submitted`, `other_phase`, `not_w1w2`, `type_not_catalogued`, `no_lead_program`.

**Release** needs only a result that is In QA, Submitted and in the requested phase. Reasons, checked in this order:

| Order | `reason` | When |
|---|---|---|
| 1 | `not_found` | The id does not exist or is not active |
| 2 | `other_phase` | Its phase is not `phase_year` (Reporting and IPSR versions of the year both count) |
| 3 | `not_in_qa` | It is not In QA |
| 4 | `not_submitted` | It is In QA but its status is not Submitted |

**`qaed` requires a prior intake.** A result reaches Quality Assessed only through intake: a release of a result that is not In QA is `not_in_qa`, whatever its status, for both outcomes.

### Idempotency and failure

- Repeating an intake is safe: a result already In QA comes back in `taken` with `changed: false` and nothing is written or audited for it.
- Repeating a release is safe: the first call clears the flag, so the repeat is `not_in_qa` for that result. Nothing is applied twice.
- Each call is **atomic**. If a write fails or the state changes under the call, the answer is a **500** with the fixed message `The QA change could not be applied`, and **nothing is changed** for any id in the batch. Repeating the same call is safe.
- Refusals (reasons above) are part of the 200 body, never a 4xx. The ids that qualify are still applied.

| Case | Status |
|---|---|
| `x-api-key` missing, unknown, expired, or without the permission of that route (`endpoint_allowed` not `true`) | **401** (generic body). Authentication runs before validation |
| Body outside the [limits](#limits), unknown key, unknown `outcome`, repeated `result_id` in `items` | **400** |
| `phase_year` in range with no catalog | **404**, the same as `/api/qa/catalog` |
| A write failed | **500**, message `The QA change could not be applied` |

### Audit

Every change writes one row to `result_qa_intake_log` in the same transaction. Nothing is audited for a result that did not change (`changed: false`) or was refused.

| Column | Holds |
|---|---|
| `id` | Row id |
| `result_id` | The result |
| `action` | `intake`, `release_qaed` or `release_not_qaed` |
| `phase_year` | The year of the call |
| `platform_id` | The platform CLARISA resolved from the key |
| `platform_acronym` | Its acronym |
| `created_date` | Database clock at the write |

The audit stores the platform, never a person and never the key.

### Unsubmit while In QA

While a result is In QA in an open phase, the program cannot unsubmit it. Both unsubmit flows (Reporting and IPSR) answer **409** with the message `This result is under QA review and cannot be unsubmitted until QA releases it.`, and the result is not changed. The client shows that message in the unsubmit dialog. Once QA releases the result (`qaed` or `not_qaed`) the unsubmit works as before. A result that is In QA in a closed phase is not blocked.

---

## Known gaps

These are deliberate and tracked; each one is **additive** when resolved.

1. **`PENDING_CATALOG` (52 columns).** Fields that are for QA but cannot yet be described faithfully. They arrive in later revisions as new keys. Causes:
   - **Two-hop storage (REVIEW D2; the model supports parent-to-child table paths since v1.5, the fields arrive in later revisions):** values that reach the result through a parent row (budget rows of the innovation package; those of innovation use were resolved in v1.14, those of IPSR step 4 in v1.25, complementary-innovation rows, and similar; the indicator and target of each ToC mapping and the partner roles were resolved in v1.6).
   - **Nested lists (REVIEW D1):** the IPSR step 3 evidence lists were catalogued in v1.24 (QAC-T-30); the level gate of those lists is stated since v1.36 (P2-3939), except for an unset (NULL) level (see the IPSR step 3 notes).
   - **IPSR sections validated by embedded SQL (REVIEW D16):** general information, contributors and links of the innovation package are catalogued only where inventoried.
   - **IPSR step 2.2 (REVIEW D19):** catalogued in v1.23 (QAC-T-29); the tab is administrator-only, which is not a data condition, so the catalog states it only in prose (see the IPSR step 2 notes).
   - **Optional / legacy columns** (no validation rule in 2026, or present only in 2025 data): added as optional fields or for a 2025 load.
2. **Subfield conditions (resolved in the model, v1.5).** Subfields may carry `required_when` / `visible_when`; the catalog content that uses them arrives per field in later revisions.
3. **Conditional requirements (resolved in the model, v1.5; transcription incomplete).** `required_when` and `visible_when` are returned wherever the catalog states them (see [display rules](#display-rules)); entries whose rule has not yet been transcribed still read `required: false` without a condition, so the absence of a condition does not prove that an entry is optional.
4. **Year coverage.** 2026 only.
   - **Question fields (innovation development).** `innovation_dev.gesi_stage`, `innovation_dev.risk_stage` and `innovation_dev.ipr_consideration` bind to the answered rows of the result's answers (one row per option marked, active). A row belongs to a question through the field's control list, by id: since QRF-T-9 (QRF-DD-13), the GESI stage (152..156), risk stage (157..161) and IPR (163..165) lists, whose ids the owner verified identical in test and prod on 2026-10-28. The feed applies the closed list as a row filter (see [Question answers and stored NULL](#question-answers-and-stored-null)).
5. **Live verification (2026-10-06, local instance, CLARISA test key with permission `/api/qa/catalog`):** `phase_year=2026` → 200 with the 2026.5 content (body identical to the committed catalog, apart from `generated_at`); `phase_year=2023` → 404; `phase_year=abc` → 400; no key, unknown key or user `auth` header → 401. Not yet verified on a deployed environment.
6. **Control-list contents are not served** by this endpoint. Narrowed by `labels` (v1.33): `POST /api/qa/results/details` returns the text of the option ids each result holds, not the full list of options, their order, definitions or the options a result did not choose.
7. **`visible_when` is not persisted in `qa_catalog_field`** (migration pending; the owner runs it). The endpoint serves it from the code catalog, so the response is correct; the stored catalog tables do not yet carry the rule.
8. **`partners.not_applicable` NULL versus `eq false`.** A never-answered `no_applicable_partner` (NULL) is neither `true` nor `false`: the live function treats NULL as failing (it requires an answer), while the catalog's `visible_when` / `required_when` on `partners.not_applicable = false` do not match NULL. A consumer must treat NULL as "answer missing" (invalid for a required field), not as "not applicable = false".
9. **Indicator rows of a ToC mapping (recorded, not filtered).** The typology and unit lookups of a mapping do not prefer the active indicator row: the client still shows inactive linked indicators, so the catalog does the same.

10. **`contributors.centers` over-required, `contributors.other_centers` under-required.** The form requires at least one contributing center; when the ToC returned no centers it asks for at least one entry in `contributors.other_centers` instead. The catalog returns `contributors.centers` as required and `contributors.other_centers` as optional, because "the ToC returned no centers" is reference data, not a catalog field. When the ToC returned no centers, at least one entry in `contributors.other_centers` satisfies the requirement, so an empty `contributors.centers` is not missing in that case.
11. **`innovation_use.current_use.yet_to_be_determined` and `innovation_use.projection_2030.yet_to_be_determined` stored as NULL.** A NULL means "not ticked" (the form loads NULL as false; the live validation reads it as 0), not a missing answer, although the entry is returned as `required: true`. The `visible_when` of the three lists of each block (`yet_to_be_determined` eq false) is read the same way: with a NULL tick the lists are shown. The same holds for `sex_and_age_disaggregation` of an actor: a NULL is "not ticked", so `women`, `women_youth`, `men` and `men_youth` (and `age_disaggregation_not_available`, whose `visible_when` is `sex_and_age_disaggregation` eq false) are shown and required, although the conditions say `eq false` and do not match NULL literally; read NULL as false.
14. **`innovation_use.investment.*` and `ipsr_step_4.*_investment`: `is_determined` NULL and elements without a budget row.** In the investment rows a NULL `is_determined` means "not marked yet to be determined" and must be read as false when evaluating `kind_cash`'s `required_when` (`is_determined` eq false); the live validation treats NULL and 0 alike (VIU:429-479). The condition vocabulary cannot negate `eq`, so the either-or (a value or "yet to be determined") is carried by `kind_cash` alone. The same reading applies to `ipsr_step_4.*_investment`. The row rule applies only to elements that HAVE an active budget row: an element with no budget row reads `kind_cash` and `is_determined` as null and must NOT be treated as missing (this holds for `innovation_use.investment.*` too). The inventory condition "row exists AND ..." (2026-B:347,351,354) is therefore a documented deviation: the model has no key to condition on budget-row existence.
12. **Requirements the form gates on data the catalog does not carry.** `general.merge_targets` / `general.split_targets` (a merge or split discontinuation reason is ticked; the reasons are matched by text and their ids are not a closed list), `innovation_use.current_use_update.new_users_added`, `innovation_use.current_use_update.use_expansion_narrative` and `innovation_use.projection_2030.justification` (shown only when the previous phase reported actors or the 2030 projection changed) are returned as optional.
13. **`general.discontinued_reasons.description`: visibility follows the form, the requirement follows the live function.** The text box is shown when the chosen option's `requires_description` flag is true, or, for a legacy row without the flag, when the `reason` is 6 (`needsDescription()` in the form). The catalog says so with `visible_when` `any[requires_description eq true, reason eq 6]`, where `requires_description` is a read-only boolean subfield (label "Requires a description", named for the column; the form shows no such control) read from the options table by the row's `reason`. It is required only on the row whose `reason` is 6 (the legacy 'Other'; live validation), so `required_when` stays `reason eq 6`. The 2026 'Other (please specify)' reason has a different id: the form shows its text box but marks it optional and the live validation does not read it, so no requirement applies to it. In 2026 a reason-6 row appears only on rows carried over from an earlier phase. For an innovation package the box is shown only for reason 12, its "Other" option (the IPSR options are 7-12 and carry no `requires_description` flag), so `visible_when` also names `reason eq 12`; the IPSR input is optional, so no requirement applies.
15. **`policy_change.actors_influenced` has no `visible_when`.** The form shows it only when the answer to `policy_change.related_to` is the option "The capacity development of key actors in a policy process" (the client compares the answer with question id 51). That id is environment-specific (test 51; prod options 49 and 50, no 51) and the options of `related_to` are matched by label, not by id, so the condition vocabulary cannot name it without inventing an id. With prod's `related_to` option ids (49 and 50, no 51) the form would never show "Number of key actors influenced" in prod; UNVERIFIED in prod (from inventory 2026-B:86). The field is returned always visible and optional; QA should treat it as applicable only for that option. **`policy_change.amount_status` option ids** (Confirmed 1, Estimated 2, Unknown 3) are hard-coded in the form; the column is free text, so the stored value is not guaranteed to be one of them.
16. **`knowledge_product.is_isi_cg` and `knowledge_product.accessibility_cg` are returned `required: false` although the live validation requires them.** For a knowledge product whose type is a journal article the live validation (function-stated) requires a non-blank ISI status and a non-blank accessibility (the stored value behind the `accessibility` subfield of `accessibility_cg`; the form shows the `open_access` text when there is one and otherwise derives it from `accessibility`). The type test is a text pattern match on the free-text knowledge product type, which `required_when` (equality and list membership only) cannot express, and the type is not a closed list; the form marks both fields not required. The live validation also reads only the metadata row whose source name contains `cgspace`, while the catalog's repository (CGSpace) variants read the first active metadata row, whatever repository it names (CGSpace, MELSpace, WorldFish DSpace); for a record of another repository the validation and the catalog can therefore disagree. A consumer should treat a missing value of either field as invalid for a journal article.

17. **`capacity_sharing.length_of_training` and its subfield `degree` both bind the raw `capdev_term_id`.** The form stores the degree when there is one and the length otherwise, so the raw value is read in both directions: a stored **1 or 2** means "Long-term (4) plus that degree" (read `length_of_training` as **4** and `degree` as the stored 1 or 2); a stored **3 or 4** is the length only and carries **no degree** (read `degree` as empty). The `visible_when` of `degree` (`length_of_training` eq 4) applies to this normalized reading, not to the raw column, and the results feed returns the normalized values (**applied** by `POST /api/qa/results/details`, v1.26; see [capacity sharing: normalization applied](#capacity-sharing-normalization-applied)). A consumer that reads the raw column and applies the catalog conditions to it gets a wrong answer for a stored 1 or 2.

18. **`policy_change.related_to` is not narrowed to its own question.** It binds to the answered rows of the result's answers, like the innovation development question fields, but its question ids differ by environment (the form's root question is 49 in test and 48 in prod), so no closed list can be declared for it. Until the ids are the same in every environment the feed returns the first active, ticked answer of the result for this field, which can belong to another question when the result stores several answers. Known gap, not fixed in QRF-T-9.
20. **AVISA ToC level names.** `toc_levels` uses the generic names (1 High Level Output, 2 Intermediate Outcome, 3 2030 Outcome). The AVISA program (SGP-02, initiative 41) uses other level names on the result's own ToC mappings; its levels are labelled with the generic names.
21. **Table-sourced text can drift.** Constants mirror the form and are checked against it. A table-sourced label is the stored text composed by a fixed rule, so an edit of the form's own composition, or of the stored text, changes what `labels` returns without any catalog change and without a `catalog_version` change. The places where the form shows something else are in the [label table](#label-rules-per-list).
22. **ToC indicator ids can carry several descriptions.** `toc_results_indicators` stores an id that can be a node's related id or a row id, and one related id can match several rows with different descriptions (on prod, 530 related-id groups have more than one row, 135 with differing descriptions, 20 of them among active rows). The label is the description of the active row first, then of the lowest primary key; no row is filtered out, so an id whose only rows are inactive still gets the inactive text. The pick is stable, not a statement that it is the description the form shows.
23. **Latency of `labels` is not measured.** prtest holds no eligible 2026 batch, so no before/after timing exists. The gate used instead is the statement count: the label reads add at most one statement per distinct source the batch touches (plus one for a chained list), equal for a batch of 1 and a batch of 50 over the same lists. Measure latency when an eligible batch exists.
24. **The statement count of a chained list is an upper bound.** `centers` is read in two steps; the second statement is skipped when no center code of the batch has an institution link, so "plus one per chained list" is the most a batch can add, not the exact count.
25. **Case-insensitive and trailing-space id matching.** Ids match the way the database matches them: `CENTER-02` and `center-02` find the same row, and an id stored with a trailing space gets `null` although the database comparison ignores it.

---

## Change log (maintainers)

| Date | Change |
|---|---|
| 2026-10-06 | **v1 — `GET /api/qa/catalog?phase_year=` introduced** (spec `quality-assurance/qa-field-catalog`, QAC-T-12). Content: phase 2026 (portfolio P25), `catalog_version` `2026.5`; 9 result types, 21 sections, 106 fields, 61 subfields; 146 `PENDING_CATALOG` and 363 `NOT_FOR_QA` internal entries (counts only). Authentication by CLARISA API key (`x-api-key`) with permission `/api/qa/catalog`. Status codes 200 / 400 / 401 / 404 (no empty 200). Additive-only from here. |
| 2026-10-06 | **v1.1 — 2026-10-06: `toc_alignment` and `linked_results` merged into `contributors_partners` (pre-release); result envelope fields added to general_information: result_code, result_type, result_level, created_by, created_date, status; catalog_version 2026.6.** The 4 `toc.*` fields (and their subfields) and the 2 `linked.*` fields keep their keys and move to section `contributors_partners` (order 30), now 19 sections (the standalone "Links to results" section ended in 2024; in 2026 the question lives inside that page, and Innovation use also shows it on its own page); field `order` inside it follows the client page. Subfields unchanged (61); top-level fields 106 → 112 and `NOT_FOR_QA` 363 → 357 columns (the six envelope columns are now bound). |
| 2026-10-07 | **v1.2 — 2026-10-07: `contributors.bilateral_projects` added (W3/bilateral projects per result); catalog_version 2026.7.** New optional `multi_select` in `contributors_partners` (order 8, control list `projects`, all result types, `required: false`), stored in `results_by_projects` (`project_id`, `is_active = 1`). Following orders in that section shift by one. Top-level fields 112 → 113; `PENDING_CATALOG` 146 → 144 columns. |
| 2026-10-07 | **v1.3 — 2026-10-07: `contributors.submitter` moved to `general_information` as 'Primary Program'; general_information reordered to the form order (tags interleaved with their impact-area components); catalog_version 2026.8.** Key, binding, type, control list (`initiatives`) and required flags unchanged; only `section`, `label` ("Submitter" → "Primary Program") and `order` change. `general_information` now orders result level, result type, Primary Program, title, description, lead contact person, each impact-area tag followed by its component field, result code, created by, creation date, status, then the annual-updating block; `contributors_partners` orders renumbered 1–14. Section and field totals unchanged. |
| 2026-10-07 | **v1.4 — 2026-10-07: `contributors.submitter` back in `contributors_partners` (form 'Submitter'); new `general.primary_program` in `general_information` mirroring it; catalog_version 2026.9.** `contributors.submitter` returns to `contributors_partners` as the first field (order 1, label "Submitter"; binding, type, control list and required flags unchanged); the other fields in that section are renumbered 2–15. New key `general.primary_program` (label "Primary Program", `single_select`, control list `initiatives`, all result types, `required: false`) at order 3 of `general_information`, with the same storage binding as `contributors.submitter` (it shows the same stored value). Pure addition plus a section move of an existing key. Top-level fields 113 → 114 (`single_select` 35 → 36; fields applying to every type 33 → 34). |
| 2026-10-07 | **v1.5 — 2026-10-07: model extension; response now carries `visible_when` / `required_when`; new field `general.is_replicated`; catalog_version 2026.10.** Fields and subfields may now carry `visible_when` and `required_when` (condition vocabulary `eq` / `in` / `not_null` with `all` / `any`; keys must exist in the same year's catalog, plus the single pseudo key `result_type`), subfields may nest one more level (maximum depth 2), and lookup values are described as read-only reference values. The response gains the optional properties `required_when`, `visible_when` (fields and subfields) and `subfields` (inside subfields), all omitted when absent; every existing field keeps its shape, so the change is additive (ADR-004). Fields whose `required_when` was already recorded internally (for example `toc.*`, `partners.*`, `linked.results`) now return it, which is why the revision moves 2026.9 → 2026.10: the content hash now also covers the response-projection version, so a change in what the endpoint returns always changes `catalog_version`. New key `general.is_replicated` (label "Is this a replicated innovation?", `boolean`, `innovation_development` and `innovation_use`, `required: false`) in `general_information` at order 25: the flag the annual-updating rules of `general.is_discontinued` and `general.discontinued_reasons` depend on, now a regular field instead of an internal pseudo-key. Top-level fields 114 → 115 (`boolean` 18 → 19). Storage bindings (table paths, lookups) remain internal. The statement that QA's unit of selection is the top-level field, and that the results endpoint returns the whole object, is now part of the contract. Spec `quality-assurance/qa-field-catalog`, QAC-T-14. |
| 2026-10-07 | **v1.6 — 2026-10-07: contributors & partners fully parametrized (owner field list); catalog_version 2026.11.** `contributors_partners` is renumbered 1–17 in the owner's form order: submitter, `toc.planned_result`, `toc.entries`, `toc.program_invested_financial_resources`, `toc.narrative`, `contributors.lead_center` (now before the centers), `contributors.centers`, `contributors.other_centers`, `contributors.science_programs`, `contributors.bilateral_projects`, `partners.not_applicable`, `partners.external_partners`, `partners.is_lead_by_partner`, `partners.lead_partner`, `linked.has_innovation_link`, `linked.results`, `partners.kp_additional_partners`. New keys: `contributors.other_centers` (label "Other(s) Contributing CGIAR Centers", `multi_select`, control list `centers`) and `contributors.science_programs` (`list`, depth 2: program, `from_toc`, the program's own "Can this result be mapped to a ToC KPI?" and its own ToC mappings). Pre-release meaning/type changes authorized by the owner: `contributors.centers` now holds only the centers that came from the ToC (the others are `contributors.other_centers`), and `partners.external_partners` changes from `multi_select` to `list` with subfields `institution`, `partner_type` and `partner_role`. `toc.entries` grows from 2 to 8 subfields (`level`, `toc_result` (label "Output/Outcome"), `hlo_statement`, `kpi`, `indicator_typology`, `unit_of_measurement`, `target`, `contribution_to_target`); the same 8 describe each science program's mappings. `visible_when` is returned for `toc.entries` (planned = true), `toc.program_invested_financial_resources` and `toc.narrative` (planned = false), `partners.external_partners` and `partners.kp_additional_partners` (not applicable = false), `partners.lead_partner` (led by a partner = true) and `linked.results` (linked = true), and on the subfields that depend on a previous choice (output/outcome after level, KPI after output/outcome, typology, unit, target and contribution after KPI). Subfield `required: true` marks the rules the live validation states (output/outcome, KPI, contribution > 0) and, for the program of a science program and the partner of an external partner, the identity of the element (always present); a rule only the client enforces (the level of a ToC mapping, the role of a partner) is not marked required. Top-level fields 115 → 117 (`multi_select` 22 → 22, `list` 14 → 16, fields applying to every type 34 → 36); subfields 61 → 82; `PENDING_CATALOG` 144 → 135 columns across 32 tables. Spec `quality-assurance/qa-field-catalog`, QAC-T-15. |
| 2026-10-07 | **v1.7 — 2026-10-07: review rework of the v1.6 contributors & partners content (QAC-T-15); catalog_version 2026.12.** the Science Program ToC answer and mappings now match the program's rows of THIS result only (they previously matched that program's rows in every result); `toc.entries`, `toc.planned_result`, `toc.narrative` and `toc.program_invested_financial_resources` read the submitter's ToC rows only, so the contributors' mappings are no longer repeated in `toc.entries`; the ToC target is chosen for the reporting year (the year part of the target date, which the ToC stores both as `YYYY` and as `YYYY-MM-DD`; when several target rows remain, the latest target date is taken) and the KPI-derived values (typology, unit, target) accept either identifier the ToC stores for a KPI; `level` and `partner_role` are no longer marked `required` (client-only rules); `contributors.submitter` and `general.primary_program` read the active submitter row only. The response shape is unchanged (no new properties); the only visible differences are the missing `required` flag on those two subfields (and the same two copies under each science program) and the new `catalog_version`. Storage bindings stay internal. |
| 2026-10-07 | **v1.8 — 2026-10-07: `general.reported_year` added to `general_information`; catalog_version 2026.13.** New `number` field "Reporting year" (applies to every result type, `required: true`, set by the system; value is the year itself, e.g. 2026) right after `general.status`; the following `general_information` fields move one position (orders stay contiguous 1–26). Pure addition: no key removed or changed, response shape unchanged. |
| 2026-10-07 | **v1.9 — 2026-10-07: condition semantics (owner amendment); catalog_version 2026.14.** The result-header condition key `result_type` is renamed `$result_type` (the `$` prefix is reserved for result header data; any other `$...` key is invalid); every condition `field` is documented by scope (sibling subfield inside subfields, top-level key outside); comparison is defined by the referenced field's type (`single_select` against the option id, `multi_select` only with `in`, `$result_type` against the type key) and `not_null` by type (`""` and `[]` are null, `false` and `0` are not); ids compared against a closed control list must exist in it; `general.is_discontinued` is relabelled to describe the stored value ("Is this innovation discontinued?", the inverse of the form question) and `general.primary_program` is documented as the same stored value as `contributors.submitter`. **Breaking for consumers that read `result_type` conditions:** the key is now `$result_type`. Pre-release change authorized by the owner (2026-10-07): the catalog has not been deployed or consumed by QA yet. Response shape unchanged; no field added or removed. |
| 2026-10-07 | **v1.10 — 2026-10-07: geographic location (Results) fully parametrized (QAC-T-16); catalog_version 2026.15.** `geo.countries` and `geo.extra_countries` change type `multi_select` to `list` (pre-release type change authorized by the owner; the keys, the stored rows and the control list of the country are unchanged): each element is a country (`country`, `single_select`, control list `countries`) with its sub-national areas (`subnational`, `multi_select`, control list `subnational_areas`, shown and required when the scope, or for `geo.extra_countries` the extra scope, is 5). The sub-national areas are a subfield; no `geo.subnational` / `geo.extra_subnational` key exists or is added. Every `geo.*` field now carries `visible_when` and `required_when` transcribed from the 2026 form, and the control list `geographic_scopes` is a closed list (1 Global, 2 Regional, 3 Country, 5 Sub-national, 50 To be determined, and the stored legacy id 4, which the live validation treats like 3). Corrections to earlier rules: `geo.regions_specified` is required only for scope 1 (scope 2 never leaves it unanswered); `geo.countries` is no longer required for scope 5 (the live validation accepts scope 5 with no country; its sub-national areas are checked per country); the extra-scope rows (`geo.extra_scope` and below) are nested in the extra block (main scope 2, 3, 4 or 5 and "other geographic areas" = Yes) and `geo.extra_regions` / `geo.extra_countries` count only active rows, as the main ones do. A consumer applying `subnational` as required must skip a country for which CLARISA lists no sub-national areas (reference data, not in the catalog). `geo.has_extra_scope` and below keep their order contiguous (1–11). IPSR geography is unchanged. Top-level fields 118 (unchanged); subfields 82 → 86; `list` 16 → 18, `multi_select` 22 → 20. |
| 2026-10-07 | **v1.11 — 2026-10-07: evidence (Results) fully parametrized (QAC-T-17); catalog_version 2026.16.** QA now receives all the data of each evidence item, not only what the green check requires. `evidence.items` keeps its key and gains subfields, each with `visible_when` / `required_when` transcribed from the 2026 form: `source` ("Source of the evidence", `single_select`, control list `evidence_sources`: 0 Link, 1 Upload file; not shown for knowledge products), `link` (shown and required when the source is 0), `is_public_file` (`boolean`, "Can this evidence be shared publicly?", upload only), `file_name` (`text`, the uploaded file's name, upload only), `file_url` (`text`, the uploaded file's repository link, upload only and required; it is delivered even when the file is private, and `is_public_file` tells the consumer how to treat it), `description` (`text`, optional) and the flags that say what the item supports: the five impact-area flags `gender_related`, `climate_related`, `nutrition_related`, `environment_related`, `poverty_related` (each shown when the matching General information tag, `general.gender_tag` ... `general.poverty_tag`, is 3, Principal) and the result-type flags `innovation_readiness_related` (innovation development), `innovation_use_related`, `policy_change_related`, `capacity_sharing_related`, `knowledge_product_related_flag`, `other_output_related`, `other_outcome_related` (each shown only for its own result type, `$result_type`). `link` and `file_url` hold the same stored value (for an upload the link IS the repository URL): read the one that matches `source`. Rules the model cannot express per item stay in the form and the live validation: each impact-area flag set to Principal needs at least one item carrying the flag, and an innovation development result with a readiness level above 0 needs one item flagged `innovation_readiness_related`; the readiness-level-0 exemption of the link is not expressed. List-level rules of the live validation that the per-item model cannot express: for an innovation development result at readiness level 0 with no tag set to 3, the whole evidence check (list and link) is skipped, and for capacity sharing the evidence is required whenever any tag is 3 (the list is otherwise optional for that type). A consumer must not read `evidence.items` being empty as a failure in those cases without applying them. A hidden field keeps its stored value and that value still counts when a condition is evaluated: for a knowledge product the `source` radio is not shown, but its stored value (0, Link) is what the conditions on `link` and `file_url` read. `is_public_file` and `file_name` come from the uploaded file's newest active row (one value per item). The IPSR step 3 evidence lists are not covered. Top-level fields 118 (unchanged); subfields 86 → 97; subfield types: `boolean` +7, `text` +3, `single_select` +1. `PENDING_CATALOG` 135 → 122 columns; `NOT_FOR_QA` 355 → 357 columns (SharePoint storage internals `document_id` and `folder_path`, which are not on the form and are not delivered). |
| 2026-10-07 | **v1.12 — 2026-10-07: innovation development (Results) fully parametrized (QAC-T-18); catalog_version 2026.17.** Every field of the 2026 innovation development form is described with `visible_when` / `required_when` taken from the form; `required` now follows what the form marks as required (a control the form shows as required is `required: true` even when the green check does not read it). New control lists: `question_options_team_diversity` (ids 113, 114, 115) and `question_options_team_diversity_actions` (ids 116 to 121) are closed lists, so a condition on them is checked against those ids; `question_options_gesi_stage`, `question_options_risk_stage` and `question_options_ipr` stay reference lists (their option ids are not the same in every environment: match options by label). Existing keys are unchanged. Changed rules: `innovation_dev.is_new_variety` is shown and required only when `innovation_dev.nature` is 12 (variety or breed); `innovation_dev.number_of_varieties` is shown when the nature is 12 and `is_new_variety` is true, and required when `is_new_variety` is true (a rule stated by the live validation, which requires a value above 0; the form marks it optional); on `innovation_dev.gesi_stage` and `innovation_dev.risk_stage` the existing subfield `not_applicable_reason` ("Why?") is shown and required only when the chosen option is "Not applicable", which a consumer decides from the new read-only subfield `option_label` (the label of the chosen option); on `innovation_dev.team_diversity` the subfield `actions` is shown and required when the answer is 113, and `other_text` is shown and required when action 121 (Other) is ticked; the requirement of `actions` is stated by the live validation and not marked by the form (for now `required` is the form's requirement together with the live validation's). New top-level fields (type `list`, optional, one element per active row): `innovation_dev.estimates_pooled` (Science Program/Accelerator pooled investment; subfields `program`, `kind_cash`, `is_determined`), `innovation_dev.estimates_non_pooled` (W3 or bilateral projects; subfields `project`, `kind_cash`, `is_determined`) and `innovation_dev.estimates_partners` (partners; subfields `institution`, `partner_type`, `kind_cash`, `is_determined`). `kind_cash` is the total value (in-cash + in-kind) and `is_determined` is true when the reporter marked it "yet to be determined"; neither is required by the live validation (a missing value counts as 0). Rules the model cannot express stay in the form: the form flags each investment row unless it has a value or "yet to be determined" (a row needs a value or "yet to be determined"), and the condition vocabulary cannot write it (`is_determined` is nullable and a condition cannot negate `eq`), so neither subfield carries a requirement; a consumer must not read an empty row as complete. The 2026 form has no follow-up questions to the intellectual property answer, so none are catalogued, and the fields removed from the 2026 form (anticipated users, user-need evidence, megatrends, scaling studies, reference materials) and the readiness-diminished notice (derived, not stored) are not catalogued. Contract rule (no new field): selecting a field includes the fields named in its `visible_when` (transitively), and subfields always travel with their parent. Top-level fields 118 → 121; subfields 97 → 109; field types: `list` +3; subfield types: `single_select` +4, `text` +2, `number` +3, `boolean` +3. `PENDING_CATALOG` 122 → 116 columns (the `kind_cash` / `is_determined` columns of the three budget tables are now bound); `NOT_FOR_QA` unchanged. |
| 2026-10-07 | **v1.13 — 2026-10-07: `required` follows the form in all Results sections already catalogued (QAC-T-19, owner decision, option B); catalog_version 2026.18.** `required` / `required_when` now state what the 2026 form requires together with what the live validation states (see [what `required` means](#what-required-means)). No key is renamed or removed. Fields whose requirement changed. General information: `general.primary_program` optional → required; new identity subfield `general.discontinued_reasons.reason` (the reason of each row, required, control list `discontinued_reasons`), and the subfield `general.discontinued_reasons.description` is required when `reason` is 6, i.e. only on the row of reason 6 (a rule stated by the live validation; the form marks the text optional). Contributors and partners: `contributors.submitter`, `contributors.lead_center` and `contributors.centers` optional → required (over-required: when the ToC returned no centers the form asks for at least one entry in `contributors.other_centers` instead, so an empty `contributors.centers` is not missing in that case); `partners.is_lead_by_partner` is required when `partners.not_applicable` is false or the result type is `knowledge_product`; `linked.has_innovation_link` was required only for `innovation_development` and is now required for every type except `innovation_use` and `innovation_package`; the subfield `partners.external_partners.partner_role` optional → required; the subfield `level` of `toc.entries` and of `contributors.science_programs.toc_entries` is required for every result type except `impact_contribution`. Geographic location: `geo.countries` and `geo.extra_countries` are now also required when the scope is Sub-national (5), as the form asks for at least one country there. Evidence: the `evidence.items` subfield `source` is required for every type except `knowledge_product`; `is_public_file` and `file_name` are required when `source` is 1 (Upload file). Innovation use: `innovation_use.current_use.yet_to_be_determined`, `innovation_use.projection_2030.yet_to_be_determined` and `innovation_use.use_level.innovation_use_level` optional → required; `innovation_use.use_level.readiness_level_explanation` is required when the use level is 5 to 9 (was 6 to 9); in the actors, organizations and measures lists of `current_use` and `projection_2030`: `actor_type` required, `other_actor_type` required when `actor_type` is 5, `women`, `women_youth`, `men` and `men_youth` required when `sex_and_age_disaggregation` is false, `how_many` (actors) required when it is true, `institution_type` required, `other_institution` required when `institution_type` is 78, `how_many` (organizations), `unit_of_measure` and `quantity` required. Rules only the live validation states are kept as they were (for example `linked.results` and the "at least one actor, organization or measure" rules). Display rules added in capacity sharing: the subfield `capacity_sharing.length_of_training.degree` is shown only when the length of training is 1, 2 or 4 (the closed list `capdev_terms`: 1 PhD, 2 Master, 3 Short-term, 4 Long-term, is now checked for conditions that name it), and `capacity_sharing.organizations` is shown only when `capacity_sharing.is_attending_for_organization` is true (its requirement is unchanged). Requirements the form states that a condition cannot express are left optional: `contributors.other_centers` (under-required: required only when the ToC returned no centers), `general.merge_targets` and `general.split_targets` (required only when a merge or split discontinuation reason is ticked), `innovation_use.current_use_update.new_users_added`, `use_expansion_narrative` and `innovation_use.projection_2030.justification` (required only when the form shows them). Policy change and knowledge product already matched the form. Subfields 109 → 110 (the new `reason`). `investment` rows of innovation development: the v1.12 note on `kind_cash` / `is_determined` now reads as the plain rule (a row needs a value or "yet to be determined"). |
| 2026-10-07 | **v1.14 — 2026-10-07: innovation use (Results) completed (QAC-T-20); catalog_version 2026.19.** New sections `iu_linked_result` (before the current use) and `iu_investment` (after the 2030 projection). Existing keys are unchanged. New top-level fields, all `innovation_use` only: `innovation_use.linked_result.has_innovation_link` (boolean, the question of the Innovation Use page) and `innovation_use.linked_result.linked_result` (multi select, control list `qa_innovation_dev_results`, shown when the answer is Yes and required then, as the live validation requires at least one linked result; several linked rows can exist and the page edits only the first), the question optional, mirroring `linked.has_innovation_link` / `linked.results` (see [stored values and shared values](#stored-values-and-shared-values)); and the three investment lists `innovation_use.investment.programs` (subfields `program`, `kind_cash`, `is_determined`), `innovation_use.investment.bilateral` (`project`, `kind_cash`, `is_determined`) and `innovation_use.investment.partners` (`institution`, `partner_type`, `kind_cash`, `is_determined`), optional lists with one element per active program, W3 or bilateral project and partner of the result, the same rows and values as the innovation development investment lists. `kind_cash` is required when `is_determined` is false; a NULL `is_determined` means "not marked yet to be determined" and is read as false (see known gap 14) (a rule stated by the live validation, which requires a value for every investment row that is not marked "yet to be determined"; the form shows the value as optional and flags a row with neither). New subfields, all optional: in the actors of `current_use` only (the 2030 block has no such control) `age_disaggregation_not_available` (shown while `sex_and_age_disaggregation` is false) and `youth_split_applied_by_system` (a flag the system sets when the youth figures are split 50/50, never typed by the reporter; shown only when `age_disaggregation_not_available` is true); and `graduate_students` in the organizations of both `current_use` and `projection_2030` (shown only when `institution_type` is 50). Pure addition. Top-level fields 121 → 126, subfields 110 → 124; sections 19 → 21; `PENDING_CATALOG` 116 → 112. |
| 2026-10-07 | **v1.15 — 2026-10-07: policy change (Results) completed (QAC-T-21); catalog_version 2026.20.** Existing keys are unchanged. Three new optional top-level fields, `policy_change` only, in the order of the form: `policy_change.usd_amount` (number, order 2) and `policy_change.amount_status` (single select, control list `policy_amount_statuses`, order 3), both shown only when `policy_change.policy_type` is 1 ("Program, budget or investment"; the form hides and clears them otherwise); and `policy_change.actors_influenced` (number, order 5, "Number of key actors influenced"). All three are optional (`required: false`, not confirmed): the form marks them not required and the live validation does not read them. `policy_change.policy_type` now carries the form's policy type guidance as its `description` (2026 wording), and `usd_amount` and `actors_influenced` their help text. The ids of the policy type list are CLARISA data; the status options are hard-coded in the form (the column is free text, so a stored value is not guaranteed to be one of them), so only `policy_types` is an open list; the status ids 1, 2 and 3 are a closed list (the form's own options). See known gap 15. Pure addition. Top-level fields 126 → 129; `PENDING_CATALOG` 112 → 109 (tables 28 → 27). |
| 2026-10-07 | **v1.16 — 2026-10-07: knowledge product completed (QAC-T-22); catalog_version 2026.21.** Existing keys are unchanged. One new top-level field in `contributors_partners`, `knowledge_product` only: `partners.kp_author_affiliations` (list, order 18, optional and not confirmed; one element per author affiliation matched by M-QAP; subfields `cgspace_affiliation`, `is_predicted` (the match type, label "Predicted by M-QAP AI"), `clarisa_partner` (control list `institutions`, optional), `partner_type`, `confidence` (shown only when `is_predicted` is true) and `roles` (control list `partner_delivery_types`, optional), see [knowledge product notes](#knowledge-product-notes)). Sixteen new optional, not confirmed, read-only fields in section `knowledge_product`, in the order of the page: `online_date`, `issue_date_cg`, `issue_date_wos`, `authors`, `peer_reviewed_cg`, `peer_reviewed_wos`, `is_isi_cg`, `is_isi_wos`, `doi`, `accessibility_cg` (object, subfields `open_access` and `accessibility`: the form shows the first when stored and otherwise derives the value from the second), `accessibility_wos`, `keywords`, `agrovoc_keywords`, `altmetric` (object, subfields `details_id`, `score`, `badge_image`; the form's help text as `description`) and `repository` (text, the repository the record comes from; the form has no label for it, so "Repository") and `fair` (list, subfields `fair_field_id`, `name`, `description`, `score`; the form's FAIR guidance as `description`; a `list`, not the `object` the inventory sketched, because the scores are stored one row per FAIR field and the form draws one ring or check per row). The centers fields `contributors.centers` and `contributors.other_centers` gain the optional boolean subfield `from_cgspace` (label "From CGSpace", the form has no label for it; shown only for a knowledge product): the lock the form puts on a center brought in by CGSpace. "Reference to other knowledge products" has no stored value and is not catalogued. `partners.kp_additional_partners` changes type from `multi_select` to `list` (key unchanged, subfields `institution` required, `partner_type`, `partner_role` required: the KP picker shows each partner's type and roles and requires the roles, normal selector lines 105-179); pre-release change with the same authorization as the owner's 2026-10-07 `partners.external_partners` change, no consumer yet. No key renamed or removed. Top-level fields 129 → 146, subfields 124 → 147; `PENDING_CATALOG` 109 → 85 (tables 27 → 22); `NOT_FOR_QA` 357 → 368. See known gap 16. |
| 2026-10-08 | **v1.17 — 2026-10-08: distinct labels for the extra geographic block (QAC-T-23); catalog_version 2026.22.** QA feedback: the four `geo.extra_*` fields repeated the labels of the main geographic fields, so an assessor saw "Select countries" twice. Labels only; keys, types, rules and counts are unchanged. `geo.extra_regions_specified`, `geo.extra_regions`, `geo.extra_countries_specified` and `geo.extra_countries` now carry the form's own label followed by the qualifier "(potential impact in other geographic areas)", taken from the extra block question in the form ("What is the geographic scope where there may be potential impact in other geographic areas?"), for example "Select countries (potential impact in other geographic areas)". |
| 2026-10-08 | **v1.18 — 2026-10-08: the extra geographic scope offers its own closed list (QAC-T-24); catalog_version 2026.23.** `geo.extra_scope` changes its `control_list` from `geographic_scopes` to the new closed list `extra_geographic_scopes` (1, 2, 3, 4, 5). The form hides the option "This is yet to be determined" (id 50) in the extra block, so the extra scope can never hold 50; the main scope `geo.scope` and the IPSR scope keep `geographic_scopes`. The name of the control list is part of the published content of the field and changes with this revision; no key, type, rule or count changes, and every condition on `geo.extra_scope` (which names 1 to 5) stays valid, while a condition naming 50 is now rejected. Documentation: the form words the regional and country questions with the result level (Output, Outcome, ...) and the catalog labels use the generic word "result" (labels unchanged), and the rule that only `geo.scope` is always required while every other `geo.*` field is required exactly when visible is stated in [Geographic location notes](#geographic-location-notes). |
| 2026-10-08 | **v1.19 — 2026-10-08: display rules, value shapes and labels (QAC-T-25); catalog_version 2026.24.** No key is renamed or removed; every change is a pre-release adjustment or an addition. (a) **Type change (pre-release):** `contributors.centers`, `contributors.other_centers` and `general.discontinued_reasons` change type `multi_select` to `list`, because subfields exist on a `list` only (a `multi_select` is one value per element); storage, filters and rules are unchanged; the two center fields drop their `control_list` and gain the identity subfield `center` (`single_select` over `centers`, required, the same `center_id` column); `general.discontinued_reasons` drops its `control_list` (its identity subfield `reason` already existed). (b) **Capacity sharing:** the control list `capdev_terms` (1, 2, 3, 4) is replaced by `capdev_training_lengths` (3, 4) for `capacity_sharing.length_of_training` and `capdev_degrees` (1, 2) for its subfield `degree`; `degree` is visible when `length_of_training` eq 4 (was `in` 1, 2, 4); the storage rule (one raw column read in both directions) is known gap 17. (c) **New `visible_when`** (equal to the existing `required_when` where both describe the same gate): `general.is_discontinued` (is_replicated true and the result type is an innovation type), `general.discontinued_reasons` (the same and `is_discontinued` true), `knowledge_product.melia_previous_submitted`, `.melia_type`, `.toc_melia_study`, `innovation_use.{current_use,projection_2030}.{actors,organizations,measures}` (block `yet_to_be_determined` eq false), the actor counters `women`, `women_youth`, `men`, `men_youth` (`sex_and_age_disaggregation` eq false), `actors>other_actor_type` (type 5), `organizations>other_institution` (type 78) and `innovation_use.use_level.readiness_level_explanation` (level 5 to 9); `partners.is_lead_by_partner`, the actors' `how_many` and `kind_cash` stay always visible. (d) `innovation_dev.number_of_varieties`: `required_when` now equals its `visible_when` (nature 12 and `is_new_variety` true). (e) The labels of `knowledge_product.online_date`, `issue_date_cg` and `issue_date_wos` end with "(year)" (the values are years). (f) In `general_information`, `general.is_replicated` is ordered before `general.is_discontinued` and `general.discontinued_reasons` (orders 22 to 26; merge and split targets follow). (g) The meaning of `is_determined` true ("This is yet to be determined") is stated for `innovation_dev.estimates_*` and `innovation_use.investment.*`. New subfield keys: `contributors.centers/center` and `contributors.other_centers/center`. Counts: 146 fields (unchanged), 149 subfields (was 147), `multi_select` 17 (was 20), `list` 33 (was 30), subfields with `required: true` 32 (was 30). |
| 2026-10-08 | **v1.20 — 2026-10-08: impact-area visibility and the discontinued-reason description (QAC-T-26); catalog_version 2026.25.** No key is renamed or removed. (a) `general.gender_impact_areas`, `climate_impact_areas`, `nutrition_impact_areas`, `environment_impact_areas` and `poverty_impact_areas` gain `visible_when` equal to their `required_when` (the matching tag eq 3, Principal), because the form shows the component picker only then. (b) New read-only subfield `general.discontinued_reasons/requires_description` (`boolean`, label "Requires a description", no form label; it reads the options table's `requires_description` by the row's `reason`). (c) `general.discontinued_reasons/description` gains `visible_when` `any[requires_description eq true, reason eq 6]`; its `required_when` is unchanged (`reason eq 6`); see known gap 13. Counts: 146 fields (unchanged), 150 subfields (was 149). |
| 2026-10-09 | **v1.21 — 2026-10-09: common sections fitted to the innovation package (QAC-T-27); catalog_version 2026.26.** No key is renamed or removed. (a) `result_types` narrowed to exclude `innovation_package` on `evidence.items` (the Evidence section too), `contributors.submitter`, `general.primary_program`, `linked.has_innovation_link`, `linked.results`, `contributors.centers` and `contributors.other_centers`; the package is also removed from the `$result_type` lists of the evidence conditions. (b) New field `contributors.ipsr_centers` (`list`, package only, subfield `center` over the `centers` list, required by the form, not confirmed by the function; every active `results_center` row of the result), with 1 subfield (`center`). (c) `general.is_replicated`, `general.is_discontinued` and `general.discontinued_reasons` now apply to `innovation_package`, and its conditions name the package. (d) `general.discontinued_reasons` binds only active rows (`filter is_active = 1`; the innovation package writes one row per option with `is_active` = ticked, so unticked rows are no longer elements; this also corrects types 2 and 7), and `general.discontinued_reasons/description` is also visible for reason 12, the innovation package "Other" option (see known gap 13). (e) `contributors.ipsr_centers` has only the `center` subfield (`from_cgspace` is knowledge-product only). (f) Field orders in `contributors_partners` after `contributors.other_centers` shift by one. Known unchanged mismatch for the package: the IPSR annual-updating block keeps the legacy wording (header "Please indicate if the investment for this innovation package was continued or discontinued", radio "Innovation Package is active/investment was continued." / "...inactive/investment was discontinued, because:") while the catalog labels follow the Results 2026 wording. Counts: 147 fields (was 146), 151 subfields (was 150). |
| 2026-10-09 | **v1.22 — 2026-10-09: IPSR step 1 complete (QAC-T-28); catalog_version 2026.27.** No key is renamed or removed. (a) **Type change (pre-release):** `ipsr_step_1.countries` changes type `multi_select` to `list` (storage and stored rows unchanged; each element is a country with the identity subfield `country`, control list `countries`, required, and the subfield `subnational`, control list `subnational_areas`, a path to `result_country_subnational` read by `is_active` only because the IPSR writer sets no geographic role; visible and required for scope 5); it drops its field-level `control_list`, like `geo.countries`. (b) `ipsr_step_1.geo_scope` changes its `control_list` from `geographic_scopes` to the new closed list `ipsr_geographic_scopes` (1, 2, 3, 4, 5) and is now `required: true` (the form marks it required; the live step-1 function does not test it, so `required_confirmed: false`); `ipsr_step_1.regions` is visible and required when the scope is 2, `ipsr_step_1.countries` when it is 3, 4 or 5. (c) New fields: `ipsr_step_1.eoi_outcomes` (`multi_select`, control list `eoi_outcomes`, required and confirmed; reads the End of Initiative outcomes of the package's core element, a two-step path), `ipsr_step_1.scaling_partners` (`list`, role 5, required by the form and not confirmed, subfields `institution`, `partner_type`, `partner_role` as the external partners; each partner needs a role), `ipsr_step_1.scaling_ambition_blurb` (`text`, read-only, optional), `ipsr_step_1.workshop_participants_link` (`text`, evidence type 5, visible when a workshop was organized, optional) and `ipsr_step_1.participants_consent` (`boolean`, visible when a workshop was organized, optional: the form also needs a valid link, not expressible). (d) `ipsr_step_1.workshop_facilitators` is visible when a workshop was organized; its subfields `first_name`, `last_name` and `workshop_role` are required and the new subfield `email` is optional. (e) The targeted-use lists gain row rules from the shared innovation-use form as the IPSR page renders it: `actors>actor_type`, `organizations>institution_type`, `organizations>how_many`, `measures>unit_of_measure` and `measures>quantity` required; `actors>other_actor_type` and `organizations>other_institution` visible and required for type 5 / 78; the actor counters `women`, `women_youth`, `men`, `men_youth` visible and required while `sex_and_age_disaggregation` is false, `how_many` required while it is true; new optional subfield `organizations>graduate_students` visible for type 50. The age-fallback flags are not rendered for the package and are not added. (f) New sections `ipsr_s1_ambition` and `ipsr_s1_partners`; the IPSR sections are renumbered in form order (79 to 88). Counts: 152 fields (was 147), 158 subfields (was 151), 23 sections (was 21). |
| 2026-10-09 | **v1.23 — 2026-10-09: IPSR step 2 complete (QAC-T-29); catalog_version 2026.28.** No key is renamed or removed. (a) **Type change (pre-release):** `ipsr_step_2_1.complementary_innovations` changes type `multi_select` to `list` (storage and stored rows unchanged: the relation over the package's active role-2 rows) and drops its field-level `control_list`; the identity subfield `result` (control list `ipsr_bundle_candidates`, required) carries it. (b) New subfields of the bundle: `result_type` (the element's result type, control list `result_types`), `short_title`, `title`, `description`, `functions` (`multi_select`, control list `complementary_functions`), `other_functions`, `projects_organizations_working_on_innovation`, `specify_projects_organizations`; the modal ones are visible when `result_type` is 11, and `short_title`, `title` and the projects answer are also required then. (c) New field `ipsr_step_2_2.enabler_elements` (`list`, required and confirmed, same elements as 2.1) with the subfields `result`, `enabler_type_level_1` and `enabler_type_level_2` (optional `multi_select` over the reference list `complementary_innovation_enabler_types`; one stored column read through the level of the referenced type); new section `ipsr_s22_basic_info`; the IPSR sections of step 3 and 4 are renumbered (86 to 89). The 2.2 tab is administrator-only (role rule, documented, not a condition). Counts: 153 fields (was 152), 170 subfields (was 158), 24 sections (was 23); `PENDING_CATALOG` 71 columns across 17 tables (was 77 across 20); `NOT_FOR_QA` 375 (the label, tree and audit columns of the enabler-types reference table, now an in-scope table). |
| 2026-10-09 | **v1.24 — 2026-10-09: IPSR step 3 complete (QAC-T-30); catalog_version 2026.29.** No key is renamed or removed and no type changes. (a) New top-level fields in `ipsr_s3_core`: `ipsr_step_3.core.readiness_evidences` and `ipsr_step_3.core.use_evidences` (`list` over the active step 3 evidence of the core element and level; subfields `evidence_source`, `link`, `is_public_file`, `file_name`, `file_url`, `gender_related`, `climate_related`, `nutrition_related`, `environmental_biodiversity_related`, `poverty_related`, `innovation_use_related`, `description`), and `ipsr_step_3.core.current_use.actors`, `.organizations`, `.measures` (lists over the rows of the core element, each row with its required evidence link). (b) New subfields of `ipsr_step_3.complementary_components`: `readiness_level`, `use_level` (required), and the lists `readiness_evidences`, `use_evidences` (second level, same item subfields). (c) Rule changes on existing keys (the keys and storage are unchanged): `ipsr_step_3.assessed_during_workshop` is now visible when a workshop was organized; the current levels (core and complementary) are visible and required for the answers 1 and 2 of the workshop question (were required for the answer 1 only) and `required_confirmed` is now false for the core ones; `ipsr_step_3.core.readiness_level` and `.use_level` become `required: true, required_confirmed: false`. (d) The inventory key `file` of the evidence item is split into `file_name` and `file_url` (the owner's QAC-T-17 precedent for `evidence.items`; the two-level subfield cap leaves no room to nest the file object). (e) The level gate of the evidence lists and the use-level-0 gate of the current use are NOT stated (level ids are not the level numbers; see the IPSR step 3 notes). Counts: 158 fields (was 153), 239 subfields (was 170, 32 at the second level), 24 sections; `PENDING_CATALOG` 52 columns across 14 tables (was 71 across 17; the four legacy evidence columns of the element row stay pending: packages without link rows hold their only evidence there); `NOT_FOR_QA` 377 (the id and creation date of the new evidence-link table, now an in-scope table). |
| 2026-10-09 | **v1.25 — 2026-10-09: IPSR step 4 complete (QAC-T-31); catalog_version 2026.30.** No key is renamed or removed and no type changes. (a) New section `ipsr_s4_investment` (order 89); the section `ipsr_s4_materials` moves from order 89 to 90 so the investment tables come first. (b) New top-level fields, `list`s, innovation package only: `ipsr_step_4.initiative_investment`, `ipsr_step_4.bilateral_investment`, `ipsr_step_4.partner_investment`, `required: false`, `required_confirmed: true`. Subfields: `program` / `project` / `institution` (required identity), `partner_type` (partners only), `kind_cash` (`required_when` `is_determined` equals false; NULL is read as false) and `is_determined` (optional). The budget columns are the same ones bound by `innovation_dev.estimates_*` and `innovation_use.investment.*`; each key returns only the elements of its own list. (c) Rule change on an existing key: the `link` subfield of `ipsr_step_4.reference_materials` is now `required: true` (the list stays optional and unconfirmed). (d) The partner list is every active partner row of any role; the form lists only roles 2 and 7 with an active budget row, and elements without a budget row carry no requirement (Known gap 14; the inventory condition "row exists AND ..." is dropped because the model cannot condition on budget-row existence; see the IPSR step 4 notes). Counts: 161 fields (was 158), 249 subfields (was 239, 32 at the second level), 25 sections; `PENDING_CATALOG` 52 columns across 14 tables (unchanged); `NOT_FOR_QA` 377 (unchanged). |
| 2026-10-28 | **v1.26 — 2026-10-28: results feed documented (spec `quality-assurance/qa-results-feed`, QRF-T-7); `catalog_version` unchanged (2026.30).** New part [Results feed](#results-feed) for two routes, both authenticated with a CLARISA key that has the permission of that route: `GET /api/qa/results` (eligible results of one `phase_year`, filters `program_ids` / `result_type_keys`, order `submitted_at` then `result_id`, `page` 1 to 1 000 000, `page_size` 1 to 200 default 100, `breakdown`) and `POST /api/qa/results/details` (`result_ids` 1 to 50 counted as sent, optional top-level `field_keys`, `not_eligible[].reason` closed list `not_found`, `not_submitted`, `other_phase`, `not_w1w2`, `type_not_catalogued`, `no_lead_program`, a failing read is a whole-batch generic 500). `phase_year` on these routes is 2000 to 2100 (1999 is a 400 here and a 404 on `/api/qa/catalog`). A missing value is `null` (`[]` for `multi_select` and `list`); a scalar field with subfields is `{ value, <subfield key>: … }`. [Known gap 17](#known-gaps) is applied: `capacity_sharing.length_of_training` is returned normalized. Person-bearing keys are listed so the QA Admin chooses them knowingly. Additive only: no catalog key, type or condition changes. |
| 2026-10-28 | **v1.27 — 2026-10-28: value-binding fixes from the results-feed golden comparison (spec `quality-assurance/qa-results-feed`, QRF-T-9); catalog_version 2026.31; the public shape is unchanged.** The revision is bumped because the catalog content hash covers the value bindings; no key, type, condition, label or response shape changes. The fixes are G-1 (lead center and lead partner) and G-2 (closed-list row filter). (a) `contributors.lead_center` now returns the center code (`center_id`, for example `CENTER-02`) of the active row with `is_leading_result = 1`; it returned the flag (1 or 0). `partners.lead_partner` now returns the `institutions_id` of the active leading row, with the same fix. (b) The innovation development question fields (`innovation_dev.gesi_stage`, `risk_stage`, `ipr_consideration`, `team_diversity` and its `actions`) read only the answers to their own question: closed lists `question_options_gesi_stage` (152..156), `question_options_risk_stage` (157..161) and `question_options_ipr` (163..165) are added and the value read applies a closed list as a row filter (QRF-DD-13). Before, each field returned any answered row of the result. (c) `linked.has_innovation_link` is documented: a stored NULL is sent as `null`, while the form displays "No". (d) Known gap 18 recorded (`policy_change.related_to`). |
| 2026-10-31 | **v1.28 — 2026-10-31: revision reconciliation; catalog_version 2026.32; the public shape is unchanged.** Two independent changes had both bumped 2026 from revision 30 to 31 with different content: P2-4037 (QRF-T-9 value-binding fixes, v1.27) and P2-4061 (spec `bugfix/toc-kpi-optional-green-check`: `toc.planned_result` is no longer required for 2026, the 2026 green check no longer blocks on an unanswered planned-result question). Revision 32 is the merged content of both; nothing else changes. Consumers holding `2026.31` re-read the catalog. |
| 2026-10-29 | **v1.29 — 2026-10-29: intake and release documented (spec `quality-assurance/qa-intake`, QIN-T-6); `catalog_version` unchanged (2026.32).** New part [Intake and release](#intake-and-release) for two write routes, each needing the CLARISA key permission of that route: `POST /api/qa/results/intake` (marks eligible Submitted results In QA; `taken` with `changed`, `not_taken` with the feed's reasons) and `POST /api/qa/results/release` (ends QA with `outcome` `qaed` or `not_qaed`; `released`, `not_released` with reasons `not_found`, `other_phase`, `not_in_qa`, `not_submitted`). Limits: 1 to 50 entries, `phase_year` 2000 to 2100. Atomic per call; audit in `result_qa_intake_log`. `qaed` requires a prior intake. Unsubmit (Reporting and IPSR) answers 409 while a result is In QA in an open phase. Additive: no existing route or shape changes. |
| 2026-11-03 | **v1.30 — 2026-11-03: per-endpoint CLARISA grant enforced on all five `/api/qa/*` routes (spec `quality-assurance/qa-intake`, QIN-T-4b); `catalog_version` unchanged (2026.32).** CLARISA validates a key as `valid: true` for any route, so Reporting now also requires the route grant that CLARISA reports in the `validate-api-key` response (`allowed_endpoints`, `endpoint_allowed`). A call is a **401** (generic body) unless CLARISA answers `endpoint_allowed: true`; a missing field is refused. A key must have the route in its CLARISA `allowed_endpoints`. No request or response shape changes; bilateral routes are unchanged. Until CLARISA returns `endpoint_allowed`, every `/api/qa/*` call is a 401. |
| 2026-11-03 | **v1.31 — 2026-11-03: Farmers follow-up subfields in Innovation Use; catalog_version 2026.33.** The actor list of both Innovation Use blocks (`innovation_use.current_use.actors` and `innovation_use.projection_2030.actors`) gains two optional-by-shape subfields, `count_unit` (single_select over the closed list `households` / `individuals`) and `use_nature` (single_select over `information_received` / `innovation_applied`), both stored as codes in `result_actors` (varchar), valid from 2026, shown and required (`visible_when` / `required_when`) only when the row's `actor_type` equals 1 (Farmers). The values are codes (strings), not option ids; a row of another actor type may still hold a stored code. Additive only: no key is renamed or removed. Consumers holding `2026.32` re-read the catalog. Spec `changes/innovation-use-farmer-count-nature`, IFC-T-6. |
| 2026-11-05 | **v1.32 — 2026-11-05: team diversity removed from Innovation development; catalog_version 2026.34.** The field `innovation_dev.team_diversity` and its subfields `actions` and `other_text` are no longer in the catalog, and the closed lists `question_options_team_diversity` (113 to 115) and `question_options_team_diversity_actions` (116 to 121) are gone with them: the 2026 Innovation development form no longer asks the question (phase-gated 2026 removal, like Megatrends). Answers already stored for 2025 results stay in the database but are not exposed through the catalog or the results feed; the bilateral key is unchanged. Consumers holding `2026.33` re-read the catalog and stop expecting the field. Spec `changes/remove-innovation-team-diversity`, ITD-T-2. |
| 2026-11-10 | **v1.33 — 2026-11-10: `labels` added to `POST /api/qa/results/details` (spec `quality-assurance/qa-value-labels`, QVL-T-6); `catalog_version` unchanged (2026.34).** Each element of `results` gains `labels`, an additive object `{ "<control list>": { "<option id>": "<label>" or null } }` with the canonical 2026 form text of every option id found in that result's `values` (only the lists and ids that result holds; `{}` when none; the person-bearing lists `users` and `directory_users` only with their field). `values`, the catalog, its hash and every other property are unchanged, so no revision bump. The labels of a batch are read in one statement per source, and the details log line gains `labels=<n>` after `statements=` (the sum over results of the (list, id) pairs each holds). Documented: the `labels` shape and a synthetic example, the 55-row label table, new "What QA must NOT assume" items, known gap 6 narrowed, new known gaps 19 to 25, and the person-bearing keys table. No existing consumer breaks while it ignores unknown properties. |
| 2026-11-18 | **v1.34 — 2026-11-18: `program_codes` filter on `GET /api/qa/results`; `catalog_version` unchanged (2026.34).** New optional query parameter `program_codes`: comma-separated program official codes (for example `SP01`), each at most 32 characters (a longer one is a 400). It matches the **lead** program only, the same as `program_ids`, which is unchanged; when both are sent they are ANDed. It applies to `items`, `total` and `breakdown` (both `by_program` and `by_result_type`). Additive only. |
| 2026-11-18 | **v1.35 — 2026-11-18: `use_nature` required for every actor type in Innovation Use; catalog_version 2026.35.** On `innovation_use.current_use.actors` and `innovation_use.projection_2030.actors`, the subfield `use_nature` is now required for every actor type: it has no `actor_type` condition in `visible_when` / `required_when` and carries `required: true`. `count_unit` keeps its Farmers-only condition. No key, type or list changes. Consumers holding `2026.34` re-read the catalog. Spec `changes/innovation-use-nature-all-actors`, INA-T-5. |
| 2026-11-23 | **v1.36 — 2026-11-23: level gates compare the level number, not the row id (P2-3939); catalog_version 2026.36.** No key is renamed or removed and no type changes; five keys are added, all read-only level numbers (type `number`, `required: false`): `innovation_use.use_level.innovation_use_level_number`, `ipsr_step_3.core.readiness_level_number`, `ipsr_step_3.core.use_level_number` and, as subfields of each `ipsr_step_3.complementary_components` element, `readiness_level_number` and `use_level_number`. Each holds the number 0 to 9 of the level row the level field points at (empty when the level is unset). (a) **Corrected rule:** `innovation_use.use_level.readiness_level_explanation` `visible_when` / `required_when` now compare `innovation_use_level_number` `in [5..9]`; before 2026.36 they compared the stored row id, which is not the level number (level 4 is row id 5), so the explanation was gated on the wrong levels. (b) **New rules:** `ipsr_step_3.core.readiness_evidences`, `ipsr_step_3.core.use_evidences` and the subfields `readiness_evidences` / `use_evidences` of each complementary element carry `required_when` on their level number `in [1..9]` (no `visible_when`; the core lists keep `required_confirmed: true`); `ipsr_step_3.core.current_use.actors|organizations|measures` carry `visible_when` on `core.use_level_number` `in [1..9]`. (c) **Residual gap:** an unset (NULL) level is not stated as a condition (the vocabulary has no "is null"): the form requires the evidence for it, and for a complementary element the live function does too, but the catalog does not; the level field is `required: true`. The complementary rules cite a 2026-10-09 read of the deployed function that has not been re-verified; the core rule is confirmed by a migration. The rules are only as true as the `level` column of the CLARISA level tables. The step 3 note that said the level gate had no stated condition, and the known-gap line that called it not expressible, are replaced. Consumers holding `2026.35` re-read the catalog. Spec `bugfix/p2-3939-qa-catalog-level-numbers`, LVL-T-3. |
| 2026-11-25 | **v1.37 — 2026-11-25: Innovation Use 2026 reports NEW users per row; catalog_version 2026.37.** `innovation_use.current_use_update.new_users_added` ("New users added during this reporting period") is no longer catalogued: the 2026 form replaces the single total with the per-row figure (spec `changes/innovation-use-2026-total-and-new-users`, IU26-R-14), and the stored column stays out of the catalog as a pending, retired column. Six optional `number` subfields "Of which NEW users" are added, bound to the `new_users` column of each row: `innovation_use.current_use.actors`, `.organizations` and `.measures` (tables `result_actors`, `results_by_institution_type`, `result_ip_measure`) and `ipsr_step_3.core.current_use.actors`, `.organizations` and `.measures` (tables `result_ip_result_actors`, `result_ip_result_institution_types`, `result_ip_result_measures`). They are optional with no `visible_when` or `required_when`: the form shows them only while the previous phase holds a matching row, which the catalog cannot state. The 2030 projection rows carry no NEW. W3 results have no NEW. Fields 163 to 162, subfields 253 to 259. |
| 2026-11-26 | **v1.38 — 2026-11-26: each impact-area component field returns only its own area (P2-4108, spec `changes/qa-impact-area-filter`); catalog_version 2026.38; the public shape is unchanged.** No key, type, label, condition or response shape changes; the revision is bumped because the value binding changed. (a) `general.gender_impact_areas`, `climate_impact_areas`, `nutrition_impact_areas`, `environment_impact_areas` and `poverty_impact_areas` returned every impact-area score of the result, whatever its area, so a result with Climate and Poverty components showed both in all five fields. Each field now returns only the components of its own area, as the Reporting form shows them: the five control lists are closed to their area's ids (Gender 1-3, Climate 4-5, Nutrition 6-8, Environmental 9-10, Poverty 11-13, the rows seeded by PRMS) and the closed list is a row filter of the read (QRF-DD-13), the same mechanism as the innovation development questions in v1.27. (b) A component the program deselected (an inactive score row) is no longer returned, as in the form. (c) `labels` are unchanged in meaning: each returned id is labelled with its own component name, and a list now only labels ids of its own area. (d) Known gap 19 is removed; the other gap numbers are kept. |
| 2026-12-06 | **v1.40 — 2026-12-06: Innovation Development exposes the readiness level number (ITSM-1833, spec `bugfix/itsm-1833-qa-readiness-level-number`); catalog_version 2026.40; additive.** New read-only `number` field `innovation_dev.readiness_level_number`, in the Innovation Development section, same result type and phase scope as `innovation_dev.readiness_level`, `required: false`, with no form label. `innovation_dev.readiness_level` stores the CLARISA row id, which is not the level (in PROD id 18 holds level 7), so a rule on the level needs the number. The new key holds the `level` (0 to 9, `0` included) of the row the level field points at, and null when no level is stored. It is resolved by the existing batched lookup, the same mechanism as `innovation_use.use_level.innovation_use_level_number` (P2-3939). No key is renamed or removed, and `innovation_dev.readiness_level` keeps its value, `control_list` and label. The new key shares `order` 11 with the level field, so no existing `order` changes. Revision 2026.39 (`be8ab5f5e`) shipped without a row in this log, so there is no v1.39 row. |
| 2026-12-09 | **v1.41 — 2026-12-09: IPSR step 3 evidence lists fall back to the legacy link (ITSM-1833, spec `bugfix/itsm-1833-qa-ipsr-legacy-evidence`); `catalog_version` is NOT bumped (stays 2026.40).** Values change for legacy-only packages (saved before P2-3824, or carried over to a new phase): `ipsr_step_3.core.readiness_evidences`, `ipsr_step_3.core.use_evidences` and the `readiness_evidences` / `use_evidences` subfields of `ipsr_step_3.complementary_components` return one Link item built from the legacy columns where they returned `[]`. Keys, types and response shape are unchanged. The version is not bumped because no definition changes and the definitions hash does not change, unlike 2026.38 (where a value binding changed and the revision was bumped). It takes effect for loads after the deploy; packages already loaded in QA are not reloaded. Rule details are in the Step 3 note of the field inventory. |
| 2026-12-14 | **v1.42 — 2026-12-14: the results feed list items carry `is_replicated` (spec `changes/qa-results-is-replicated`); additive only, `catalog_version` unchanged (stays 2026.40).** Each item of `GET .../results` (the list) gains a boolean `items[].is_replicated`: `true` when the result is a replicated one (`result.is_replicated = 1`), `false` otherwise, including when the column is null. The key is always present. No key is renamed or removed, and the order, paging, `total` and `breakdown` are unchanged. The version is not bumped because no definition changes and the definitions hash does not change. Clients that ignore unknown keys need no change. |
