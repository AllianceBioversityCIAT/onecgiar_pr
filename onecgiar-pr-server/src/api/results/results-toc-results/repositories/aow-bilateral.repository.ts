import { Injectable } from '@nestjs/common';
import { DataSource } from 'typeorm';
import { env } from 'node:process';
import { HandlersError } from '../../../../shared/handlers/error.utils';
import type { ReportingTocContext } from '../../../results-framework-reporting/reporting-toc-context/reporting-toc-context.interface';
import { ProgressRollup, rollUpIndicators } from './toc-progress-rollup';
import { W1_W2_RESULT_SOURCE_FILTER } from '../../../../shared/constants/w1-w2-result-source-filter.constant';
import { TOC_KPI_COVERAGE_STATUS_IDS } from '../../../../shared/constants/toc-kpi-coverage-status.constant';
import { ResultStatusData } from '../../../../shared/constants/result-status.enum';
import { buildOwnerCenterAliasJoin } from '../../../bilateral/utils/project-owner-center-sql.util';

/**
 * @akili-spec changes/center-results-kpi-chips CRK-R-5 / CRK-DD-0.
 * Other output / Other outcome KPIs are `type_value = 'custom'` rows whose only discriminator is
 * the (trimmed, case-insensitive) `type_name`, so the specific `type_value LIKE` patterns never
 * matched them. These branches are appended AFTER those patterns (a specific type always wins) and
 * are interpolated into BOTH CASE copies of the select (result_type_id and the result_type_name
 * subselect) so the two cannot drift. Free labels (`other`, `Other quantitative measure ...`) do
 * not start with these prefixes and stay uncategorised. Ids: 8 = Other output, 4 = Other outcome.
 */
const CUSTOM_OTHER_KPI_CASE_BRANCHES = `
          WHEN tri.type_value = 'custom' AND LOWER(TRIM(tri.type_name)) LIKE 'other output%' THEN 8
          WHEN tri.type_value = 'custom' AND LOWER(TRIM(tri.type_name)) LIKE 'other outcome%' THEN 4`;

interface TocResultRow {
  toc_result_id: number;
  category: string;
  result_title: string;
  related_node_id: string | null;
  indicator_id: number | null;
  indicator_description: string | null;
  toc_result_indicator_id: string | null;
  indicator_related_node_id: string | null;
  unit_messurament: string | null;
  type_value: string | null;
  type_name: string | null;
  location: string | null;
  target_value_sum: number | null;
  actual_achieved_value_sum: number | null;
  progress_percentage: string | null;
  /** P2-3296: Submitted + Approved, alongside the QA pair above. */
  preliminary_achieved_value_sum?: number | null;
  preliminary_progress_percentage?: string | null;
  /** indicator-achieved-value-per-center / RFR-DD-2: union-of-status "Achieved" figure. */
  achieved_value_sum?: number | null;
  /** @akili-spec bugfix/achieved-counts-submitted — formatted % from achieved_value_sum (ACS-R-1/2). */
  achieved_progress_percentage?: string | null;
  number_target?: string | null;
  target_date?: number | null;
  target_value?: number | null;
  result_type_id?: number | null;
  result_type_name?: string | null;
  result_level_id?: number | null;
  is_aow?: number | null;
  center_id?: number | null;
  center_acronym?: string | null;
  /** P2-3255: `id::acronym` pairs joined by `||`, one target = one row. Null when unassociated. */
  centers_concat?: string | null;
  /** P2-3257: the target's own id — what tells a shared target from individual ones. */
  toc_indicator_target_id?: number | null;
}

export interface TocResultResponse {
  toc_result_id: number;
  category: string;
  result_title: string;
  related_node_id: string | null;
  result_level_id?: number | null;
  /** P2-3114: Clarisa initiative ids from toc_result_synergy_programs (same contract as C&P toc v2). */
  contributing_synergy_program_initiative_ids?: number[];
  /** True when the ToC node is explicitly linked to the queried AOW (wp_id IS NOT NULL and matched). False for program-level nodes that appear under all AOWs. */
  is_aow?: boolean;
  /**
   * P2-3296 AC2 — this HLO's own progress, averaged over its indicators. Indicators with no
   * usable target are excluded, and `indicators_counted` / `indicators_total` say so.
   */
  progress?: ProgressRollup;
  indicators: Array<{
    indicator_id: number;
    indicator_description: string | null;
    toc_result_indicator_id: string | null;
    related_node_id: string | null;
    unit_messurament: string | null;
    type_value: string | null;
    type_name: string | null;
    location: string | null;
    target_value_sum: number | null;
    actual_achieved_value_sum?: number | null;
    progress_percentage?: string | null;
    /** P2-3296: Submitted + Approved, alongside the QA pair above. */
    preliminary_achieved_value_sum?: number | null;
    preliminary_progress_percentage?: string | null;
    /** indicator-achieved-value-per-center / RFR-DD-2: union-of-status "Achieved" figure. */
    achieved_value_sum?: number | null;
    /** @akili-spec bugfix/achieved-counts-submitted — formatted % from achieved_value_sum (ACS-R-1/2). */
    achieved_progress_percentage?: string | null;
    number_target?: string | null;
    target_date?: number | null;
    target_value?: number | null;
    result_type_id?: number | null;
    result_type_name?: string | null;
    result_level_id?: number | null;
    /** Center for this disaggregated indicator row (toc_result_indicator_target_center → clarisa_institutions). */
    /**
     * P2-3255: every centre holding this target. The scalars below stay for consumers that
     * already read them, but are only filled when exactly ONE centre holds it — naming one of
     * several as "the" centre is the misreport this ticket is about.
     */
    centers: Array<{ center_id: number; center_acronym: string | null }>;
    center_id?: number | null;
    center_acronym?: string | null;
    /**
     * P2-3257: identity of the target this row represents. Two centres carrying the SAME id share
     * one target; different ids mean each centre has its own. Without it the client cannot tell
     * the two apart, which is the whole ask of that ticket.
     */
    toc_indicator_target_id?: number | null;
  }>;
}

interface TocQueryOptions {
  areaAcronym?: string;
  categories?: string[];
  context: ReportingTocContext;
  /** When true, restricts results to toc_results with wp_id IS NULL (not linked to any Area of Work). */
  intermediateOnly?: boolean;
}

export interface TocWorkPackageRow {
  id: number;
  code: string;
  name: string;
  composeCode: string;
  year: number;
}

// BIL-TOC-T-2: flat row returned by findProjectTocLinkage (grouping into nodes is done by callers)
export interface ProjectTocLinkageRow {
  toc_result_id: number;
  category: string;
  result_title: string;
  related_node_id: string | null;
  indicator_id: number | null;
  indicator_description: string | null;
  indicator_type: string | null;
  // Target row identity, distinct from indicator_id: one indicator/year can carry several target
  // rows (toc_result_indicator_target.number_target), each optionally broken down by CGIAR
  // center via toc_result_indicator_target_center — the fan-out this repository must NOT collapse
  // into a single unlabeled value (post-implementation audit, 2026-09-18).
  toc_indicator_target_id: number | null;
  target_value: number | string | null;
  center_id: number | null;
}

export interface ProjectTocLinkageIndicatorTarget {
  year: number;
  value: number | string | null;
  toc_indicator_target_id: number | null;
  center_ids: number[];
}

export interface ProjectTocLinkageIndicator {
  id: number;
  description: string | null;
  type: string | null;
  targets: ProjectTocLinkageIndicatorTarget[];
}

export interface ProjectTocLinkageNode {
  toc_result_id: number;
  category?: string;
  result_title?: string;
  title?: string;
  toc_level_id?: number | null;
  level_name?: string | null;
  related_node_id: string | null;
  indicators: ProjectTocLinkageIndicator[];
}

/**
 * TKP-T-1: the ToC context of the coverage query plus the page version that
 * bounds the covered set (`result.version_id`).
 */
export interface PortfolioTocCoverageContext extends ReportingTocContext {
  versionId: number;
}

export interface PortfolioTocCoverageRow {
  official_code: string;
  category: string;
  total: number;
  covered: number;
  /** TND-T-1: distinct in-scope KPIs with no target for the year (not in total). */
  noTarget: number;
}

/** KRC-T-1 / design §6: one linked result of one indicator node, with its status and anchors. */
export interface IndicatorResultStatusLink {
  toc_result_id: number;
  related_node_id: string;
  result_id: number;
  status_id: number;
  anchors: number[];
  has_unanchored: boolean;
}

@Injectable()
export class AoWBilateralRepository {
  constructor(
    private readonly dataSource: DataSource,
    private readonly _handlersError: HandlersError,
  ) {}

