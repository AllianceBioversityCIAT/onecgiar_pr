import { Injectable } from '@nestjs/common';
import { DataSource } from 'typeorm';
import { env } from 'process';
import { ResultTypeEnum } from '../../../shared/constants/result-type.enum';
import {
  MDS_MULTI_SEPARATOR,
  MDS_VALUE_KEYS,
  MdsRepositoryRow,
  MdsValue,
  MdsValueKey,
} from './mds-export.types';

type RawRow = Record<string, any>;

/**
 * Batched reads for the bilateral center MDS export (spec `bilateral/center-mds-export`, CME-T-1).
 *
 * Column map: `docs/specs/bilateral/center-mds-export/execution.md`, section "CME-T-1 column map".
 * Every method takes `ids` (result ids) and the number of queries is bounded by the catalog, never
 * by the number of results: 11 always-on queries plus at most 8 for the result types present
 * (19 maximum). Rows are ordered in SQL; multi-value cells are joined here with `; ` (never
 * `GROUP_CONCAT`, whose default 1024-byte limit would silently truncate a long list).
 *
 * Version scoping happens on `result` only: child tables have no `version_id` (P-15), they are
 * reached through `result_id`, and `is_active` is applied where the column exists.
 */
@Injectable()
export class MdsExportRepository {
  constructor(private readonly dataSource: DataSource) {}

