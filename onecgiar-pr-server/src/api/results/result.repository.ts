import { Injectable, Logger } from '@nestjs/common';
import { Brackets, DataSource } from 'typeorm';
import { Result } from './entities/result.entity';
import { HandlersError } from '../../shared/handlers/error.utils';
import { DepthSearch } from './dto/depth-search.dto';
import { DepthSearchOne } from './dto/depth-search-one.dto';
import { ResultLevelType } from './dto/result-level-type.dto';
import { ResultSimpleDto } from './dto/result-simple.dto';
import { ResultDataToMapDto } from './dto/result-data-to-map.dto';
import { LegacyIndicatorsPartner } from './legacy_indicators_partners/entities/legacy_indicators_partner.entity';
import { env } from 'node:process';
import { ResultTypeDto } from './dto/result-types.dto';
import {
  ConfigCustomQueryInterface,
  ReplicableConfigInterface,
} from '../../shared/globalInterfaces/replicable.interface';

import { LogicalDelete } from '../../shared/globalInterfaces/delete.interface';
import { predeterminedDateValidation } from '../../shared/utils/versioning.utils';
import { BaseRepository } from '../../shared/extendsGlobalDTO/base-repository';
import {
  CONSOLIDATED_IPR_QUESTION_TEXT,
  CONSOLIDATED_IPR_TRIGGER_OPTION_TEXTS,
  INNOVATION_DEV_FORM_REDUCTION_YEAR,
  LEGACY_IP_EXPERT_SUPPORT_OPTION_ID,
} from './result-questions/innovation-dev-questions.const';
import { ReportParametersDto } from './dto/report-parameters.dto';
import { BasicReportFiltersNormalized } from './dto/basic-report-filters.dto';
import { EnvironmentExtractor } from '../../shared/utils/environment-extractor';
import { ResultTypeEnum } from '../../shared/constants/result-type.enum';
import { ResultStatusData } from '../../shared/constants/result-status.enum';
import { W3_CENTER_ACRONYM_TO_CLARISA_CENTER_CODE } from '../bilateral/constants/w3-center-alias.constants';

/**
 * P2-3420 / P2-3421 — THE ONE PLACE that decides which Innovation Development results may be
 * linked from an Innovation Use result. Both W1/W2 creation surfaces (the ToC-linked form and the
 * emergent-result modal) read this list through the same endpoint, so the two can never drift.
 *
 * ANSWERED 2-Sep-2026. Ángel Jarrín did not reply in a comment: he EDITED both story descriptions
 * at 09:13, so the two twins now carry the same wording, and quoted Nicoleta the same minute:
 *   "Los estados válidos para considerar una innovación como activa son únicamente QAed y Approved
 *    (aplica tanto para W1/W2 como para W3/bilat). Los estados Submitted y Editing quedan
 *    excluidos: Submitted = la innovación aún no ha pasado por QA. Editing = la innovación sigue en
 *    borrador. Las innovaciones con estado Discontinued siguen incluyéndose, sin importar la fuente
 *    de financiamiento."
 *
 * ⚠️ That Spanish settles the ambiguity this constant was parked on. The English AC reads
 * "Discontinued innovations (any funding source): included regardless of status", which sounds like
 * a second axis; the original says *"las innovaciones con ESTADO Discontinued … sin importar la
 * FUENTE DE FINANCIAMIENTO"*. Discontinued is a STATUS here, and what is disregarded is the funding
 * source — not the status. So this stays a plain `status_id` allow-list: no `is_discontinued`
 * clause, and no W1/W2-vs-W3/bilateral branch, because the same three states apply to both.
 *
 * ⚠️ Submitted (3) was IN the rule until that edit — P2-3420 asked for "Active W1/W2 innovations:
 * status = Submitted or QAed" from 1-Sep 16:07. It is now explicitly out. Do not restore it from an
 * older reading of the story.
 *
 * Change THIS constant — and nothing else — if the set moves again.
 */
export const QA_LINKABLE_INNOVATION_STATUS_IDS: number[] = [
  ResultStatusData.QualityAssessed.value, // 2 — QAed
  ResultStatusData.Approved.value, // 6 — Approved (W3/bilateral and W1/W2 alike)
  ResultStatusData.Discontinued.value, // 4 — retired innovations stay linkable on purpose
];