  private async resolveContext(
    contextOrYear?: ReportingTocContext | number,
  ): Promise<ReportingTocContext> {
    if (
      typeof contextOrYear === 'object' &&
      contextOrYear !== null &&
      typeof contextOrYear.phaseUuid === 'string'
    ) {
      return contextOrYear;
    }

    const hasYearOverride = typeof contextOrYear === 'number';
    const query = `
      SELECT
        v.phase_year,
        v.toc_pahse_id
      FROM ${env.DB_NAME}.version v
      WHERE
        v.is_active = 1
        AND v.status = 1
        AND v.app_module_id = 1
        ${hasYearOverride ? 'AND v.phase_year = ?' : ''}
      LIMIT 1
    `;
    const rows = await this.dataSource.query(
      query,
      hasYearOverride ? [contextOrYear] : [],
    );
    const row = rows?.[0];
    const phaseUuid =
      typeof row?.toc_pahse_id === 'string' ? row.toc_pahse_id : '';
    const reportingYear = Number(
      hasYearOverride ? contextOrYear : row?.phase_year,
    );

    if (!phaseUuid || !Number.isFinite(reportingYear)) {
      throw this._handlersError.returnErrorRepository({
        error: 'Missing TOC phase context for reporting queries',
        className: AoWBilateralRepository.name,
        debug: true,
      });
    }

    return { reportingYear, phaseUuid };
  }

  private resolveAreaAcronym(program: string, compositeCode: string): string {
    const normalizedProgram = program.trim().toUpperCase();
    const normalizedComposite = compositeCode.trim().toUpperCase();
    const prefix = `${normalizedProgram}-`;

    return normalizedComposite.startsWith(prefix)
      ? normalizedComposite.slice(prefix.length)
      : normalizedComposite;
  }

  // Backward-compatible helper used by legacy tests and call sites.
  private async getCurrentTocPhaseId(): Promise<string | null> {
    try {
      const context = await this.resolveContext();
      return context.phaseUuid;
    } catch (error) {
      this._handlersError.returnErrorRepository({
        error,
        className: AoWBilateralRepository.name,
        debug: true,
      });
      return null;
    }
  }

  /**
   * Returns active work packages linked to OUTPUT/OUTCOME ToC nodes
   * for the requested program, constrained by reporting phase and year.
   *
   * Prefers clarisa wp metadata when a clarisa row exists for the acronym;
   * otherwise falls back to local wp rows (e.g. SP02 boards synced as local only).
   */
  async findWorkPackagesByProgram(
    programOfficialCode: string,
    context: ReportingTocContext,
  ): Promise<TocWorkPackageRow[]> {
    const query = `
      SELECT
        UPPER(TRIM(wp.acronym)) AS code,
        COALESCE(MAX(cw.toc_id), MAX(wp.toc_id)) AS id,
        COALESCE(MAX(cw.name), MAX(wp.name)) AS name,
        COALESCE(MAX(cw.wp_official_code), MAX(wp.wp_official_code)) AS composeCode,
        MAX(wp.year) AS year
      FROM ${env.DB_TOC}.toc_work_packages wp
      INNER JOIN ${env.DB_TOC}.toc_results tr ON tr.wp_id = wp.toc_id
      LEFT JOIN ${env.DB_TOC}.toc_work_packages cw
        ON UPPER(TRIM(cw.acronym)) = UPPER(TRIM(wp.acronym))
        AND cw.year = wp.year
        AND LOWER(TRIM(cw.source)) = 'clarisa'
        AND cw.wp_official_code LIKE CONCAT(?, '-%')
      WHERE tr.official_code = ?
        AND tr.phase = ?
        AND tr.is_active = 1
        AND tr.category IN ('OUTPUT', 'OUTCOME')
        AND wp.year = ?
        AND wp.wp_official_code LIKE CONCAT(?, '-%')
      GROUP BY UPPER(TRIM(wp.acronym))
      ORDER BY code ASC
    `;

    try {
      const rows = await this.dataSource.query(query, [
        programOfficialCode,
        programOfficialCode,
        context.phaseUuid,
        context.reportingYear,
        programOfficialCode,
      ]);
      return (rows ?? []).map((row: any) => ({
        id: Number(row.id),
        code: row.code,
        name: row.name,
        composeCode: row.composeCode,
        year: Number(row.year),
      }));
    } catch (error) {
      throw this._handlersError.returnErrorRepository({
        error,
        className: AoWBilateralRepository.name,
        debug: true,
      });
    }
  }

  async countProgramLevelOutcomes(
    programOfficialCode: string,
    context: ReportingTocContext,
  ): Promise<{ intermediateCount: number; eoi2030Count: number }> {
    try {
      const [intermediateRows, eoiRows] = await Promise.all([
        this.dataSource.query(
          `SELECT COUNT(*) AS cnt
           FROM \`${env.DB_TOC}\`.toc_results tr
           WHERE tr.official_code = ?
             AND tr.category IN ('OUTPUT', 'OUTCOME')
             AND tr.wp_id IS NULL
             AND tr.is_active = 1
             AND tr.phase = ?`,
          [programOfficialCode, context.phaseUuid],
        ),
        this.dataSource.query(
          `SELECT COUNT(*) AS cnt
           FROM \`${env.DB_TOC}\`.toc_results tr
           WHERE tr.official_code = ?
             AND tr.category = 'EOI'
             AND tr.is_active = 1
             AND tr.phase = ?`,
          [programOfficialCode, context.phaseUuid],
        ),
      ]);
      return {
        intermediateCount: Number(intermediateRows[0]?.cnt ?? 0),
        eoi2030Count: Number(eoiRows[0]?.cnt ?? 0),
      };
    } catch (error) {
      throw this._handlersError.returnErrorRepository({
        error,
        className: AoWBilateralRepository.name,
        debug: true,
      });
    }
  }

  async findUnitAcronymsByProgram(
    programOfficialCode: string,
    contextOrYear?: ReportingTocContext | number,
  ): Promise<Set<string>> {
    try {
      const context = await this.resolveContext(contextOrYear);
      const workPackages = await this.findWorkPackagesByProgram(
        programOfficialCode,
        context,
      );
      const acronyms = new Set<string>();
      for (const row of workPackages) {
        const value = row?.code?.trim();
        if (value) acronyms.add(value.toUpperCase());
      }
      return acronyms;
    } catch (error) {
      throw this._handlersError.returnErrorRepository({
        error,
        className: AoWBilateralRepository.name,
        debug: true,
      });
    }
  }

  private async fetchAndGroupTocResults(
    program: string,
    context: ReportingTocContext,
    queryOptions: Omit<TocQueryOptions, 'context'>,
    // 2030 Outcomes aggregates its contributions over the whole 2025-2030 window instead of the
    // reporting year, so the caller has to be able to say so.
    contributionOptions?: {
      isCumulative?: boolean;
      fromYear?: number;
      toYear?: number;
    },
  ): Promise<TocResultResponse[]> {
    const { query, params } = this.buildTocQuery(program, {
      ...queryOptions,
      context,
    });

    const [rows, contributions, contributionsByCenter] = await Promise.all([
      this.dataSource.query(query, params) as Promise<TocResultRow[]>,
      this.getIndicatorContributions(program, context, contributionOptions),
      this.getIndicatorContributionsByCenter(
        program,
        context,
        contributionOptions,
      ),
    ]);

    const enhancedRows = rows.map((row) => {
      const rowCenters = this.centreFieldsOf(row).centers;

      // A target row held by one or more identified centres shows ONLY what those centres
      // contributed — never the whole node's pooled total, which is what made every sibling
      // row on a shared node look identical regardless of which centre actually reported.
      // A target with no identified centre (rare — centers_concat empty) falls back to the
      // pooled node figure, since there is no narrower number to show.
      let actual: number;
      let preliminary: number;
      let achieved: number;

      if (rowCenters.length > 0) {
        const perRow = this.sumContributionsForCenters(
          contributionsByCenter,
          row.indicator_id,
          rowCenters.map((centre) => centre.center_id),
          row.toc_indicator_target_id,
          // RRC-T-6: the cumulative window (2030 Outcomes) pins rows to the reporting year while
          // its contributions span 2025-2030, and every year carries its own target id — an exact
          // anchor match would drop other years' contributions, so it keeps centre intersection.
          !contributionOptions?.isCumulative,
        );
        actual = perRow.actual_achieved_value_sum;
        preliminary = perRow.preliminary_achieved_value_sum;
        achieved = perRow.achieved_value_sum;
      } else {
        actual =
          contributions.get(row.indicator_id)?.actual_achieved_value_sum ?? 0;
        preliminary =
          contributions.get(row.indicator_id)?.preliminary_achieved_value_sum ??
          0;
        achieved = contributions.get(row.indicator_id)?.achieved_value_sum ?? 0;
      }

      const targetValue = Number(row.target_value_sum) || 0;

      return {
        ...row,
        actual_achieved_value_sum: actual,
        progress_percentage: this.formatProgressPercentage(
          this.calculateProgressPercentage(targetValue, actual),
        ),
        // P2-3296: the second bar. Defaults mirror the QA pair above — an indicator with no
        // contributions at all reads 0 / '0%', not null, so the client never has to guard.
        preliminary_achieved_value_sum: preliminary,
        preliminary_progress_percentage: this.formatProgressPercentage(
          this.calculateProgressPercentage(targetValue, preliminary),
        ),
        // indicator-achieved-value-per-center / RFR-DD-2: mapIndicatorContributionRow already
        // computes this union-of-status figure — it was being dropped here before reaching
        // groupTocRows, so the client never received it.
        achieved_value_sum: achieved,
        // @akili-spec bugfix/achieved-counts-submitted (ACS-R-1/ACS-R-2): same formatter as the
        // QA/preliminary pairs above, applied to the union-basis figure.
        achieved_progress_percentage: this.formatProgressPercentage(
          this.calculateProgressPercentage(targetValue, achieved),
        ),
      };
    });

    return this.groupTocRows(enhancedRows);
  }