  async getMdsRows(ids: number[]): Promise<Map<number, MdsRepositoryRow>> {
    const result = new Map<number, MdsRepositoryRow>();
    const cleanIds = [
      ...new Set((ids ?? []).map(Number).filter((n) => Number.isInteger(n))),
    ];
    if (!cleanIds.length) return result;

    const identityRows = await this.run(
      'identity',
      this.identitySql(),
      cleanIds,
    );
    const typeOf = new Map<number, number>();
    for (const row of identityRows) {
      const id = Number(row.result_id);
      typeOf.set(id, Number(row.result_type_id));
      result.set(id, {
        result_id: id,
        result_code: Number(row.result_code),
        title: this.text(row.title),
        result_type_id: Number(row.result_type_id),
        result_type: this.text(row.result_type),
        status: this.text(row.status),
        phase_name: this.text(row.phase_name),
        version_id: Number(row.version_id),
        source: this.text(row.source),
        values: this.emptyValues(),
      });
      const values = result.get(id)!.values;
      values.description = this.text(row.description);
      values.lead_contact_person = this.text(row.lead_contact_person);
      values.annual_update = this.text(row.annual_update);
      values.geo_scope = this.text(row.geo_scope);
    }
    if (!result.size) return result;

    const idsOfType = (type: ResultTypeEnum): number[] =>
      [...typeOf.entries()].filter(([, t]) => t === type).map(([id]) => id);

    // Shared groups: always on, one query each, for every id the identity query returned.
    const found = [...result.keys()];
    const [
      centers,
      leadProject,
      institutions,
      toc,
      regions,
      countries,
      subNational,
      evidence,
      reasons,
      mergeSplit,
    ] = await Promise.all([
      this.run('centers', this.centersSql(), found),
      this.run('lead_project', this.leadProjectSql(), found),
      this.run('institutions', this.institutionsSql(), found),
      this.run('toc', this.tocSql(), found),
      this.run('regions', this.regionsSql(), found),
      this.run('countries', this.countriesSql(), found),
      this.run('sub_national', this.subNationalSql(), found),
      this.run('evidence', this.evidenceSql(), found),
      this.run('discontinued_reasons', this.reasonsSql(), found),
      this.run('merge_split', this.mergeSplitSql(), found),
    ]);

    this.applyCenters(result, centers);
    this.applyList(result, leadProject, 'lead_project', (r) =>
      this.text(r.name),
    );
    this.applyInstitutions(result, institutions);
    this.applyToc(result, toc);
    this.applyList(result, regions, 'regions', (r) => this.text(r.name));
    this.applyList(result, countries, 'countries', (r) => this.text(r.name));
    this.applyList(result, subNational, 'sub_national', (r) => {
      const country = this.text(r.country_name);
      const area = this.text(r.area_name);
      if (!area) return null;
      return country ? `${country}: ${area}` : area;
    });
    this.applyList(result, evidence, 'evidence', (r) => this.text(r.link));
    this.applyList(result, reasons, 'annual_update_reasons', (r) => {
      const reason = this.text(r.reason);
      if (!reason) return null;
      const description = this.text(r.description);
      return description ? `${reason}: ${description}` : reason;
    });
    this.applyList(result, mergeSplit, 'annual_update_targets', (r) =>
      this.text(r.target_code),
    );

    // Type groups: only for the result types that are present.
    const kp = idsOfType(ResultTypeEnum.KNOWLEDGE_PRODUCT);
    const innoDev = idsOfType(ResultTypeEnum.INNOVATION_DEVELOPMENT);
    const innoUse = idsOfType(ResultTypeEnum.INNOVATION_USE);
    const policy = idsOfType(ResultTypeEnum.POLICY_CHANGE);
    const capDev = idsOfType(ResultTypeEnum.CAPACITY_SHARING_FOR_DEVELOPMENT);

    await Promise.all([
      kp.length
        ? this.run('kp', this.kpSql(), kp).then((rows) =>
            this.applyScalarRows(result, rows, (v, r) => {
              v.kp_handle = this.text(r.handle);
              v.kp_is_melia = this.yesNo(r.is_melia);
              v.kp_melia_planned = this.yesNo(r.melia_planned);
              v.kp_melia_type = this.text(r.melia_type);
              v.kp_melia_study_toc = this.text(r.melia_study_toc);
              v.kp_melia_study_ost = this.text(r.melia_study_ost);
            }),
          )
        : null,
      innoDev.length
        ? this.run('innodev', this.innoDevSql(), innoDev).then((rows) =>
            this.applyScalarRows(result, rows, (v, r) => {
              v.innodev_typology = this.text(r.typology);
              v.innodev_readiness = this.text(r.readiness);
              v.innodev_short_title = this.text(r.short_title);
            }),
          )
        : null,
      innoUse.length ? this.loadInnovationUse(result, innoUse) : null,
      policy.length
        ? this.run('policy', this.policySql(), policy).then((rows) =>
            this.applyScalarRows(result, rows, (v, r) => {
              v.policy_type = this.text(r.policy_type);
              v.policy_stage = this.text(r.policy_stage);
            }),
          )
        : null,
      capDev.length
        ? this.run('capdev', this.capDevSql(), capDev).then((rows) =>
            this.applyScalarRows(result, rows, (v, r) => {
              v.capdev_female = this.num(r.female);
              v.capdev_male = this.num(r.male);
              v.capdev_non_binary = this.num(r.non_binary);
              v.capdev_unknown = this.num(r.unknown);
              v.capdev_delivery_method = this.text(r.delivery_method);
              v.capdev_length = this.text(r.length);
            }),
          )
        : null,
    ]);

    return result;
  }

  // ---------------------------------------------------------------- execution helpers

  /** Runs one tagged statement with `ids` bound as `?` parameters (never interpolated). */
  private run(tag: string, sql: string, ids: number[]): Promise<RawRow[]> {
    const placeholders = ids.map(() => '?').join(',');
    return this.dataSource.query(
      `/* mds-export:${tag} */ ${sql.replace('{IDS}', placeholders)}`,
      ids,
    );
  }

  private async loadInnovationUse(
    result: Map<number, MdsRepositoryRow>,
    ids: number[],
  ): Promise<void> {
    const [current, actors, measures, investment] = await Promise.all([
      this.run('innouse_current', this.innoUseCurrentSql(), ids),
      this.run('innouse_actors', this.innoUseActorsSql(), ids),
      this.run('innouse_measures', this.innoUseMeasuresSql(), ids),
      this.run('innouse_investment', this.innoUseInvestmentSql(), ids),
    ]);
    this.applyScalarRows(result, current, (v, r) => {
      v.innouse_current_use = this.text(r.current_use);
    });
    this.applyList(result, actors, 'innouse_actors', (r) => {
      const type = this.text(r.actor_type);
      if (!type) return null;
      const other = this.text(r.other_actor_type);
      const label = other ? `${type} (${other})` : type;
      const total = this.num(r.how_many);
      return total === null ? label : `${label}: ${total}`;
    });
    this.applyList(result, measures, 'innouse_measures', (r) => {
      const unit = this.text(r.unit);
      if (!unit) return null;
      const quantity = this.num(r.quantity);
      return quantity === null ? unit : `${unit}: ${quantity}`;
    });
    this.applyList(result, investment, 'innouse_investment', (r) => {
      const project = this.text(r.project_name);
      if (!project) return null;
      if (Number(r.is_determined) === 1)
        return `${project}: yet to be determined`;
      const amount = this.num(r.kind_cash);
      return amount === null ? project : `${project}: ${amount}`;
    });
  }

