// @akili-spec bilateral/center-mds-export (CME-T-3, CME-R-3, CME-R-4, CME-DD-1; design §8.2)
import { MdsCatalogField, MdsSheetName } from './mds-export.types';

/** Sheet order in the workbook. Type sheets appear only when they have at least one row. */
export const MDS_SHEET_ORDER: readonly MdsSheetName[] = ['Summary', 'Knowledge product', 'Innovation development', 'Innovation use', 'Policy change', 'Capacity sharing'];

/** result_type_id -> type sheet (root AGENTS.md 8.4: 6 KP, 7 Innovation development, 2 Innovation use, 1 Policy change, 5 Capacity sharing). */
export const MDS_TYPE_SHEET_BY_RESULT_TYPE_ID: Readonly<Record<number, MdsSheetName>> = {
  6: 'Knowledge product',
  7: 'Innovation development',
  2: 'Innovation use',
  1: 'Policy change',
  5: 'Capacity sharing'
};

/** Catalog keys read from the row's identity fields instead of `values` (design §6). */
export const MDS_IDENTITY_KEYS: readonly string[] = ['code', 'title', 'phase', 'type', 'status', 'rejection_comment', 'rejected_by', 'rejected_at', 'role', 'origin'];

/** Code, Title, Phase lead every type sheet. */
export const MDS_TYPE_SHEET_LEAD_KEYS: readonly string[] = ['code', 'title', 'phase'];

const S = 'Summary' as const;
const f = (sheet: MdsSheetName, key: string, header: string, kind: MdsCatalogField['kind'] = 'scalar'): MdsCatalogField => ({ key, header, sheet, kind });

export const MDS_FIELD_CATALOG: readonly MdsCatalogField[] = [
  f(S, 'code', 'Code'),
  f(S, 'title', 'Title'),
  f(S, 'phase', 'Phase'),
  f(S, 'type', 'Result type'),
  f(S, 'status', 'Status'),
  f(S, 'rejection_comment', 'Rejection justification'),
  f(S, 'rejected_by', 'Rejected by'),
  f(S, 'rejected_at', 'Rejected on'),
  f(S, 'role', 'Role'),
  f(S, 'origin', 'Origin'),
  f(S, 'description', 'Description'),
  f(S, 'lead_contact_person', 'Lead Contact Person'),
  f(S, 'annual_update', 'Annual update'),
  f(S, 'annual_update_reasons', 'Reason for discontinuation', 'multi'),
  f(S, 'annual_update_targets', 'Merge/split target', 'multi'),
  f(S, 'lead_center', 'Lead center'),
  f(S, 'contributing_centers', 'Contributing centers (context, not MDS)', 'multi'),
  f(S, 'lead_project', 'Lead project'),
  f(S, 'external_partners', 'External partners', 'multi'),
  f(S, 'toc_planned', 'Mapped to planned ToC indicator', 'yesno'),
  f(S, 'toc_level', 'Level', 'multi'),
  f(S, 'toc_result', 'ToC result', 'multi'),
  f(S, 'toc_indicator', 'Indicator', 'multi'),
  f(S, 'toc_contribution', 'Contribution to indicator target', 'multi'),
  f(S, 'geo_scope', 'Geographic scope'),
  f(S, 'regions', 'Regions', 'multi'),
  f(S, 'countries', 'Countries', 'multi'),
  f(S, 'sub_national', 'Sub-national details', 'multi'),
  f(S, 'evidence', 'Evidence', 'multi'),

  f('Knowledge product', 'kp_handle', 'Handle (identifier, not MDS)'),
  f('Knowledge product', 'kp_is_melia', 'Is this knowledge product a MELIA Product?', 'yesno'),
  f('Knowledge product', 'kp_melia_planned', 'MELIA planned question', 'yesno'),
  f('Knowledge product', 'kp_melia_type', 'Select MELIA type'),
  f('Knowledge product', 'kp_melia_study_toc', 'Select the MELIA study from the drop-down'),
  f('Knowledge product', 'kp_melia_study_ost', 'Select MELIA from those included in OST Section 6.3'),

  f('Innovation development', 'innodev_typology', 'Innovation typology (nature)'),
  f('Innovation development', 'innodev_readiness', 'Readiness level'),
  f('Innovation development', 'innodev_short_title', 'Short title'),

  f('Innovation use', 'innouse_actors', 'Actors', 'multi'),
  f('Innovation use', 'innouse_measures', 'Other quantitative measures of innovation use', 'multi'),
  f('Innovation use', 'innouse_investment', 'Investment by CGIAR W3 or bilateral projects', 'multi'),
  f('Innovation use', 'innouse_current_use', 'Current use update'),

  f('Policy change', 'policy_type', 'Policy type'),
  f('Policy change', 'policy_stage', 'Stage'),
  f('Policy change', 'policy_implementing_orgs', 'Whose policy is this? (Implementing organizations)', 'multi'),

  f('Capacity sharing', 'capdev_female', 'People trained - Female', 'number'),
  f('Capacity sharing', 'capdev_male', 'People trained - Male', 'number'),
  f('Capacity sharing', 'capdev_non_binary', 'People trained - Non-binary', 'number'),
  f('Capacity sharing', 'capdev_unknown', 'People trained - Unknown', 'number'),
  f('Capacity sharing', 'capdev_delivery_method', 'Delivery method'),
  f('Capacity sharing', 'capdev_length', 'Length of training')
];