  async findByCompositeCode(
    program: string,
    composite_code: string,
    contextOrYear: ReportingTocContext | number,
  ) {
    const context = await this.resolveContext(contextOrYear);
    const areaAcronym = this.resolveAreaAcronym(program, composite_code);
    try {
      return await this.fetchAndGroupTocResults(program, context, {
        areaAcronym,
        categories: ['OUTPUT', 'OUTCOME'],
      });
    } catch (error) {
      throw this._handlersError.returnErrorRepository({
        error,
        className: AoWBilateralRepository.name,
        debug: true,
      });
    }
  }

  async find2030Outcomes(
    program: string,
    contextOrYear: ReportingTocContext | number,
  ) {
    const context = await this.resolveContext(contextOrYear);
    try {
      // Keep this branch's cumulative window: 2030 Outcomes aggregates contributions across
      // 2025-2030, not just the reporting year. staging's refactor extracted the fetch+group into
      // `fetchAndGroupTocResults`, which now forwards these options.
      return await this.fetchAndGroupTocResults(
        program,
        context,
        { categories: ['EOI'] },
        { isCumulative: true, fromYear: 2025, toYear: 2030 },
      );
    } catch (error) {
      throw this._handlersError.returnErrorRepository({
        error,
        className: AoWBilateralRepository.name,
        debug: true,
      });
    }
  }

  async findIntermediateOutcomes(
    program: string,
    contextOrYear: ReportingTocContext | number,
  ) {
    const context = await this.resolveContext(contextOrYear);
    try {
      return await this.fetchAndGroupTocResults(program, context, {
        categories: ['OUTPUT', 'OUTCOME'],
        intermediateOnly: true,
      });
    } catch (error) {
      throw this._handlersError.returnErrorRepository({
        error,
        className: AoWBilateralRepository.name,
        debug: true,
      });
    }
  }

  private buildTocQuery(
    program: string,
    options: TocQueryOptions,
  ): { query: string; params: Array<string | number> } {
    const categories =
      options.categories && options.categories.length > 0
        ? options.categories
        : ['OUTPUT', 'OUTCOME'];

    const params: Array<string | number> = [];
    const categoryPlaceholders = categories.map(() => '?').join(', ');

    let query = `
      SELECT
        tr.id as toc_result_id,
        tr.category,
        tr.result_title AS result_title,
        tr.related_node_id AS related_node_id,
        ${options.areaAcronym ? '(wp.toc_id IS NOT NULL)' : 'NULL'} AS is_aow,
        tri.id AS indicator_id,
        tri.indicator_description,
        tri.toc_result_indicator_id,
        tri.related_node_id AS indicator_related_node_id,
        tri.unit_messurament AS unit_messurament,
        tri.type_value,
        NULLIF(TRIM(tri.type_name), '') AS type_name,
        tri.location,
        -- P2-3255, second half. Rows are grouped by trit.toc_indicator_target_id, so every
        -- group IS one target — but the centre joins remain below, so the group still holds one
        -- row per associated centre and SUM went on counting the same target once per centre.
        -- SP-13 KPI 1.3.3, a target of 1 document shared by 10 centres, read 10. MAX over a value
        -- that is itself part of the grouping key returns the target's own value, immune to how
        -- many centres hold it.
        --
        -- Do NOT overwrite this with getIndicatorContributions' figure instead: that one sums an
        -- indicator's whole set of targets (KPI 1.3.1 = 2480 over 9 targets) while this row is ONE
        -- target — it would stamp 2480 onto each of the nine rows.
        --
        -- Keep the words that the spec slices this query on out of this comment.
        COALESCE(MAX(CAST(trit.target_value AS SIGNED)), 0) AS target_value_sum,
        trit.number_target,
        trit.target_date,
        trit.target_value,
        trit.toc_indicator_target_id,
        GROUP_CONCAT(
          DISTINCT CONCAT(tritc.center_id, '::', COALESCE(ci.acronym, ''))
          ORDER BY ci.acronym SEPARATOR '||'
        ) AS centers_concat,
        CASE
          WHEN tri.type_value LIKE '%Number of Policy%' THEN 1
          WHEN tri.type_value LIKE '%Innovation Use%' THEN 2
          WHEN tri.type_value LIKE '%Number of people trained (capacity sharing for development)%' THEN 5
          WHEN tri.type_value LIKE '%Number of knowledge products%' THEN 6
          WHEN tri.type_value LIKE '%Number of innovations (innovation development)%' THEN 7${CUSTOM_OTHER_KPI_CASE_BRANCHES}
          ELSE NULL
        END AS result_type_id,
        (SELECT rt.name
         FROM ${env.DB_NAME}.result_type rt
         WHERE rt.id = CASE
           WHEN tri.type_value LIKE '%Number of Policy%' THEN 1
           WHEN tri.type_value LIKE '%Innovation Use%' THEN 2
           WHEN tri.type_value LIKE '%Number of people trained (capacity sharing for development)%' THEN 5
           WHEN tri.type_value LIKE '%Number of knowledge products%' THEN 6
           WHEN tri.type_value LIKE '%Number of innovations (innovation development)%' THEN 7${CUSTOM_OTHER_KPI_CASE_BRANCHES}
           ELSE NULL
         END) AS result_type_name,
        CASE
          WHEN tr.category = 'OUTCOME' THEN 3
          WHEN tr.category = 'OUTPUT' THEN 4
          WHEN tr.category = 'EOI' THEN 3
          ELSE NULL
        END AS result_level_id
      FROM ${env.DB_TOC}.toc_results tr
    `;

    if (options.areaAcronym) {
      // LEFT JOIN + (matched AOW OR null wp_id): ToC nodes without a work package /
      // area of work must appear under every AOW of the science program.
      query += `
        LEFT JOIN ${env.DB_TOC}.toc_work_packages wp ON tr.wp_id = wp.toc_id
          AND wp.year = ?
          AND UPPER(TRIM(wp.acronym)) = ?
          AND wp.wp_official_code LIKE CONCAT(?, '-%')
      `;
      params.push(
        options.context.reportingYear,
        options.areaAcronym.trim().toUpperCase(),
        program.trim().toUpperCase(),
      );
    }

    query += `
      LEFT JOIN ${env.DB_TOC}.toc_results_indicators tri ON tri.toc_results_id = tr.id
        AND tri.is_active = 1
      LEFT JOIN ${env.DB_TOC}.toc_result_indicator_target trit ON tri.id = trit.id_indicator
        AND CONVERT(trit.toc_result_indicator_id USING utf8mb4) = CONVERT(tri.related_node_id USING utf8mb4)
        AND trit.target_date = ?
      LEFT JOIN ${env.DB_TOC}.toc_result_indicator_target_center tritc
        ON trit.toc_indicator_target_id = tritc.toc_indicator_target_id
      LEFT JOIN ${env.DB_NAME}.clarisa_institutions ci
        ON tritc.center_id = ci.id
    `;
    params.push(options.context.reportingYear);

    query += `
      WHERE
        tr.official_code = ?
        AND tr.category IN (${categoryPlaceholders})
        AND tr.is_active = 1
    `;
    params.push(program, ...categories);
    query += ` AND tr.phase = ?`;
    params.push(options.context.phaseUuid);

    if (options.areaAcronym) {
      query += ` AND (wp.toc_id IS NOT NULL OR tr.wp_id IS NULL)`;
    }

    if (options.intermediateOnly) {
      query += ` AND tr.wp_id IS NULL`;
    }

    query += `
      GROUP BY
        tr.id,
        tr.category,
        tr.result_title,
        tr.related_node_id,
        tri.id,
        tri.indicator_description,
        tri.toc_result_indicator_id,
        tri.related_node_id,
        tri.unit_messurament,
        tri.type_value,
        tri.type_name,
        tri.location,
        trit.number_target,
        trit.target_date,
        trit.target_value,
        trit.toc_indicator_target_id
      ORDER BY tr.id ASC, tri.id ASC
    `;

    return { query, params };
  }