@Injectable()
export class ResultRepository
  extends BaseRepository<Result>
  implements LogicalDelete<Result>
{
  /**
   * SQL for `replicate()` — carries one result forward into a new phase.
   *
   * `source`, `creation_method`, `external_submitter`, `external_platform_id`,
   * `external_platform_code` and `external_reference` are part of the copy on purpose: a
   * phase change continues the *same* result, so it keeps where it came from.
   *
   * They were missing until 2026-08-26, and the consequences were silent. Webhook dispatch
   * decides by `external_platform_id` (`results.service.ts`, `enqueueBilateralWebhook`), so
   * a copy without it logs "no webhook queued" and returns — the Science Program's decision
   * on the new version never reaches the platform that reported it. And without `source` the
   * copy stops reading as W3/bilateral in the reporting tool and in the `/list` sync, while
   * `external_reference` is the id the reporting platform correlates by.
   *
   * `lead_contact_person_id` is part of the copy for the same reason, and it was missing until
   * 2026-09-14. Only the free-text `lead_contact_person` travelled, so every rolled-over result
   * landed in the new phase with the directory link dropped — the name on screen, the FK empty.
   * From the 2026 phase that is fatal: the live `validation_general_information_P25` requires
   * `IF(v.phase_year >= 2026, r.lead_contact_person_id IS NOT NULL, TRUE)`, so the copy can never
   * turn General information green and Submit stays disabled, over a field the reporter sees
   * filled in and has no reason to touch. Measured on prtest that day: of the rolled-over 2026
   * results carrying a name, 5 of 5 without the id answered `general-information: false` and
   * `submit: false` (P2-3663; result 8555 carried the id in its 2025 row, `11023`, and lost it in
   * `11617`). The id only ever came back if someone re-picked the person from the directory,
   * because that is the one path that writes it (`results.service.ts`, `lead_contact_person_data`).
   *
   * `status_id` is deliberately NOT one of them: the copy always starts at 1 (Editing) and
   * any flow that needs another status sets it afterwards on the new row. This query is
   * shared with the W1/W2 phase change, so changing it here would move everyone.
   */
  createQueries(
    config: ReplicableConfigInterface<Result>,
  ): ConfigCustomQueryInterface {
    return {
      findQuery: `
      select
        null as id,
        r2.description,
        r2.is_active,
        null as last_updated_date,
        r2.gender_tag_level_id,
        ${config.phase} as version_id,
        r2.result_type_id,
        0 as status,
        1 as status_id,
        ${config.user.id} as created_by,
        ${config.user.id} as last_updated_by,
        (select v.phase_year  from \`version\` v where v.id = ${
          config.phase
        }) as reported_year_id,
        ${predeterminedDateValidation(
          config?.predetermined_date,
        )} as created_date,
        r2.result_level_id,
        r2.title,
        r2.legacy_id,
        r2.krs_url,
        r2.is_krs,
        r2.climate_change_tag_level_id,
        r2.no_applicable_partner,
        r2.has_regions,
        r2.has_countries,
        r2.geographic_scope_id,
        r2.lead_contact_person,
        r2.lead_contact_person_id,
        r2.result_code,
        r2.source,
        r2.creation_method,
        r2.external_submitter,
        r2.external_platform_id,
        r2.external_platform_code,
        r2.external_reference,
        r2.is_lead_by_partner,
        true as is_replicated
        from \`result\` r2 WHERE r2.id = ${
          config.old_result_id
        } and r2.is_active > 0`,
      insertQuery: `
      insert into \`result\` (
        description
        ,is_active
        ,last_updated_date
        ,gender_tag_level_id
        ,version_id
        ,result_type_id
        ,status
        ,status_id
        ,created_by
        ,last_updated_by
        ,reported_year_id
        ,created_date
        ,result_level_id
        ,title
        ,legacy_id
        ,krs_url
        ,is_krs
        ,climate_change_tag_level_id
        ,no_applicable_partner
        ,has_regions
        ,has_countries
        ,geographic_scope_id
        ,lead_contact_person
        ,lead_contact_person_id
        ,result_code,
        nutrition_tag_level_id,
        environmental_biodiversity_tag_level_id,
        poverty_tag_level_id,
        source,
        creation_method,
        external_submitter,
        external_platform_id,
        external_platform_code,
        external_reference,
        is_lead_by_partner,
        is_replicated
        ) select
        r2.description,
        r2.is_active,
        null as last_updated_date,
        r2.gender_tag_level_id,
        ${config.phase} as version_id,
        r2.result_type_id,
        0 as status,
        1 as status_id,
        ${config.user.id} as created_by,
        ${config.user.id} as last_updated_by,
        (select v.phase_year  from \`version\` v where v.id = ${
          config.phase
        }) as reported_year_id,
        ${predeterminedDateValidation(
          config?.predetermined_date,
        )} as created_date,
        r2.result_level_id,
        r2.title,
        r2.legacy_id,
        r2.krs_url,
        r2.is_krs,
        r2.climate_change_tag_level_id,
        r2.no_applicable_partner,
        r2.has_regions,
        r2.has_countries,
        r2.geographic_scope_id,
        r2.lead_contact_person,
        r2.lead_contact_person_id,
        r2.result_code,
        r2.nutrition_tag_level_id,
        r2.environmental_biodiversity_tag_level_id,
        r2.poverty_tag_level_id,
        r2.source,
        r2.creation_method,
        r2.external_submitter,
        r2.external_platform_id,
        r2.external_platform_code,
        r2.external_reference,
        r2.is_lead_by_partner,
        true as is_replicated
        from \`result\` r2 WHERE r2.id = ${
          config.old_result_id
        } and r2.is_active > 0`,
      returnQuery: `
      select
        r2.*
        from \`result\` r2 WHERE r2.id = ?
      `,
    };
  }
  private readonly _logger: Logger = new Logger(ResultRepository.name);
  constructor(
    private readonly dataSource: DataSource,
    private readonly _handlersError: HandlersError,
  ) {
    super(Result, dataSource.createEntityManager());
  }
  fisicalDelete(resultId: number): Promise<any> {
    const queryData = `delete r from \`result\` r where r.id = ?;`;
    return this.query(queryData, [resultId])
      .then((res) => res)
      .catch((err) =>
        this._handlersError.returnErrorRepository({
          className: ResultRepository.name,
          error: err,
          debug: true,
        }),
      );
  }

  logicalDelete(resultId: number): Promise<Result> {
    const queryData = `update \`result\` set is_active = 0 where id = ?`;
    return this.query(queryData, [resultId])
      .then((res) => res)
      .catch((err) =>
        this._handlersError.returnErrorRepository({
          className: ResultRepository.name,
          error: err,
          debug: true,
        }),
      );
  }

  /**
   * QIN-DD-4 / QIN-R-6 — the unsubmit write, with the QA-intake guard INSIDE the statement.
   *
   * A result that is In QA (`in_qa = 1`) in an open phase (`version.status = 1`, QIN-DD-5) must not
   * be unsubmitted. The predicate is the WHERE clause of the UPDATE, so it is evaluated under the
   * row lock that intake holds and cannot race with it (a prior SELECT could).
   *
   * Returns the statement's `affectedRows`. mysql2 enables `FOUND_ROWS` by default and
   * `orm.config.ts` does not override it, so the count is rows MATCHED: 0 means "refused by the
   * guard", never "already unsubmitted".
   */
  async unsubmitUnlessUnderQaReview(resultId: number): Promise<number> {
    const queryData = `
      UPDATE \`result\` r
      JOIN \`version\` v ON v.id = r.version_id
      SET r.status = 0, r.status_id = 1
      WHERE r.id = ? AND NOT (r.in_qa = 1 AND v.status = 1)
    `;
    const res = await this.query(queryData, [resultId]);
    return Number(res?.affectedRows ?? 0);
  }

  /**
   * PAU-DD-4 / PAU-R-1 — the unsubmit write for an active global admin (decided by
   * `isActiveGlobalAdmin`, never here). Same SET as `unsubmitUnlessUnderQaReview`, no QA predicate:
   * a result In QA goes back to Editing. `in_qa` is never written (PAU-NFR-2), so QA still holds it.
   *
   * Returns the statement's `affectedRows` (rows matched, see above).
   */
  async unsubmitAsAdmin(resultId: number): Promise<number> {
    const queryData = `
      UPDATE \`result\` r
      SET r.status = 0, r.status_id = 1
      WHERE r.id = ?
    `;
    const res = await this.query(queryData, [resultId]);
    return Number(res?.affectedRows ?? 0);
  }

  async countResultByTypeAndStatus(status_id, result_type_id) {
    try {
      const queryData = `select count(1) as \`count\` from \`result\` r where r.status_id = ? and r.result_type_id = ?;`;
      const res = await this.query(queryData, [status_id, result_type_id]);
      return res.length ? res[0].count : null;
    } catch (error) {
      throw this._handlersError.returnErrorRepository({
        className: ResultRepository.name,
        error: error,
        debug: true,
      });
    }
  }

  async findIdOfResultByTypeAndStatus(status_id, result_type_id) {
    try {
      const queryData = `select r.id from \`result\` r where r.status_id = ? and r.result_type_id = ?;`;
      const res = await this.query(queryData, [status_id, result_type_id]);
      return res.map((item) => item.id);
    } catch (error) {
      throw this._handlersError.returnErrorRepository({
        className: ResultRepository.name,
        error: error,
        debug: true,
      });
    }
  }

  async getResultByName(
    name: string,
    result_type: number,
    result_name: number,
  ) {
    const queryData = `
    SELECT 
    	ci.id as init_id,
    	ci.short_name,
    	ci.name as init_name,
    	ci.official_code,
    	r.title,
    	r.description,
      r.no_applicable_partner,
      r.geographic_scope_id 
    FROM \`result\` r 
    	inner join results_by_inititiative rbi on rbi.result_id = r.id 
    											and rbi.is_active > 0
    	inner join clarisa_initiatives ci on ci.id = rbi.inititiative_id 
    										and ci.active > 0
    	inner join result_type rt ON rt.id = r.result_type_id 
    	inner join result_level rl on rl.id = rt.result_level_id 
    where r.is_active > 0
    	and r.title like '%?%'
    	and rt.id = ?;
    `;
    try {
      const completeUser: any[] = await this.query(queryData, [
        name,
        result_type,
        result_name,
      ]);
      return completeUser[0];
    } catch (error) {
      throw this._handlersError.returnErrorRepository({
        className: ResultRepository.name,
        error: error,
        debug: true,
      });
    }
  }

  /**
   * @param id
   * @param allowDeleted
   * @param version
   * @returns
   */
  async resultsForElasticSearch(
    id?: string,
    allowDeleted = false,
  ): Promise<ResultSimpleDto[]> {
    const queryData = `
    select
      q1.*
    from
      (
      select
        concat(r.id, '') as id,
        r.result_code,
        r.version_id,
        r.title,
        r.description,
        concat(ci.official_code, '-', ci.short_name) as crp,
        group_concat(distinct cc.name separator ';') as countries,
        group_concat(distinct cr.name separator ';') as regions,
        r.reported_year_id as year,
        rt.name as type,
        'false' as is_legacy
      from
        result r
      left join results_by_inititiative rbi on
        rbi.result_id = r.id
        and rbi.is_active > 0
        and rbi.initiative_role_id = 1
      left join result_type rt on
        rt.id = r.result_type_id
      left join clarisa_initiatives ci on
        ci.id = rbi.inititiative_id
      left join result_region rr on
        rr.result_id = r.id
        and rr.is_active > 0
      left join clarisa_regions cr on
        cr.um49Code = rr.region_id
      left join result_country rc on
        rc.result_id = r.id
        and rc.is_active > 0
      left join clarisa_countries cc on
        cc.id = rc.country_id
      where r.result_type_id not in (10,11) 
        ${allowDeleted ? '' : 'and r.is_active > 0'}
      group by
        r.id,
        r.title,
        r.description,
        ci.official_code,
        ci.short_name,
        r.reported_year_id,
        rt.name,
        is_legacy
    union
      select
        lr.legacy_id as id,
        lr.legacy_id as result_code,
        null as version_id,
        lr.title,
        lr.description,
        lr.crp,
        group_concat(distinct cc.name separator ';') as countries,
        group_concat(distinct cr.name separator ';') as regions,
        lr.year,
        lr.indicator_type as type,
        'true' as is_legacy
      from
        legacy_result lr
      left join legacy_indicators_locations lil_country on
        lil_country.legacy_id = lr.legacy_id
      left join clarisa_countries cc on
        cc.iso_alpha_2 = lil_country.iso_alpha_2
      left join legacy_indicators_locations lil_region on
        lil_region.legacy_id = lr.legacy_id
      left join clarisa_regions cr on
        cr.um49Code = lil_region.um49_code
      left join result r on
        r.legacy_id = lr.legacy_id
      where lr.indicator_type != 'MELIA'
      group by
        lr.legacy_id,
        lr.title,
        lr.description,
        lr.crp,
        lr.year,
        lr.indicator_type,
        is_legacy
        ) as q1
    ${
      id
        ? `where
      q1.id = ?`
        : ''
    }
    ;
    `;

    try {
      const results: any[] = await this.query(queryData, id ? [id] : []);
      return results;
    } catch (error) {
      throw this._handlersError.returnErrorRepository({
        className: ResultRepository.name,
        error,
        debug: true,
      });
    }
  }

  async getResultInfoToMap(resultId: number): Promise<ResultDataToMapDto> {
    const query = `
      select
        r.title as result_title,
        rt.name as result_type,
        r.id as result_id,
        ci.id as result_primary_submitter_id,
        ci.official_code as result_primary_submitter_official_code
      from
        result r
      inner join result_type rt on
        r.result_type_id = rt.id
      inner join results_by_inititiative rbi on
        rbi.result_id = r.id
        and rbi.initiative_role_id = 1
      inner join clarisa_initiatives ci on
        rbi.inititiative_id = ci.id
      where
        r.id = ?;
    `;
    try {
      const result = await this.query(query, [resultId]);
      return result?.[0] as ResultDataToMapDto;
    } catch (error) {
      throw this._handlersError.returnErrorRepository({
        className: ResultRepository.name,
        error,
        debug: true,
      });
    }
  }

  /**
   * !reported_year revisar
   * @returns
   */
  async AllResults() {
    const queryData = `
    SELECT
    r.id,
    r.result_code,
    r.description,
    r.is_active,
    r.last_updated_date,
    r.gender_tag_level_id,
    r.version_id,
    r.result_type_id,
    r.status,
    r.status_id,
    rs.status_name,
    r.created_by,
    r.last_updated_by,
    r.reported_year_id,
    r.created_date,
    r.result_level_id,
    r.title,
    r.legacy_id,
    r.no_applicable_partner,
    r.geographic_scope_id,
    rbi.inititiative_id as initiative_id,
    rl.name as result_level_name,
    rt.name as result_type_name,
    r.has_regions,
    r.has_countries,
    ci.name as initiative_name,
    ci.short_name as initiative_short_name,
    ci.official_code as initiative_official_code
FROM
    result r
    inner join results_by_inititiative rbi ON rbi.result_id = r.id 
    									and rbi.is_active > 0
                      and rbi.initiative_role_id = 1
    inner join result_level rl on rl.id = r.result_level_id 
    inner join result_type rt on rt.id = r.result_type_id 
    inner join clarisa_initiatives ci on ci.id = rbi.inititiative_id 
    INNER JOIN result_status rs ON rs.result_status_id = r.status_id 
WHERE
    r.is_active > 0;
    `;

    try {
      const results: any[] = await this.query(queryData);
      return results;
    } catch (error) {
      throw this._handlersError.returnErrorRepository({
        className: ResultRepository.name,
        error,
        debug: true,
      });
    }
  }

  async AllResultsByRoleUserAndInitiative(
    userid: number,
    excludeType = [10, 11],
    initiativeCode?: string,
  ) {
    const queryData = `
    SELECT
        r.id,
        r.result_code,
        r.title,
        r.reported_year_id AS reported_year,
        rt.name AS result_type,
        rl.name AS result_level_name,
        rt.id AS result_type_id,
        r.created_date,
        ci.official_code AS submitter,
        ci.name AS submitter_name,
        ci.short_name AS submitter_short_name,
        ci.id AS submitter_id,
        r.status,
        r.status_id,
        rs.status_name AS status_name,
        r2.id as role_id,
        r2.description as role_name,
        if(y.\`year\` = r.reported_year_id, 'New', '') as is_new,
        v.phase_year,
        r.result_level_id,
        r.no_applicable_partner,
        if(r.geographic_scope_id in (3, 4), 3, r.geographic_scope_id ) as geographic_scope_id,
        r.legacy_id,
        r.created_by,
        u.first_name as create_first_name,
        u.last_name as create_last_name,
        r.version_id,
        CONCAT(v.phase_name, ' - ', cp.acronym) as phase_name,
        v.status as phase_status,
        r.in_qa as inQA,
        ci.portfolio_id,
        cp.name as portfolio_name,
        cp.acronym as acronym
    FROM
        \`result\` r
        INNER JOIN result_type rt ON rt.id = r.result_type_id
        inner join result_level rl on rl.id = r.result_level_id 
        INNER JOIN results_by_inititiative rbi ON rbi.result_id = r.id
        INNER JOIN clarisa_initiatives ci ON ci.id = rbi.inititiative_id
        LEFT JOIN clarisa_portfolios cp ON ci.portfolio_id = cp.id
        left join role_by_user rbu on rbu.initiative_id = rbi.inititiative_id 
                      and rbu.\`user\` = ?
                      and rbu.active = 1
        left join \`role\` r2 on r2.id  = rbu.\`role\` 
        left join \`year\` y ON y.active > 0
        left join users u on u.id = r.created_by
        inner join \`version\` v on v.id = r.version_id
        INNER JOIN result_status rs ON rs.result_status_id = r.status_id 
    WHERE
        r.is_active > 0
        AND rbi.is_active > 0
        AND rbi.initiative_role_id = 1
        AND ci.active > 0
        AND rt.id not in (${excludeType.toString()})
        ${initiativeCode ? 'AND ci.official_code = ?' : ''};
    `;

    try {
      const results = await this.query(
        queryData,
        ([userid] as (string | number)[]).concat(
          initiativeCode ? [initiativeCode] : [],
        ),
      );
      return results;
    } catch (error) {
      throw this._handlersError.returnErrorRepository({
        className: ResultRepository.name,
        error,
        debug: true,
      });
    }
  }

  async getUserRolesForResults(
    userId: number,
    resultIds: (number | string)[],
  ): Promise<
    Array<{
      result_id: number;
      role_id: number | null;
      role_name: string | null;
    }>
  > {
    if (!Number.isFinite(Number(userId)) || !resultIds?.length) {
      return [];
    }

    const normalizedIds = resultIds
      .map(Number)
      .filter((id) => Number.isFinite(id));

    if (!normalizedIds.length) {
      return [];
    }

    const placeholders = normalizedIds.map(() => '?').join(', ');

    const query = `
      SELECT
        r.id AS result_id,
        rbu.\`role\` AS role_id,
        ro.description AS role_name
      FROM result r
      INNER JOIN results_by_inititiative rbi
        ON rbi.result_id = r.id
        AND rbi.is_active = 1
        AND rbi.initiative_role_id = 1
      INNER JOIN clarisa_initiatives ci
        ON ci.id = rbi.inititiative_id
        AND ci.active > 0
      LEFT JOIN role_by_user rbu
        ON rbu.initiative_id = rbi.inititiative_id
        AND rbu.\`user\` = ?
        AND rbu.active = 1
      LEFT JOIN \`role\` ro
        ON ro.id = rbu.\`role\`
      WHERE
        r.id IN (${placeholders})
        AND r.is_active > 0;
    `;

    try {
      return await this.query(query, [userId, ...normalizedIds]);
    } catch (error) {
      throw this._handlersError.returnErrorRepository({
        className: ResultRepository.name,
        error,
        debug: true,
      });
    }
  }

  async AllResultsByRoleUserAndInitiativeFiltered(
    userid: number,
    filters?: {
      initiativeCode?: string | string[];
      versionId?: number | number[];
      submitterId?: number | number[];
      resultTypeId?: number | number[];
      portfolioId?: number | number[];
      statusId?: number | number[];
      fundingSource?: string | string[];
      title?: string;
      /** When set with filter flags, restricts to the authenticated user's activity */
      myActivityUserId?: number;
      filterMyCreated?: boolean;
      filterMySubmitted?: boolean;
    },
    excludeType = [10, 11],
    pagination?: { limit?: number; offset?: number },
  ) {
    const baseQuery = `
    SELECT
        r.id,
        r.result_code,
        r.title,
        r.reported_year_id AS reported_year,
        rt.name AS result_type,
        rl.name AS result_level_name,
        rt.id AS result_type_id,
        r.created_date,
        r.last_updated_date,
        ci.official_code AS submitter,
        ci.name AS submitter_name,
        ci.short_name AS submitter_short_name,
        ci.id AS submitter_id,
        r.status,
        r.status_id,
        rs.status_name AS status_name,
        r2.id as role_id,
        r2.description as role_name,
        if(y.year = r.reported_year_id, 'New', '') as is_new,
        v.phase_year,
        r.result_level_id,
        r.no_applicable_partner,
        if(r.geographic_scope_id in (3, 4), 3, r.geographic_scope_id ) as geographic_scope_id,
        r.legacy_id,
        r.created_by,
        u.first_name as create_first_name,
        u.last_name as create_last_name,
        r.version_id,
        CONCAT(v.phase_name, ' - ', cp.acronym) as phase_name,
        v.status as phase_status,
        r.in_qa as inQA,
        r.is_replicated,
        ci.portfolio_id,
        cp.name as portfolio_name,
        cp.acronym as acronym,
        IF(r.source = 'Result', 'W1/W2', 'W3/Bilaterals') as source_name,
        EXISTS (
            SELECT 1
            FROM results_investment_discontinued_options rido
            WHERE rido.result_id = r.id
              AND rido.is_active = TRUE
        ) AS has_discontinued_options,
        CASE
          WHEN cp.acronym = 'P25' AND v.phase_year BETWEEN 2025 AND 2030 THEN (
            SELECT MAX(rtr.planned_result)
            FROM results_toc_result rtr
            WHERE rtr.results_id = r.id
              AND rtr.initiative_id = rbi.inititiative_id
              AND rtr.is_active = 1
          )
          ELSE NULL
        END AS planned_result,
        ci2.acronym as lead_center
    FROM
        result r
        INNER JOIN result_type rt ON rt.id = r.result_type_id
        inner join result_level rl on rl.id = r.result_level_id 
        INNER JOIN results_by_inititiative rbi ON rbi.result_id = r.id
        INNER JOIN clarisa_initiatives ci ON ci.id = rbi.inititiative_id
        LEFT JOIN clarisa_portfolios cp ON ci.portfolio_id = cp.id
        left join role_by_user rbu on rbu.initiative_id = rbi.inititiative_id 
                      and rbu.user = ?
                      and rbu.active = 1
        left join role r2 on r2.id  = rbu.role 
        left join year y ON y.active > 0
        left join users u on u.id = r.created_by
        inner join version v on v.id = r.version_id
        INNER JOIN result_status rs ON rs.result_status_id = r.status_id 
        left join results_center rc 
          on rc.result_id = r.id 
          and rc.is_leading_result = 1 
          and rc.is_active = 1
        left join clarisa_center cc on cc.code = rc.center_id
        left join clarisa_institutions ci2 on ci2.id = cc.institutionId
    WHERE
        r.is_active > 0
        AND rbi.is_active > 0
        AND rbi.initiative_role_id = 1
        AND ci.active > 0
        AND rt.id not in (${excludeType.toString()})`;

    const params: (string | number)[] = [userid];
    const orderParams: (string | number)[] = [];
    const where: string[] = [];

    const addInGeneric = (
      field: string,
      values?: number | string | (number | string)[],
    ) => {
      if (values === undefined || values === null) return;
      const arr = Array.isArray(values) ? values : [values];
      if (!arr.length) return;
      const placeholders = arr.map(() => '?').join(',');
      where.push(`AND ${field} IN (${placeholders})`);
      params.push(...arr);
    };

    // Set only when filters.title is present — reused by both the WHERE match and the relevance
    // ORDER BY below, so an exact code / title-prefix hit outranks a mid-string LIKE hit.
    let escapedTitle: string | undefined;

    try {
      addInGeneric('ci.official_code', filters?.initiativeCode);
      addInGeneric('r.version_id', filters?.versionId);
      addInGeneric('ci.id', filters?.submitterId);
      addInGeneric('rt.id', filters?.resultTypeId);
      addInGeneric('ci.portfolio_id', filters?.portfolioId);
      addInGeneric('r.status_id', filters?.statusId);
      addInGeneric('r.source', filters?.fundingSource);

      if (filters?.title) {
        where.push(
          'AND (LOWER(r.title) LIKE LOWER(?) OR r.result_code LIKE ?)',
        );
        escapedTitle = filters.title
          .replaceAll('%', String.raw`\%`)
          .replaceAll('_', String.raw`\_`);
        const term = `%${escapedTitle}%`;
        params.push(term, term);
      }

      if (
        filters?.myActivityUserId != null &&
        (filters.filterMyCreated || filters.filterMySubmitted)
      ) {
        const uid = filters.myActivityUserId;
        const parts: string[] = [];
        if (filters.filterMyCreated) {
          parts.push('r.created_by = ?');
          params.push(uid);
        }
        if (filters.filterMySubmitted) {
          parts.push(
            'EXISTS (SELECT 1 FROM submission s WHERE s.results_id = r.id AND s.user_id = ? AND s.is_active = 1)',
          );
          params.push(uid);
        }
        if (parts.length) {
          where.push(`AND (${parts.join(' OR ')})`);
        }
      }

      const limit =
        pagination?.limit && pagination.limit > 0
          ? pagination.limit
          : undefined;
      const offset =
        limit !== undefined &&
        pagination?.offset !== undefined &&
        pagination.offset >= 0
          ? pagination.offset
          : undefined;

      let paginatedClause = '';
      if (limit !== undefined) {
        const offsetClause = offset === undefined ? '' : ` OFFSET ${offset}`;
        paginatedClause = ` LIMIT ${limit}${offsetClause}`;
      }

      // Deterministic ordering so a LIMIT smaller than the all-phase historical row
      // count can never silently drop open-phase rows (v.status is a boolean column —
      // true/1 = open, false/0 = closed — see version.entity.ts / $_closeAllPhases).
      // r.id DESC is a stable tiebreaker only, not a functional requirement.
      //
      // When a title/code search is active, relevance leads instead: an exact result_code hit,
      // then a title that STARTS WITH the query, rank above a mid-string LIKE hit — this is what
      // makes a numeric code search (the global search palette) behave like a search rather than
      // an arbitrary-order filter. v.status/r.id remain the tiebreaker for everything else.
      let orderByClause = ' ORDER BY v.status DESC, r.id DESC';
      if (filters?.title && escapedTitle !== undefined) {
        orderByClause =
          ' ORDER BY (r.result_code = ?) DESC, (LOWER(r.title) LIKE LOWER(?)) DESC, v.status DESC, r.id DESC';
        orderParams.push(filters.title, `${escapedTitle}%`);
      }
      const queryData = `${baseQuery} ${where.join(' ')}${orderByClause}${paginatedClause};`;
      const results = await this.query(queryData, [...params, ...orderParams]);

      if (limit !== undefined) {
        const countQuery = `SELECT COUNT(1) as total FROM (${baseQuery} ${where.join(' ')}) as sub`;
        const totalRows = await this.query(countQuery, params);
        const total = totalRows?.[0]?.total ?? 0;
        return { results, total };
      }

      return { results, total: results.length };
    } catch (error) {
      throw this._handlersError.returnErrorRepository({
        className: ResultRepository.name,
        error,
        debug: true,
      });
    }
  }

  async getResultDataForBasicReport(filters: BasicReportFiltersNormalized) {
    const params: any[] = ['?'];
    const whereParts: string[] = [
      'r.is_active',
      'r.result_type_id NOT IN (10, 11)',
    ];

    if (filters.initDate != null && filters.endDate != null) {
      whereParts.push('DATE(r.created_date) BETWEEN ? AND ?');
      params.push(filters.initDate, filters.endDate);
    }

    if (filters.phaseIds?.length) {
      const placeholders = filters.phaseIds.map(() => '?').join(', ');
      whereParts.push(`r.version_id IN (${placeholders})`);
      params.push(...filters.phaseIds);
    }

    if (filters.searchText) {
      whereParts.push('(r.title LIKE ? OR r.result_code LIKE ?)');
      const escapedSearchText = filters.searchText
        .replaceAll('%', String.raw`\%`)
        .replaceAll('_', String.raw`\_`);
      const term = `%` + escapedSearchText + `%`;
      params.push(term, term);
    }

    if (filters.initiativeIds?.length || filters.initiativeCodes?.length) {
      const conditions: string[] = [];
      if (filters.initiativeIds?.length) {
        const placeholders = filters.initiativeIds.map(() => '?').join(', ');
        conditions.push(`ci_main.id IN (${placeholders})`);
        params.push(...filters.initiativeIds);
      }
      if (filters.initiativeCodes?.length) {
        const placeholders = filters.initiativeCodes.map(() => '?').join(', ');
        conditions.push(`ci_main.official_code IN (${placeholders})`);
        params.push(...filters.initiativeCodes);
      }
      whereParts.push(`(${conditions.join(' OR ')})`);
    }

    if (filters.resultTypeIds?.length) {
      const placeholders = filters.resultTypeIds.map(() => '?').join(', ');
      whereParts.push(`r.result_type_id IN (${placeholders})`);
      params.push(...filters.resultTypeIds);
    }

    if (filters.statusIds?.length) {
      const placeholders = filters.statusIds.map(() => '?').join(', ');
      whereParts.push(`r.status_id IN (${placeholders})`);
      params.push(...filters.statusIds);
    }

    if (filters.portfolioIds?.length) {
      const placeholders = filters.portfolioIds.map(() => '?').join(', ');
      whereParts.push(`version.portfolio_id IN (${placeholders})`);
      params.push(...filters.portfolioIds);
    }

    if (filters.sourceValues?.length) {
      const placeholders = filters.sourceValues.map(() => '?').join(', ');
      whereParts.push(`r.source IN (${placeholders})`);
      params.push(...filters.sourceValues);
    }

    if (filters.leadCenterCodes?.length) {
      const placeholders = filters.leadCenterCodes.map(() => '?').join(', ');
      whereParts.push(
        `EXISTS (SELECT 1 FROM results_center rcl WHERE rcl.result_id = r.id AND rcl.is_active = 1 AND rcl.is_leading_result = 1 AND rcl.center_id IN (${placeholders}))`,
      );
      params.push(...filters.leadCenterCodes);
    }

    // @akili-spec changes/complete-metadata-export/program-full-export (PFE-R-4, PFE-N-2)
    if (filters.resultIds?.length) {
      const placeholders = filters.resultIds.map(() => '?').join(', ');
      whereParts.push(`r.id IN (${placeholders})`);
      params.push(...filters.resultIds);
    }

    if (
      filters.myActivityUserId != null &&
      (filters.filterMyCreated || filters.filterMySubmitted)
    ) {
      const uid = filters.myActivityUserId;
      const parts: string[] = [];
      if (filters.filterMyCreated) {
        parts.push('r.created_by = ?');
        params.push(uid);
      }
      if (filters.filterMySubmitted) {
        parts.push(
          'EXISTS (SELECT 1 FROM submission s WHERE s.results_id = r.id AND s.user_id = ? AND s.is_active = 1)',
        );
        params.push(uid);
      }
      if (parts.length) {
        whereParts.push(`(${parts.join(' OR ')})`);
      }
    }

    const whereClause = whereParts.join(' AND ');
    const queryData = `
    SELECT
      r.id AS results_id,
      r.version_id AS version_id,
      r.result_code,
      ANY_VALUE(version.phase_year) AS phase_year,
      ANY_VALUE(version.phase_name) AS phase_name,
      ANY_VALUE(r.reported_year_id) AS reported_year_id,
      ANY_VALUE(r.title) AS title,
      REGEXP_REPLACE(REPLACE(REPLACE(r.description, '<', '&lt;'), '>', '&gt;'), '[^[:print:]]', '') AS description,
      ANY_VALUE(CONCAT(rl.name, ' - ', rt.name)) AS "result_type",
      ANY_VALUE(
        IF(
          r.is_krs IS NULL,
          'Not provided',
          IF(r.is_krs, 'Yes', 'No')
        )
      ) AS "is_key_result",
      IFNULL(ANY_VALUE(gtl_gender.description), '') AS "gender_tag_level",
      IF(ANY_VALUE(version.portfolio_id) = 3, (
        SELECT GROUP_CONCAT(iasc.name ORDER BY iasc.name SEPARATOR ', ')
        FROM result_impact_area_score rias
        INNER JOIN impact_areas_scores_components iasc ON iasc.id = rias.impact_area_score_id AND iasc.is_active = 1
        WHERE rias.result_id = r.id AND rias.is_active = 1 AND iasc.impact_area = 'Gender'
      ), '') AS "gender_impact_areas",
      IFNULL(ANY_VALUE(gtl_climate.description), '') AS "climate_tag_level",
      IF(ANY_VALUE(version.portfolio_id) = 3, (
        SELECT GROUP_CONCAT(iasc.name ORDER BY iasc.name SEPARATOR ', ')
        FROM result_impact_area_score rias
        INNER JOIN impact_areas_scores_components iasc ON iasc.id = rias.impact_area_score_id AND iasc.is_active = 1
        WHERE rias.result_id = r.id AND rias.is_active = 1 AND iasc.impact_area = 'Climate'
      ), '') AS "climate_impact_areas",
      IFNULL(ANY_VALUE(gtl_nutrition.description), '') AS "nutrition_tag_level",
      IF(ANY_VALUE(version.portfolio_id) = 3, (
        SELECT GROUP_CONCAT(iasc.name ORDER BY iasc.name SEPARATOR ', ')
        FROM result_impact_area_score rias
        INNER JOIN impact_areas_scores_components iasc ON iasc.id = rias.impact_area_score_id AND iasc.is_active = 1
        WHERE rias.result_id = r.id AND rias.is_active = 1 AND iasc.impact_area = 'Nutrition'
      ), '') AS "nutrition_impact_areas",
      IFNULL(ANY_VALUE(gtl_environment.description), '') AS "environment_tag_level",
      IF(ANY_VALUE(version.portfolio_id) = 3, (
        SELECT GROUP_CONCAT(iasc.name ORDER BY iasc.name SEPARATOR ', ')
        FROM result_impact_area_score rias
        INNER JOIN impact_areas_scores_components iasc ON iasc.id = rias.impact_area_score_id AND iasc.is_active = 1
        WHERE rias.result_id = r.id AND rias.is_active = 1 AND iasc.impact_area = 'Environmental'
      ), '') AS "environment_impact_areas",
      IFNULL(ANY_VALUE(gtl_poverty.description), '') AS "poverty_tag_level",
      IF(ANY_VALUE(version.portfolio_id) = 3, (
        SELECT GROUP_CONCAT(iasc.name ORDER BY iasc.name SEPARATOR ', ')
        FROM result_impact_area_score rias
        INNER JOIN impact_areas_scores_components iasc ON iasc.id = rias.impact_area_score_id AND iasc.is_active = 1
        WHERE rias.result_id = r.id AND rias.is_active = 1 AND iasc.impact_area = 'Poverty'
      ), '') AS "poverty_impact_areas",
      ANY_VALUE(ci_main.official_code) AS official_code,
      ANY_VALUE(rs.status_name) AS status_name,
      IF(ANY_VALUE(r.source) = 'Result', 'W1/W2', IF(ANY_VALUE(r.source) = 'API', 'W3/Bilateral', '')) AS "funding_source",
      DATE_FORMAT(r.created_date, "%Y-%m-%d") AS "creation_date",
      IF(ANY_VALUE(rtr.planned_result) = 1, 'Yes', IF(ANY_VALUE(rtr.planned_result) = 0, 'No', '')) AS "planned_result",
      (
        SELECT REPLACE(REPLACE(
          IFNULL(
            GROUP_CONCAT(
              CONCAT(
                'Does this result align with the Program planned TOC indicators: ',
                IF(toc_rtr.planned_result = 1, 'Yes', IF(toc_rtr.planned_result = 0, 'No', '')),
                '\n',
                IF(toc_v.portfolio_id = 3, CONCAT(REPLACE(REPLACE(IFNULL(toc_twp.acronym, ''), '<', '&lt;'), '>', '&gt;'), '\n'), ''),
                'ToC result: ',
                REPLACE(REPLACE(IFNULL(COALESCE(toc_tr_p25.result_title, toc_tr_p22.result_title), ''), '<', '&lt;'), '>', '&gt;'),
                '\n',
                IF(toc_v.portfolio_id = 3, '', CONCAT('Action areas: ', REPLACE(REPLACE(IFNULL(toc_aa.action_areas, ''), '<', '&lt;'), '>', '&gt;'), '\n')),
                'Indicator: ',
                REPLACE(REPLACE(IFNULL(COALESCE(toc_tri_p25.indicator_description, toc_tri_p22.indicator_description), 'Not Applicable'), '<', '&lt;'), '>', '&gt;'),
                '\n',
                'Target contribution: ',
                IFNULL(CAST(ROUND(toc_rit.contributing_indicator, 0) AS SIGNED), ''),
                '\n',
                IF(toc_rtr.planned_result = 1, 'Explanation of how the result aligns with/contributes to the Program TOC pathway: ', IF(toc_rtr.planned_result = 0, 'Why is the result being reported: ', '')),
                REPLACE(REPLACE(IFNULL(toc_rtr.toc_progressive_narrative, ''), '<', '&lt;'), '>', '&gt;')
              )
              SEPARATOR '\n\n'
            ),
            ''
          ),
          '<', '&lt;'
        ), '>', '&gt;')
        FROM results_toc_result toc_rtr
        INNER JOIN version toc_v ON toc_v.id = r.version_id
        LEFT JOIN ${env.DB_TOC}.toc_results toc_tr_p25 ON toc_tr_p25.id = toc_rtr.toc_result_id
          AND toc_tr_p25.is_active = 1
          AND toc_v.portfolio_id = 3
        LEFT JOIN ${env.DB_TOC}.toc_work_packages toc_twp ON toc_tr_p25.wp_id = toc_twp.toc_id
        LEFT JOIN Integration_information.toc_results toc_tr_p22 ON toc_tr_p22.id = toc_rtr.toc_result_id
          AND toc_tr_p22.is_active = 1
          AND (toc_v.portfolio_id IS NULL OR toc_v.portfolio_id != 3)
        LEFT JOIN Integration_information.work_packages toc_wp_p22 ON toc_wp_p22.id = toc_tr_p22.work_packages_id
          AND toc_wp_p22.active = 1
        LEFT JOIN results_toc_result_indicators toc_rtri ON toc_rtri.results_toc_results_id = toc_rtr.result_toc_result_id
          AND toc_rtri.is_active = 1
          AND (toc_rtri.is_not_aplicable = 0 OR toc_rtri.is_not_aplicable IS NULL)
        LEFT JOIN ${env.DB_TOC}.toc_results_indicators toc_tri_p25 ON toc_tri_p25.toc_results_id = toc_tr_p25.id
          AND toc_tri_p25.is_active = 1
          AND toc_v.portfolio_id = 3
          AND (
            CONVERT(toc_tri_p25.related_node_id USING utf8mb4) COLLATE utf8mb4_unicode_ci = CONVERT(toc_rtri.toc_results_indicator_id USING utf8mb4) COLLATE utf8mb4_unicode_ci
            OR CONVERT(CAST(toc_tri_p25.id AS CHAR) USING utf8mb4) COLLATE utf8mb4_unicode_ci = CONVERT(toc_rtri.toc_results_indicator_id USING utf8mb4) COLLATE utf8mb4_unicode_ci
          )
        LEFT JOIN Integration_information.toc_results_indicators toc_tri_p22 ON toc_tri_p22.toc_results_id = toc_tr_p22.id
          AND toc_tri_p22.is_active = 1
          AND (toc_v.portfolio_id IS NULL OR toc_v.portfolio_id != 3)
          AND (
            CONVERT(toc_tri_p22.related_node_id USING utf8mb4) COLLATE utf8mb4_unicode_ci = CONVERT(toc_rtri.toc_results_indicator_id USING utf8mb4) COLLATE utf8mb4_unicode_ci
            OR CONVERT(CAST(toc_tri_p22.id AS CHAR) USING utf8mb4) COLLATE utf8mb4_unicode_ci = CONVERT(toc_rtri.toc_results_indicator_id USING utf8mb4) COLLATE utf8mb4_unicode_ci
          )
        LEFT JOIN result_indicators_targets toc_rit ON toc_rit.result_toc_result_indicator_id = toc_rtri.result_toc_result_indicator_id
          AND toc_rit.is_active = 1
        LEFT JOIN (
          SELECT
            traar.toc_results_id,
            GROUP_CONCAT(DISTINCT CONCAT(caa.id, ' - ', caa.name) SEPARATOR '\n') AS action_areas
          FROM
            Integration_information.toc_results_action_area_results traar
            INNER JOIN Integration_information.toc_action_area_results taar ON taar.toc_result_id = traar.toc_action_area_results_id_toc
              AND taar.is_active = 1
            RIGHT JOIN clarisa_action_area caa ON taar.action_areas_id = caa.id
          WHERE traar.is_active = 1
          GROUP BY traar.toc_results_id
        ) toc_aa ON toc_aa.toc_results_id = toc_tr_p22.id
        WHERE toc_rtr.results_id = r.id
          AND toc_rtr.initiative_id = (
            SELECT inititiative_id
            FROM results_by_inititiative
            WHERE result_id = r.id
              AND initiative_role_id = 1
              AND is_active = 1
            LIMIT 1
          )
          AND toc_rtr.is_active = 1
      ) AS "toc",
      GROUP_CONCAT(
        DISTINCT CONCAT(
          '[',
          cc.code,
          ': ',
          c_inst.acronym,
          ' - ',
          c_inst.name,
          ']'
        ) SEPARATOR ', '
      ) AS "centers",
      /* @akili-spec changes/complete-metadata-export/lead-center
       * Lead center, same rule as the results-list query (P2-3458): is_leading_result = 1 OR
       * is_primary = 1, acronym else name. Scalar subquery with its own aliases (rc_lead / cc_lead /
       * ci_lead) so it does not clash with the rc / cc / c_inst joins below and never multiplies
       * rows. NULL when no center is flagged as the lead. */
      (
        SELECT
          COALESCE(NULLIF(TRIM(ci_lead.acronym), ''), ci_lead.name)
        FROM
          results_center rc_lead
          INNER JOIN clarisa_center cc_lead ON cc_lead.code = rc_lead.center_id
          INNER JOIN clarisa_institutions ci_lead ON ci_lead.id = cc_lead.institutionId
        WHERE
          rc_lead.result_id = r.id
          AND rc_lead.is_active = 1
          AND (rc_lead.is_leading_result = 1 OR rc_lead.is_primary = 1)
        LIMIT 1
      ) AS lead_center,
      GROUP_CONCAT(
        DISTINCT ci_contributor.official_code SEPARATOR ', '
      ) AS "contributing_initiative",
      IF(
          r.result_type_id <> 6,
          (
              SELECT
                  GROUP_CONCAT(DISTINCT CONCAT('• ', q1.partner) SEPARATOR ' ')
              FROM
                  (
                      SELECT
                          CONCAT(
                              CONCAT(
                                  IF(
                                      COALESCE(ci7.acronym, '') = '',
                                      '',
                                      CONCAT(ci7.acronym, ' - ')
                                  ),
                                  ci7.name
                              ),
                              '; Delivery type(s): ',
                              GROUP_CONCAT(DISTINCT pdt.name separator ', ')
                          ) AS partner
                      FROM
                          results_by_institution rbi
                          LEFT JOIN result_by_institutions_by_deliveries_type rbibdt ON rbibdt.result_by_institution_id = rbi.id
                          AND rbibdt.is_active > 0
                          LEFT JOIN clarisa_institutions ci7 ON ci7.id = rbi.institutions_id
                          LEFT JOIN partner_delivery_type pdt ON pdt.id = rbibdt.partner_delivery_type_id
                      WHERE
                          rbi.result_id = r.id
                          AND rbi.institution_roles_id = 2
                          AND rbi.is_active > 0
                      GROUP by
                          rbi.result_id,
                          ci7.id
                  ) AS q1
          ),
          'Not Applicable'
      ) AS partners_with_delivery_type_for_non_kp_results,
      IF(
          r.result_type_id = 6,
          (
              SELECT
                  group_concat(DISTINCT CONCAT('• ', q1.partner) separator ' ')
              FROM
                  (
                      SELECT
                          CONCAT(
                              'CGSpace Institution: ',
                              rkmi.intitution_name,
                              '; Mapped institution: ',
                              IF(
                                  rbi.id IS NULL,
                                  'None',
                                  CONCAT(
                                      CONCAT(
                                          IF(
                                              COALESCE(ci8.acronym, '') = '',
                                              '',
                                              CONCAT(ci8.acronym, ' - ')
                                          ),
                                          ci8.name
                                      ),
                                      '; Delivery type(s): ',
                                      GROUP_CONCAT(DISTINCT pdt.name separator ', ')
                                  )
                              )
                          ) AS partner
                      FROM
                          results_kp_mqap_institutions rkmi
                          LEFT JOIN results_knowledge_product rkp ON rkmi.result_knowledge_product_id = rkp.result_knowledge_product_id
                          AND rkp.is_active > 0
                          LEFT JOIN results_by_institution rbi ON rkmi.results_by_institutions_id = rbi.id
                          AND rbi.is_active > 0
                          AND rbi.institution_roles_id = 2
                          LEFT JOIN result_by_institutions_by_deliveries_type rbibdt ON rbibdt.result_by_institution_id = rbi.id
                          AND rbibdt.is_active > 0
                          LEFT JOIN clarisa_institutions ci8 ON ci8.id = rbi.institutions_id
                          LEFT JOIN partner_delivery_type pdt ON pdt.id = rbibdt.partner_delivery_type_id
                      WHERE
                          rkmi.is_active > 0
                          AND rkp.results_id = r.id
                      GROUP by
                          rkp.results_id,
                          rbi.institutions_id,
                          rkmi.intitution_name,
                          rkmi.results_by_institutions_id
                  ) AS q1
          ),
          'Not Applicable'
      ) AS partners_with_delivery_type_for_kp_results,
      IFNULL(
          (
              SELECT
                  GROUP_CONCAT(
                      DISTINCT CONCAT(
                          '(',
                          IFNULL(cp.short_name, ''),
                          ' - ',
                          IFNULL(cp.full_name, ''),
                          IF(rbp.is_lead = 1, ', Lead project: Yes', ', Lead project: No'),
                          ')'
                      ) SEPARATOR ', '
                  )
              FROM
                  results_by_projects rbp
                  INNER JOIN clarisa_projects cp ON cp.id = rbp.project_id
              WHERE
                  rbp.result_id = r.id
                  AND rbp.is_active = 1
          ),
          'Not provided'
      ) AS bilateral_projects,
      CONCAT(
        '${env.FRONT_END_PDF_ENDPOINT}',
        r.result_code,
        ?,
        'phase=',
        r.version_id
      ) AS "pdf_link"
    FROM
      result r
      INNER JOIN result_type rt ON rt.id = r.result_type_id
      INNER JOIN result_level rl ON rl.id = r.result_level_id
      INNER JOIN results_by_inititiative rbi_main ON rbi_main.result_id = r.id
      AND rbi_main.initiative_role_id = 1
      AND rbi_main.is_active
      INNER JOIN clarisa_initiatives ci_main ON ci_main.id = rbi_main.inititiative_id
      INNER JOIN result_status rs ON rs.result_status_id = r.status_id
      INNER JOIN version ON version.id = r.version_id
      LEFT JOIN results_by_inititiative rbi_contributor ON rbi_contributor.result_id = r.id
      AND rbi_contributor.initiative_role_id = 2
      AND rbi_contributor.is_active
      LEFT JOIN clarisa_initiatives ci_contributor ON ci_contributor.id = rbi_contributor.inititiative_id
      LEFT JOIN results_toc_result rtr ON rtr.results_id = r.id
      AND rtr.initiative_id = rbi_main.inititiative_id
      AND rtr.is_active
      LEFT JOIN ${env.DB_TOC}.toc_results tr_p25 ON rtr.toc_result_id = tr_p25.id
      AND tr_p25.is_active = 1
      AND version.portfolio_id = 3
      LEFT JOIN ${env.DB_TOC}.toc_work_packages twp_p25 ON tr_p25.wp_id = twp_p25.toc_id
      LEFT JOIN Integration_information.toc_results tr_p22 ON rtr.toc_result_id = tr_p22.id
      AND tr_p22.is_active = 1
      AND (version.portfolio_id IS NULL OR version.portfolio_id != 3)
      LEFT JOIN Integration_information.work_packages wp_p22 ON wp_p22.id = tr_p22.work_packages_id
      AND wp_p22.active = 1
      LEFT JOIN results_toc_result_indicators rtri ON rtri.results_toc_results_id = rtr.result_toc_result_id
      AND rtri.is_active = 1
      AND (rtri.is_not_aplicable = 0 OR rtri.is_not_aplicable IS NULL)
      LEFT JOIN ${env.DB_TOC}.toc_results_indicators tri_p25 ON tri_p25.toc_results_id = tr_p25.id
      AND tri_p25.is_active = 1
      AND version.portfolio_id = 3
      AND (
        CONVERT(tri_p25.related_node_id USING utf8mb4) COLLATE utf8mb4_unicode_ci = CONVERT(rtri.toc_results_indicator_id USING utf8mb4) COLLATE utf8mb4_unicode_ci
        OR CONVERT(CAST(tri_p25.id AS CHAR) USING utf8mb4) COLLATE utf8mb4_unicode_ci = CONVERT(rtri.toc_results_indicator_id USING utf8mb4) COLLATE utf8mb4_unicode_ci
      )
      LEFT JOIN Integration_information.toc_results_indicators tri_p22 ON tri_p22.toc_results_id = tr_p22.id
      AND tri_p22.is_active = 1
      AND (version.portfolio_id IS NULL OR version.portfolio_id != 3)
      AND (
        CONVERT(tri_p22.related_node_id USING utf8mb4) COLLATE utf8mb4_unicode_ci = CONVERT(rtri.toc_results_indicator_id USING utf8mb4) COLLATE utf8mb4_unicode_ci
        OR CONVERT(CAST(tri_p22.id AS CHAR) USING utf8mb4) COLLATE utf8mb4_unicode_ci = CONVERT(rtri.toc_results_indicator_id USING utf8mb4) COLLATE utf8mb4_unicode_ci
      )
      LEFT JOIN result_indicators_targets rit ON rit.result_toc_result_indicator_id = rtri.result_toc_result_indicator_id
      AND rit.is_active = 1
      LEFT JOIN results_center rc ON rc.result_id = r.id
      AND rc.is_active
      LEFT JOIN clarisa_center cc ON cc.code = rc.center_id
      LEFT JOIN clarisa_institutions c_inst ON c_inst.id = cc.institutionId
      AND c_inst.is_active
      LEFT JOIN gender_tag_level AS gtl_gender ON gtl_gender.id = r.gender_tag_level_id
      LEFT JOIN gender_tag_level AS gtl_climate ON gtl_climate.id = r.climate_change_tag_level_id
      LEFT JOIN gender_tag_level AS gtl_nutrition ON gtl_nutrition.id = r.nutrition_tag_level_id
      LEFT JOIN gender_tag_level AS gtl_environment ON gtl_environment.id = r.environmental_biodiversity_tag_level_id
      LEFT JOIN gender_tag_level AS gtl_poverty ON gtl_poverty.id = r.poverty_tag_level_id
      LEFT JOIN (
        SELECT
          traar.toc_results_id,
          GROUP_CONCAT(
            DISTINCT CONCAT(caa.id, ' - ', caa.name) SEPARATOR '\n'
          ) AS action_areas
        FROM
          Integration_information.toc_results_action_area_results traar
          INNER JOIN Integration_information.toc_action_area_results taar ON taar.toc_result_id = traar.toc_action_area_results_id_toc
          AND taar.is_active = 1
          RIGHT JOIN clarisa_action_area caa ON taar.action_areas_id = caa.id
        WHERE
          traar.is_active = 1
        GROUP BY
          traar.toc_results_id
      ) AS action_areas_p22 ON action_areas_p22.toc_results_id = tr_p22.id
    WHERE
      ${whereClause}
    GROUP BY
      r.id
    ORDER BY
      creation_date DESC;
      `;
    try {
      const results = await this.query(queryData, params);
      return results;
    } catch (error) {
      throw this._handlersError.returnErrorRepository({
        className: ResultRepository.name,
        error,
        debug: true,
      });
    }
  }

  async getP25ExcelRowsByResultCodes(
    resultCodes: number[],
    viewNameRaw?: string,
  ) {
    if (!resultCodes?.length) return [];
    const viewName =
      viewNameRaw?.trim() ||
      env.RESULT_P25_EXCEL_VIEW?.trim() ||
      'result_phase_2025_excel';
    if (!/^\w+$/.test(viewName)) {
      throw this._handlersError.returnErrorRepository({
        className: ResultRepository.name,
        error: new Error('Invalid view name for P25 excel export'),
        debug: true,
      });
    }

    const placeholders = resultCodes.map(() => '?').join(', ');
    const queryData = `
      SELECT *
      FROM \`${viewName}\`
      WHERE result_code IN (${placeholders})
    `;
    try {
      return await this.query(queryData, resultCodes);
    } catch (error) {
      throw this._handlersError.returnErrorRepository({
        className: ResultRepository.name,
        error,
        debug: true,
      });
    }
  }

  /**
   * Similar-results search behind the result creator.
   *
   * Elastic used to serve that list; its host stopped resolving (P2-3527), so the search runs on
   * MySQL again — which is where it lived before Elastic. Two guards make the MySQL version usable
   * from a keystroke-driven UI:
   *  - `limit` caps the page. Unbounded, `title like '%a%'` answers with ~10k rows / 8 MB.
   *  - the ordering puts the exact title first, then prefix matches, then the rest, so the capped
   *    page is the useful one instead of an arbitrary slice.
   *
   * `type` narrows only the legacy (pre-PRMS) rows, exactly as the Elastic query did: legacy rows
   * carry an indicator type, current results are always eligible.
   */
  async AllResultsLegacyNewByTitle(
    title: string,
    options?: { type?: string; limit?: number },
  ) {
    const legacyType = (options?.type ?? '').trim();
    const requestedLimit = Number(options?.limit);
    // Interpolated below, so it is clamped to an integer here and never taken from the caller raw.
    const limit =
      Number.isFinite(requestedLimit) && requestedLimit > 0
        ? Math.min(Math.trunc(requestedLimit), 50)
        : 20;
    const queryData = `
    select q.*
    from (
      (select
        lr.legacy_id as id,
        lr.legacy_id as result_code,
        null as version_id,
        lr.title,
        lr.description,
        lr.crp,
        lr.\`year\`,
        1 as legacy,
        null as result_level_id,
        lr.indicator_type as type,
        null as result_type_name
      from legacy_result lr
      where lr.title like ?
        and lr.is_migrated = 0
        and (? = '' or lr.indicator_type = ?))
      union
      (select
        r.id,
        r.result_code,
        r.version_id,
        r.title,
        r.description,
        ci.official_code as crp,
        r.reported_year_id as \`year\`,
        0 as legacy,
        r.result_level_id,
        rt.name as type,
        rt.name as result_type_name
      from \`result\` r 
        inner join results_by_inititiative rbi on rbi.result_id = r.id
                            and rbi.initiative_role_id = 1
                            and rbi.is_active > 0
        inner join clarisa_initiatives ci on ci.id = rbi.inititiative_id
                            and ci.active > 0
        inner join result_type rt on rt.id = r.result_type_id 
      where r.is_active > 0
        and r.title like ?)
    ) q
    order by
      case
        when lower(q.title) = lower(?) then 0
        when lower(q.title) like lower(?) then 1
        else 2
      end,
      q.legacy asc,
      q.\`year\` desc,
      q.title asc
    limit ${limit}
    `;

    try {
      const results: DepthSearch[] = await this.query(queryData, [
        `%${title}%`,
        legacyType,
        legacyType,
        `%${title}%`,
        title,
        `${title}%`,
      ]);
      return results;
    } catch (error) {
      throw this._handlersError.returnErrorRepository({
        className: ResultRepository.name,
        error,
        debug: true,
      });
    }
  }

  async findResultsLegacyNewById(id: string) {
    const queryData = `
    (select 
      lr.legacy_id as id,
      lr.legacy_id as result_code,
      lr.title,
      lr.description,
      lr.crp,
      lr.\`year\`,
      1 as legacy,
      lr.is_migrated
    from legacy_result lr
    where lr.legacy_id = ?
      and lr.is_migrated = 0)
    union
    (select 
      r.id,
      r.result_code,
      r.title,
      r.description,
      ci.official_code as crp,
      r.reported_year_id as \`year\`,
      0 as legacy,
      1 as is_migrated
    from \`result\` r 
      inner join results_by_inititiative rbi on rbi.result_id = r.id
                          and rbi.initiative_role_id = 1
                          and rbi.is_active > 0
      inner join clarisa_initiatives ci on ci.id = rbi.inititiative_id
                          and ci.active > 0
    where r.is_active > 0
    and r.id = ?)
    `;

    try {
      const results: DepthSearchOne[] = await this.query(queryData, [id, id]);
      return results.length ? results[0] : new DepthSearchOne();
    } catch (error) {
      throw this._handlersError.returnErrorRepository({
        className: ResultRepository.name,
        error,
        debug: true,
      });
    }
  }

  async findLegacyPartner(id: string) {
    const queryData = `
    select * from legacy_indicators_partners where legacy_id = ?
    `;

    try {
      const partners: LegacyIndicatorsPartner[] = await this.query(queryData, [
        id,
        id,
      ]);
      return partners;
    } catch (error) {
      throw this._handlersError.returnErrorRepository({
        className: LegacyIndicatorsPartner.name,
        error,
        debug: true,
      });
    }
  }

  async getResultById(id: number): Promise<any> {
    const queryData = `
    SELECT
    r.id,
    r.result_code,
    r.description,
    r.is_active,
    r.last_updated_date,
    r.gender_tag_level_id,
    r.climate_change_tag_level_id,
    r.nutrition_tag_level_id,
    r.environmental_biodiversity_tag_level_id,
    r.poverty_tag_level_id,
    r.version_id,
    v.phase_year,
    r.result_type_id,
    IF(r.source = 'Result', 'W1/W2', 'W3/Bilaterals') as source_name,
    r.status,
    r.status_id,
    rs.status_name,
    r.created_by,
    r.last_updated_by,
    r.reported_year_id,
    r.created_date,
    r.result_level_id,
    r.title,
    r.legacy_id,
    r.no_applicable_partner,
    r.geographic_scope_id,
    r.has_extra_geo_scope,
    r.extra_geo_scope_id,
    rbi.inititiative_id as initiative_id,
    rl.name as result_level_name,
    rt.name as result_type_name,
    r.has_regions,
    r.has_countries,
    r.has_extra_regions,
    r.has_extra_countries,
    ci.name as initiative_name,
    ci.short_name as initiative_short_name,
    ci.official_code as initiative_official_code,
    r.lead_contact_person,
    /* P2-3272: the submit reads the directory id to send the IP confirmation email. */
    r.lead_contact_person_id,
    v.status as is_phase_open,
    v.phase_name,
    v.phase_year,
    r.is_discontinued,
    r.is_replicated,
    r.in_qa as inQA,
    ci.cgiar_entity_type_id,
    JSON_OBJECT('code', ccet.code, 'name', ccet.name) as  obj_cgiar_entity_type,
    r.is_lead_by_partner,
    v.portfolio_id,
    (
      SELECT
        cp.acronym
      FROM
        clarisa_portfolios cp
      WHERE
        cp.id = v.portfolio_id
    ) AS portfolio,
    /*
     * Display name of the user who created the result. \`r.created_by\` alone is a numeric id the
     * client cannot resolve. Same \`users\` lookup the results list already does
     * (\`AllResultsByRoleUserAndInitiativeFiltered\`, \`create_first_name\` / \`create_last_name\`),
     * collapsed into one string here because the metadata popover shows one line. Empty when the
     * user row is gone: never a bare id, never a fabricated name. (P2-3458)
     */
    (
      SELECT
        NULLIF(
          TRIM(
            CONCAT(COALESCE(u.first_name, ''), ' ', COALESCE(u.last_name, ''))
          ),
          ''
        )
      FROM
        users u
      WHERE
        u.id = r.created_by
    ) AS created_by_name,
    /*
     * Lead center, when one is recorded. Same definition the rest of the server uses
     * (\`is_leading_result = 1 OR is_primary = 1\`, see the \`lead_centers\` CTE in
     * \`getResultsByProgramAndCenters\`) and the same two hops the name needs:
     * \`results_center\` -> \`clarisa_center\` -> \`clarisa_institutions\`. A scalar subquery, not a
     * join, so a result with several contributing centers still returns exactly one row.
     * NULL when no center is flagged as the lead — the popover hides the line. (P2-3458)
     */
    (
      SELECT
        COALESCE(NULLIF(TRIM(ci2.acronym), ''), ci2.name)
      FROM
        results_center rc
        INNER JOIN clarisa_center cc ON cc.code = rc.center_id
        INNER JOIN clarisa_institutions ci2 ON ci2.id = cc.institutionId
      WHERE
        rc.result_id = r.id
        AND rc.is_active = 1
        AND (rc.is_leading_result = 1 OR rc.is_primary = 1)
      LIMIT 1
    ) AS lead_center
FROM
    \`result\` r
    inner join result_level rl on rl.id = r.result_level_id 
    inner join result_type rt on rt.id = r.result_type_id 
    inner join results_by_inititiative rbi on rbi.result_id = r.id
        and rbi.is_active > 0 
        and rbi.initiative_role_id = 1
    inner join clarisa_initiatives ci on ci.id = rbi.inititiative_id
    INNER JOIN result_status rs ON rs.result_status_id = r.status_id 
    inner join \`version\` v on v.id = r.version_id 
    inner join clarisa_cgiar_entity_types ccet on ccet.code = ci.cgiar_entity_type_id
WHERE
    r.id = ?
    and r.is_active > 0;
    `;

    try {
      const results: Result[] = await this.query(queryData, [id]);
      return results.length ? results[0] : undefined;
    } catch (error) {
      throw this._handlersError.returnErrorRepository({
        className: ResultRepository.name,
        error,
        debug: true,
      });
    }
  }

  async getResultByTypes(typesId: number[]): Promise<Result[]> {
    const queryData = `
    SELECT
        r.id as result_id,
        r.result_code,
        r.description,
        r.is_active,
        r.last_updated_date,
        r.gender_tag_level_id,
        r.climate_change_tag_level_id,
        r.version_id,
        r.result_type_id,
        r.status,
        r.status_id,
        rs.status_name,
        r.created_by,
        r.last_updated_by,
        r.reported_year_id,
        r.created_date,
        r.result_level_id,
        r.title,
        r.legacy_id,
        r.no_applicable_partner,
        r.geographic_scope_id,
        rbi.inititiative_id as initiative_id,
        rl.name as result_level_name,
        IF(
            r.result_type_id = 7,
            CONCAT(rt.name, ' (QAed)'),
            rt.name
        ) as result_type_name,
        r.has_regions,
        r.has_countries,
        ci.name as initiative_name,
        ci.short_name as initiative_short_name,
        ci.official_code as initiative_official_code,
        r.lead_contact_person
    FROM
        result r
        INNER JOIN results_by_inititiative rbi ON rbi.result_id = r.id
        AND rbi.is_active > 0
        AND rbi.initiative_role_id = 1
        INNER JOIN result_level rl on rl.id = r.result_level_id
        INNER JOIN result_type rt on rt.id = r.result_type_id
        INNER JOIN clarisa_initiatives ci on ci.id = rbi.inititiative_id
        INNER JOIN result_status rs ON rs.result_status_id = r.status_id 
    WHERE
        r.is_active > 0
        AND (
            (
                r.result_type_id = 7
                AND r.status_id = 3
                OR r.status_id = 2
            )
            OR (
                r.result_type_id = 11
                AND r.status_id = 1
                OR r.status_id = 3
            )
        )
        AND result_type_id IN (?)
    ORDER BY
        r.id DESC;
    `;

    try {
      const results: Result[] = await this.query(queryData, [typesId]);
      return results;
    } catch (error) {
      throw this._handlersError.returnErrorRepository({
        className: ResultRepository.name,
        error,
        debug: true,
      });
    }
  }

  async getResultAndLevelTypeById(id: number): Promise<ResultLevelType> {
    const queryData = `
    SELECT
    r.id,
    r.result_code,
    r.description,
    r.is_active,
    r.last_updated_date,
    r.gender_tag_level_id,
    r.gender_impact_area_id,
    r.result_type_id,
    rt.name as result_type_name,
    r.status,
    r.status_id,
    rs.status_name,
    r.created_by,
    r.last_updated_by,
    r.reported_year_id,
    r.created_date,
    r.result_level_id,
    rl.name as result_level_name,
    r.title,
    r.legacy_id,
    r.climate_change_tag_level_id,
    r.climate_impact_area_id,
    r.nutrition_tag_level_id,
    r.nutrition_impact_area_id,
    r.environmental_biodiversity_tag_level_id,
    r.environmental_biodiversity_impact_area_id,
    r.poverty_tag_level_id,
    r.poverty_impact_area_id,
    r.is_krs,
    r.krs_url,
    r.no_applicable_partner,
    r.geographic_scope_id,
    r.lead_contact_person,
    r.lead_contact_person_id,
    if(r.geographic_scope_id in (3, 4), 3, r.geographic_scope_id ) as geographic_scope_id,
    v.id as version_id,
    v.phase_name,
    v.phase_year,
    r.is_discontinued,
    r.is_replicated
FROM
    result r
    inner join results_by_inititiative rbi ON rbi.result_id = r.id 
    									and rbi.is_active > 0
    inner join result_level rl on rl.id = r.result_level_id 
    inner join result_type rt on rt.id = r.result_type_id 
    inner join \`version\` v on v.id = r.version_id
    INNER JOIN result_status rs ON rs.result_status_id = r.status_id 
WHERE
    r.is_active > 0
    and r.id = ?;
    `;

    try {
      const results: ResultLevelType[] = await this.query(queryData, [id]);
      return results.length ? results[0] : new ResultLevelType();
    } catch (error) {
      throw this._handlersError.returnErrorRepository({
        className: ResultRepository.name,
        error,
        debug: true,
      });
    }
  }

  async getLastResultCode(): Promise<number> {
    const queryData = `
    SELECT max(r.result_code) as last_code from \`result\` r;
    `;

    try {
      const results: Array<{ last_code }> = await this.query(queryData);
      return results.length ? Number.parseInt(results[0].last_code) : null;
    } catch (error) {
      throw this._handlersError.returnErrorRepository({
        className: ResultRepository.name,
        error,
        debug: true,
      });
    }
  }

  async getAllResultId(): Promise<Array<{ id }>> {
    const queryData = `
    SELECT 
    r.id
    FROM 
    \`result\` r 
    WHERE r.is_active > 0;
    `;
    try {
      const results: Array<{ id }> = await this.query(queryData);
      return results;
    } catch (error) {
      throw this._handlersError.returnErrorRepository({
        className: ResultRepository.name,
        error: error,
        debug: true,
      });
    }
  }

  async transformResultCode(
    resultCode: number,
    version: number = null,
  ): Promise<number> {
    if (!version) return null;
    const queryData = `
    SELECT 
    r.id
    FROM 
    \`result\` r 
    WHERE r.is_active > 0
    and r.result_code = ?
    and r.version_id = ?;
    `;
    try {
      const results: Array<{ id }> = await this.query(queryData, [
        resultCode,
        version,
      ]);
      return results?.length ? results[0].id : null;
    } catch (error) {
      throw this._handlersError.returnErrorRepository({
        className: ResultRepository.name,
        error: error,
        debug: true,
      });
    }
  }

  async getTypesOfResultByCodes(
    resultIdsArray: number[],
    version = 18,
  ): Promise<ResultTypeDto[]> {
    const resultIds = (resultIdsArray ?? []).join(',');
    const queryData = `
    select
      r.id as resultId,
      r.result_code as resultCode,
      rt.id as typeId,
      rt.name as typeName
    from result r
    join result_type rt on r.result_type_id = rt.id
    where
      r.is_active = 1
      and r.version_id = ?
      and r.id ${resultIdsArray?.length ? `in (${resultIds})` : '= 0'}
    ;
    `;

    try {
      const results = await this.query(queryData, [version]);
      return results;
    } catch (error) {
      throw this._handlersError.returnErrorRepository({
        className: ResultRepository.name,
        error: error,
        debug: true,
      });
    }
  }

  async getTypesOfResultByInitiative(
    initiativeId: number,
    phase?: number,
  ): Promise<ResultTypeDto[]> {
    const queryData = `
    select
      r.id as resultId,
      r.result_code as resultCode,
      rt.id as typeId,
      rt.name as typeName
    from result r
    join result_type rt on r.result_type_id = rt.id
left join results_by_inititiative rbi3 on rbi3.result_id = r.id
    where rbi3.inititiative_id = ?
      and r.status_id = 3
      and r.is_active = 1
      ${phase ? `and r.version_id = ${phase}` : ''}
    ;
    `;
    try {
      const results = await this.query(queryData, [initiativeId]);
      return results;
    } catch (error) {
      throw this._handlersError.returnErrorRepository({
        className: ResultRepository.name,
        error: error,
        debug: true,
      });
    }
  }

  private async _getBasicResultDataForReportByParameters(
    parameters: ReportParametersDto,
  ) {
    let whereClause = '';

    if (parameters.resultIds) {
      whereClause = `WHERE r.id ${
        parameters.resultIds.length
          ? `in (${parameters.resultIds.join(',')})`
          : '= 0'
      } and r.is_active > 0`;
    }

    if (parameters.initiativeIds) {
      whereClause = `${
        whereClause.length ? 'AND' : 'WHERE'
      } rbi.inititiative_id in (${parameters.initiativeIds.join(',')})
      AND r.status_id = 2`;
    }

    const query = `
    SELECT
        -- GENERAL INFORMATION
        DISTINCT r.result_code AS "Result Code",
        (
            SELECT
                v.phase_name
            FROM
                version v
            WHERE
                r.version_id = v.id
        ) AS "Reporting phase",
        CONCAT(
            '${env.FRONT_END_PDF_ENDPOINT}',
            r.result_code,
            "?phase=",
            r.version_id
        ) AS "PDF Link",
        (
            SELECT
                rl.name
            FROM
                result_level rl
            WHERE
                r.result_level_id = rl.id
        ) AS "Result Level",
        (
            SELECT
                rt.name
            FROM
                result_type rt
            WHERE
                r.result_type_id = rt.id
        ) AS "Result Type",
        (
            SELECT
                CONCAT(
                    u.last_name,
                    ', ',
                    u.first_name
                )
            FROM
                users u
            WHERE
                u.id = r.created_by
        ) AS "Created by",
        (
            SELECT
                rs.status_name
            FROM
                result_status rs
            WHERE
                r.status_id = rs.result_status_id
        ) AS "Status",
        r.title AS "Result Title",
        r.description AS "Result Description",
        r.lead_contact_person AS "Lead Contact Person",
        IFNULL(gtl.description, 'Not provided') AS "Gender Tag Level",
        IF(
            (SELECT v.portfolio_id FROM version v WHERE v.id = r.version_id) = 3,
            (
                SELECT GROUP_CONCAT(iasc.name ORDER BY iasc.name SEPARATOR ', ')
                FROM result_impact_area_score rias
                INNER JOIN impact_areas_scores_components iasc ON iasc.id = rias.impact_area_score_id AND iasc.is_active = 1
                WHERE rias.result_id = r.id AND rias.is_active = 1 AND iasc.impact_area = 'Gender'
            ),
            ''
        ) AS "Gender Impact Areas",
        IFNULL(gtl2.description, 'Not provided') AS "Climate Tag Level",
        IF(
            (SELECT v.portfolio_id FROM version v WHERE v.id = r.version_id) = 3,
            (
                SELECT GROUP_CONCAT(iasc.name ORDER BY iasc.name SEPARATOR ', ')
                FROM result_impact_area_score rias
                INNER JOIN impact_areas_scores_components iasc ON iasc.id = rias.impact_area_score_id AND iasc.is_active = 1
                WHERE rias.result_id = r.id AND rias.is_active = 1 AND iasc.impact_area = 'Climate'
            ),
            ''
        ) AS "Climate Impact Areas",
        IFNULL(gtl3.description, 'Not provided') AS "Nutrition Tag Level",
        IF(
            (SELECT v.portfolio_id FROM version v WHERE v.id = r.version_id) = 3,
            (
                SELECT GROUP_CONCAT(iasc.name ORDER BY iasc.name SEPARATOR ', ')
                FROM result_impact_area_score rias
                INNER JOIN impact_areas_scores_components iasc ON iasc.id = rias.impact_area_score_id AND iasc.is_active = 1
                WHERE rias.result_id = r.id AND rias.is_active = 1 AND iasc.impact_area = 'Nutrition'
            ),
            ''
        ) AS "Nutrition Impact Areas",
        IFNULL(gtl4.description, 'Not provided') AS "Environment AND/or biodiversity Tag Level",
        IF(
            (SELECT v.portfolio_id FROM version v WHERE v.id = r.version_id) = 3,
            (
                SELECT GROUP_CONCAT(iasc.name ORDER BY iasc.name SEPARATOR ', ')
                FROM result_impact_area_score rias
                INNER JOIN impact_areas_scores_components iasc ON iasc.id = rias.impact_area_score_id AND iasc.is_active = 1
                WHERE rias.result_id = r.id AND rias.is_active = 1 AND iasc.impact_area = 'Environmental'
            ),
            ''
        ) AS "Environment Impact Areas",
        IFNULL(gtl5.description, 'Not provided') AS "Poverty Tag Level",
        IF(
            (SELECT v.portfolio_id FROM version v WHERE v.id = r.version_id) = 3,
            (
                SELECT GROUP_CONCAT(iasc.name ORDER BY iasc.name SEPARATOR ', ')
                FROM result_impact_area_score rias
                INNER JOIN impact_areas_scores_components iasc ON iasc.id = rias.impact_area_score_id AND iasc.is_active = 1
                WHERE rias.result_id = r.id AND rias.is_active = 1 AND iasc.impact_area = 'Poverty'
            ),
            ''
        ) AS "Poverty Impact Areas",
        IF(
            r.is_krs IS NULL,
            'Not provided',
            IF(r.is_krs, 'Yes', 'No')
        ) AS "Is Key Result Story",
        -- THEORY OF CHANGE
        (
            SELECT
                CONCAT(
                    ci.official_code,
                    ' - ',
                    ci.name
                )
            FROM
                clarisa_initiatives ci
            WHERE
                rbi.inititiative_id = ci.id
        ) AS "Primary Submitter",
        IFNULL(
            (
                SELECT
                    GROUP_CONCAT(
                        ci2.official_code,
                        ' - ',
                        ci2.name SEPARATOR '; '
                    )
                FROM
                    clarisa_initiatives ci2
                    LEFT JOIN results_by_inititiative rbi2 ON rbi2.inititiative_id = ci2.id
                WHERE
                    r.id = rbi2.result_id
                    AND rbi2.initiative_role_id = 2
                    AND rbi2.is_active > 0
            ),
            'Not provided'
        ) AS "Contributing Initiative(s)",
        IFNULL(
            (
                SELECT
                    GROUP_CONCAT(
                        DISTINCT CONCAT(
                            '(',
                            IFNULL(cp.short_name, ''),
                            ' - ',
                            IFNULL(cp.full_name, ''),
                            IF(rbp.is_lead = 1, ', Lead project: Yes', ', Lead project: No'),
                            ')'
                        ) SEPARATOR ', '
                    )
                FROM
                    results_by_projects rbp
                    INNER JOIN clarisa_projects cp ON cp.id = rbp.project_id
                WHERE
                    rbp.result_id = r.id
                    AND rbp.is_active = 1
            ),
            'Not provided'
        ) AS "Bilateral Projects",
        (
            SELECT
                GROUP_CONCAT(
                    DISTINCT CONCAT(
                        IF(rc.is_primary, '(Primary: ', '('),
                        ci5.acronym,
                        ' - ',
                        ci5.name,
                        ')'
                    ) SEPARATOR ', '
                )
            FROM
                results_center rc
                LEFT JOIN clarisa_center cc2 ON cc2.code = rc.center_id
                LEFT JOIN clarisa_institutions ci5 ON ci5.id = cc2.institutionId
            WHERE
                rc.result_id = r.id
                AND rc.is_active > 0
        ) AS "Contributing Center(s)",
        IF (
            r.result_level_id = 1
            OR r.result_level_id = 2,
            '<Not applicable>',
            (
                SELECT
                    GROUP_CONCAT(
                        '(',
                        ci9.official_code,
                        ' - ',
                        ci9.name,
                        ') ',
                        IFNULL(
                            (
                                SELECT
                                    CONCAT(wp.acronym, ' - ', wp.name)
                                FROM
                                    Integration_information.work_packages wp
                                WHERE
                                    wp.id = tr.work_packages_id
                            ),
                            ''
                        ),
                        '  Title: ',
                        tr.result_title,
                        ' - ',
                        IF(
                            tr.result_description IS NULL
                            OR tr.result_description = '',
                            '',
                            CONCAT(' Description: ', tr.result_description)
                        ) SEPARATOR ''
                    )
                FROM
                    Integration_information.toc_results tr
                    LEFT JOIN prdb.results_toc_result rtr ON rtr.results_id = r.id
                    AND rtr.is_active = 1
                    LEFT JOIN prdb.clarisa_initiatives ci9 ON ci9.id = rtr.initiative_id
                WHERE
                    tr.id = rtr.toc_result_id
            )
        ) AS "ToC Mapping (Primary submitter)",
        IFNULL (
            (
                SELECT
                    GROUP_CONCAT(
                        DISTINCT CONCAT(
                            '(',
                            ci6.official_code,
                            ' - ',
                            ci6.short_name,
                            '): ',
                            'Toc Level: ',
                            IFNULL(tl2.name, 'Not provider'),
                            ', ToC result title:',
                            IFNULL(tr2.title, 'Not provider')
                        ) SEPARATOR ', '
                    )
                FROM
                    results_toc_result rtr2
                    LEFT JOIN clarisa_initiatives ci6 ON ci6.id = rtr2.initiative_id
                    LEFT JOIN toc_result tr2 ON tr2.toc_result_id = rtr2.toc_result_id
                    LEFT JOIN toc_level tl2 ON tl2.toc_level_id = tr2.toc_level_id
                WHERE
                    rtr2.results_id = r.id
                    AND rtr2.initiative_id <> rbi.inititiative_id
                    AND rtr2.is_active > 0
            ),
            'Not provided'
        ) AS "ToC Mapping (Contributting initiatives)",
        -- PARTNERS & CONTRIBUTION
        IF(
            r.result_type_id <> 6,
            IF(r.no_applicable_partner = 1, "No", "Yes"),
            "Yes"
        ) AS "Are partners applicable?",
        IF(
            r.result_type_id <> 6,
            (
                SELECT
                    GROUP_CONCAT(DISTINCT CONCAT('• ', q1.partner) SEPARATOR ' ')
                FROM
                    (
                        SELECT
                            CONCAT(
                                CONCAT(
                                    IF(
                                        COALESCE(ci7.acronym, '') = '',
                                        '',
                                        CONCAT(ci7.acronym, ' - ')
                                    ),
                                    ci7.name
                                ),
                                '; Delivery type(s): ',
                                GROUP_CONCAT(DISTINCT pdt.name separator ', ')
                            ) AS partner
                        FROM
                            results_by_institution rbi
                            LEFT JOIN result_by_institutions_by_deliveries_type rbibdt ON rbibdt.result_by_institution_id = rbi.id
                            AND rbibdt.is_active > 0
                            LEFT JOIN clarisa_institutions ci7 ON ci7.id = rbi.institutions_id
                            LEFT JOIN partner_delivery_type pdt ON pdt.id = rbibdt.partner_delivery_type_id
                        WHERE
                            rbi.result_id = r.id
                            AND rbi.institution_roles_id = 2
                            AND rbi.is_active > 0
                        GROUP by
                            rbi.result_id,
                            ci7.id
                    ) AS q1
            ),
            'Not Applicable'
        ) AS "Partners (with delivery type) for non-KP results",
        IF(
            r.result_type_id = 6,
            (
                SELECT
                    group_concat(DISTINCT CONCAT('• ', q1.partner) separator ' ')
                FROM
                    (
                        SELECT
                            CONCAT(
                                'CGSpace Institution: ',
                                rkmi.intitution_name,
                                '; Mapped institution: ',
                                IF(
                                    rbi.id IS NULL,
                                    'None',
                                    CONCAT(
                                        CONCAT(
                                            IF(
                                                COALESCE(ci8.acronym, '') = '',
                                                '',
                                                CONCAT(ci8.acronym, ' - ')
                                            ),
                                            ci8.name
                                        ),
                                        '; Delivery type(s): ',
                                        GROUP_CONCAT(DISTINCT pdt.name separator ', ')
                                    )
                                )
                            ) AS partner
                        FROM
                            results_kp_mqap_institutions rkmi
                            LEFT JOIN results_knowledge_product rkp ON rkmi.result_knowledge_product_id = rkp.result_knowledge_product_id
                            AND rkp.is_active > 0
                            LEFT JOIN results_by_institution rbi ON rkmi.results_by_institutions_id = rbi.id
                            AND rbi.is_active > 0
                            AND rbi.institution_roles_id = 2
                            LEFT JOIN result_by_institutions_by_deliveries_type rbibdt ON rbibdt.result_by_institution_id = rbi.id
                            AND rbibdt.is_active > 0
                            LEFT JOIN clarisa_institutions ci8 ON ci8.id = rbi.institutions_id
                            LEFT JOIN partner_delivery_type pdt ON pdt.id = rbibdt.partner_delivery_type_id
                        WHERE
                            rkmi.is_active > 0
                            AND rkp.results_id = r.id
                        GROUP by
                            rkp.results_id,
                            rbi.institutions_id,
                            rkmi.intitution_name,
                            rkmi.results_by_institutions_id
                    ) AS q1
            ),
            'Not Applicable'
        ) AS "Partners (with delivery type) for KP results",
        IF(
            r.result_type_id = 6,
            IF(r.no_applicable_partner = 1, "No", "Yes"),
            'Not Applicable'
        ) AS "Are additional partners for KP results applicable?",
        IF(
            r.result_type_id = 6,
            (
                SELECT
                    GROUP_CONCAT(DISTINCT CONCAT('• ', q1.partner) SEPARATOR ' ')
                FROM
                    (
                        SELECT
                            CONCAT(
                                CONCAT(
                                    IF(
                                        COALESCE(ci7.acronym, '') = '',
                                        '',
                                        CONCAT(ci7.acronym, ' - ')
                                    ),
                                    ci7.name
                                ),
                                '; Delivery type(s): ',
                                group_concat(DISTINCT pdt.name separator ', ')
                            ) AS partner
                        FROM
                            results_by_institution rbi
                            LEFT JOIN result_by_institutions_by_deliveries_type rbibdt ON rbibdt.result_by_institution_id = rbi.id
                            AND rbibdt.is_active > 0
                            LEFT JOIN clarisa_institutions ci7 ON ci7.id = rbi.institutions_id
                            LEFT JOIN partner_delivery_type pdt ON pdt.id = rbibdt.partner_delivery_type_id
                        WHERE
                            rbi.result_id = r.id
                            AND rbi.institution_roles_id = 8
                            AND rbi.is_active > 0
                        GROUP by
                            rbi.result_id,
                            ci7.id
                    ) AS q1
            ),
            'Not Applicable'
        ) AS "Additional partners (with delivery type) for KP results",
        -- GEOGRAPHIC LOCATION
        (
            SELECT
                IF(
                    cgs.name is null,
                    'Not Provided',
                    (IF(cgs.id = 3, 'National', cgs.name))
                )
            FROM
                clarisa_geographic_scope cgs
            WHERE
                cgs.id = r.geographic_scope_id
            GROUP BY
                cgs.id,
                cgs.name
        ) AS "Geographic Focus",
        IFNULL(
            (
                SELECT
                    GROUP_CONCAT(DISTINCT cr.name separator ', ')
                FROM
                    result_region rr
                    LEFT JOIN clarisa_regions cr ON cr.um49Code = rr.region_id
                WHERE
                    rr.result_id = r.id
                    AND rr.is_active = 1
            ),
            'Not applicable / Not provided'
        ) AS "Regions",
        IFNULL(
            (
                SELECT
                    CASE
                        WHEN r.result_type_id <> 6 THEN 
                            CASE
                                WHEN r.geographic_scope_id = 5 THEN GROUP_CONCAT(csn.res SEPARATOR ' ')
                                ELSE GROUP_CONCAT(csn.countries SEPARATOR ', ')
                            END
                        ELSE MAX(rkp_inner.cgspace_countries)
                    END AS countries_val
                FROM
                    (
                        SELECT
                            cc3.name AS countries,
                            CONCAT_WS(
                                '',
                                cc3.name,
                                ': ',
                                IFNULL(
                                    GROUP_CONCAT(css.name SEPARATOR ', '),
                                    IF(
                                        (
                                            SELECT COUNT(css2.id)
                                            FROM clarisa_subnational_scopes css2
                                            WHERE css2.country_iso_alpha_2 = cc3.iso_alpha_2
                                        ) > 0,
                                        'Not provided',
                                        'No sub-national levels available'
                                    )
                                )
                            ) AS res
                        FROM result_country rc2
                        LEFT JOIN clarisa_countries cc3 ON cc3.id = rc2.country_id
                        LEFT JOIN result_country_subnational rcs ON rcs.result_country_id = rc2.result_country_id
                            AND rcs.is_active = 1
                        LEFT JOIN clarisa_subnational_scopes css ON css.code = rcs.clarisa_subnational_scope_code
                        WHERE rc2.result_id = r.id
                          AND rc2.is_active = 1
                        GROUP BY cc3.name, cc3.iso_alpha_2
                    ) csn
                LEFT JOIN results_knowledge_product rkp_inner ON rkp_inner.results_id = r.id
                    AND rkp_inner.is_active > 0
                GROUP BY r.id
            ),
            'Not applicable'
        ) AS "Countries",
        -- LINKS TO RESULTS
        IFNULL(
            (
                SELECT
                    GROUP_CONCAT(
                        DISTINCT CONCAT(
                            '(',
                            r2.result_code,
                            ': ',
                            rt2.name,
                            ' - ',
                            r2.title,
                            ')'
                        ) SEPARATOR ', '
                    )
                FROM
                    linked_result lr
                    JOIN result r2 ON r2.id = lr.linked_results_id
                    AND r2.is_active > 0
                    LEFT JOIN result_type rt2 ON rt2.id = r2.result_type_id
                WHERE
                    lr.origin_result_id = r.id
                    AND lr.linked_results_id IS NOT NULL
                    AND lr.is_active > 0
            ),
            'Not provided'
        ) AS "Linked Results",
        IFNULL(
            (
                SELECT
                    GROUP_CONCAT(
                        DISTINCT lr2.legacy_link SEPARATOR ' '
                    )
                FROM
                    linked_result lr2
                WHERE
                    lr2.origin_result_id = r.id
                    AND lr2.linked_results_id IS NULL
                    AND lr2.is_active > 0
                    AND lr2.legacy_link IS NOT NULL
            ),
            'Not provided'
        ) AS "Results from previous portfolio",
        -- EVIDENCE
        (
            SELECT
                GROUP_CONCAT(
                    DISTINCT CONCAT(
                        '• Link: ',
                        COALESCE(e.link, 'Not Provided'),
                        '; Gender related? ',
                        IF(COALESCE(e.gender_related, 0) = 1, 'Yes', 'No'),
                        '; Youth related? ',
                        IF(COALESCE(e.youth_related, 0) = 1, 'Yes', 'No'),
                        '; Nutrition related? ',
                        IF(
                            COALESCE(e.nutrition_related, 0) = 1,
                            'Yes',
                            'No'
                        ),
                        '; Environment and/or biodiversity related? ',
                        IF(
                            COALESCE(e.environmental_biodiversity_related, 0) = 1,
                            'Yes',
                            'No'
                        ),
                        '; Poverty related? ',
                        IF(COALESCE(e.poverty_related, 0) = 1, 'Yes', 'No'),
                        '; Details: ',
                        COALESCE(e.description, 'Not Provided')
                    ) SEPARATOR ''
                )
            FROM
                evidence e
            WHERE
                e.result_id = r.id
                AND e.is_active > 0
        ) AS "Evidences"
    FROM
        result r
        LEFT JOIN results_by_inititiative rbi ON r.id = rbi.result_id
        AND rbi.initiative_role_id = 1
        AND rbi.is_active > 0
        LEFT JOIN gender_tag_level gtl ON gtl.id = r.gender_tag_level_id
        LEFT JOIN gender_tag_level gtl2 ON gtl2.id = r.climate_change_tag_level_id
        LEFT JOIN gender_tag_level gtl3 ON gtl3.id = r.nutrition_tag_level_id
        LEFT JOIN gender_tag_level gtl4 ON gtl4.id = r.environmental_biodiversity_tag_level_id
        LEFT JOIN gender_tag_level gtl5 ON gtl5.id = r.poverty_tag_level_id
    ${whereClause}
    `;

    try {
      const results = await this.query(query, ['?']);
      return results;
    } catch (error) {
      throw this._handlersError.returnErrorRepository({
        className: ResultRepository.name,
        error: error,
        debug: true,
      });
    }
  }

  async getBasicResultDataForReport(resultIdsArray: number[]) {
    return this._getBasicResultDataForReportByParameters({
      resultIds: resultIdsArray,
    });
  }

  async getBasicResultDataForReportByInitiative(
    initiativeId: number,
    phase?: number,
  ) {
    return this._getBasicResultDataForReportByParameters({
      initiativeIds: [initiativeId],
      phases: phase ? [phase] : null,
    });
  }

  private async _getTocDataForReportByParameters(
    parameters: ReportParametersDto,
  ) {
    let whereClause = '';
    if (parameters.resultIds) {
      whereClause = `WHERE r.id ${
        parameters.resultIds.length
          ? `in (${parameters.resultIds.join(',')})`
          : '= 0'
      } and rtr.is_active`;
    }

    if (parameters.initiativeIds) {
      whereClause = `${
        whereClause.length ? 'AND' : 'WHERE'
      } rbi.inititiative_id in (${parameters.initiativeIds.join(
        ',',
      )}) AND r.status_id = 3 ${
        parameters.phases
          ? `and r.version_id in (${parameters.phases.join(',')})`
          : ''
      }`;
    }

    const query = `
    SELECT 
      r.id as "Result ID",
      r.result_code as "Result Code",
      (
        SELECT GROUP_CONCAT(DISTINCT concat('• ', caa.name) separator '\n')
        from result_toc_action_area rtaa
        LEFT JOIN clarisa_action_area_outcome caao ON caao.id = rtaa.action_area_outcome
        left join clarisa_action_area caa on caao.actionAreaId = caa.id
        WHERE rtaa.result_toc_result_id = rtr.result_toc_result_id AND rtaa.is_active = 1
        order by caa.id
      ) as "Action Area(s)",
      (
        SELECT GROUP_CONCAT(DISTINCT concat('• ', cia.name) separator '\n')
        from result_toc_impact_area_target rtia
        LEFT JOIN clarisa_global_targets cgt ON cgt.targetId = rtia.impact_area_indicator_id
        LEFT JOIN clarisa_impact_areas cia ON cia.id = cgt.impactAreaId
        WHERE rtia.result_toc_result_id = rtr.result_toc_result_id AND rtia.is_active = 1
      ) as "Impact Area(s)",
      (
        SELECT GROUP_CONCAT(DISTINCT concat('• ', cgt.target) separator '\n')
        from result_toc_impact_area_target rtia
        LEFT JOIN clarisa_global_targets cgt ON cgt.targetId = rtia.impact_area_indicator_id
        WHERE rtia.result_toc_result_id = rtr.result_toc_result_id AND rtia.is_active = 1
      ) as "Impact Area Target(s)",
      (
        SELECT GROUP_CONCAT(DISTINCT concat('• ', cst.sdg_target_code, ' - ', cst.sdg_target) separator '\n')
        FROM result_toc_sdg_targets rtsdgt
        LEFT JOIN clarisa_sdgs cs ON cs.usnd_code = rtsdgt.clarisa_sdg_usnd_code
        LEFT JOIN clarisa_sdgs_targets cst ON cst.id = rtsdgt.clarisa_sdg_target_id
        WHERE rtsdgt.result_toc_result_id = rtr.result_toc_result_id AND rtsdgt.is_active = 1
        order by cst.sdg_target_code
      ) as "SDG Target(s)",
      (
        SELECT GROUP_CONCAT(DISTINCT concat('• ', cs.short_name) separator '\n')
        FROM result_toc_sdg_targets rtsdgt
        LEFT JOIN clarisa_sdgs cs ON cs.usnd_code = rtsdgt.clarisa_sdg_usnd_code
        WHERE rtsdgt.result_toc_result_id = rtr.result_toc_result_id AND rtsdgt.is_active = 1
        order by cs.usnd_code
      ) as "SDG(s)"
    from result r
    LEFT JOIN prdb.results_toc_result rtr ON rtr.results_id = r.id
    ${
      parameters.initiativeIds
        ? 'left join results_by_inititiative rbi on rbi.result_id = r.id'
        : ''
    }
    ${whereClause}
    ;
    `;

    try {
      const results = await this.query(query);
      return results;
    } catch (error) {
      throw this._handlersError.returnErrorRepository({
        className: ResultRepository.name,
        error: error,
        debug: true,
      });
    }
  }

  async getTocDataForReport(resultIdsArray: number[]) {
    return this._getTocDataForReportByParameters({
      resultIds: resultIdsArray,
    });
  }

  async getTocDataForReportByInitiative(initiativeId: number, phase?: number) {
    return this._getTocDataForReportByParameters({
      initiativeIds: [initiativeId],
      phases: phase ? [phase] : null,
    });
  }

  async getActiveResultCodes() {
    try {
      const resultCodes = await this.find({
        where: { is_active: true },
        select: { id: true, result_code: true },
      });
      return resultCodes;
    } catch (error) {
      throw this._handlersError.returnErrorRepository({
        className: ResultRepository.name,
        error: error,
        debug: true,
      });
    }
  }

  async getResultsByInitiativeId(resultId: number) {
    const innovationQuery = `
    SELECT
        r.id AS result_id,
        r.result_code,
        r.title,
        r.description,
        rbi.inititiative_id AS initiative_id,
        r.geographic_scope_id,
        r.gender_tag_level_id,
        r.climate_change_tag_level_id,
        r.result_level_id,
        r.result_type_id,
        r.reported_year_id,
        r.is_krs,
        r.krs_url
    FROM
        result r
        LEFT JOIN results_by_inititiative rbi ON rbi.result_id = r.id
        LEFT JOIN clarisa_geographic_scope cgs ON cgs.id = r.geographic_scope_id
    WHERE
        r.status_id = 3
        AND r.is_active = 1
        AND rbi.initiative_role_id = 1
        AND (
            r.result_type_id = 2
            OR r.result_type_id = 7
        )
        AND r.id = ?;
    `;

    try {
      const result = await this.query(innovationQuery, [resultId]);
      return result;
    } catch (error) {
      throw this._handlersError.returnErrorRepository({
        className: ResultRepository.name,
        error: error,
        debug: true,
      });
    }
  }

  async getResultAgainstToc(resultIdsArray: number[]) {
    const resultIds = (resultIdsArray ?? []).join(',');
    const query = `
    SELECT
        r.result_code AS 'Result Code',
        r.title AS 'Title',
        (
            SELECT
                ci.official_code
            FROM
                clarisa_initiatives ci
            WHERE
                ci.id = rbi.inititiative_id
        ) AS 'Primary / Contributing initiative official code',
        (
            SELECT
                ci.name
            FROM
                clarisa_initiatives ci
            WHERE
                ci.id = rbi.inititiative_id
        ) AS 'Primary / Contributing initiative name',
        CONCAT(wp.acronym, ' - ', tr.result_title) AS 'ToC element',
        tri.indicator_description AS 'Description',
        DATE(tri.target_date) AS 'Target date',
        tri.unit_messurament AS 'Unit of measure',
        tri.target_value AS 'Target value',
        IFNULL(rtri.indicator_contributing, 'Not provided') AS 'Target contribution from the result',
        IFNULL(rtr.toc_progressive_narrative, 'Not aplicable') AS 'ToC progressive narrative'
    FROM
        result r
        LEFT JOIN results_toc_result rtr ON rtr.results_id = r.id
        LEFT JOIN results_by_inititiative rbi ON rbi.result_id = r.id
        LEFT JOIN results_toc_result_indicators rtri ON rtri.results_toc_results_id = rtr.result_toc_result_id
        LEFT JOIN Integration_information.toc_results tr ON tr.id = rtr.toc_result_id
        LEFT JOIN Integration_information.work_packages wp ON wp.id = tr.work_packages_id
        LEFT JOIN Integration_information.toc_results_indicators tri ON tr.id = tri.toc_results_id AND tri.toc_result_indicator_id = rtri.toc_results_indicator_id ${
          EnvironmentExtractor.isProduction()
            ? ``
            : `COLLATE utf8mb3_general_ci`
        }
    WHERE
        r.id ${resultIds.length ? `in (${resultIds})` : '= 0'}
        AND rbi.is_active = 1
        AND rtr.is_active = 1
        AND rtr.planned_result = 1
        AND rtri.is_active > 0
        AND rbi.inititiative_id = rtr.initiative_id
        AND tr.phase = (
              select
                  v.toc_pahse_id
              from
                  version v
              where
                  r.version_id = v.id
          );
    `;

    try {
      const results = await this.query(query);
      return results;
    } catch (error) {
      throw this._handlersError.returnErrorRepository({
        className: ResultRepository.name,
        error: error,
        debug: true,
      });
    }
  }

  async getIndicatorContributionSummaryByProgram(
    initiativeId: number,
    versionId: number,
  ) {
    // W12-R-2: origin (source='Result'), ownership (initiative_role_id=1), phase
    // (r.version_id, not the year-COALESCE) and universe (status != 4, type NOT IN
    // (10, 11)) are reconciled with the meter's AllResultsByRoleUserAndInitiativeFiltered
    // base query (result.repository.ts:~627-712), which applies no result_level_id
    // predicate — so that filter is dropped here too (W12-DD-2, parity with W12-R-3).
    const query = `
      SELECT
        r.result_type_id,
        rt.name AS result_type_name,
        r.status_id,
        COUNT(DISTINCT r.id) AS total_results
      FROM result r
      INNER JOIN results_by_inititiative rbi
        ON rbi.result_id = r.id
        AND rbi.inititiative_id = ?
        AND rbi.is_active = 1
        AND rbi.initiative_role_id = 1
      -- Kept deliberately though \`v\` is otherwise unreferenced (the r.version_id placeholder
      -- predicate below already does the scoping): it enforces that r.version_id points
      -- at a real \`version\` row, mirroring the meter's own join (result.repository.ts:~692).
      INNER JOIN \`version\` v
        ON v.id = r.version_id
      INNER JOIN result_type rt
        ON rt.id = r.result_type_id
      WHERE
        r.is_active = 1
        AND r.source = 'Result'
        AND r.status_id != 4
        AND r.result_type_id NOT IN (10, 11)
        AND r.version_id = ?
      GROUP BY
        r.result_type_id,
        rt.name,
        r.status_id
      ORDER BY
        rt.name ASC,
        r.status_id ASC;
    `;

    try {
      return await this.query(query, [initiativeId, versionId]);
    } catch (error) {
      throw this._handlersError.returnErrorRepository({
        className: ResultRepository.name,
        error,
        debug: true,
      });
    }
  }

  async getActiveResultTypes() {
    const query = `
      SELECT
        rt.id,
        rt.name
      FROM result_type rt
      WHERE rt.is_active = 1
        AND rt.id IN (1, 2, 4, 5, 6, 7, 8, 10)
      ORDER BY rt.name ASC;
    `;

    try {
      return await this.query(query);
    } catch (error) {
      throw this._handlersError.returnErrorRepository({
        className: ResultRepository.name,
        error,
        debug: true,
      });
    }
  }

  /**
   * P2-3420 / P2-3421 — Innovation Development results a W1/W2 Innovation Use result may be linked
   * to: QA'd (see `QA_LINKABLE_INNOVATION_STATUS_IDS`), from a PAST reporting phase, and from any
   * Science Program / Accelerator (portfolio-wide, no P/A restriction on purpose).
   *
   * 🛑 A NEW method on purpose. `getResultsForInnovUse()` above still feeds the wider Contributors
   * & Partners multi-select and the bilateral section, and it hardcodes `phase_name = 'Reporting
   * 2025'`; widening it in place would silently change those two screens.
   *
   * ⚠️ ONE ROW PER INNOVATION. PRMS replicates a result into every phase keeping the same
   * `result_code` and title, so a plain phase filter returns the same innovation once per phase
   * with a label the user cannot tell apart (verified in prtest: `result_code` 41 has QA'd rows in
   * 2022, 2023 and 2024; 79 of 868 codes are duplicated). The `NOT EXISTS` collapses each
   * `result_code` to its MOST RECENT QA'd past phase, so the link always points at the latest
   * traceable row instead of an arbitrary one.
   *
   * @param currentPhaseYear year of the OPEN reporting phase — everything strictly older than it
   * counts as a past phase. Resolved by the caller from the active version, never hardcoded.
   */
  /**
   * P2-3420 / P2-3421 — Innovation Development results the W1/W2 dropdown may offer.
   *
   * Scope closed by Ángel Jarrín on 31-Aug-2026 (Nicoleta confirmed): **the previous reporting phase,
   * singular**, across all portfolios / Science Programs. His earlier "previous phases" (plural) was
   * retracted the same morning, so this filter is `= previousPhaseYear`, never `< currentPhaseYear`.
   *
   * The de-duplication stays: a phase year holds one version per portfolio, so the same
   * `result_code` can still appear more than once inside a single year. Without it the reporter sees
   * the same innovation twice with an identical label and cannot tell which to pick.
   */
  async getQaEdInnovationDevelopmentResults(previousPhaseYear: number) {
    const statusPlaceholders = QA_LINKABLE_INNOVATION_STATUS_IDS.map(
      () => '?',
    ).join(', ');

    const query = `
    SELECT
      r.id,
      r.result_code,
      r.title,
      r.status_id,
      v.phase_year,
      cp.acronym
    FROM result r
    INNER JOIN version v ON v.id = r.version_id
      AND v.is_active = TRUE
    LEFT JOIN clarisa_portfolios cp ON cp.id = v.portfolio_id
    WHERE r.is_active = TRUE
      AND r.result_type_id = ${ResultTypeEnum.INNOVATION_DEVELOPMENT}
      AND v.phase_year = ?
      AND r.status_id IN (${statusPlaceholders})
      AND NOT EXISTS (
        SELECT 1
        FROM result newer
        INNER JOIN version newer_v ON newer_v.id = newer.version_id
          AND newer_v.is_active = TRUE
        WHERE newer.result_code = r.result_code
          AND newer.is_active = TRUE
          AND newer.result_type_id = ${ResultTypeEnum.INNOVATION_DEVELOPMENT}
          AND newer_v.phase_year = ?
          AND newer.status_id IN (${statusPlaceholders})
          AND newer.id > r.id
      )
    ORDER BY r.result_code DESC;
    `;

    try {
      return await this.query(query, [
        previousPhaseYear,
        ...QA_LINKABLE_INNOVATION_STATUS_IDS,
        previousPhaseYear,
        ...QA_LINKABLE_INNOVATION_STATUS_IDS,
      ]);
    } catch (error) {
      throw this._handlersError.returnErrorRepository({
        className: ResultRepository.name,
        error,
        debug: true,
      });
    }
  }

  /**
   * P2-3292 Step 3A/3B — the innovations a discontinued innovation may declare as its continuation,
   * when the reporter says it MERGED into another one or was SPLIT into several.
   *
   * 🛑 A NEW method, and it has to be. `getQaEdInnovationDevelopmentResults` above looks like the
   * same query and is the opposite in two ways that matter here:
   *   - it is pinned to ONE phase (`= previousPhaseYear`), closed by Ángel on 31-Aug for P2-3421;
   *   - it deliberately offers DISCONTINUED innovations (`QA_LINKABLE_INNOVATION_STATUS_IDS`
   *     includes status 4), because a retired innovation stays linkable there.
   * Step 3 asks for the exact reverse: every phase, and **never a discontinued one** — you cannot
   * declare that your innovation continued inside one that is itself closed. Widening that method
   * in place would silently change the Innovation Use link dropdown.
   *
   * ## What the story fixes, verbatim (P2-3292, Steps 3A and 3B)
   *   - "one or more innovations from the full PRMS portfolio"  → no phase filter, multi-select
   *   - "Status = QA'd (completed QA process)"                  → superseded, see note below
   *   - "Not discontinued"                                      → still enforced via `is_discontinued`
   *   - "Innovation ID + Innovation title"                      → `result_code` and `title`
   *
   * ⚠️ Eligibility: any active, non-discontinued (`is_discontinued` flag) Innovation Development
   * result, any `status_id` — the P2-3292 Step 3 QA'd/Approved gate was superseded 2026-09-16, see
   * `docs/specs/results/expand-split-innovation-picker` RES-DD-1.
   *
   * ⚠️ ONE ROW PER INNOVATION. A result is replicated into every phase keeping its `result_code`
   * and title, so without the `NOT EXISTS` the reporter sees the same innovation once per phase
   * with an identical label and cannot tell which to pick (measured on the sibling method: 79 of
   * 868 codes duplicated). This collapses each code to its most recent eligible row.
   *
   * @param search    optional type-ahead over id and title. The story asks for a *searchable*
   *                  dropdown and the list is portfolio-wide, so filtering server-side keeps the
   *                  payload sane instead of shipping every innovation to the browser.
   * @param excludeResultCode the innovation being discontinued: it must never offer itself as its
   *                  own continuation. Passed as CODE, not id, so every phase of it is excluded.
   * @param ownerInitiativeId when given, narrows the list to innovations whose PRIMARY submitter
   *                  (role 1) is that Science Program / Accelerator. Left undefined the list is
   *                  portfolio-wide, which is what Step 3 asks for; the parameter exists because
   *                  narrowing it to the reporter's own programme is one call-site decision away.
   */
  async getMergeSplitTargetInnovations(options: {
    search?: string;
    excludeResultCode?: number;
    ownerInitiativeId?: number;
    limit?: number;
  }) {
    const params: any[] = [];
    const conditions: string[] = [];

    if (options?.excludeResultCode) {
      conditions.push('AND r.result_code <> ?');
      params.push(options.excludeResultCode);
    }

    if (options?.ownerInitiativeId) {
      // Role 1 is the owner/primary submitter; a contributor must not make the innovation count
      // as belonging to that programme.
      conditions.push(`AND EXISTS (
        SELECT 1 FROM results_by_inititiative rbi
        WHERE rbi.result_id = r.id
          AND rbi.is_active > 0
          AND rbi.initiative_role_id = 1
          AND rbi.inititiative_id = ?
      )`);
      params.push(options.ownerInitiativeId);
    }

    const trimmedSearch = options?.search?.trim();
    if (trimmedSearch) {
      conditions.push(
        'AND (r.title LIKE ? OR CAST(r.result_code AS CHAR) LIKE ?)',
      );
      params.push(`%${trimmedSearch}%`, `%${trimmedSearch}%`);
    }

    const limit = Number.isInteger(options?.limit) ? options.limit : 50;
    params.push(limit);

    const query = `
    SELECT
      r.id,
      r.result_code,
      r.title,
      r.status_id,
      rs.status_name,
      v.phase_year,
      v.phase_name
    FROM result r
    INNER JOIN version v ON v.id = r.version_id
      AND v.is_active = TRUE
    INNER JOIN result_status rs ON rs.result_status_id = r.status_id
    WHERE r.is_active = TRUE
      AND r.result_type_id = ${ResultTypeEnum.INNOVATION_DEVELOPMENT}
      AND (r.is_discontinued IS NULL OR r.is_discontinued = FALSE)
      ${conditions.join('\n      ')}
      AND NOT EXISTS (
        SELECT 1
        FROM result newer
        INNER JOIN version newer_v ON newer_v.id = newer.version_id
          AND newer_v.is_active = TRUE
        WHERE newer.result_code = r.result_code
          AND newer.is_active = TRUE
          AND newer.result_type_id = ${ResultTypeEnum.INNOVATION_DEVELOPMENT}
          AND (newer.is_discontinued IS NULL OR newer.is_discontinued = FALSE)
          AND newer.id > r.id
      )
    ORDER BY r.result_code DESC
    LIMIT ?;
    `;

    try {
      return await this.query(query, params);
    } catch (error) {
      throw this._handlersError.returnErrorRepository({
        className: ResultRepository.name,
        error,
        debug: true,
      });
    }
  }

  async getResultsForInnovUse() {
    const query = `
    SELECT 
      r.id,
      cp.acronym,
      v.phase_year,
      r.result_code,
      rt.name,
      r.title,
      r.description,
      r.source,
      r.status_id
    FROM result r
    INNER JOIN result_type rt ON r.result_type_id = rt.id
      AND rt.is_active = true
    INNER JOIN version v ON r.version_id = v.id
      AND v.is_active = true
    INNER JOIN clarisa_portfolios cp ON v.portfolio_id = cp.id
    WHERE         
      r.status_id IN (2, 6)
      AND r.is_active = true
    UNION ALL
    SELECT 
      r.id,
      cp.acronym,
      v.phase_year,
      r.result_code,
      rt.name,
      r.title,
      r.description,
      r.source,
      r.status_id
    FROM result r
    INNER JOIN result_type rt ON r.result_type_id = rt.id
      AND rt.is_active = true
    INNER JOIN version v ON r.version_id = v.id
      AND v.is_active = true
    INNER JOIN clarisa_portfolios cp ON v.portfolio_id = cp.id
    WHERE         
      cp.id = 2
        AND r.result_type_id IN (2, 7)
        AND r.status_id IN (2, 6)
        AND r.is_active = true;
    `;

    try {
      return await this.query(query);
    } catch (error) {
      throw this._handlersError.returnErrorRepository({
        className: ResultRepository.name,
        error,
        debug: true,
      });
    }
  }

  /**
   * True when the reporter asked for Intellectual Property support, which is what
   * triggers the IP focal-point notification on submission (P2-3272 Part 3).
   *
   * The question that carries that request changes with the reporting phase, so the
   * trigger has to change with it:
   *
   * - Up to the 2025 phase it is option 110 ("Yes, please contact me") of question
   *   103 ("Would you like to receive support from an Intellectual Property
   *   expert?"), matched by id as before.
   * - From the 2026 phase those four questions are replaced by the single
   *   consolidated one, whose "Yes" and "Not sure" options carry the request
   *   (P2-3513). They are matched by TEXT, under their parent, because their ids
   *   come from an AUTO_INCREMENT and differ across environments — and because
   *   "Yes" on its own is the text of half a dozen unrelated options.
   *
   * Branching on the phase and not just OR-ing the two matters: a 2026 result that
   * inherited an answer on 110 from its previous phase would otherwise send the
   * email without anyone having answered the question the 2026 form actually shows.
   */
  async getResultInnovationDevelopmentByResultId(
    resultId: number,
  ): Promise<boolean> {
    try {
      return await this.createQueryBuilder('r')
        .innerJoin('version', 'v', 'v.id = r.version_id')
        .innerJoin(
          'result_answers',
          'ra',
          'ra.result_id = r.id AND ra.is_active = true',
        )
        .innerJoin(
          'result_questions',
          'rq',
          'rq.result_question_id = ra.result_question_id',
        )
        .leftJoin(
          'result_questions',
          'rqp',
          'rqp.result_question_id = rq.parent_question_id',
        )
        .where('r.is_active = true')
        .andWhere('ra.answer_boolean = true')
        .andWhere('r.id = :resultId', { resultId })
        .andWhere(
          new Brackets((qb) =>
            qb
              .where(
                '(v.phase_year IS NULL OR v.phase_year < :reductionYear) AND rq.result_question_id = :legacyOptionId',
                {
                  reductionYear: INNOVATION_DEV_FORM_REDUCTION_YEAR,
                  legacyOptionId: LEGACY_IP_EXPERT_SUPPORT_OPTION_ID,
                },
              )
              .orWhere(
                'v.phase_year >= :reductionYear AND TRIM(rqp.question_text) = :consolidatedQuestion AND TRIM(rq.question_text) IN (:...triggerOptions)',
                {
                  reductionYear: INNOVATION_DEV_FORM_REDUCTION_YEAR,
                  consolidatedQuestion: CONSOLIDATED_IPR_QUESTION_TEXT,
                  triggerOptions: CONSOLIDATED_IPR_TRIGGER_OPTION_TEXTS,
                },
              ),
          ),
        )
        .getExists();
    } catch (error) {
      throw this._handlersError.returnErrorRepository({
        className: ResultRepository.name,
        error,
        debug: true,
      });
    }
  }

  async getScienceProgramByResultId(resultId: number): Promise<any> {
    const query = `
      SELECT
        ci.official_code,
        ci.name
      FROM result r
      INNER JOIN results_by_inititiative rbi ON r.id = rbi.result_id
      INNER JOIN clarisa_initiatives ci ON rbi.inititiative_id = ci.id
        AND ci.active = 1
      WHERE r.id = ?
        AND r.is_active = 1;
    `;

    try {
      const result = await this.query(query, [resultId]);
      return result;
    } catch (error) {
      throw this._handlersError.returnErrorRepository({
        className: ResultRepository.name,
        error,
        debug: true,
      });
    }
  }

  async getResultsByProgramAndCenters(
    programId: string,
    centerIds?: string[],
    versionId?: string | number,
    statusIds?: string,
  ): Promise<any[]> {
    const hasCenterFilter = centerIds && centerIds.length > 0;
    const hasVersionFilter =
      versionId !== undefined &&
      versionId !== null &&
      String(versionId).trim().length > 0;
    const joinType = hasCenterFilter ? 'INNER' : 'LEFT';

    const baseQuery = `
      WITH lead_centers AS (
        SELECT 
          rc.result_id,
          rc.center_id,
          ci2.acronym AS center_name,
          CASE 
            WHEN rc.is_leading_result = 1 OR rc.is_primary = 1 THEN 1
            ELSE 0
          END AS is_lead
        FROM results_center rc
        LEFT JOIN clarisa_center cc
          ON rc.center_id = cc.code
        LEFT JOIN clarisa_institutions ci2
          ON cc.institutionId = ci2.id
        WHERE rc.is_active = 1
          AND (rc.is_leading_result = 1 OR rc.is_primary = 1)
      )
      SELECT
        r.id,
        MAX(cp.id) AS project_id,
        MAX(cp.short_name) AS project_name,
        r.result_code,
        r.title AS result_title,
        rt.name AS result_category,
        COALESCE(
          MAX(NULLIF(TRIM(t_selected.type_name), '')),
          'Not Applicable'
        ) AS indicator_category,
        rs.result_status_id,
        rs.status_name,
        MAX(twp.acronym) AS acronym,
        MAX(tr.result_title) AS toc_title,
        COALESCE(
          MAX(t_selected.indicator_description),
          'Not Applicable'
        ) AS indicator,
        r.external_submitted_date AS submission_date,
        ir.id AS initiative_role_id,
        ir.name AS initiative_role_name,
        CASE
          WHEN MAX(lc.center_name) IS NOT NULL THEN MAX(lc.center_name)
          ELSE 'Not specified'
        END AS lead_center,
        r.creation_method,
        r.external_platform_code,
        MAX(COALESCE(
          NULLIF(TRIM(CONCAT(us.first_name, ' ', us.last_name)), ''),
          NULLIF(TRIM(CONCAT(uc.first_name, ' ', uc.last_name)), '')
        )) AS reporter_name
      FROM result r
      JOIN result_type rt
        ON r.result_type_id = rt.id
        AND rt.is_active = 1
      JOIN results_by_inititiative rbi
        ON r.id = rbi.result_id
        AND rbi.is_active = 1
      JOIN initiative_roles ir
      	ON rbi.initiative_role_id = ir.id
      JOIN clarisa_initiatives ci
        ON rbi.inititiative_id = ci.id
        AND ci.active = 1
      LEFT JOIN results_by_projects rbp
        ON r.id = rbp.result_id
        AND rbp.is_active = 1
      LEFT JOIN clarisa_projects cp
        ON rbp.project_id = cp.id
      JOIN result_status rs 
        ON r.status_id = rs.result_status_id
      LEFT JOIN results_toc_result rtr
        ON r.id = rtr.results_id
        AND rtr.is_active = 1
      LEFT JOIN Integration_information.toc_results tr 
        ON rtr.toc_result_id = tr.id
        AND tr.is_active = 1
      LEFT JOIN Integration_information.toc_work_packages twp
        ON tr.wp_id = twp.toc_id
      LEFT JOIN results_toc_result_indicators rtri
        ON rtri.results_toc_results_id = rtr.result_toc_result_id
        AND rtri.is_active = 1
        AND (rtri.is_not_aplicable = 0 OR rtri.is_not_aplicable IS NULL)
      LEFT JOIN Integration_information.toc_results_indicators t_selected
        ON (
            (CONVERT(t_selected.related_node_id USING utf8mb4) COLLATE utf8mb4_unicode_ci
             = CONVERT(rtri.toc_results_indicator_id USING utf8mb4) COLLATE utf8mb4_unicode_ci
             OR CONVERT(CAST(t_selected.id AS CHAR) USING utf8mb4) COLLATE utf8mb4_unicode_ci
             = CONVERT(rtri.toc_results_indicator_id USING utf8mb4) COLLATE utf8mb4_unicode_ci)
          AND t_selected.toc_results_id = tr.id
          AND t_selected.is_active = 1
        )
      ${joinType} JOIN lead_centers lc
        ON r.id = lc.result_id
      LEFT JOIN users us
        ON r.external_submitter = us.id
      LEFT JOIN users uc
        ON r.created_by = uc.id
      WHERE
        r.source = 'API'
        AND ci.official_code = ?
        AND r.is_active = 1
    `;

    const params: any[] = [programId];

    let finalQuery = baseQuery;

    if (hasCenterFilter) {
      const placeholders = centerIds.map(() => '?').join(',');
      finalQuery += ` AND lc.center_id IN (${placeholders})`;
      params.push(...centerIds);
    }

    if (hasVersionFilter) {
      finalQuery += ` AND r.version_id = ?`;
      params.push(versionId);
    }

    if (
      statusIds &&
      statusIds.trim().length > 0 &&
      statusIds !== 'all' &&
      statusIds !== '*'
    ) {
      const parsedStatusIds = statusIds
        .split(',')
        .map((s) => Number(s.trim()))
        .filter((n) => !Number.isNaN(n) && n > 0);
      if (parsedStatusIds.length > 0) {
        finalQuery += ` AND r.status_id IN (${parsedStatusIds.map(() => '?').join(',')})`;
        params.push(...parsedStatusIds);
      }
    } else if (statusIds !== 'all' && statusIds !== '*') {
      finalQuery += ` AND r.status_id != 4`;
    }

    finalQuery += `
      GROUP BY
        r.id,
        r.result_code,
        r.title,
        rt.name,
        rs.status_name,
        r.external_submitted_date,
        ir.id,
        ir.name,
        r.creation_method,
        r.external_platform_code
    `;

    try {
      const results = await this.query(finalQuery, params);
      return results;
    } catch (error) {
      throw this._handlersError.returnErrorRepository({
        className: ResultRepository.name,
        error,
        debug: true,
      });
    }
  }

  async getCommonFieldsBilateralResultById(resultId: number): Promise<any> {
    const query = `
      SELECT 
        cp.id AS project_id,
        cp.short_name AS project_name,
        ci.id AS center_id,
        ci.acronym AS center_name,
        ci_lead.id AS lead_center_id,
        ci_lead.acronym AS lead_center_name,
        r.id,
        r.result_code,
        r.source,
        r.external_submitter,
        CONCAT(u.first_name, ' ', u.last_name) AS submitter_name,
        r.result_level_id,
        r.result_type_id,
        r.title AS result_title,
        r.description AS result_description,
        r.creation_method,
        CASE WHEN r.creation_method = 'AI' THEN 1 ELSE 0 END AS is_ai_generated,
        rt.name AS result_category,
        r.status_id,
        r.lead_contact_person,
        r.lead_contact_person_id,
        r.gender_tag_level_id,
        r.climate_change_tag_level_id,
        r.nutrition_tag_level_id,
        r.environmental_biodiversity_tag_level_id,
        r.poverty_tag_level_id,
        -- BIL-RAU-T-5: raw tinyint, additive. The Annual updating block (types 7/2 only) needs to
        -- know whether this result was replicated into the phase and its stored answer, straight
        -- from the DB — no boolean coercion here, the client normalizes it (design §4.1).
        r.is_replicated,
        r.is_discontinued,
        -- P2-3443: the External partners block of the bilateral Contributors section is stored as
        -- results_by_institution rows (returned by the detail GET as contributingInstitutions)
        -- plus these two flags on result. Without them the client cannot tell "no partners
        -- declared" apart from "not answered yet", and the checkbox comes back unticked on reload.
        r.no_applicable_partner,
        r.is_lead_by_partner,
        -- P2-3368 AC10-AC14: the linked/bundled answer of the same Contributors section. The
        -- column is the generic one the pooled form writes; the selected results travel apart,
        -- as linkedResults, because they live in the shared linked_result table.
        r.has_innovation_link,
        v.phase_year AS reporting_year,
        -- BIL-RTE-DD-6: "P25 onward" is the portfolio's own start year, never a portfolio id,
        -- a phase id, or the phase year — those differ between environments. A version without
        -- a portfolio (LEFT JOIN) surfaces null, which the client/server both treat as false.
        cpf.start_date AS portfolio_start_year
      FROM result r
      JOIN result_type rt
        ON r.result_type_id = rt.id
        AND rt.is_active = 1
      LEFT JOIN version v
        ON v.id = r.version_id
      LEFT JOIN clarisa_portfolios cpf
        ON cpf.id = v.portfolio_id
      LEFT JOIN results_by_projects rbp
        ON r.id = rbp.result_id
        AND rbp.is_active = 1
      LEFT JOIN clarisa_projects cp
        ON rbp.project_id = cp.id
      LEFT JOIN results_center rc
        ON r.id = rc.result_id
        AND rc.is_active = 1
      LEFT JOIN clarisa_center cc
        ON rc.center_id = cc.code
      LEFT JOIN clarisa_institutions ci
        ON cc.institutionId = ci.id
      LEFT JOIN results_center rc_lead
        ON r.id = rc_lead.result_id
        AND rc_lead.is_active = 1
        AND rc_lead.is_leading_result = true
      LEFT JOIN clarisa_center cc_lead
        ON rc_lead.center_id = cc_lead.code
      LEFT JOIN clarisa_institutions ci_lead
        ON cc_lead.institutionId = ci_lead.id
      LEFT JOIN users u
        ON r.external_submitter = u.id
      WHERE
        r.id = ?
        AND r.is_active = 1;
    `;

    try {
      const results = await this.query(query, [resultId]);
      return results.length > 0 ? results[0] : null;
    } catch (error) {
      throw this._handlersError.returnErrorRepository({
        className: ResultRepository.name,
        error,
        debug: true,
      });
    }
  }

  /**
   * P2-3368 AC10-AC14 — ids of the results a bilateral result is linked or bundled with, for the
   * detail GET that rehydrates the Contributors & Partners section.
   *
   * 🛑 `linked_results_id IS NOT NULL` is not cosmetic: `linked_result` also stores legacy rows
   * that carry a free-text `legacy_link` and no id (see `replaceLinkedResultsByOrigin`'s contract
   * in `summary/repositories/results-innovations-use.repository.ts:262`). Handing those nulls to
   * the picker would paint an empty chip the user cannot remove.
   *
   * Read-only twin of `ResultsInnovationsUseRepository.getLinkedResultsByOrigin`, kept here so the
   * bilateral detail does not have to inject that repository into `ResultsService` — a service
   * provided by several modules, where a new dependency is a bootstrap risk.
   */
  async getActiveLinkedResultIdsByOrigin(resultId: number): Promise<number[]> {
    if (!resultId) return [];

    const query = `
      SELECT linked_results_id
      FROM linked_result
      WHERE origin_result_id = ?
        AND is_active = TRUE
        AND linked_results_id IS NOT NULL;
    `;

    try {
      const rows = await this.query(query, [resultId]);
      return (rows ?? [])
        .map((row: any) => Number(row.linked_results_id))
        .filter((id: number) => Number.isFinite(id));
    } catch (error) {
      throw this._handlersError.returnErrorRepository({
        className: ResultRepository.name,
        error,
        debug: true,
      });
    }
  }

  /**
   * BIL-RTE-DD-6: the portfolio's start year for a version, via `version.portfolio_id ->
   * clarisa_portfolios.start_date`. Null when the version has no portfolio (T-0 check 2 found a
   * row like this in prtest) — callers treat null as "not P25-onward", same as today.
   */
  async getPortfolioStartYearByVersionId(
    versionId: number,
  ): Promise<number | null> {
    if (!versionId) return null;

    const query = `
      SELECT cpf.start_date AS portfolio_start_year
      FROM version v
      LEFT JOIN clarisa_portfolios cpf ON cpf.id = v.portfolio_id
      WHERE v.id = ?
    `;

    try {
      const rows = await this.query(query, [versionId]);
      const value = rows?.[0]?.portfolio_start_year;
      return value === null || value === undefined ? null : Number(value);
    } catch (error) {
      throw this._handlersError.returnErrorRepository({
        className: ResultRepository.name,
        error,
        debug: true,
      });
    }
  }

  /**
   * LEFT JOINs the two catalogues on purpose. Both FKs are nullable
   * (`ResultsCapacityDevelopments.capdev_delivery_method_id` and `.capdev_term_id`), so the INNER
   * JOINs this used to have dropped the whole row whenever the reporter had answered one of the two
   * and not the other. The review drawer then received an empty array and rendered EVERY Capacity
   * Sharing field blank — including the answers that were stored — so the reviewer read them as
   * unanswered. `getInnovationDevBilateralResultById` below already LEFT JOINs its catalogues; this
   * one is now the same shape.
   */
  async getCapacitySharingBilateralResultById(
    resultId: number,
  ): Promise<any[]> {
    const query = `
      SELECT
      	rcd.result_capacity_development_id ,
        rcd.female_using,
        rcd.male_using,
        rcd.non_binary_using,
        rcd.has_unkown_using,
        rcd.capdev_term_id,
        rcd.capdev_delivery_method_id,
        cdm.name AS delivery_method_name,
        ct.name AS term_name,
        ct.term AS term_term
      FROM result r
      JOIN results_capacity_developments rcd 
        ON r.id = rcd.result_id
      LEFT JOIN capdevs_delivery_methods cdm
        ON rcd.capdev_delivery_method_id = cdm.capdev_delivery_method_id
      LEFT JOIN capdevs_term ct
        ON rcd.capdev_term_id = ct.capdev_term_id
      WHERE
        r.id = ?
        AND r.is_active = 1;
    `;

    try {
      const results = await this.query(query, [resultId]);
      return results;
    } catch (error) {
      throw this._handlersError.returnErrorRepository({
        className: ResultRepository.name,
        error,
        debug: true,
      });
    }
  }

  async getKnowledgeProductBilateralResultById(
    resultId: number,
  ): Promise<any[]> {
    const query = `
      SELECT 
        rkp.result_knowledge_product_id,
      	rkm.result_kp_metadata_id,
        rkm.source,
        rkm.\`year\`,
        rkp.knowledge_product_type,
        rkm.is_peer_reviewed,
        rkm.is_isi,
        rkm.accesibility,
        rkp.licence,
        rkk.result_kp_keyword_id,
        rkk.is_agrovoc,
        rkk.keyword
      FROM result r
      JOIN results_knowledge_product rkp 
        ON r.id = rkp.results_id
      LEFT JOIN results_kp_metadata rkm 
        ON rkp.result_knowledge_product_id = rkm.result_knowledge_product_id
        AND rkm.is_active = 1
      LEFT JOIN results_kp_keywords rkk 
        ON rkp.result_knowledge_product_id = rkk.result_knowledge_product_id
        AND rkk.is_active = 1
      WHERE
        r.id = ?
        AND r.is_active = 1
        AND rkp.is_active = 1;
    `;

    try {
      const results = await this.query(query, [resultId]);

      const knowledgeProductsMap = new Map<number, any>();
      const keywordsMap = new Map<number, Set<number>>();

      for (const row of results) {
        const kpId = row.result_knowledge_product_id;

        if (!knowledgeProductsMap.has(kpId)) {
          knowledgeProductsMap.set(kpId, {
            result_knowledge_product_id: kpId,
            knowledge_product_type: row.knowledge_product_type,
            licence: row.licence,
            metadata: [],
            keywords: [],
          });
          keywordsMap.set(kpId, new Set());
        }

        const kp = knowledgeProductsMap.get(kpId);
        const keywordsSet = keywordsMap.get(kpId);

        if (row.result_kp_metadata_id) {
          const metadataExists = kp.metadata.some(
            (m: any) => m.result_kp_metadata_id === row.result_kp_metadata_id,
          );

          if (!metadataExists) {
            kp.metadata.push({
              result_kp_metadata_id: row.result_kp_metadata_id,
              source: row.source,
              year: row.year,
              is_peer_reviewed: row.is_peer_reviewed,
              is_isi: row.is_isi,
              accesibility: row.accesibility,
            });
          }
        }

        if (
          row.result_kp_keyword_id &&
          !keywordsSet.has(row.result_kp_keyword_id)
        ) {
          keywordsSet.add(row.result_kp_keyword_id);
          kp.keywords.push({
            result_kp_keyword_id: row.result_kp_keyword_id,
            is_agrovoc: row.is_agrovoc,
            keyword: row.keyword,
          });
        }
      }

      return Array.from(knowledgeProductsMap.values());
    } catch (error) {
      throw this._handlersError.returnErrorRepository({
        className: ResultRepository.name,
        error,
        debug: true,
      });
    }
  }

  async getInnovationDevBilateralResultById(resultId: number): Promise<any[]> {
    const query = `
      SELECT
        rid.result_innovation_dev_id, 
        rid.innovation_nature_id,
        cit.code AS innovation_type_id,
        cit.name AS innovation_type_name,
        rid.innovation_developers,
        rid.innovation_readiness_level_id,
        cirl.id AS readinness_level_id,
        cirl.level,
        cirl.name,
        cp.short_name AS project_name,
        cp.id AS project_id,
        nppb.non_pooled_projetct_budget_id,
        nppb.kind_cash,
        nppb.is_determined
      FROM result r
      JOIN results_innovations_dev rid
        ON r.id = rid.results_id
      LEFT JOIN clarisa_innovation_type cit
        ON rid.innovation_nature_id = cit.code
      LEFT JOIN clarisa_innovation_readiness_level cirl 
        ON rid.innovation_readiness_level_id = cirl.id
      LEFT JOIN results_by_projects rbp
        ON r.id = rbp.result_id
        AND rbp.is_active = 1
      LEFT JOIN non_pooled_projetct_budget nppb
        ON rbp.id = nppb.result_project_id
        AND nppb.is_active = 1
      LEFT JOIN clarisa_projects cp
        ON rbp.project_id = cp.id
      WHERE 
        r.id = ?
        AND r.is_active = 1;
    `;

    try {
      const results = await this.query(query, [resultId]);
      return results;
    } catch (error) {
      throw this._handlersError.returnErrorRepository({
        className: ResultRepository.name,
        error,
        debug: true,
      });
    }
  }

  /**
   * LEFT JOINs the two catalogues on purpose, same reason as
   * `getCapacitySharingBilateralResultById` above. Both FKs are nullable
   * (`ResultsPolicyChanges.policy_stage_id` and `.policy_type_id`), so the INNER JOINs this used to
   * have dropped every row whenever one of the two was unanswered — taking the implementing
   * organizations with them, since those hang off the same result set through a LEFT JOIN. The review
   * drawer received an empty array and rendered the whole Policy Change block blank, answers
   * included.
   *
   * The green check is a separate path and is unaffected: `validation_policy_change_P25`
   * (`1762528725798-createValidtionP25.ts:1414-1428`) reads `policy_type_id` and `policy_stage_id`
   * straight off `results_policy_changes` and never joins the catalogues.
   */
  async getPolicyChangeBilateralResultById(resultId: number): Promise<any[]> {
    const query = `
      SELECT 
        rpc.result_policy_change_id,
        rpc.policy_type_id,
        rpc.policy_stage_id,
        ci.id AS institution_id,
        rbi.institution_roles_id,
        ci.acronym,
        ci.name AS institution_name,
        cps.name AS policy_stage_name,
        cpt.name AS policy_type_name
      FROM result r
      JOIN results_policy_changes rpc
        ON r.id = rpc.result_id
      LEFT JOIN results_by_institution rbi
        ON r.id = rbi.result_id
        AND rbi.is_active = 1
        AND rbi.institution_roles_id = 4
      LEFT JOIN clarisa_institutions ci
        ON rbi.institutions_id = ci.id
      LEFT JOIN clarisa_policy_stage cps
        ON rpc.policy_stage_id = cps.id
      LEFT JOIN clarisa_policy_type cpt
        ON rpc.policy_type_id = cpt.id
      WHERE
        r.id = ?
        AND r.is_active = 1;
    `;

    try {
      const results = await this.query(query, [resultId]);

      if (!results || results.length === 0) {
        return [];
      }

      const policyChangeMap = new Map<number, any>();

      for (const row of results) {
        const policyChangeId = row.result_policy_change_id;

        if (!policyChangeMap.has(policyChangeId)) {
          const implementingOrg = [];
          if (Number(row.institution_roles_id) === 4 && row.institution_id) {
            implementingOrg.push({
              institution_id: row.institution_id,
              acronym: row.acronym ?? null,
              institution_name: row.institution_name,
            });
          }

          policyChangeMap.set(policyChangeId, {
            result_policy_change_id: policyChangeId,
            policy_type_id: row.policy_type_id,
            policy_stage_id: row.policy_stage_id,
            policy_stage_name: row.policy_stage_name,
            policy_type_name: row.policy_type_name,
            implementing_organization: implementingOrg,
          });
        }

        const policyChange = policyChangeMap.get(policyChangeId);

        if (Number(row.institution_roles_id) === 4 && row.institution_id) {
          const institutionExists = policyChange.implementing_organization.some(
            (inst: any) => inst.institution_id === row.institution_id,
          );

          if (!institutionExists) {
            policyChange.implementing_organization.push({
              institution_id: row.institution_id,
              acronym: row.acronym ?? null,
              institution_name: row.institution_name,
            });
          }
        }
      }

      return Array.from(policyChangeMap.values());
    } catch (error) {
      throw this._handlersError.returnErrorRepository({
        className: ResultRepository.name,
        error,
        debug: true,
      });
    }
  }

  async getInnovationUseBilateralResultById(resultId: number): Promise<any[]> {
    const query = `
      SELECT
        riu.result_innovation_use_id,
        riu.innov_use_to_be_determined,
        ra.result_actors_id,
        ra.has_men,
        ra.has_men_youth,
        ra.has_women,
        ra.has_women_youth,
        ra.how_many,
        ra.women,
        ra.women_youth,
        ra.men,
        ra.men_youth,
        ra.actor_type_id,
        rbi.institutions_id,
        rium.result_innovations_use_measure_id,
        rium.unit_of_measure_id,
        rium.unit_of_measure,
        rium.quantity
      FROM result r
      JOIN results_innovations_use riu
        ON r.id = riu.results_id
      LEFT JOIN result_actors ra
        ON r.id = ra.result_id
        AND ra.is_active = 1
      LEFT JOIN results_by_institution rbi
        ON r.id = rbi.result_id
        AND rbi.is_active = 1
      LEFT JOIN results_innovations_use_measures rium
        ON riu.result_innovation_use_id = rium.result_innovation_use_id
        AND rium.is_active = 1
      WHERE
        r.id = ?
        AND r.is_active = 1;
    `;
    // @akili-spec changes/innovation-use-2026-total-and-new-users (IU26-T-8 prerequisite): the
    // child rows are filtered in the ON clause, not in WHERE, so a result with no active rows still
    // returns its innovation-use row instead of vanishing. Without it this fallback returned
    // soft-deleted rows, including the 2025 copies the IU26 cleanup deactivates.

    try {
      const results = await this.query(query, [resultId]);
      return results;
    } catch (error) {
      throw this._handlersError.returnErrorRepository({
        className: ResultRepository.name,
        error,
        debug: true,
      });
    }
  }

  async getEvidenceBilateralResult(resultId: number): Promise<any[]> {
    // @akili-spec bilateral/evidence-privacy-tag (EVP-T-6, EVP-DD-6): one row per evidence (GROUP BY e.id).
    // MIN, not MAX, on purpose: MIN ignores NULLs and returns 0 if ANY active SP row is private,
    // so conflicting active rows fail closed (private). No SP row yields NULL, which the resolver
    // also reads as private.
    const query = `
      SELECT
        e.id,
        e.link,
        e.is_sharepoint,
        e.description,
        e.is_public,
        MIN(esp.is_public_file) AS is_public_file
      FROM result r
      JOIN evidence e
        ON r.id = e.result_id
        AND e.is_active = 1
      LEFT JOIN evidence_sharepoint esp
        ON esp.evidence_id = e.id AND esp.is_active = 1
      WHERE
        r.id = ?
        AND r.is_active = 1
      GROUP BY e.id;
    `;

    try {
      const results = await this.query(query, [resultId]);
      return results;
    } catch (error) {
      throw this._handlersError.returnErrorRepository({
        className: ResultRepository.name,
        error,
        debug: true,
      });
    }
  }

  async getTocMetadataBilateralResult(resultId: number): Promise<any[]> {
    const query = `
      SELECT
          rtr.planned_result,
          twp.acronym,
          tr.id AS toc_result_id,
          tr.result_title,
          tri.id AS indicator_id,
          tri.indicator_description
        FROM result r
        JOIN results_toc_result rtr
          ON r.id = rtr.results_id
          AND rtr.is_active = 1
        JOIN Integration_information.toc_results tr 
          ON rtr.toc_result_id = tr.id
          AND tr.is_active = 1
        JOIN Integration_information.toc_work_packages twp
          ON tr.wp_id = twp.toc_id
        JOIN Integration_information.toc_results_indicators tri
          ON tri.toc_results_id = tr.id
          AND tri.is_active = 1
        WHERE
          r.id = ?
          AND r.is_active = 1;
    `;

    try {
      const results = await this.query(query, [resultId]);
      return results;
    } catch (error) {
      throw this._handlersError.returnErrorRepository({
        className: ResultRepository.name,
        error,
        debug: true,
      });
    }
  }

  async getContributingInitiativesBilateralResult(
    resultId: number,
  ): Promise<any[]> {
    const query = `
      SELECT
        ir.name AS initiative_role,
        ci.official_code
      FROM result r
      JOIN results_by_inititiative rbi
        ON r.id = rbi.result_id
      JOIN clarisa_initiatives ci
        ON rbi.inititiative_id = ci.id
      LEFT JOIN initiative_roles ir
        ON rbi.initiative_role_id = ir.id
      WHERE
        r.id = ?
        AND r.is_active = 1;
    `;

    try {
      const results = await this.query(query, [resultId]);
      return results;
    } catch (error) {
      throw this._handlersError.returnErrorRepository({
        className: ResultRepository.name,
        error,
        debug: true,
      });
    }
  }

  /**
   * TOC mapping per initiative for a result (for bilateral list/get).
   * Uses Integration_information.toc_results / toc_work_packages.
   * Returns one row per initiative with toc_mappings (array of { toc_result_id, official_code, aow, planned_result, level, title }).
   */
  async getTocMappingsByResultId(resultId: number): Promise<
    {
      official_code: string | null;
      name: string | null;
      initiative_role: string | null;
      toc_mappings: any[];
    }[]
  > {
    const query = `
      SELECT
        ci.official_code,
        ci.name,
        ir.name AS initiative_role,
        JSON_ARRAYAGG(
          JSON_OBJECT(
            'toc_result_id', rtr.toc_result_id,
            'official_code', tr.official_code,
            'name', ci.name,
            'aow', twp.acronym,
            'planned_result', IF(rtr.planned_result = 1, 'Yes', 'No'),
            'level', CASE
              WHEN tr.category = 'Output' THEN 'High Level Output'
              WHEN tr.category = 'Outcome' THEN 'Intermediate Outcome'
              WHEN tr.category = 'EOI' THEN '2030 Outcome'
              ELSE tr.category
            END,
            'title', tr.result_title,
            'indicators', (
              -- BTC-R-1 / BTC-DD-1: correlated sub-select (never an outer JOIN) so a mapping
              -- with N indicators still yields exactly one toc_mappings[] entry — P-4 (QA
              -- mapper reads toc_mappings[0]) depends on the row count staying untouched.
              -- Join and activity conditions reused verbatim from P-6
              -- (results-toc-results.repository.ts:580-589).
              SELECT JSON_ARRAYAGG(
                JSON_OBJECT(
                  'toc_results_indicator_id', rtri.toc_results_indicator_id,
                  'indicator_description', tri.indicator_description,
                  'indicator_type', tri.type_value,
                  'number_target', rit.number_target,
                  'target_date', rit.target_date,
                  -- CAST to DOUBLE: JSON_OBJECT() on a raw DECIMAL column can serialize as a
                  -- JSON string depending on MySQL version; forcing DOUBLE keeps it a JSON number.
                  'target_contribution', CAST(rit.contributing_indicator AS DOUBLE)
                )
              )
              FROM results_toc_result_indicators rtri
              LEFT JOIN Integration_information.toc_results_indicators tri
                ON CONVERT(tri.related_node_id USING utf8mb4) = CONVERT(rtri.toc_results_indicator_id USING utf8mb4)
                AND tri.is_active = 1
              LEFT JOIN result_indicators_targets rit
                ON rit.result_toc_result_indicator_id = rtri.result_toc_result_indicator_id
                AND rit.is_active = 1
              WHERE rtri.results_toc_results_id = rtr.result_toc_result_id
                AND rtri.is_active = 1
                AND (rtri.is_not_aplicable = 0 OR rtri.is_not_aplicable IS NULL)
            )
          )
        ) AS toc_mappings
      FROM results_by_inititiative rbi
      INNER JOIN clarisa_initiatives ci ON rbi.inititiative_id = ci.id
      INNER JOIN initiative_roles ir ON rbi.initiative_role_id = ir.id
      LEFT JOIN results_toc_result rtr ON rtr.results_id = rbi.result_id
        AND rtr.initiative_id = rbi.inititiative_id
        AND rtr.is_active = 1
      LEFT JOIN Integration_information.toc_results tr ON tr.id = rtr.toc_result_id
      LEFT JOIN Integration_information.toc_work_packages twp ON twp.toc_id = tr.wp_id
      WHERE rbi.result_id = ?
        -- RSF-R-12 / RSF-DD-9 (supersedes RSF-R-3 / DD-4): only ACTIVE rows of any role are listed.
        -- A retired former owner (role 1) or a contributor retired by a resubmission or declined (role 2)
        -- is not returned here; the history stays in obj_result_by_initiatives with is_active:false.
        AND rbi.is_active = 1
      GROUP BY ci.official_code, ci.name, ir.name;
    `;
    try {
      const rows = await this.query(query, [resultId]);
      return (rows ?? []).map((row: any) => {
        const tocMappings: any[] =
          typeof row.toc_mappings === 'string'
            ? JSON.parse(row.toc_mappings)
            : (row.toc_mappings ?? []);
        return {
          official_code: row.official_code ?? null,
          name: row.name ?? null,
          initiative_role: row.initiative_role ?? null,
          toc_mappings: tocMappings.map((mapping: any) => ({
            ...mapping,
            indicators:
              typeof mapping?.indicators === 'string'
                ? JSON.parse(mapping.indicators)
                : (mapping?.indicators ?? []),
          })),
        };
      });
    } catch (error) {
      throw this._handlersError.returnErrorRepository({
        className: ResultRepository.name,
        error,
        debug: true,
      });
    }
  }

  async getPendingReviewCountByProgram(programId: string): Promise<any[]> {
    const query = `
      WITH lead_centers AS (
        SELECT 
          rc.result_id,
          rc.center_id
        FROM results_center rc
        WHERE rc.is_active = 1
          AND (rc.is_leading_result = 1 OR rc.is_primary = 1)
      )
      SELECT
        ci.official_code,
        'TOTAL' AS level,
        NULL AS center_id,
        COUNT(DISTINCT r.id) AS pending_review
      FROM result r
      JOIN results_by_inititiative rbi
        ON r.id = rbi.result_id
        AND rbi.is_active = 1
        AND rbi.initiative_role_id = 1
      JOIN clarisa_initiatives ci
        ON rbi.inititiative_id = ci.id
        AND ci.active = 1
      JOIN result_type rt
        ON r.result_type_id = rt.id
        AND rt.is_active = 1
      WHERE
        r.source = 'API'
        AND ci.official_code = ?
        AND r.is_active = 1
        AND r.status_id = 5
      UNION ALL
      SELECT
        ci.official_code,
        'CENTER' AS level,
        lc.center_id,
        COUNT(DISTINCT r.id) AS pending_review
      FROM result r
      JOIN results_by_inititiative rbi
        ON r.id = rbi.result_id
        AND rbi.is_active = 1
        AND rbi.initiative_role_id = 1
      JOIN clarisa_initiatives ci
        ON rbi.inititiative_id = ci.id
        AND ci.active = 1
      LEFT JOIN lead_centers lc
        ON r.id = lc.result_id
      JOIN result_type rt
        ON r.result_type_id = rt.id
        AND rt.is_active = 1
      WHERE
        r.source = 'API'
        AND ci.official_code = ?
        AND r.is_active = 1
        AND r.status_id = 5
      GROUP BY
        ci.official_code,
        lc.center_id;
    `;

    try {
      const results = await this.query(query, [programId, programId]);
      return results;
    } catch (error) {
      throw this._handlersError.returnErrorRepository({
        className: ResultRepository.name,
        error,
        debug: true,
      });
    }
  }

  /**
   * @akili-spec bilateral/center-overview-pa-contribution CPA-R-6
   * `JSON_ARRAYAGG` comes back as JSON text or an already parsed array depending on the driver.
   * Returns `number[]`, or `null` for NULL, an empty or an invalid value.
   */
  private static normaliseTaggedProjectIds(raw: unknown): number[] | null {
    let value: unknown = raw;
    if (typeof value === 'string') {
      try {
        value = JSON.parse(value);
      } catch {
        return null;
      }
    }
    if (!Array.isArray(value)) return null;
    const ids = value.map(Number).filter((id) => Number.isFinite(id));
    return ids.length ? ids : null;
  }

  /**
   * INC-165171 — every row also carries `overview_category`, the one bucket the center Overview
   * counts it in, so all of its cards are built from this single row set:
   * `replicated_w3` / `replicated_w1w2` (is_replicated = 1, by source), `new_w3` (API, not
   * replicated), `w1w2_tagging` (Result, tags a bilateral project owned by the center) and
   * `w1w2_center_only` (Result, center on the result, no center project).
   * `project_id` / `project_name` prefer a project owned by the center over the lead project, so
   * a result linked to both lands on the center's own project.
   * `includeProjectTagging` adds the W1/W2 results that tag a center project without the center
   * on the result (`is_leading_result` NULL). Off by default: the Results tab and the portfolio
   * Centers block keep their row set.
   * `bilateralScope` (center-overview-w3-scope) implies the tagging rows and keeps only
   * `replicated_w3`, `new_w3` and `w1w2_tagging`; the predicate sits next to the `CASE` it mirrors.
   * Project ownership follows `BilateralProjectsService.getProjectsByCenter`: `organization_code`
   * = the center institution, or `organization_code` NULL and the W3 alias of the center code.
   */
  async getResultsByBilateralCenter(
    centerId: string,
    versionId: number,
    includeProjectTagging = false,
    bilateralScope = false,
  ): Promise<any[]> {
    // One `(acronym = ? AND code = ?)` per alias, as in getBilateralCenterOverviewTotals.
    const aliasEntries = Object.entries(
      W3_CENTER_ACRONYM_TO_CLARISA_CENTER_CODE,
    );
    const aliasCondition = aliasEntries.length
      ? aliasEntries
          .map(() => '(cp.source_center_acronym = ? AND c.code = ?)')
          .join(' OR ')
      : 'FALSE';
    const aliasParams = aliasEntries.flat();

    const query = `
      WITH center AS (
        SELECT cc.code, cc.institutionId
        FROM clarisa_center cc
        INNER JOIN clarisa_institutions ci ON ci.id = cc.institutionId
        WHERE cc.code = ? OR ci.acronym = ?
      ),
      center_projects AS (
        SELECT DISTINCT cp.id
        FROM clarisa_projects cp
        INNER JOIN center c
                ON cp.organization_code = c.institutionId
                OR (
                  cp.organization_code IS NULL
                  AND (${aliasCondition})
                )
      ),
      -- SR-164368: one row per result. A result can carry two active results_center rows for
      -- the same center (8641 in Reporting 2026); a plain JOIN listed it twice and every
      -- overview count went up by one. MAX keeps lead = 1 when any of the rows says so.
      center_rc AS (
        SELECT rcx.result_id, MAX(rcx.is_leading_result) AS is_leading_result
        FROM results_center rcx
        WHERE rcx.is_active = 1
          AND (
            rcx.center_id = ?
            OR rcx.center_id IN (SELECT code FROM center)
          )
        GROUP BY rcx.result_id
      ),
      tagged AS (
        SELECT DISTINCT rbpt.result_id
        FROM results_by_projects rbpt
        INNER JOIN center_projects cpt ON cpt.id = rbpt.project_id
        WHERE rbpt.is_active = 1
      )
      SELECT
        r.id,
        r.result_code,
        r.title,
        -- P2-3152 AC6: the centre dashboard must list Project name and Description
        -- alongside Title and Status. A correlated subquery (not a JOIN) keeps the
        -- project lookup from multiplying rows when a result has several project links.
        r.description,
        (
          SELECT COALESCE(NULLIF(TRIM(cp.full_name), ''), cp.short_name)
          FROM results_by_projects rbp
          INNER JOIN clarisa_projects cp
                  ON cp.id = rbp.project_id
          WHERE rbp.result_id = r.id
            AND rbp.is_active = 1
          ORDER BY rbp.project_id IN (SELECT id FROM center_projects) DESC, rbp.is_lead DESC, rbp.id DESC
          LIMIT 1
        ) AS project_name,
        -- @akili-spec bilateral/center-overview-tab COV-R-16: the Overview's "Projects covered"
        -- card needs the lead project's CLARISA id to dedupe/group by project, not just its
        -- display name. Deliberately duplicated correlated subquery (not a shared CTE/join) so
        -- project_id and project_name are guaranteed to describe the same lead-project row.
        (
          SELECT cp.id
          FROM results_by_projects rbp
          INNER JOIN clarisa_projects cp
                  ON cp.id = rbp.project_id
          WHERE rbp.result_id = r.id
            AND rbp.is_active = 1
          ORDER BY rbp.project_id IN (SELECT id FROM center_projects) DESC, rbp.is_lead DESC, rbp.id DESC
          LIMIT 1
        ) AS project_id,
        rt.name  AS result_type,
        -- P2-3653. The type NAME alone cannot gate the "Update result" action: the client rule is
        -- shared with the Results Center list, which compares the type ID (Knowledge Products are
        -- excluded from the bilateral carry-forward). Sending the ID here is what lets that rule be
        -- written once instead of matching catalogue strings on one side and ids on the other.
        r.result_type_id,
        rs.result_status_id AS status_id,
        rs.status_name,
        r.created_by,
        (
          SELECT
            NULLIF(
              TRIM(
                CONCAT(COALESCE(u.first_name, ''), ' ', COALESCE(u.last_name, ''))
              ),
              ''
            )
          FROM users u
          WHERE u.id = r.created_by
        ) AS created_by_name,
        r.created_date,
        r.version_id,
        r.source,
        -- P2-3653. The result's primary Science Program (role 1), under the same key the Results
        -- Center list uses (ci.official_code AS submitter), so the shared change-phase modal reads
        -- one field regardless of which list opened it (P2-3229 AC1). Correlated subquery, not a
        -- JOIN, for the reason project_name above gives: a result has several initiative rows and
        -- a join would multiply this one.
        (
          SELECT ci.official_code
          FROM results_by_inititiative rbi
          INNER JOIN clarisa_initiatives ci
                  ON ci.id = rbi.inititiative_id
          WHERE rbi.result_id = r.id
            AND rbi.is_active > 0
            AND rbi.initiative_role_id = 1
          LIMIT 1
        ) AS submitter,
        r.creation_method,
        r.is_replicated,
        CASE WHEN r.creation_method = 'AI' THEN 1 ELSE 0 END AS is_ai_generated,
        rc.is_leading_result,
        -- Keep in step with the bilateral scope predicate in the WHERE below (CWS-R-1).
        CASE
          WHEN COALESCE(r.is_replicated, 0) = 1 AND r.source = 'API' THEN 'replicated_w3'
          WHEN COALESCE(r.is_replicated, 0) = 1 THEN 'replicated_w1w2'
          WHEN r.source = 'API' THEN 'new_w3'
          WHEN tg.result_id IS NOT NULL THEN 'w1w2_tagging'
          ELSE 'w1w2_center_only'
        END AS overview_category,
        -- @akili-spec bilateral/center-overview-pa-contribution CPA-R-6
        -- Center project ids a W1/W2 tagging row links to, for the Overview's projects-by-P/A
        -- chart. Correlated subquery in the SELECT list (no JOIN, so the row count and order are
        -- untouched). MySQL has no DISTINCT inside JSON_ARRAYAGG; center_projects is already
        -- DISTINCT, so filtering it by IN (...) yields each id once. Only under the bilateral
        -- scope flag; NULL otherwise. The condition repeats the 'w1w2_tagging' branch of the CASE
        -- above (not replicated, not API, tags a center project): keep in step with it.
        CASE
          WHEN ? = 1
           AND COALESCE(r.is_replicated, 0) = 0
           AND r.source <> 'API'
           AND tg.result_id IS NOT NULL
          THEN (
            SELECT JSON_ARRAYAGG(cpx.id)
            FROM center_projects cpx
            WHERE cpx.id IN (
              SELECT rbpx.project_id
              FROM results_by_projects rbpx
              WHERE rbpx.result_id = r.id
                AND rbpx.is_active = 1
            )
          )
          ELSE NULL
        END AS tagged_center_project_ids,
        -- @akili-spec changes/itsm-1927-rejection-rationale-export RRX-R-3: the newest rejection
        -- record of a result at status Rejected (null otherwise). Joined below by history id.
        rrh.comment AS rejection_comment,
        rci.official_code AS rejection_initiative_code,
        rci.name AS rejection_initiative_name,
        DATE_FORMAT(rrh.created_at, '%Y-%m-%d') AS rejected_at
      FROM result r
      LEFT JOIN center_rc rc ON rc.result_id = r.id
      LEFT JOIN tagged tg ON tg.result_id = r.id
      INNER JOIN result_type rt ON rt.id = r.result_type_id AND rt.is_active = 1
      INNER JOIN result_status rs ON rs.result_status_id = r.status_id
      -- RRX-R-3 (DD-1, DD-2): the join key is ONE history id, so a result rejected twice cannot
      -- multiply rows. The status guard sits inside the join value, so the sub-select is meant to run only
      -- for rejected rows (the rest join on NULL). Same newest-REJECT rule as rejectionsSql in
      -- getPortfolioResultDimensions: both spellings, created_at then id, newest first.
      LEFT JOIN result_review_history rrh
             ON rrh.id = CASE
               WHEN r.status_id = 7 THEN (
                 SELECT h2.id
                 FROM result_review_history h2
                 WHERE h2.result_id = r.id
                   AND h2.action IN ('REJECT', 'REJECTED')
                 ORDER BY h2.created_at DESC, h2.id DESC
                 LIMIT 1
               )
             END
      LEFT JOIN clarisa_initiatives rci
             ON rci.id = rrh.initiative_id
      WHERE r.version_id = ?
        AND r.source IN ('API', 'Result')
        AND r.is_active = 1
        AND (
          rc.result_id IS NOT NULL
          OR (? = 1 AND r.source = 'Result' AND tg.result_id IS NOT NULL)
        )
        -- @akili-spec bilateral/replicated-innovations-2026-pa/center-overview-w3-scope CWS-R-1
        -- Bilateral scope: keep only replicated_w3, new_w3 and w1w2_tagging. This is the
        -- complement of replicated_w1w2 and w1w2_center_only under the CASE above, so it MUST
        -- change together with that CASE (same precedence). Rows here are API or Result, so a
        -- row that is not API is a Result: it stays only when it is not replicated and tags a
        -- center project. Flag 0 leaves the row set exactly as before.
        AND (? = 0 OR r.source = 'API' OR (COALESCE(r.is_replicated, 0) = 0 AND tg.result_id IS NOT NULL))
      ORDER BY r.created_date DESC, r.id DESC
    `;

    try {
      const rows = await this.query(query, [
        centerId,
        centerId,
        ...aliasParams,
        centerId,
        bilateralScope ? 1 : 0, // tagged_center_project_ids (CPA-R-6), SELECT list precedes WHERE
        versionId,
        includeProjectTagging || bilateralScope ? 1 : 0,
        bilateralScope ? 1 : 0,
      ]);
      return (rows ?? []).map((row: any) => ({
        ...row,
        tagged_center_project_ids: ResultRepository.normaliseTaggedProjectIds(
          row?.tagged_center_project_ids,
        ),
      }));
    } catch (error) {
      throw this._handlersError.returnErrorRepository({
        className: ResultRepository.name,
        error,
        debug: true,
      });
    }
  }

  /**
   * SR-164368 — the three figures of the center Overview "Total results" card, counted in SQL,
   * one row per result:
   * - `replicated_count`: results the center is on (results_center) with `is_replicated = 1`.
   * - `new_w3_count`: W3/Bilateral (`source = 'API'`) results the center is on, not replicated.
   * - `w1w2_tagging_count`: W1/W2 (`source = 'Result'`) results that tag any bilateral project of
   *   the center, whether or not the center is on the result. Project ownership is the rule of
   *   `BilateralProjectsService.getProjectsByCenter`: `organization_code` = the center institution,
   *   or `organization_code` NULL and `source_center_acronym` aliased to the center code.
   * - `total_count`: distinct results across the three sets.
   * `centerId` is the center code or its institution acronym, like `getResultsByBilateralCenter`.
   */
  async getBilateralCenterOverviewTotals(
    centerId: string,
    versionId: number,
  ): Promise<{
    replicated_count: number;
    new_w3_count: number;
    w1w2_tagging_count: number;
    total_count: number;
  }> {
    // One `(acronym = ? AND code = ?)` per alias. Column-to-value comparisons on purpose: a
    // CONCAT of source_center_acronym and code mixes their collations and MySQL rejects the IN.
    const aliasEntries = Object.entries(
      W3_CENTER_ACRONYM_TO_CLARISA_CENTER_CODE,
    );
    const aliasCondition = aliasEntries.length
      ? aliasEntries
          .map(() => '(cp.source_center_acronym = ? AND c.code = ?)')
          .join(' OR ')
      : 'FALSE';
    const aliasParams = aliasEntries.flat();

    const query = `
      WITH center AS (
        SELECT cc.code, cc.institutionId
        FROM clarisa_center cc
        INNER JOIN clarisa_institutions ci ON ci.id = cc.institutionId
        WHERE cc.code = ? OR ci.acronym = ?
        LIMIT 1
      ),
      center_results AS (
        SELECT DISTINCT r.id, r.source, COALESCE(r.is_replicated, 0) AS is_replicated
        FROM result r
        INNER JOIN results_center rc ON rc.result_id = r.id AND rc.is_active = 1
        INNER JOIN center c ON c.code = rc.center_id
        INNER JOIN result_type rt ON rt.id = r.result_type_id AND rt.is_active = 1
        INNER JOIN result_status rs ON rs.result_status_id = r.status_id
        WHERE r.version_id = ?
          AND r.source IN ('API', 'Result')
          AND r.is_active = 1
      ),
      tagging AS (
        SELECT DISTINCT r.id
        FROM result r
        INNER JOIN results_by_projects rbp ON rbp.result_id = r.id AND rbp.is_active = 1
        INNER JOIN clarisa_projects cp ON cp.id = rbp.project_id
        INNER JOIN center c
                ON cp.organization_code = c.institutionId
                OR (
                  cp.organization_code IS NULL
                  AND (${aliasCondition})
                )
        INNER JOIN result_type rt ON rt.id = r.result_type_id AND rt.is_active = 1
        INNER JOIN result_status rs ON rs.result_status_id = r.status_id
        WHERE r.version_id = ?
          AND r.source = 'Result'
          AND r.is_active = 1
      )
      SELECT
        (SELECT COUNT(*) FROM center_results WHERE is_replicated = 1) AS replicated_count,
        (SELECT COUNT(*) FROM center_results WHERE source = 'API' AND is_replicated = 0) AS new_w3_count,
        (SELECT COUNT(*) FROM tagging) AS w1w2_tagging_count,
        (
          SELECT COUNT(*) FROM (
            SELECT id FROM center_results
            WHERE is_replicated = 1 OR (source = 'API' AND is_replicated = 0)
            UNION
            SELECT id FROM tagging
          ) totals
        ) AS total_count
    `;

    try {
      const [row] = await this.query(query, [
        centerId,
        centerId,
        versionId,
        ...aliasParams,
        versionId,
      ]);
      return {
        replicated_count: Number(row?.replicated_count ?? 0),
        new_w3_count: Number(row?.new_w3_count ?? 0),
        w1w2_tagging_count: Number(row?.w1w2_tagging_count ?? 0),
        total_count: Number(row?.total_count ?? 0),
      };
    } catch (error) {
      throw this._handlersError.returnErrorRepository({
        className: ResultRepository.name,
        error,
        debug: true,
      });
    }
  }

  /**
   * Portfolio Overview global filters (changes/portfolio-overview-revamp/global-filters,
   * GLF-T-1, GLF-R-11, design §5): the result -> project and result -> Center maps of one
   * version, as four bound-parameter statements. The result scope is the same in all of
   * them: `r.version_id = ?`, active, types 10 and 11 excluded, active links only.
   * `SELECT DISTINCT` removes duplicate active rows (SR-164368) without any string-length
   * limit, so there is no GROUP_CONCAT. `is_w3` flags a project linked to at least one
   * `source = 'API'` result.
   */
  async getPortfolioResultDimensions(versionId: number) {
    const projectLinksSql = `
      SELECT DISTINCT r.id AS result_id, rbp.project_id AS project_id
      FROM result r
      INNER JOIN results_by_projects rbp ON rbp.result_id = r.id AND rbp.is_active = 1
      WHERE r.version_id = ?
        AND r.is_active = 1
        AND r.result_type_id NOT IN (10, 11)
    `;
    const centerLinksSql = `
      SELECT DISTINCT r.id AS result_id, rc.center_id AS center_id
      FROM result r
      INNER JOIN results_center rc ON rc.result_id = r.id AND rc.is_active = 1
      WHERE r.version_id = ?
        AND r.is_active = 1
        AND r.result_type_id NOT IN (10, 11)
        AND rc.center_id IS NOT NULL
    `;
    const projectLabelsSql = `
      SELECT
        cp.id AS id,
        cp.short_name AS short_name,
        cp.full_name AS full_name,
        cp.organization_code AS organization_code,
        cp.source_center_acronym AS source_center_acronym,
        MAX(CASE WHEN r.source = 'API' THEN 1 ELSE 0 END) AS is_w3
      FROM clarisa_projects cp
      INNER JOIN results_by_projects rbp ON rbp.project_id = cp.id AND rbp.is_active = 1
      INNER JOIN result r ON r.id = rbp.result_id
      WHERE r.version_id = ?
        AND r.is_active = 1
        AND r.result_type_id NOT IN (10, 11)
      GROUP BY cp.id, cp.short_name, cp.full_name, cp.organization_code, cp.source_center_acronym
    `;
    const centerLabelsSql = `
      SELECT cc.code AS code, ci.acronym AS acronym, ci.name AS name
      FROM clarisa_center cc
      LEFT JOIN clarisa_institutions ci ON ci.id = cc.institutionId
      WHERE cc.code IN (
        SELECT DISTINCT rc.center_id
        FROM result r
        INNER JOIN results_center rc ON rc.result_id = r.id AND rc.is_active = 1
        WHERE r.version_id = ?
          AND r.is_active = 1
          AND r.result_type_id NOT IN (10, 11)
          AND rc.center_id IS NOT NULL
      )
    `;

    // changes/portfolio-rejection-reason-export (PRE-T-1, PRE-R-7, PRE-R-8, DD-3, DD-7):
    // results at status Rejected (7), same scope as above, with their newest REJECT/REJECTED
    // record (legacy spelling included). initiative_id may be null (legacy rows).
    const rejectionsSql = `
      SELECT
        r.id AS result_id,
        h.comment AS comment,
        ci.official_code AS initiative_code,
        ci.name AS initiative_name,
        DATE_FORMAT(h.created_at, '%Y-%m-%d') AS rejected_at
      FROM result r
      INNER JOIN result_review_history h ON h.id = (
        SELECT h2.id
        FROM result_review_history h2
        WHERE h2.result_id = r.id
          AND h2.action IN ('REJECT', 'REJECTED')
        ORDER BY h2.created_at DESC, h2.id DESC
        LIMIT 1
      )
      LEFT JOIN clarisa_initiatives ci ON ci.id = h.initiative_id
      WHERE r.version_id = ?
        AND r.is_active = 1
        AND r.result_type_id NOT IN (10, 11)
        AND r.status_id = 7
    `;

    try {
      const [projectLinks, centerLinks, projects, centers, rejections] =
        await Promise.all([
          this.query(projectLinksSql, [versionId]),
          this.query(centerLinksSql, [versionId]),
          this.query(projectLabelsSql, [versionId]),
          this.query(centerLabelsSql, [versionId]),
          this.query(rejectionsSql, [versionId]),
        ]);
      return { projectLinks, centerLinks, projects, centers, rejections };
    } catch (error) {
      // debug: false: with true the handler logs the query text and bound params.
      throw this._handlersError.returnErrorRepository({
        className: ResultRepository.name,
        error,
        debug: false,
      });
    }
  }
}