  // ---------------------------------------------------------------- shaping helpers

  private emptyValues(): Record<MdsValueKey, MdsValue> {
    const values = {} as Record<MdsValueKey, MdsValue>;
    for (const key of MDS_VALUE_KEYS) values[key] = null;
    return values;
  }

  /** Trimmed text, or null for null/undefined/blank. */
  private text(value: unknown): string | null {
    if (value === null || value === undefined) return null;
    const s = String(value).trim();
    return s === '' ? null : s;
  }

  /** A number (a real 0 stays 0), or null. mysql2 returns bigint columns as strings. */
  private num(value: unknown): number | null {
    if (value === null || value === undefined || value === '') return null;
    const n = Number(value);
    return Number.isFinite(n) ? n : null;
  }

  private yesNo(value: unknown): string | null {
    if (value === null || value === undefined || value === '') return null;
    return Number(value) === 1 || value === true ? 'Yes' : 'No';
  }

  /** Rows already ordered by SQL; one element per row; joined with `; ` in the order received. */
  private applyList(
    result: Map<number, MdsRepositoryRow>,
    rows: RawRow[],
    key: MdsValueKey,
    element: (row: RawRow) => string | null,
  ): void {
    const elements = new Map<number, string[]>();
    for (const row of rows) {
      const id = Number(row.result_id);
      if (!result.has(id)) continue;
      const text = element(row);
      if (text === null) continue;
      const list = elements.get(id) ?? [];
      list.push(text);
      elements.set(id, list);
    }
    for (const [id, list] of elements) {
      result.get(id)!.values[key] = list.join(MDS_MULTI_SEPARATOR);
    }
  }

  /** One row per result (the first by SQL order wins when a result has several active rows). */
  private applyScalarRows(
    result: Map<number, MdsRepositoryRow>,
    rows: RawRow[],
    assign: (values: Record<MdsValueKey, MdsValue>, row: RawRow) => void,
  ): void {
    const seen = new Set<number>();
    for (const row of rows) {
      const id = Number(row.result_id);
      if (!result.has(id) || seen.has(id)) continue;
      seen.add(id);
      assign(result.get(id)!.values, row);
    }
  }

  private applyCenters(
    result: Map<number, MdsRepositoryRow>,
    rows: RawRow[],
  ): void {
    this.applyList(
      result,
      rows.filter((r) => Number(r.is_lead) === 1),
      'lead_center',
      (r) => this.text(r.name),
    );
    this.applyList(
      result,
      rows.filter((r) => Number(r.is_lead) !== 1),
      'contributing_centers',
      (r) => this.text(r.name),
    );
  }

  private applyInstitutions(
    result: Map<number, MdsRepositoryRow>,
    rows: RawRow[],
  ): void {
    // The bilateral form stores a Knowledge Product's external partners as role 8 and every
    // other type's as role 2, so only that role is the one the form shows.
    const partnerRole = (r: RawRow): number =>
      result.get(Number(r.result_id))?.result_type_id ===
      ResultTypeEnum.KNOWLEDGE_PRODUCT
        ? 8
        : 2;
    this.applyList(
      result,
      rows.filter((r) => Number(r.role_id) === partnerRole(r)),
      'external_partners',
      (r) => this.text(r.name),
    );
    this.applyList(
      result,
      rows.filter((r) => Number(r.role_id) === 4),
      'policy_implementing_orgs',
      (r) => this.text(r.name),
    );
  }