  /**
   * P2-3255. Turns the aggregated `id::acronym||id::acronym` string into the centre list, and
   * fills the legacy scalars only when a single centre holds the target.
   *
   * Both client consumers of the scalar already treat null as "no centre filter"
   * (`resolveTargetDetailsCenterId` falls back to a year/target lookup, `hasTargets` skips the
   * filter), so a shared target reads correctly rather than picking an arbitrary centre.
   */
  private centreFieldsOf(row: TocResultRow): {
    centers: Array<{ center_id: number; center_acronym: string | null }>;
    center_id: number | null;
    center_acronym: string | null;
  } {
    const centers = (row.centers_concat ?? '')
      .split('||')
      .filter((pair) => pair !== '')
      .map((pair) => {
        const [id, acronym] = pair.split('::');
        return {
          center_id: Number(id),
          center_acronym:
            acronym === '' || acronym === undefined ? null : acronym,
        };
      })
      .filter((centre) => Number.isFinite(centre.center_id));

    const single = centers.length === 1 ? centers[0] : null;

    return {
      centers,
      center_id: single?.center_id ?? null,
      center_acronym: single?.center_acronym ?? null,
    };
  }

  private groupTocRows(rows: TocResultRow[]): TocResultResponse[] {
    const grouped = new Map<number, TocResultResponse>();

    for (const row of rows) {
      if (!grouped.has(row.toc_result_id)) {
        grouped.set(row.toc_result_id, {
          toc_result_id: row.toc_result_id,
          category: row.category,
          result_title: row.result_title,
          related_node_id: row.related_node_id,
          result_level_id: row.result_level_id ?? null,
          is_aow: Boolean(row.is_aow),
          indicators: [],
        });
      }

      if (row.indicator_id !== null) {
        const indicator: TocResultResponse['indicators'][number] = {
          indicator_id: row.indicator_id,
          indicator_description: row.indicator_description,
          toc_result_indicator_id: row.toc_result_indicator_id,
          related_node_id: row.indicator_related_node_id,
          unit_messurament: row.unit_messurament,
          type_value: row.type_value,
          type_name: row.type_name,
          location: row.location,
          target_value_sum: row.target_value_sum,
          actual_achieved_value_sum: row.actual_achieved_value_sum,
          // P2-3296: the second bar. This object lists its fields explicitly, so anything the
          // enhanced row carries but is not named here is dropped before the payload leaves.
          preliminary_achieved_value_sum:
            row.preliminary_achieved_value_sum ?? 0,
          preliminary_progress_percentage:
            row.preliminary_progress_percentage ?? '0%',
          achieved_value_sum: row.achieved_value_sum ?? 0,
          // @akili-spec bugfix/achieved-counts-submitted: this object lists its fields explicitly
          // (see the preliminary pair above) — default mirrors it so no consumer has to guard.
          achieved_progress_percentage:
            row.achieved_progress_percentage ?? '0%',
          number_target: row.number_target,
          target_date: row.target_date,
          target_value: row.target_value,
          progress_percentage: row.progress_percentage,
          result_level_id: row.result_level_id ?? null,
          result_type_id: row.result_type_id ?? null,
          result_type_name: row.result_type_name ?? null,
          toc_indicator_target_id: row.toc_indicator_target_id ?? null,
          ...this.centreFieldsOf(row),
        };

        grouped.get(row.toc_result_id)?.indicators.push(indicator);
      }
    }

    const results = Array.from(grouped.values());
    // P2-3296 AC2: every node carries its own rolled-up number, so the AoW and Science
    // Program levels above can average children that already know their own answer.
    for (const node of results) {
      node.progress = rollUpIndicators(node.indicators);
    }
    if (results.some((r) => r.is_aow)) {
      results.sort((a, b) => Number(b.is_aow) - Number(a.is_aow));
    }
    return results;
  }

  async findResultById(tocResultId: number, phaseUuid: string) {
    const query = `
      SELECT
        tr.id,
        tr.result_title,
        tr.category
      FROM ${env.DB_TOC}.toc_results tr
      WHERE tr.id = ?
      AND tr.phase = ?
      LIMIT 1;
    `;

    try {
      const rows = await this.dataSource.query(query, [tocResultId, phaseUuid]);
      return rows?.[0] ?? null;
    } catch (error) {
      throw this._handlersError.returnErrorRepository({
        error,
        className: AoWBilateralRepository.name,
        debug: true,
      });
    }
  }

  async findIndicatorById(indicatorId: number) {
    const query = `
      SELECT
        tri.id,
        tri.toc_results_id,
        tri.toc_result_indicator_id,
        tri.related_node_id
      FROM ${env.DB_TOC}.toc_results_indicators tri
      WHERE tri.id = ?
      AND tri.is_active = 1
      LIMIT 1;
    `;

    try {
      const rows = await this.dataSource.query(query, [indicatorId]);
      return rows?.[0] ?? null;
    } catch (error) {
      throw this._handlersError.returnErrorRepository({
        error,
        className: AoWBilateralRepository.name,
        debug: true,
      });
    }
  }

  private calculateProgressPercentage(
    targetValue: number,
    actualValue: number,
  ): number {
    if (targetValue > 0) {
      return (actualValue / targetValue) * 100;
    }
    if (targetValue === 0 && actualValue > 0) {
      return actualValue * 100;
    }
    return 0;
  }

  private formatProgressPercentage(progressPercentage: number): string {
    const progressRounded = Math.round(progressPercentage * 10) / 10;
    if (!Number.isFinite(progressRounded)) {
      return '0%';
    }
    if (Number.isInteger(progressRounded)) {
      return `${progressRounded.toFixed(0)}%`;
    }
    return `${progressRounded.toFixed(1)}%`;
  }

  /**
   * P2-3296: the row now carries two achieved figures instead of one.
   *
   * `actual_achieved_value_sum` and `progress_percentage` keep the exact meaning they have
   * had in production — QualityAssessed + Approved, the pair P2-2841 settled — so every
   * existing consumer reads the same number it read before. The preliminary pair is added
   * alongside rather than replacing anything.
   */
  private mapIndicatorContributionRow(row: {
    indicator_id: number;
    target_value_sum: unknown;
    actual_achieved_value_sum: unknown;
    preliminary_achieved_value_sum?: unknown;
    achieved_value_sum?: unknown;
    work_package_acronym: unknown;
  }) {
    const targetValue = Number(row.target_value_sum) || 0;
    const actualValue = Number(row.actual_achieved_value_sum) || 0;
    const preliminaryValue = Number(row.preliminary_achieved_value_sum) || 0;
    const achievedValue = Number(row.achieved_value_sum) || 0;

    return {
      target_value_sum: targetValue,
      actual_achieved_value_sum: actualValue,
      preliminary_achieved_value_sum: preliminaryValue,
      achieved_value_sum: achievedValue,
      work_package_acronym:
        typeof row.work_package_acronym === 'string'
          ? row.work_package_acronym
          : null,
      progress_percentage: this.formatProgressPercentage(
        this.calculateProgressPercentage(targetValue, actualValue),
      ),
      preliminary_progress_percentage: this.formatProgressPercentage(
        this.calculateProgressPercentage(targetValue, preliminaryValue),
      ),
    };
  }

