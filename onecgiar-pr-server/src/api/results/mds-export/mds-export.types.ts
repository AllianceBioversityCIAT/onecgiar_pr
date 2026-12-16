/**
 * Types of the bilateral center MDS export (spec `bilateral/center-mds-export`, CME).
 *
 * `MDS_VALUE_KEYS` is the server half of the design 8.2 field catalog: every catalog key that is NOT
 * an identity column. Identity keys (`code`, `title`, `phase`, `type`, `status`, `role`, `origin`)
 * travel as named fields of the row; the rest travel in `values`. The client keeps the ordered
 * catalog with headers (CME-DD-1); this list only fixes which keys a server row must always carry.
 */
export const MDS_VALUE_KEYS = [
  'description',
  'lead_contact_person',
  'annual_update',
  'annual_update_reasons',
  'annual_update_targets',
  'lead_center',
  'contributing_centers',
  'lead_project',
  'external_partners',
  'toc_planned',
  'toc_level',
  'toc_result',
  'toc_indicator',
  'toc_contribution',
  'geo_scope',
  'regions',
  'countries',
  'sub_national',
  'evidence',
  'kp_handle',
  'kp_is_melia',
  'kp_melia_planned',
  'kp_melia_type',
  'kp_melia_study_toc',
  'kp_melia_study_ost',
  'innodev_typology',
  'innodev_readiness',
  'innodev_short_title',
  'innouse_actors',
  'innouse_measures',
  'innouse_investment',
  'innouse_current_use',
  'policy_type',
  'policy_stage',
  'policy_implementing_orgs',
  'capdev_female',
  'capdev_male',
  'capdev_non_binary',
  'capdev_unknown',
  'capdev_delivery_method',
  'capdev_length',
] as const;

export type MdsValueKey = (typeof MDS_VALUE_KEYS)[number];

/** A cell: text, a number (a real 0 stays 0), or null for "no value" (exported as an empty cell). */
export type MdsValue = string | number | null;

/** Separator of every multi-value cell. */
export const MDS_MULTI_SEPARATOR = '; ';

/**
 * One result as the repository returns it: identity plus `values` with EVERY key of `MDS_VALUE_KEYS`
 * (null when the result has no value). `role` is not here: it depends on the center and is taken by
 * the service from the list's scope rows.
 */
export interface MdsRepositoryRow {
  result_id: number;
  result_code: number;
  title: string | null;
  result_type_id: number;
  result_type: string | null;
  status: string | null;
  phase_name: string | null;
  version_id: number;
  source: string | null;
  values: Record<MdsValueKey, MdsValue>;
}

/** Role of a result in the center's list: `Lead` / `Contributor`, or null (empty cell) when neither applies. */
export type MdsRole = 'Lead' | 'Contributor' | null;

/**
 * Rejection record of a result at status Rejected, as the list scope row carries it
 * (spec `changes/itsm-1927-rejection-rationale-export` RRX-R-3). All four are `null` when the
 * result is not rejected or the scope row has no such field.
 */
export interface MdsRejectionFields {
  rejection_comment: string | null;
  rejection_initiative_code: string | null;
  rejection_initiative_name: string | null;
  /** `YYYY-MM-DD`, formatted in SQL. */
  rejected_at: string | null;
}

/**
 * One exported result (design 6): the repository row plus the `role` and the rejection fields,
 * both taken from the list scope.
 */
export interface MdsExportRow extends MdsRepositoryRow, MdsRejectionFields {
  role: MdsRole;
}

export interface MdsExportResponse {
  rows: MdsExportRow[];
  /** Requested ids that are not in the center's scope for the requested versions (or no longer exist). */
  excludedCount: number;
}
