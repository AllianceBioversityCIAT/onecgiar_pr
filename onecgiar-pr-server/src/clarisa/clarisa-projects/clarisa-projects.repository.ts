import { Injectable } from '@nestjs/common';
import { DataSource, Repository } from 'typeorm';
import { HandlersError } from '../../shared/handlers/error.utils';
import { ClarisaProject } from './entity/clarisa-projects.entity';
import { APPROVED_MAPPING_STATUSES } from '../../api/bilateral/constants/approved-mapping-statuses.constants';
import { SourceEnum } from '../../api/results/entities/result.entity';
import { ResultStatusData } from '../../shared/constants/result-status.enum';
import { buildOwnerCenterAliasJoin } from '../../api/bilateral/utils/project-owner-center-sql.util';

export interface PortfolioProjectFactsRow {
  id: number;
  organizationCode: number | null;
  sourceCenterAcronym: string | null;
  approvedProgramCodes: string[];
  /** P/A codes the project's qualifying W3 results name (primary or contributing). */
  namedProgramCodes: string[];
  hasBilateral: boolean;
  hasW1w2: boolean;
}

export interface PortfolioProjectNameRow {
  id: number;
  shortName: string | null;
  fullName: string | null;
}

export interface PortfolioProjectW1w2ResultRow {
  projectId: number;
  resultCode: number;
  title: string | null;
  leadProgramCode: string | null;
  statusName: string | null;
}

/** `results_by_inititiative.initiative_role_id`: 1 primary, 2 accepted contributor. */
const NAMED_INITIATIVE_ROLE_IDS = [1, 2];
/** `share_result_request.request_status_id`: 1 Pending, 2 Accepted, 4 Draft (3 Declined is excluded). */
const NAMED_REQUEST_STATUS_IDS = [1, 2, 4];

@Injectable()
export class ClarisaProjectsRepository extends Repository<ClarisaProject> {
  constructor(
    private dataSource: DataSource,
    private readonly _handlersError: HandlersError,
  ) {
    super(ClarisaProject, dataSource.createEntityManager());
  }

  /**
   * Projects CLARISA approves for a program in a phase year (same approval rule as
   * getPortfolioProjectFacts). Row shape mirrors AoWBilateralRepository
   * .findBilateralProjectsByProgramOfficialCode. Read-only; every value is bound.
   */
  // @akili-spec bugfix/w3-projects-by-program
  async findApprovedProjectsByProgramCode(
    programCode: string,
    phaseYear: number,
  ): Promise<any[]> {
    const ownerAlias = buildOwnerCenterAliasJoin('cp', 'cc_alias');
    const sql = `
      SELECT DISTINCT
        NULL AS toc_result_id,
        NULL AS official_code,
        cp.id AS project_id,
        cp.full_name AS project_name,
        NULL AS project_summary,
        cp.organization_code AS organization_code,
        ci.id AS organization_id,
        ci.name AS organization_name,
        ci.acronym AS organization_acronym,
        ci.website_link AS organization_website_link
      FROM clarisa_projects cp
      INNER JOIN clarisa_project_mappings cpm ON cpm.project_id = cp.id
      ${ownerAlias.joinSql}
      LEFT JOIN clarisa_institutions ci ON ci.id = COALESCE(cp.organization_code, cc_alias.institutionId)
      WHERE UPPER(TRIM(cpm.program_code)) = UPPER(TRIM(?))
        AND cpm.allocation > 0
        AND BINARY TRIM(cpm.status) IN (?)
        AND cp.phase = ?
        AND (cp.is_active IS NULL OR cp.is_active <> 0)
      ORDER BY cp.full_name ASC
    `;

    return this.dataSource
      .query(sql, [
        ...ownerAlias.params,
        programCode,
        [...APPROVED_MAPPING_STATUSES],
        phaseYear,
      ])
      .catch((err) => {
        throw this._handlersError.returnErrorRepository({
          error: err,
          className: ClarisaProjectsRepository.name,
          debug: true,
        });
      });
  }