  async getIndicatorContributions(
    program: string,
    contextOrYear?: ReportingTocContext | number,
    options?: { isCumulative?: boolean; fromYear?: number; toYear?: number },
  ) {
    const context = await this.resolveContext(contextOrYear);
    const isCumulative = !!options?.isCumulative;
    const fromYear = options?.fromYear ?? 2025;
    const toYear = options?.toYear ?? 2030;

    const tgtParams = isCumulative
      ? [fromYear, toYear, context.reportingYear, program, context.phaseUuid]
      : [
          context.reportingYear,
          context.reportingYear,
          program,
          context.phaseUuid,
        ];

    const actParams = isCumulative
      ? [fromYear, toYear, program]
      : [
          context.reportingYear,
          context.reportingYear,
          program,
          context.phaseUuid,
        ];

    const params: (string | number)[] = [...tgtParams, ...actParams];

    const query = `
      SELECT
        tgt.indicator_id,
        tgt.toc_result_indicator_id,
        tgt.target_value_sum,
        tgt.work_package_acronym,
        COALESCE(act.actual_achieved_value_sum, 0) AS actual_achieved_value_sum,
        COALESCE(act.preliminary_achieved_value_sum, 0) AS preliminary_achieved_value_sum,
        COALESCE(act.achieved_value_sum, 0) AS achieved_value_sum
      FROM (
        SELECT
          tri.id AS indicator_id,
          tri.toc_result_indicator_id,
          COALESCE(SUM(CAST(trit.target_value AS DECIMAL(15,2))), 0) AS target_value_sum,
          UPPER(TRIM(wp.acronym)) AS work_package_acronym
        FROM ${env.DB_TOC}.toc_results tr
        JOIN ${env.DB_TOC}.toc_results_indicators tri ON tri.toc_results_id = tr.id
        JOIN ${env.DB_TOC}.toc_result_indicator_target trit ON tri.id = trit.id_indicator
          AND CONVERT(trit.toc_result_indicator_id USING utf8mb4) = CONVERT(tri.related_node_id USING utf8mb4)
          AND ${isCumulative ? 'trit.target_date BETWEEN ? AND ?' : 'trit.target_date = ?'}
        LEFT JOIN ${env.DB_TOC}.toc_work_packages wp ON wp.toc_id = tr.wp_id
          AND wp.year = ?
        WHERE
          tr.official_code = ?
          AND tri.is_active = 1
          AND tr.phase = ?
        GROUP BY
          tri.id,
          tri.toc_result_indicator_id,
          wp.acronym
      ) AS tgt
      LEFT JOIN (
        SELECT
          tri.id AS indicator_id,
          tri.toc_result_indicator_id,
          -- P2-3296: both figures come out of one pass. Conditional aggregation rather than a
          -- second subquery, so the join, the date window and the level/type filters can never
          -- drift apart between the two bars — which is exactly how they would rot.
          COALESCE(SUM(CASE WHEN r.status_id IN (2, 6) THEN CAST(rit.contributing_indicator AS DECIMAL(15,2)) ELSE 0 END), 0) AS actual_achieved_value_sum,
          COALESCE(SUM(CASE WHEN r.status_id IN (3, 6) THEN CAST(rit.contributing_indicator AS DECIMAL(15,2)) ELSE 0 END), 0) AS preliminary_achieved_value_sum,
          -- indicator-achieved-value-per-center / RFR-DD-2: the display "Achieved" figure —
          -- the union of both bars' statuses — so submitted progress shows before QA concludes
          -- without any double count (a result carries exactly one current status_id).
          COALESCE(SUM(CASE WHEN r.status_id IN (2, 3, 6) THEN CAST(rit.contributing_indicator AS DECIMAL(15,2)) ELSE 0 END), 0) AS achieved_value_sum
        FROM ${env.DB_NAME}.result r
        LEFT JOIN ${env.DB_NAME}.results_toc_result rtr ON rtr.results_id = r.id
          AND rtr.is_active = 1
        LEFT JOIN ${env.DB_NAME}.results_toc_result_indicators rtri ON rtri.results_toc_results_id = rtr.result_toc_result_id
          AND rtri.is_active = 1
          AND rtri.is_not_aplicable = 0
        LEFT JOIN ${env.DB_NAME}.result_indicators_targets rit ON rit.result_toc_result_indicator_id = rtri.result_toc_result_indicator_id
          AND rit.is_active = 1
          AND rit.contributing_indicator IS NOT NULL
          AND ${isCumulative ? 'rit.target_date BETWEEN ? AND ?' : 'rit.target_date = ?'}
        JOIN ${env.DB_TOC}.toc_results tr ON tr.id = rtr.toc_result_id
        JOIN ${env.DB_TOC}.toc_results_indicators tri ON tri.toc_results_id = tr.id
          AND tri.is_active = 1
          AND CONVERT(rtri.toc_results_indicator_id USING utf8mb4) = CONVERT(tri.related_node_id USING utf8mb4)
        ${isCumulative ? '' : `LEFT JOIN ${env.DB_TOC}.toc_work_packages wp ON wp.toc_id = tr.wp_id AND wp.year = ?`}
        WHERE
          tr.official_code = ?
          AND r.is_active = 1
          /* P2-3296: the union of both bars — the split itself is done by the CASE
             expressions above, this filter only has to let both sets through.
               QA / Final  = (2, 6)  QualityAssessed + Approved. The pair P2-2841 fixed to
                                     align with View results; unchanged, so no number that is
                                     already on screen moves.
               Preliminary = (3, 6)  Submitted + Approved, per Nicoleta Trifa (1-Sep-2026):
                                     Editing is a draft and does not count until submitted, and
                                     Approved counts in BOTH bars because W3/Bilateral results
                                     are tagged to P/A AoW HLO targets.
             PendingReview (5), Rejected (7) and Draft (8) count towards neither. */
          AND r.status_id IN (2, 3, 6)
          AND r.result_level_id IN (3, 4)
          AND r.result_type_id IN (1, 2, 4, 5, 6, 7, 8, 10)
          ${isCumulative ? '' : 'AND tr.phase = ?'}
        GROUP BY
          tri.id,
          tri.toc_result_indicator_id
      ) AS act ON act.indicator_id = tgt.indicator_id
    `;

    try {
      const rows = await this.dataSource.query(query, params);
      const contributionsMap = new Map<
        number,
        {
          target_value_sum: number;
          actual_achieved_value_sum: number;
          preliminary_achieved_value_sum: number;
          achieved_value_sum: number;
          work_package_acronym: string | null;
          progress_percentage: string;
          preliminary_progress_percentage: string;
        }
      >();

      for (const row of rows) {
        contributionsMap.set(
          row.indicator_id,
          this.mapIndicatorContributionRow(row),
        );
      }

      return contributionsMap;
    } catch (error) {
      throw this._handlersError.returnErrorRepository({
        error,
        className: AoWBilateralRepository.name,
        debug: true,
      });
    }
  }

  /**
   * indicator-achieved-value-per-center follow-up: the pooled node total above is right for the
   * HLO/AoW/Program rollups (one number per node, regardless of how many centres hold its
   * targets), but WRONG for a per-target row on a node shared by several centres — every row
   * showed the whole node's total, so a centre that reported nothing looked identical to the one
   * that did.
   *
   * Returns, per indicator (node), the list of DISTINCT contributing results together with their
   * status, their own contributed value, and the set of centres THAT RESULT is tagged with.
   * `fetchAndGroupTocResults` sums a result in AT MOST ONCE per row — never once per matching
   * centre. An entry anchored to a `toc_indicator_target_id` belongs only to the row with that
   * exact id; an un-anchored (historical) entry is matched by intersecting that centre set with
   * the row's own centres. A single knowledge product
   * co-authored by five centres is one contribution, not five: grouping by centre directly (like
   * `getIndicatorContributions` does for the pooled node total) would fan the result out once per
   * centre and multiply it by however many of a shared target's centres it happens to hold.
   *
   * Deliberately a second query rather than adding centre to `getIndicatorContributions`'s own
   * GROUP BY, for the same fan-out reason — that one query the rollups above depend on staying a
   * single row per node.
   */
  async getIndicatorContributionsByCenter(
    program: string,
    contextOrYear?: ReportingTocContext | number,
    options?: { isCumulative?: boolean; fromYear?: number; toYear?: number },
  ) {
    const context = await this.resolveContext(contextOrYear);
    const isCumulative = !!options?.isCumulative;
    const fromYear = options?.fromYear ?? 2025;
    const toYear = options?.toYear ?? 2030;

    const dateParams = isCumulative
      ? [fromYear, toYear]
      : [context.reportingYear];
    const params: (string | number)[] = [
      ...dateParams,
      program,
      ...(isCumulative ? [] : [context.phaseUuid]),
    ];

    const query = `
      SELECT
        base.indicator_id,
        base.result_id,
        base.status_id,
        base.contributing_indicator,
        base.toc_indicator_target_id,
        -- results_center.center_id is a clarisa_center.code (e.g. "CENTER-02"), not the numeric
        -- clarisa_institutions id that toc_result_indicator_target_center uses for a target's own
        -- centres — resolve through clarisa_center so both sides key on the same institution id.
        GROUP_CONCAT(DISTINCT cc.institutionId) AS center_ids
      FROM (
        -- Computed BEFORE the centre join below, on purpose: a result tagged with several
        -- centres would otherwise fan this row out once per centre and the SUM would count
        -- rit.contributing_indicator that many times over for the very same contribution.
        SELECT
          tri.id AS indicator_id,
          r.id AS result_id,
          r.status_id AS status_id,
          -- reported-results-center-scoping / RRC-DD-3: the anchor this contribution was
          -- reported against. When present it replaces centre-set intersection as the
          -- isolation key in sumContributionsForCenters below (never combined with it).
          rit.toc_indicator_target_id AS toc_indicator_target_id,
          COALESCE(SUM(CAST(rit.contributing_indicator AS DECIMAL(15,2))), 0) AS contributing_indicator
        FROM ${env.DB_NAME}.result r
        LEFT JOIN ${env.DB_NAME}.results_toc_result rtr ON rtr.results_id = r.id
          AND rtr.is_active = 1
        LEFT JOIN ${env.DB_NAME}.results_toc_result_indicators rtri ON rtri.results_toc_results_id = rtr.result_toc_result_id
          AND rtri.is_active = 1
          AND rtri.is_not_aplicable = 0
        LEFT JOIN ${env.DB_NAME}.result_indicators_targets rit ON rit.result_toc_result_indicator_id = rtri.result_toc_result_indicator_id
          AND rit.is_active = 1
          AND rit.contributing_indicator IS NOT NULL
          AND ${isCumulative ? 'rit.target_date BETWEEN ? AND ?' : 'rit.target_date = ?'}
        JOIN ${env.DB_TOC}.toc_results tr ON tr.id = rtr.toc_result_id
        JOIN ${env.DB_TOC}.toc_results_indicators tri ON tri.toc_results_id = tr.id
          AND tri.is_active = 1
          AND CONVERT(rtri.toc_results_indicator_id USING utf8mb4) = CONVERT(tri.related_node_id USING utf8mb4)
        WHERE
          tr.official_code = ?
          AND r.is_active = 1
          AND r.status_id IN (2, 3, 6)
          AND r.result_level_id IN (3, 4)
          AND r.result_type_id IN (1, 2, 4, 5, 6, 7, 8, 10)
          ${isCumulative ? '' : 'AND tr.phase = ?'}
        GROUP BY
          tri.id,
          r.id,
          r.status_id,
          rit.toc_indicator_target_id
      ) AS base
      -- Same lead-centre definition result.repository.ts's \`lead_center\` subquery uses
      -- (is_leading_result = 1 OR is_primary = 1). Without it this joins EVERY results_center
      -- row, including the ones the system auto-tags \`from_toc = 1\` for every centre the shared
      -- ToC target names — which put a centre's own contribution on siblings it never reported
      -- to, the exact "shared" symptom this whole fix exists to remove.
      JOIN ${env.DB_NAME}.results_center rc ON rc.result_id = base.result_id
        AND rc.is_active = 1
        AND (rc.is_leading_result = 1 OR rc.is_primary = 1)
      JOIN ${env.DB_NAME}.clarisa_center cc ON cc.code = rc.center_id
      GROUP BY
        base.indicator_id,
        base.result_id,
        base.status_id,
        base.contributing_indicator,
        base.toc_indicator_target_id
    `;

    try {
      const rows = await this.dataSource.query(query, params);
      const map = new Map<
        number,
        Array<{
          status_id: number;
          contributing_indicator: number;
          centerIds: Set<number>;
          tocIndicatorTargetId: number | null;
        }>
      >();

      for (const row of rows) {
        const centerIds = new Set(
          String(row.center_ids ?? '')
            .split(',')
            .map((id) => Number(id))
            .filter((id) => Number.isFinite(id)),
        );
        if (centerIds.size === 0) continue;

        const entry = {
          status_id: Number(row.status_id),
          contributing_indicator: Number(row.contributing_indicator) || 0,
          centerIds,
          tocIndicatorTargetId:
            row.toc_indicator_target_id !== null &&
            row.toc_indicator_target_id !== undefined
              ? Number(row.toc_indicator_target_id)
              : null,
        };
        const existing = map.get(row.indicator_id);
        if (existing) {
          existing.push(entry);
        } else {
          map.set(row.indicator_id, [entry]);
        }
      }

      return map;
    } catch (error) {
      throw this._handlersError.returnErrorRepository({
        error,
        className: AoWBilateralRepository.name,
        debug: true,
      });
    }
  }

