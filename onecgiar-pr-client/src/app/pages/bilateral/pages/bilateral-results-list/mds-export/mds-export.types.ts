// @akili-spec bilateral/center-mds-export (CME-T-3, design §6)
export type MdsCellValue = string | number | null;

/** One exported result (design §6). Multi-value fields arrive already joined with `; `. */
export interface MdsExportRow {
  result_id: number;
  result_code: number | string;
  title: string | null;
  result_type_id: number;
  result_type: string | null;
  status: string | null;
  rejection_comment?: string | null;
  rejection_initiative_code?: string | null;
  rejection_initiative_name?: string | null;
  rejected_at?: string | null;
  role: string | null;
  phase_name: string | null;
  version_id: number;
  source: string | null;
  values: Record<string, MdsCellValue>;
}

export type MdsSheetName = 'Summary' | 'Knowledge product' | 'Innovation development' | 'Innovation use' | 'Policy change' | 'Capacity sharing';

export interface MdsCatalogField {
  key: string;
  header: string;
  sheet: MdsSheetName;
  kind: 'scalar' | 'multi' | 'yesno' | 'number';
}