  /**
   * One row per active project of the given CLARISA `year` (phase) with the facts the
   * Portfolio Overview W3 section aggregates (WPS-T-1). Read-only; every value is bound.
   *
   * Bind order follows the text order of the placeholders: approved statuses,
   * 'API', version, Discontinued, 'Result', version, Discontinued, then the
   * named_program_codes sub-select (roles, request statuses, 'API', version,
   * Discontinued), year. has_w1w2 excludes Discontinued results, like has_bilateral
   * (changes/itsm-2153-portfolio-overview-adjustments/w1w2-contributing-projects-detail).
   */
  async getPortfolioProjectFacts(
    year: number,
    resolvedVersionId: number,
  ): Promise<PortfolioProjectFactsRow[]> {
    const sql = `
      SELECT
        cp.id AS id,
        cp.organization_code AS organization_code,
        cp.source_center_acronym AS source_center_acronym,
        (
          SELECT GROUP_CONCAT(DISTINCT TRIM(cpm.program_code))
          FROM clarisa_project_mappings cpm
          WHERE cpm.project_id = cp.id
            AND cpm.program_code IS NOT NULL
            AND TRIM(cpm.program_code) <> ''
            AND cpm.allocation > 0
            AND BINARY TRIM(cpm.status) IN (?)
        ) AS approved_program_codes,
        EXISTS (
          SELECT 1
          FROM results_by_projects rbp
          INNER JOIN result r ON r.id = rbp.result_id
          WHERE rbp.project_id = cp.id
            AND rbp.is_active = 1
            AND r.is_active = 1
            AND r.source = ?
            AND r.version_id = ?
            AND (r.status_id IS NULL OR r.status_id <> ?)
        ) AS has_bilateral,
        EXISTS (
          SELECT 1
          FROM results_by_projects rbp
          INNER JOIN result r ON r.id = rbp.result_id
          WHERE rbp.project_id = cp.id
            AND rbp.is_active = 1
            AND r.is_active = 1
            AND r.source = ?
            AND r.version_id = ?
            AND (r.status_id IS NULL OR r.status_id <> ?)
        ) AS has_w1w2,
        (
          SELECT GROUP_CONCAT(DISTINCT TRIM(ci.official_code))
          FROM results_by_projects rbp
          INNER JOIN result r ON r.id = rbp.result_id
          INNER JOIN (
            SELECT rbi.result_id AS result_id, rbi.inititiative_id AS initiative_id
            FROM results_by_inititiative rbi
            WHERE rbi.is_active = 1
              AND rbi.initiative_role_id IN (?)
            UNION
            SELECT srr.result_id AS result_id, srr.shared_inititiative_id AS initiative_id
            FROM share_result_request srr
            WHERE srr.is_active = 1
              AND srr.request_status_id IN (?)
          ) named ON named.result_id = r.id
          INNER JOIN clarisa_initiatives ci ON ci.id = named.initiative_id
          WHERE rbp.project_id = cp.id
            AND rbp.is_active = 1
            AND r.is_active = 1
            AND r.source = ?
            AND r.version_id = ?
            AND (r.status_id IS NULL OR r.status_id <> ?)
            AND ci.official_code IS NOT NULL
            AND TRIM(ci.official_code) <> ''
        ) AS named_program_codes
      FROM clarisa_projects cp
      WHERE cp.phase = ?
        AND (cp.is_active IS NULL OR cp.is_active <> 0)
    `;
    const params = [
      [...APPROVED_MAPPING_STATUSES],
      SourceEnum.Bilateral,
      resolvedVersionId,
      ResultStatusData.Discontinued.value,
      SourceEnum.Result,
      resolvedVersionId,
      ResultStatusData.Discontinued.value,
      [...NAMED_INITIATIVE_ROLE_IDS],
      [...NAMED_REQUEST_STATUS_IDS],
      SourceEnum.Bilateral,
      resolvedVersionId,
      ResultStatusData.Discontinued.value,
      year,
    ];

    return this.dataSource
      .query(sql, params)
      .then((rows: any[]) =>
        rows.map((row) => ({
          id: Number(row.id),
          organizationCode:
            row.organization_code === null ||
            row.organization_code === undefined
              ? null
              : Number(row.organization_code),
          sourceCenterAcronym: row.source_center_acronym ?? null,
          approvedProgramCodes: String(row.approved_program_codes ?? '')
            .split(',')
            .map((code) => code.trim())
            .filter((code) => code !== ''),
          namedProgramCodes: String(row.named_program_codes ?? '')
            .split(',')
            .map((code) => code.trim())
            .filter((code) => code !== ''),
          hasBilateral: Number(row.has_bilateral) === 1,
          hasW1w2: Number(row.has_w1w2) === 1,
        })),
      )
      .catch((err) => {
        throw this._handlersError.returnErrorRepository({
          error: err,
          className: ClarisaProjectsRepository.name,
          debug: true,
        });
      });
  }