  /**
   * Sums the contributing results of one indicator (node) that belong to ONE target row, each
   * result counted once, never once per matching centre (see `getIndicatorContributionsByCenter`).
   * An entry carrying a `tocIndicatorTargetId` counts only for the row with that exact id (centres
   * ignored — sibling combination-groups sharing a centre stay isolated); an entry without one
   * (historical data) counts when it is tagged with AT LEAST ONE of `centerIds`.
   * `useAnchor = false` (cumulative 2030 Outcomes view, RRC-T-6) ignores every anchor and uses
   * the centre intersection for all entries.
   */
  private sumContributionsForCenters(
    contributionsByCenter: Map<
      number,
      Array<{
        status_id: number;
        contributing_indicator: number;
        centerIds: Set<number>;
        tocIndicatorTargetId: number | null;
      }>
    >,
    indicatorId: number,
    centerIds: number[],
    rowTocIndicatorTargetId?: number | string | null,
    useAnchor = true,
  ): {
    actual_achieved_value_sum: number;
    preliminary_achieved_value_sum: number;
    achieved_value_sum: number;
  } {
    const entries = contributionsByCenter.get(indicatorId) ?? [];
    let actual = 0;
    let preliminary = 0;
    let achieved = 0;

    // The row anchor comes straight from the driver, where a BIGINT can arrive as a string
    // (mysql2 bigNumberStrings); entry anchors are Number()-coerced. Normalise once so the
    // equality below never depends on the driver's representation.
    const rowAnchor =
      rowTocIndicatorTargetId === null ||
      rowTocIndicatorTargetId === undefined ||
      String(rowTocIndicatorTargetId).trim() === ''
        ? null
        : Number(rowTocIndicatorTargetId);
    const rowAnchorIsValid = rowAnchor !== null && Number.isFinite(rowAnchor);

    for (const entry of entries) {
      // reported-results-center-scoping / RRC-DD-3: an anchored entry counts ONLY for the exact
      // combination-group it was reported against — centre overlap is ignored entirely, so a
      // solo-IITA result never leaks into a sibling "CIMMYT, IITA" row. Un-anchored (historical)
      // entries keep the centre-set intersection unchanged (RRC-R-8).
      const holdsRow =
        useAnchor &&
        entry.tocIndicatorTargetId !== null &&
        entry.tocIndicatorTargetId !== undefined
          ? rowAnchorIsValid && entry.tocIndicatorTargetId === rowAnchor
          : centerIds.some((id) => entry.centerIds.has(id));
      if (!holdsRow) continue;

      if (entry.status_id === 2 || entry.status_id === 6) {
        actual += entry.contributing_indicator;
      }
      if (entry.status_id === 3 || entry.status_id === 6) {
        preliminary += entry.contributing_indicator;
      }
      if (
        entry.status_id === 2 ||
        entry.status_id === 3 ||
        entry.status_id === 6
      ) {
        achieved += entry.contributing_indicator;
      }
    }

    return {
      actual_achieved_value_sum: actual,
      preliminary_achieved_value_sum: preliminary,
      achieved_value_sum: achieved,
    };
  }

  async getPlannedKpisCountMap(
    contextOrYear?: ReportingTocContext | number,
  ): Promise<Map<string, number>> {
    try {
      const context = await this.resolveContext(contextOrYear);
      const query = `
        SELECT 
          tr.official_code,
          COUNT(DISTINCT tri.id) AS total_indicators
        FROM ${env.DB_TOC}.toc_results tr
        JOIN ${env.DB_TOC}.toc_results_indicators tri ON tri.toc_results_id = tr.id
        WHERE tri.is_active = 1 AND tr.phase = ?
        GROUP BY tr.official_code
      `;
      const rows = await this.dataSource.query(query, [context.phaseUuid]);
      const map = new Map<string, number>();
      for (const row of rows) {
        if (row.official_code) {
          map.set(
            String(row.official_code).trim().toUpperCase(),
            Number(row.total_indicators),
          );
        }
      }
      return map;
    } catch (error) {
      throw this._handlersError.returnErrorRepository({
        error,
        className: AoWBilateralRepository.name,
        debug: true,
      });
    }
  }