  /**
   * ToC: one SQL row per mapping x indicator x target of the owner initiative. Each cell lists one
   * element per distinct mapping (level, ToC result), indicator row (indicator) or target row
   * (contribution), in id order. It never takes just the first mapping.
   */
  private applyToc(
    result: Map<number, MdsRepositoryRow>,
    rows: RawRow[],
  ): void {
    interface Acc {
      planned: Set<number>;
      mappings: Set<number>;
      indicators: Set<number>;
      targets: Set<number>;
      level: string[];
      toc: string[];
      indicator: string[];
      contribution: string[];
    }
    const accs = new Map<number, Acc>();
    for (const row of rows) {
      const id = Number(row.result_id);
      if (!result.has(id)) continue;
      const acc =
        accs.get(id) ??
        ({
          planned: new Set(),
          mappings: new Set(),
          indicators: new Set(),
          targets: new Set(),
          level: [],
          toc: [],
          indicator: [],
          contribution: [],
        } as Acc);
      accs.set(id, acc);

      const planned = this.num(row.planned_result);
      if (planned !== null) acc.planned.add(planned);

      const mappingId = Number(row.result_toc_result_id);
      if (!acc.mappings.has(mappingId)) {
        acc.mappings.add(mappingId);
        const level = this.text(row.level_name);
        if (level) acc.level.push(level);
        const tocResult = this.text(row.toc_result_name);
        if (tocResult) acc.toc.push(tocResult);
      }

      const indicatorId = this.num(row.result_toc_result_indicator_id);
      if (indicatorId !== null && !acc.indicators.has(indicatorId)) {
        acc.indicators.add(indicatorId);
        const description = this.text(row.indicator_description);
        if (description) acc.indicator.push(description);
      }

      const targetId = this.num(row.indicators_targets);
      if (targetId !== null && !acc.targets.has(targetId)) {
        acc.targets.add(targetId);
        const contribution = this.num(row.contributing_indicator);
        if (contribution !== null) acc.contribution.push(String(contribution));
      }
    }

    const join = (list: string[]): string | null =>
      list.length ? list.join(MDS_MULTI_SEPARATOR) : null;
    for (const [id, acc] of accs) {
      const values = result.get(id)!.values;
      if (acc.planned.has(1)) values.toc_planned = 'Yes';
      else if (acc.planned.has(0)) values.toc_planned = 'No';
      values.toc_level = join(acc.level);
      values.toc_result = join(acc.toc);
      values.toc_indicator = join(acc.indicator);
      values.toc_contribution = join(acc.contribution);
    }
  }

  // ---------------------------------------------------------------- SQL (one statement per group)

  private identitySql(): string {
    return `
      SELECT
        r.id AS result_id,
        r.result_code,
        r.title,
        r.result_type_id,
        rt.name AS result_type,
        rs.status_name AS status,
        v.phase_name,
        r.version_id,
        r.source,
        r.description,
        r.lead_contact_person,
        CASE
          WHEN r.is_discontinued = 1 THEN 'Yes'
          WHEN r.is_discontinued = 0 THEN 'No'
          ELSE NULL
        END AS annual_update,
        CASE
          WHEN r.geographic_scope_id = 1 THEN 'Global'
          WHEN r.geographic_scope_id = 2 THEN 'Regional'
          WHEN r.geographic_scope_id IN (3, 4) THEN 'Country'
          WHEN r.geographic_scope_id = 5 THEN 'Sub-national'
          WHEN r.geographic_scope_id = 50 THEN 'This is yet to be determined'
          ELSE NULL
        END AS geo_scope
      FROM result r
      JOIN version v ON v.id = r.version_id
      LEFT JOIN result_type rt ON rt.id = r.result_type_id
      LEFT JOIN result_status rs ON rs.result_status_id = r.status_id
      WHERE r.id IN ({IDS})
      ORDER BY r.id`;
  }

  private centersSql(): string {
    return `
      SELECT
        rc.result_id,
        IF(rc.is_leading_result = 1, 1, 0) AS is_lead,
        COALESCE(
          NULLIF(CONCAT_WS(' - ', ci.acronym, ci.name), ''),
          rc.center_id
        ) AS name
      FROM results_center rc
      LEFT JOIN clarisa_center cc ON cc.code = rc.center_id
      LEFT JOIN clarisa_institutions ci ON ci.id = cc.institutionId
      WHERE rc.result_id IN ({IDS})
        AND rc.is_active = 1
      ORDER BY rc.result_id, name, rc.id`;
  }