  /**
   * Code and name of the given projects (kept out of getPortfolioProjectFacts so the
   * aggregate path never reads the TEXT columns). Read-only; every value is bound.
   */
  // @akili-spec changes/itsm-2153-portfolio-overview-adjustments/w1w2-contributing-projects-detail
  async getPortfolioProjectNames(
    ids: number[],
  ): Promise<PortfolioProjectNameRow[]> {
    if (!ids?.length) return [];
    const sql = `
      SELECT cp.id AS id, cp.short_name AS short_name, cp.full_name AS full_name
      FROM clarisa_projects cp
      WHERE cp.id IN (?)
    `;

    return this.dataSource
      .query(sql, [ids])
      .then((rows: any[]) =>
        rows.map((row) => ({
          id: Number(row.id),
          shortName: row.short_name ?? null,
          fullName: row.full_name ?? null,
        })),
      )
      .catch((err) => {
        throw this._handlersError.returnErrorRepository({
          error: err,
          className: ClarisaProjectsRepository.name,
          debug: true,
        });
      });
  }

  /**
   * One row per distinct (project, result) for the live W1/W2 links of the version:
   * the same predicate as has_w1w2 (active link and result, 'Result' source, version,
   * status null or not Discontinued). The lead P/A is the MIN official code among the
   * active role-1 rows (null when none, the result still appears); the status label
   * comes from a LEFT JOIN. Bind order: ids, 'Result', version, Discontinued.
   */
  // @akili-spec changes/itsm-2153-portfolio-overview-adjustments/w1w2-contributing-projects-detail
  async getPortfolioProjectW1w2Results(
    ids: number[],
    resolvedVersionId: number,
  ): Promise<PortfolioProjectW1w2ResultRow[]> {
    if (!ids?.length) return [];
    const sql = `
      SELECT DISTINCT
        rbp.project_id AS project_id,
        r.result_code AS result_code,
        r.title AS title,
        (
          SELECT MIN(ci.official_code)
          FROM results_by_inititiative rbi
          INNER JOIN clarisa_initiatives ci ON ci.id = rbi.inititiative_id
          WHERE rbi.result_id = r.id
            AND rbi.initiative_role_id = 1
            AND rbi.is_active = 1
            AND ci.official_code IS NOT NULL
            AND TRIM(ci.official_code) <> ''
        ) AS lead_program_code,
        rs.status_name AS status_name
      FROM results_by_projects rbp
      INNER JOIN result r ON r.id = rbp.result_id
      LEFT JOIN result_status rs ON rs.result_status_id = r.status_id
      WHERE rbp.project_id IN (?)
        AND rbp.is_active = 1
        AND r.is_active = 1
        AND r.source = ?
        AND r.version_id = ?
        AND (r.status_id IS NULL OR r.status_id <> ?)
      ORDER BY rbp.project_id ASC, r.result_code ASC
    `;
    const params = [
      ids,
      SourceEnum.Result,
      resolvedVersionId,
      ResultStatusData.Discontinued.value,
    ];

    return this.dataSource
      .query(sql, params)
      .then((rows: any[]) =>
        rows.map((row) => ({
          projectId: Number(row.project_id),
          resultCode: Number(row.result_code),
          title: row.title ?? null,
          leadProgramCode: row.lead_program_code ?? null,
          statusName: row.status_name ?? null,
        })),
      )
      .catch((err) => {
        throw this._handlersError.returnErrorRepository({
          error: err,
          className: ClarisaProjectsRepository.name,
          debug: true,
        });
      });
  }
}