  /**
   * TKP-T-1 (toc-kpi-progress): ToC KPIs per program and node category, with how
   * many of them are covered. One statement; every caller value is bound.
   *
   * - Total: distinct active indicators on in-scope nodes of the ToC phase. OUTPUT
   *   keeps nodes in an AoW or without a work package; OUTCOME only nodes in an AoW
   *   (TKP-P-1, TKP-P-2). Target-only rule (P2-3974, spec toc-kpi-target-filter): an
   *   indicator counts only when it has at least one target row for the reporting
   *   year with value > 0, so a no-target indicator leaves both total and covered.
   * - No target: the same in-scope indicators that have no such target row. The
   *   target table is LEFT-joined so they stay in the row set, and the conditional
   *   counts keep them out of total and covered (TND-S-1.1 to TND-S-1.3).
   * - Covered: indicators reached by a pooled result in a counting status of the page
   *   version, through active links that are not marked not-applicable. The covered
   *   set is built first from `result` (version / source / status), then LEFT-joined
   *   by `tri.id`, because the indicator match needs CONVERT on both sides and cannot
   *   use an index (design section 8).
   */
  async getPortfolioTocCoverage(
    context: PortfolioTocCoverageContext,
  ): Promise<PortfolioTocCoverageRow[]> {
    try {
      const sourcePlaceholders = W1_W2_RESULT_SOURCE_FILTER.map(() => '?').join(
        ', ',
      );
      const statusPlaceholders = TOC_KPI_COVERAGE_STATUS_IDS.map(
        () => '?',
      ).join(', ');
      // @akili-spec changes/portfolio-overview-revamp/toc-kpi-no-target-disclosure (TND-T-1)
      // `tgt` is LEFT-joined: total and covered carry an explicit tgt condition
      // (TND-DD-2) and no_target counts the rows where tgt is NULL (TND-DD-1).
      const query = `
        SELECT
          tr.official_code AS official_code,
          tr.category AS category,
          COUNT(DISTINCT CASE WHEN tgt.indicator_id IS NOT NULL THEN tri.id END) AS total,
          COUNT(DISTINCT CASE WHEN tgt.indicator_id IS NOT NULL AND cov.indicator_id IS NOT NULL THEN tri.id END) AS covered,
          COUNT(DISTINCT CASE WHEN tgt.indicator_id IS NULL THEN tri.id END) AS no_target
        FROM ${env.DB_TOC}.toc_results tr
        LEFT JOIN ${env.DB_TOC}.toc_work_packages wp ON tr.wp_id = wp.toc_id
          AND wp.year = ?
          AND wp.wp_official_code LIKE CONCAT(tr.official_code, '-%')
        JOIN ${env.DB_TOC}.toc_results_indicators tri ON tri.toc_results_id = tr.id
          AND tri.is_active = 1
        LEFT JOIN (
          SELECT DISTINCT trit.id_indicator AS indicator_id,
                 trit.toc_result_indicator_id AS related_node_id
          FROM ${env.DB_TOC}.toc_result_indicator_target trit
          WHERE trit.target_date = ?
            AND CAST(trit.target_value AS DECIMAL(15,2)) > 0
        ) tgt ON tgt.indicator_id = tri.id
          AND CONVERT(tgt.related_node_id USING utf8mb4) = CONVERT(tri.related_node_id USING utf8mb4)
        LEFT JOIN (
          SELECT DISTINCT tri2.id AS indicator_id
          FROM ${env.DB_NAME}.result r
          JOIN ${env.DB_NAME}.results_toc_result rtr ON rtr.results_id = r.id
            AND rtr.is_active = 1
          JOIN ${env.DB_NAME}.results_toc_result_indicators rtri ON rtri.results_toc_results_id = rtr.result_toc_result_id
            AND rtri.is_active = 1
            AND rtri.is_not_aplicable = 0
          JOIN ${env.DB_TOC}.toc_results_indicators tri2 ON tri2.toc_results_id = rtr.toc_result_id
            AND CONVERT(rtri.toc_results_indicator_id USING utf8mb4) = CONVERT(tri2.related_node_id USING utf8mb4)
          WHERE r.is_active = 1
            AND r.source IN (${sourcePlaceholders})
            AND r.status_id IN (${statusPlaceholders})
            AND r.version_id = ?
        ) cov ON cov.indicator_id = tri.id
        WHERE tr.phase = ?
          AND tr.is_active = 1
          AND tr.category IN ('OUTPUT', 'OUTCOME')
          AND (
            (tr.category = 'OUTPUT' AND (wp.toc_id IS NOT NULL OR tr.wp_id IS NULL))
            OR (tr.category = 'OUTCOME' AND wp.toc_id IS NOT NULL)
          )
        GROUP BY tr.official_code, tr.category
      `;
      const rows = await this.dataSource.query(query, [
        context.reportingYear,
        context.reportingYear,
        ...W1_W2_RESULT_SOURCE_FILTER,
        ...TOC_KPI_COVERAGE_STATUS_IDS,
        context.versionId,
        context.phaseUuid,
      ]);
      return rows.map(
        (row: Record<string, unknown>): PortfolioTocCoverageRow => ({
          official_code: row.official_code as string,
          category: row.category as string,
          total: Number(row.total),
          covered: Number(row.covered),
          noTarget: Number(row.no_target),
        }),
      );
    } catch (error) {
      // debug: false: with true the handler logs the query text and bound params.
      throw this._handlersError.returnErrorRepository({
        error,
        className: AoWBilateralRepository.name,
        debug: false,
      });
    }
  }

  /**
   * @akili-spec result-framework-reporting/kpi-row-status-counts (KRC-T-1, KRC-DD-1/2/3/4/6)
   * Every result linked to an indicator node of one program + ToC phase, per status, with the
   * anchors of its active target rows. The population mirrors the indicator drawer
   * (`ExistingResultContributorsLoaderService`, scope 'all'): active rtr/rtri/rit/result,
   * `is_not_aplicable = 0`, INNER active target row, status set of ALL_SCOPE; and, like the
   * drawer, NO `contributing_indicator`, `target_date`, type or level filter. The client applies
   * the per-row anchor rule. SELECT only; the phase comes from `resolveContext` (no version ids).
   */
  async findIndicatorResultStatusLinks(
    program: string,
    contextOrYear?: ReportingTocContext | number,
  ): Promise<IndicatorResultStatusLink[]> {
    try {
      const context = await this.resolveContext(contextOrYear);
      const statusIds = [
        ResultStatusData.Editing.value,
        ResultStatusData.QualityAssessed.value,
        ResultStatusData.Submitted.value,
        ResultStatusData.PendingReview.value,
        ResultStatusData.Approved.value,
      ];

      const query = `
        SELECT
          rtr.toc_result_id AS toc_result_id,
          rtri.toc_results_indicator_id AS related_node_id,
          r.id AS result_id,
          r.status_id AS status_id,
          -- GROUP_CONCAT is capped at group_concat_max_len (1024 chars default); negligible for anchor id lists.
          GROUP_CONCAT(DISTINCT rit.toc_indicator_target_id) AS anchors,
          MAX(CASE WHEN rit.toc_indicator_target_id IS NULL THEN 1 ELSE 0 END) AS has_unanchored
        FROM ${env.DB_NAME}.result r
        JOIN ${env.DB_NAME}.results_toc_result rtr ON rtr.results_id = r.id
          AND rtr.is_active = 1
        JOIN ${env.DB_NAME}.results_toc_result_indicators rtri ON rtri.results_toc_results_id = rtr.result_toc_result_id
          AND rtri.is_active = 1
          AND rtri.is_not_aplicable = 0
        JOIN ${env.DB_NAME}.result_indicators_targets rit ON rit.result_toc_result_indicator_id = rtri.result_toc_result_indicator_id
          AND rit.is_active = 1
        JOIN ${env.DB_TOC}.toc_results tr ON tr.id = rtr.toc_result_id
        WHERE tr.official_code = ?
          AND tr.phase = ?
          AND r.is_active = 1
          AND r.status_id IN (${statusIds.map(() => '?').join(', ')})
        GROUP BY
          rtr.toc_result_id,
          rtri.toc_results_indicator_id,
          r.id,
          r.status_id
      `;

      const rows = await this.dataSource.query(query, [
        program,
        context.phaseUuid,
        ...statusIds,
      ]);

      return (rows ?? []).map(
        (row: Record<string, unknown>): IndicatorResultStatusLink => {
          const anchors = new Set<number>();
          for (const raw of `${row.anchors ?? ''}`.split(',')) {
            const trimmed = raw.trim();
            if (trimmed === '') continue;
            const parsed = Number(trimmed);
            if (Number.isFinite(parsed)) anchors.add(parsed);
          }
          return {
            toc_result_id: Number(row.toc_result_id),
            related_node_id: `${row.related_node_id}`,
            result_id: Number(row.result_id),
            status_id: Number(row.status_id),
            anchors: [...anchors],
            has_unanchored: Number(row.has_unanchored) === 1,
          };
        },
      );
    } catch (error) {
      // debug: false: with true the handler logs the query text and bound params.
      throw this._handlersError.returnErrorRepository({
        error,
        className: AoWBilateralRepository.name,
        debug: false,
      });
    }
  }

  async findBilateralProjectById(tocResultId: number, phaseUuid: string) {
    const ownerAlias = buildOwnerCenterAliasJoin('cp', 'cc_alias');
    const query = `
      SELECT
        tr.id AS toc_result_id,
        tr.official_code AS official_code,
        cp.id AS project_id,
        trp.name AS project_name,
        trp.project_summary AS project_summary,
        cp.organization_code AS organization_code,
        ci.id AS organization_id,
        ci.name AS organization_name,
        ci.acronym AS organization_acronym,
        ci.website_link AS organization_website_link
      FROM ${env.DB_TOC}.toc_results tr
      JOIN ${env.DB_TOC}.toc_result_projects trp ON trp.toc_result_id_toc = tr.related_node_id
      -- trp.project_id is the ToC's own id; CLARISA is matched by code (short_name).
      LEFT JOIN clarisa_projects cp ON cp.short_name = trp.code
      ${ownerAlias.joinSql}
      LEFT JOIN clarisa_institutions ci ON ci.id = COALESCE(cp.organization_code, cc_alias.institutionId)
      WHERE tr.id = ?
        AND tr.phase = ?
    `;

    try {
      return await this.dataSource.query(query, [
        ...ownerAlias.params,
        tocResultId,
        phaseUuid,
      ]);
    } catch (error) {
      throw this._handlersError.returnErrorRepository({
        error,
        className: AoWBilateralRepository.name,
        debug: true,
      });
    }
  }