  private leadProjectSql(): string {
    return `
      SELECT
        rbp.result_id,
        COALESCE(NULLIF(cp.full_name, ''), cp.short_name) AS name
      FROM results_by_projects rbp
      JOIN clarisa_projects cp ON cp.id = rbp.project_id
      WHERE rbp.result_id IN ({IDS})
        AND rbp.is_active = 1
        AND rbp.is_lead = 1
      ORDER BY rbp.result_id, rbp.id`;
  }

  /** External partners (role 2, or 8 for a Knowledge Product) and policy implementing organizations (role 4) in one statement. */
  private institutionsSql(): string {
    return `
      SELECT
        rbi.result_id,
        rbi.institution_roles_id AS role_id,
        ci.name
      FROM results_by_institution rbi
      JOIN clarisa_institutions ci ON ci.id = rbi.institutions_id
      WHERE rbi.result_id IN ({IDS})
        AND rbi.is_active = 1
        AND rbi.institution_roles_id IN (2, 4, 8)
      ORDER BY rbi.result_id, ci.name, rbi.id`;
  }

  /**
   * Every active ToC mapping of the result's owner initiative (role 1), with its indicators and
   * targets. The indicator text is a correlated sub-select (active first, lowest id) because
   * `toc_results_indicators.related_node_id` is not unique and the stored id may be either key.
   */
  private tocSql(): string {
    const toc = env.DB_TOC;
    return `
      SELECT
        rbi.result_id,
        rtr.result_toc_result_id,
        rtr.planned_result,
        tl.name AS level_name,
        tr.result_title AS toc_result_name,
        rtri.result_toc_result_indicator_id,
        (
          SELECT tri.indicator_description
          FROM ${toc}.toc_results_indicators tri
          WHERE CONVERT(tri.related_node_id USING utf8mb4) COLLATE utf8mb4_unicode_ci
              = CONVERT(rtri.toc_results_indicator_id USING utf8mb4) COLLATE utf8mb4_unicode_ci
            OR CONVERT(CAST(tri.id AS CHAR) USING utf8mb4) COLLATE utf8mb4_unicode_ci
              = CONVERT(rtri.toc_results_indicator_id USING utf8mb4) COLLATE utf8mb4_unicode_ci
          ORDER BY tri.is_active DESC, tri.id
          LIMIT 1
        ) AS indicator_description,
        rit.indicators_targets,
        rit.contributing_indicator
      FROM results_by_inititiative rbi
      JOIN results_toc_result rtr
        ON rtr.results_id = rbi.result_id
        AND rtr.initiative_id = rbi.inititiative_id
        AND rtr.is_active = 1
      LEFT JOIN toc_level tl ON tl.toc_level_id = rtr.toc_level_id
      LEFT JOIN ${toc}.toc_results tr ON tr.id = rtr.toc_result_id
      LEFT JOIN results_toc_result_indicators rtri
        ON rtri.results_toc_results_id = rtr.result_toc_result_id
        AND rtri.is_active = 1
        AND (rtri.is_not_aplicable = 0 OR rtri.is_not_aplicable IS NULL)
      LEFT JOIN result_indicators_targets rit
        ON rit.result_toc_result_indicator_id = rtri.result_toc_result_indicator_id
        AND rit.is_active = 1
      WHERE rbi.result_id IN ({IDS})
        AND rbi.initiative_role_id = 1
        AND rbi.is_active = 1
      ORDER BY
        rbi.result_id,
        rtr.result_toc_result_id,
        rtri.result_toc_result_indicator_id,
        rit.indicators_targets`;
  }

  private regionsSql(): string {
    return `
      SELECT rr.result_id, cr.name
      FROM result_region rr
      JOIN clarisa_regions cr ON cr.um49Code = rr.region_id
      WHERE rr.result_id IN ({IDS})
        AND rr.is_active = 1
        AND rr.geo_scope_role_id = 1
      ORDER BY rr.result_id, cr.name, rr.result_region_id`;
  }

  private countriesSql(): string {
    return `
      SELECT rc.result_id, cc.name
      FROM result_country rc
      JOIN clarisa_countries cc ON cc.id = rc.country_id
      WHERE rc.result_id IN ({IDS})
        AND rc.is_active = 1
        AND rc.geo_scope_role_id = 1
      ORDER BY rc.result_id, cc.name, rc.result_country_id`;
  }

  /** The table the form writes is result_country_subnational (P-19), not the legacy result_countries_sub_national. */
  private subNationalSql(): string {
    return `
      SELECT
        rc.result_id,
        cc.name AS country_name,
        COALESCE(
          NULLIF(css.name, ''),
          NULLIF(css.local_name, ''),
          css.romanization_system_name
        ) AS area_name
      FROM result_country rc
      JOIN result_country_subnational rcs
        ON rcs.result_country_id = rc.result_country_id
        AND rcs.is_active > 0
        AND rcs.geo_scope_role_id = 1
      JOIN clarisa_countries cc ON cc.id = rc.country_id
      JOIN clarisa_subnational_scopes css ON css.code = rcs.clarisa_subnational_scope_code
      WHERE rc.result_id IN ({IDS})
        AND rc.is_active = 1
        AND rc.geo_scope_role_id = 1
      ORDER BY rc.result_id, cc.name, area_name, rcs.result_country_subnational_id`;
  }

  private evidenceSql(): string {
    return `
      SELECT e.result_id, e.link
      FROM evidence e
      WHERE e.result_id IN ({IDS})
        AND e.evidence_type_id = 1
        AND e.is_supplementary = 0
        AND e.is_active = 1
        AND e.link IS NOT NULL
        AND TRIM(e.link) <> ''
      ORDER BY e.result_id, e.id`;
  }

  private reasonsSql(): string {
    return `
      SELECT rido.result_id, ido.\`option\` AS reason, rido.description
      FROM results_investment_discontinued_options rido
      JOIN investment_discontinued_option ido
        ON ido.investment_discontinued_option_id = rido.investment_discontinued_option_id
      WHERE rido.result_id IN ({IDS})
        AND rido.is_active = 1
      ORDER BY rido.result_id, ido.\`option\`, rido.results_investment_discontinued_option_id`;
  }

  private mergeSplitSql(): string {
    return `
      SELECT ms.origin_result_id AS result_id, t.result_code AS target_code
      FROM result_innovation_merge_split ms
      JOIN result t ON t.id = ms.target_result_id
      WHERE ms.origin_result_id IN ({IDS})
        AND ms.is_active = 1
      ORDER BY ms.origin_result_id, t.result_code, ms.result_innovation_merge_split_id`;
  }

  private kpSql(): string {
    const toc = env.DB_TOC;
    const ost = env.DB_OST;
    return `
      SELECT
        rkp.results_id AS result_id,
        rkp.handle,
        rkp.is_melia,
        rkp.melia_previous_submitted AS melia_planned,
        mt.name AS melia_type,
        (
          SELECT trm.title
          FROM ${toc}.toc_results_melias trm
          WHERE CONVERT(trm.melia_id USING utf8mb4) COLLATE utf8mb4_unicode_ci
            = CONVERT(rkp.toc_melia_study_id USING utf8mb4) COLLATE utf8mb4_unicode_ci
          ORDER BY trm.id
          LIMIT 1
        ) AS melia_study_toc,
        (
          SELECT CONCAT('(', msa.anticipated_year_completion, ') - ', msa.result_title)
          FROM ${ost}.melia_studies_activities msa
          WHERE msa.id = rkp.ost_melia_study_id
          LIMIT 1
        ) AS melia_study_ost
      FROM results_knowledge_product rkp
      LEFT JOIN clarisa_melia_study_type mt ON mt.id = rkp.melia_type_id
      WHERE rkp.results_id IN ({IDS})
        AND rkp.is_active = 1
      ORDER BY rkp.results_id, rkp.result_knowledge_product_id`;
  }