  async findBilateralProjectsByProgramOfficialCode(
    programOfficialCode: string,
    phaseUuid: string,
  ) {
    const ownerAlias = buildOwnerCenterAliasJoin(
      'cp',
      'cc_alias',
      `${env.DB_NAME}.`,
    );
    const query = `
      SELECT
        tr.id AS toc_result_id,
        tr.official_code AS official_code,
        cp.id AS project_id,
        trp.name AS project_name,
        trp.project_summary AS project_summary,
        cp.organization_code AS organization_code,
        ci.id AS organization_id,
        ci.name AS organization_name,
        ci.acronym AS organization_acronym,
        ci.website_link AS organization_website_link
      FROM ${env.DB_TOC}.toc_results tr
      JOIN ${env.DB_TOC}.toc_result_projects trp ON trp.toc_result_id_toc = tr.related_node_id
      -- trp.project_id is the ToC's own id; CLARISA is matched by code (short_name).
      LEFT JOIN ${env.DB_NAME}.clarisa_projects cp ON cp.short_name = trp.code
      ${ownerAlias.joinSql}
      LEFT JOIN ${env.DB_NAME}.clarisa_institutions ci ON ci.id = COALESCE(cp.organization_code, cc_alias.institutionId)
      WHERE UPPER(TRIM(tr.official_code)) = UPPER(TRIM(?))
        AND tr.phase = ?
      ORDER BY trp.name ASC, tr.id ASC
    `;

    try {
      return await this.dataSource.query(query, [
        ...ownerAlias.params,
        programOfficialCode,
        phaseUuid,
      ]);
    } catch (error) {
      throw this._handlersError.returnErrorRepository({
        error,
        className: AoWBilateralRepository.name,
        debug: true,
      });
    }
  }

  /**
   * Get all targets for an indicator from the reporting year onward with their contributing centers.
   * @param indicatorId The indicator ID from toc_results_indicators
   * @param reportingYear Active reporting phase year (from ReportingTocContext)
   * @returns Array of targets with their centers
   */
  async findTargetsWithCentersByIndicatorId(
    indicatorId: number,
    reportingYear: number,
  ) {
    const query = `
      SELECT
        trit.toc_indicator_target_id,
        trit.target_date AS year,
        trit.target_value,
        trit.number_target,
        tritc.center_id,
        ci.acronym AS center_acronym,
        ci.name AS center_name
      FROM ${env.DB_TOC}.toc_result_indicator_target trit
      LEFT JOIN ${env.DB_TOC}.toc_result_indicator_target_center tritc 
        ON trit.toc_indicator_target_id = tritc.toc_indicator_target_id
      LEFT JOIN ${env.DB_NAME}.clarisa_institutions ci 
        ON tritc.center_id = ci.id
      WHERE trit.id_indicator = ?
        AND trit.target_date >= ?
      ORDER BY trit.target_date ASC, ci.acronym ASC
    `;

    try {
      const rows = await this.dataSource.query(query, [
        indicatorId,
        reportingYear,
      ]);

      // Group by target_id to consolidate centers
      const targetsMap = new Map<
        number,
        {
          toc_indicator_target_id: number;
          year: number;
          target_value: number;
          number_target: string;
          centers: Array<{
            center_id: number;
            center_acronym: string;
            center_name: string;
          }>;
        }
      >();

      for (const row of rows) {
        const targetId = row.toc_indicator_target_id;

        if (!targetsMap.has(targetId)) {
          targetsMap.set(targetId, {
            toc_indicator_target_id: targetId,
            year: row.year,
            target_value: row.target_value,
            number_target: row.number_target,
            centers: [],
          });
        }

        // Add center if exists
        if (row.center_id) {
          targetsMap.get(targetId).centers.push({
            center_id: row.center_id,
            center_acronym: row.center_acronym,
            center_name: row.center_name,
          });
        }
      }

      return Array.from(targetsMap.values());
    } catch (error) {
      throw this._handlersError.returnErrorRepository({
        error,
        className: AoWBilateralRepository.name,
        debug: true,
      });
    }
  }

  // ─── BIL-TOC-T-2: lead project helper ───────────────────────────────────────

  /**
   * Returns the lead project id for a result.
   * Uses project_id (never project name) as the join key.
   * ORDER BY is_lead DESC, id DESC LIMIT 1 — the lead row comes first.
   * Returns null when no active rows exist or on error (never throws).
   */
  async findLeadProjectId(resultId: number): Promise<number | null> {
    const query = `
      SELECT rbp.project_id, rbp.is_lead
      FROM ${env.DB_NAME}.results_by_projects rbp
      WHERE rbp.result_id = ? AND rbp.is_active = 1
      ORDER BY rbp.is_lead DESC, rbp.id DESC
      LIMIT 1
    `;

    try {
      const rows = await this.dataSource.query(query, [resultId]);
      const firstRow = rows?.[0];
      if (!firstRow || firstRow.project_id == null) {
        return null;
      }
      return Number(firstRow.project_id);
    } catch (error) {
      this._handlersError.returnErrorRepository({
        error: `findLeadProjectId error for result_id=${resultId}: ${error}`,
        className: AoWBilateralRepository.name,
        debug: true,
      });
      return null;
    }
  }

  // ─── BIL-TOC-T-2: project ToC linkage query ─────────────────────────────────

  /**
   * Reads flat project ToC linkage rows for a project under a science program and phase.
   * Cross-schema query starting from Integration_information.toc_result_projects.
   * Never filters or joins by project name (R-1, R-8). `projectId` is a clarisa_projects.id,
   * resolved to the ToC row through `trp.code = cp.short_name` (the ToC's own project_id differs).
   * One query; grouping into ProjectTocLinkageNode[] is done by callers (design §5).
   * Returns [] when no rows found; returns null on error and logs result context (never throws).
   */
  async findProjectTocLinkage(
    projectId: number,
    programOfficialCode: string,
    phaseUuid: string,
    reportingYear: number,
  ): Promise<ProjectTocLinkageRow[] | null> {
    const query = `
      SELECT
        tr.id AS toc_result_id,
        tr.category,
        tr.result_title,
        tr.related_node_id,
        tri.id AS indicator_id,
        tri.indicator_description AS indicator_description,
        tri.type_name AS indicator_type,
        trit.toc_indicator_target_id AS toc_indicator_target_id,
        trit.target_value AS target_value,
        tritc.center_id AS center_id
      FROM ${env.DB_TOC}.toc_result_projects trp
      -- projectId is a clarisa_projects.id; the ToC links it by code, not by its own project_id.
      JOIN ${env.DB_NAME}.clarisa_projects cp ON cp.short_name = trp.code
      JOIN ${env.DB_TOC}.toc_results tr ON tr.related_node_id = trp.toc_result_id_toc
      LEFT JOIN ${env.DB_TOC}.toc_results_indicators tri
        ON tri.toc_results_id = tr.id
        AND tri.is_active = 1
      LEFT JOIN ${env.DB_TOC}.toc_result_indicator_target trit
        ON trit.id_indicator = tri.id
        AND (trit.project_id = CAST(trp.project_id AS SIGNED) OR trit.project_id IS NULL)
        AND trit.target_date = ?
      LEFT JOIN ${env.DB_TOC}.toc_result_indicator_target_center tritc
        ON tritc.toc_indicator_target_id = trit.toc_indicator_target_id
      WHERE cp.id = ?
        AND UPPER(TRIM(tr.official_code)) = UPPER(TRIM(?))
        AND tr.phase = ?
        AND tr.is_active = 1
      ORDER BY tr.id ASC, tri.id ASC, trit.toc_indicator_target_id ASC
    `;

    try {
      const rows = await this.dataSource.query(query, [
        reportingYear,
        projectId,
        programOfficialCode,
        phaseUuid,
      ]);

      return (rows ?? []).map((row: any) => ({
        toc_result_id: Number(row.toc_result_id),
        category: row.category,
        result_title: row.result_title,
        related_node_id: row.related_node_id ?? null,
        indicator_id:
          row.indicator_id !== null && row.indicator_id !== undefined
            ? Number(row.indicator_id)
            : null,
        indicator_description: row.indicator_description ?? null,
        indicator_type: row.indicator_type ?? null,
        toc_indicator_target_id:
          row.toc_indicator_target_id !== null &&
          row.toc_indicator_target_id !== undefined
            ? Number(row.toc_indicator_target_id)
            : null,
        target_value: row.target_value ?? null,
        center_id:
          row.center_id !== null && row.center_id !== undefined
            ? Number(row.center_id)
            : null,
      }));
    } catch (error) {
      this._handlersError.returnErrorRepository({
        error: `findProjectTocLinkage error for project_id=${projectId}: ${error}`,
        className: AoWBilateralRepository.name,
        debug: true,
      });
      return null;
    }
  }
}