  private innoDevSql(): string {
    return `
      SELECT
        rid.results_id AS result_id,
        it.name AS typology,
        rl.name AS readiness,
        rid.short_title
      FROM results_innovations_dev rid
      LEFT JOIN clarisa_innovation_type it ON it.code = rid.innovation_nature_id
      LEFT JOIN clarisa_innovation_readiness_level rl ON rl.id = rid.innovation_readiness_level_id
      WHERE rid.results_id IN ({IDS})
        AND rid.is_active = 1
      ORDER BY rid.results_id, rid.result_innovation_dev_id`;
  }

  private innoUseCurrentSql(): string {
    return `
      SELECT riu.results_id AS result_id, riu.use_expansion_narrative AS current_use
      FROM results_innovations_use riu
      WHERE riu.results_id IN ({IDS})
        AND riu.is_active = 1
      ORDER BY riu.results_id, riu.result_innovation_use_id`;
  }

  /** Section 1 = current use; the 2030 projection is not rendered by the form. */
  private innoUseActorsSql(): string {
    return `
      SELECT ra.result_id, aty.name AS actor_type, ra.other_actor_type, ra.how_many
      FROM result_actors ra
      LEFT JOIN actor_type aty ON aty.actor_type_id = ra.actor_type_id
      WHERE ra.result_id IN ({IDS})
        AND ra.section_id = 1
        AND ra.is_active = 1
      ORDER BY ra.result_id, aty.name, ra.result_actors_id`;
  }

  private innoUseMeasuresSql(): string {
    return `
      SELECT rim.result_id, rim.unit_of_measure AS unit, rim.quantity
      FROM result_ip_measure rim
      WHERE rim.result_id IN ({IDS})
        AND rim.section_id = 1
        AND rim.is_active = 1
        AND rim.unit_of_measure IS NOT NULL
        AND TRIM(rim.unit_of_measure) <> ''
      ORDER BY rim.result_id, rim.unit_of_measure, rim.result_ip_measure_id`;
  }

  /** The table is spelled non_pooled_projetct_budget in the schema. */
  private innoUseInvestmentSql(): string {
    return `
      SELECT
        rbp.result_id,
        COALESCE(NULLIF(cp.full_name, ''), cp.short_name) AS project_name,
        nppb.kind_cash,
        nppb.is_determined
      FROM results_by_projects rbp
      JOIN clarisa_projects cp ON cp.id = rbp.project_id
      LEFT JOIN non_pooled_projetct_budget nppb
        ON nppb.result_project_id = rbp.id
        AND nppb.is_active = 1
      WHERE rbp.result_id IN ({IDS})
        AND rbp.is_active = 1
      ORDER BY rbp.result_id, project_name, rbp.id, nppb.non_pooled_projetct_budget_id`;
  }

  private policySql(): string {
    return `
      SELECT
        rpc.result_id,
        pt.name AS policy_type,
        ps.name AS policy_stage
      FROM results_policy_changes rpc
      LEFT JOIN clarisa_policy_type pt ON pt.id = rpc.policy_type_id
      LEFT JOIN clarisa_policy_stage ps ON ps.id = rpc.policy_stage_id
      WHERE rpc.result_id IN ({IDS})
        AND rpc.is_active = 1
      ORDER BY rpc.result_id, rpc.result_policy_change_id`;
  }

  /** A stored length of 1 or 2 is "Long-term" (4) plus a degree, as the form loads it. */
  private capDevSql(): string {
    return `
      SELECT
        rcd.result_id,
        rcd.female_using AS female,
        rcd.male_using AS male,
        rcd.non_binary_using AS non_binary,
        rcd.has_unkown_using AS unknown,
        dm.name AS delivery_method,
        ct.name AS length
      FROM results_capacity_developments rcd
      LEFT JOIN capdevs_delivery_methods dm
        ON dm.capdev_delivery_method_id = rcd.capdev_delivery_method_id
      LEFT JOIN capdevs_term ct
        ON ct.capdev_term_id = IF(rcd.capdev_term_id IN (1, 2), 4, rcd.capdev_term_id)
      WHERE rcd.result_id IN ({IDS})
        AND rcd.is_active = 1
      ORDER BY rcd.result_id, rcd.result_capacity_development_id`;
  }
}
