import {
  forwardRef,
  HttpStatus,
  Inject,
  Injectable,
  Logger,
  Optional,
  BadRequestException,
  ConflictException,
  ForbiddenException,
} from '@nestjs/common';
import { DataSource, EntityManager, In, IsNull } from 'typeorm';
import { CreateResultDto } from './dto/create-result.dto';
import {
  BasicReportFiltersDto,
  BasicReportFiltersNormalized,
} from './dto/basic-report-filters.dto';
import { validateBasicReportResultIds } from './dto/basic-report-result-ids.util';
import { ResultRepository } from './result.repository';
import {
  RESULT_UNDER_QA_REVIEW_EDIT_MESSAGE,
  isActiveGlobalAdmin,
  isResultUnderQaReview,
} from '../../shared/constants/qa-review-lock.constant';
import { TokenDto } from '../../shared/globalInterfaces/token.dto';
import { ClarisaInitiativesRepository } from '../../clarisa/clarisa-initiatives/ClarisaInitiatives.repository';
import { ClarisaInitiative } from '../../clarisa/clarisa-initiatives/entities/clarisa-initiative.entity';
import {
  HandlersError,
  ReturnResponse,
  ReturnResponseDto,
  returnErrorDto,
} from '../../shared/handlers/error.utils';
import { ResultTypesService } from './result_types/result_types.service';
import { ResultType } from './result_types/entities/result_type.entity';
import { returnFormatResult } from './dto/return-format-result.dto';
import { returnFormatService } from '../../shared/extendsGlobalDTO/returnServices.dto';
import {
  ScienceProgramProgressDto,
  ScienceProgramProgressResponseDto,
  StatusBreakdownDto,
  VersionProgressDto,
} from './dto/science-program-progress.dto';
import { Result, SourceEnum } from './entities/result.entity';
// OSF-DD-2 (FIND-01) — single-homed with the OSF-T-3 scope-bucket population
// so the two W1/W2 counts (this progress card and the Overview's scope
// buckets) cannot drift apart. Change the constant, not this literal.
// Imported from `shared/constants/` (not from
// `results-framework-reporting.service.ts` directly) — that service imports
// a command handler chain that imports `ResultsService` from this very
// file, so importing the constant from there would reintroduce a circular
// module dependency.
import { W1_W2_RESULT_SOURCE_FILTER } from '../../shared/constants/w1-w2-result-source-filter.constant';
import { CreateGeneralInformationResultDto } from './dto/create-general-information-result.dto';
import { YearRepository } from './years/year.repository';
import { Year } from './years/entities/year.entity';
import { ResultByEvidencesRepository } from './results_by_evidences/result_by_evidences.repository';
import { ResultByIntitutionsRepository } from './results_by_institutions/result_by_intitutions.repository';
import { ResultByInitiativesRepository } from './results_by_inititiatives/resultByInitiatives.repository';
import { ResultByIntitutionsTypeRepository } from './results_by_institution_types/result_by_intitutions_type.repository';
import { DepthSearch } from './dto/depth-search.dto';
import { ResultLevelRepository } from './result_levels/resultLevel.repository';
import { ResultByLevelRepository } from './result-by-level/result-by-level.repository';
import { ResultLevel } from './result_levels/entities/result_level.entity';
import { ResultLegacyRepository } from './legacy-result/legacy-result.repository';
import { MapLegacy } from './dto/map-legacy.dto';
import { ClarisaInstitutionsRepository } from '../../clarisa/clarisa-institutions/ClariasaInstitutions.repository';
import { ClarisaInstitutionsTypeRepository } from '../../clarisa/clarisa-institutions-type/ClariasaInstitutionsType.repository';
import { GenderTagRepository } from './gender_tag_levels/genderTag.repository';
import { ResultsByInstitution } from './results_by_institutions/entities/results_by_institution.entity';
import { ResultsByInstitutionType } from './results_by_institution_types/entities/results_by_institution_type.entity';
import { CreateResultGeoDto } from './dto/create-result-geo-scope.dto';
import { ResultRegionsService } from './result-regions/result-regions.service';
import { ResultCountriesService } from './result-countries/result-countries.service';
import { ResultRegionRepository } from './result-regions/result-regions.repository';
import { ResultCountryRepository } from './result-countries/result-countries.repository';
import { ResultsKnowledgeProductsRepository } from './results-knowledge-products/repositories/results-knowledge-products.repository';
import { ResultCountry } from './result-countries/entities/result-country.entity';
import { ResultRegion } from './result-regions/entities/result-region.entity';
import { ElasticService } from '../../elastic/elastic.service';
import { ElasticOperationDto } from '../../elastic/dto/elastic-operation.dto';
import process from 'node:process';
import { resultValidationRepository } from './results-validation-module/results-validation-module.repository';
import {
  foldCompleteness,
  MWB_COMPLETENESS_CAP,
} from './results-validation-module/completeness';
import { ResultsKnowledgeProductAuthorRepository } from './results-knowledge-products/repositories/results-knowledge-product-authors.repository';
import { ResultsKnowledgeProductInstitutionRepository } from './results-knowledge-products/repositories/results-knowledge-product-institution.repository';
import { ResultsKnowledgeProductMetadataRepository } from './results-knowledge-products/repositories/results-knowledge-product-metadata.repository';
import { ResultsKnowledgeProductKeywordRepository } from './results-knowledge-products/repositories/results-knowledge-product-keywords.repository';
import { ResultsKnowledgeProductAltmetricRepository } from './results-knowledge-products/repositories/results-knowledge-product-altmetrics.repository';
import { LogRepository } from '../../connection/dynamodb-logs/dynamodb-logs.repository';
import { Actions } from 'src/connection/dynamodb-logs/dto/enumAction.const';
import { VersioningService } from '../versioning/versioning.service';
import { AppModuleIdEnum, RoleEnum } from 'src/shared/constants/role-type.enum';
import { InstitutionRoleEnum } from './results_by_institutions/entities/institution_role.enum';
import { ResultsKnowledgeProductFairScoreRepository } from './results-knowledge-products/repositories/results-knowledge-product-fair-scores.repository';
import { ResultsInvestmentDiscontinuedOptionRepository } from './results-investment-discontinued-options/results-investment-discontinued-options.repository';
import { ResultsInvestmentDiscontinuedOption } from './results-investment-discontinued-options/entities/results-investment-discontinued-option.entity';
import {
  InnovationTransitionInput,
  ResultInnovationMergeSplitRepository,
} from './result-innovation-merge-split/result-innovation-merge-split.repository';
import { ResultInitiativeBudgetRepository } from './result_budget/repositories/result_initiative_budget.repository';
import { ResultsCenterRepository } from './results-centers/results-centers.repository';
import { GeneralInformationDto } from './dto/general-information.dto';
import { EnvironmentExtractor } from '../../shared/utils/environment-extractor';
import { AdUserRepository, AdUserService } from '../ad_users';
import { InitiativeEntityMapRepository } from '../initiative_entity_map/initiative_entity_map.repository';
import { buildInitiativeEntityMapPayload } from '../initiative_entity_map/initiative-entity-map.util';
import { RoleByUserRepository } from '../../auth/modules/role-by-user/RoleByUser.repository';
import { NotificationService } from '../notification/notification.service';
import { BILATERAL_DECISION_NOTICE_COPY } from '../notification/constants/bilateral-decision-notice.constants';
import {
  NotificationLevelEnum,
  NotificationTypeEnum,
} from '../notification/enum/notification.enum';
import { ImpactAreasScoresComponentRepository } from './impact_areas_scores_components/repositories/impact_areas_scores_components.repository';
import { ResultsInnovationsDev } from './summary/entities/results-innovations-dev.entity';
import { ResultsCapacityDevelopments } from './summary/entities/results-capacity-developments.entity';
import { ResultsPolicyChanges } from './summary/entities/results-policy-changes.entity';
import { ResultsInnovationsUse } from './summary/entities/results-innovations-use.entity';
import { ResultTypeEnum } from '../../shared/constants/result-type.enum';
import { ResultsTocResultRepository } from './results-toc-results/repositories/results-toc-results.repository';
import { ResultsInnovationsDevRepository } from './summary/repositories/results-innovations-dev.repository';
import { AoWBilateralRepository } from './results-toc-results/repositories/aow-bilateral.repository';
import { ResultsByProjectsRepository } from './results_by_projects/results_by_projects.repository';
import { NonPooledProjectBudgetRepository } from './result_budget/repositories/non_pooled_proyect_budget.repository';
import { GeographicLocationService } from '../results-framework-reporting/geographic-location/geographic-location.service';
import {
  ReviewDecisionDto,
  ReviewDecisionEnum,
} from './dto/review-decision.dto';
import { ReviewUpdateDto } from './dto/review-update.dto';
import { UpdateBilateralGeneralInfoDto } from './dto/update-bilateral-general-info.dto';
import {
  ResultReviewHistory,
  ReviewActionEnum,
} from './result-review-history/entities/result-review-history.entity';
import { ResultReviewHistoryRepository } from './result-review-history/result-review-history.repository';
import { WebhookDeliveryRepository } from './webhook/webhook-delivery.repository';
import { WebhookRecipientType } from './webhook/entities/webhook-endpoint.entity';
import { ResultStatusData } from '../../shared/constants/result-status.enum';
import { ResultImpactAreaScoresService } from '../result-impact-area-scores/result-impact-area-scores.service';
import { isEmpty } from '../../shared/utils/object.utils';
import { extractPropertyValues } from '../../shared/utils/array.util';
import { ResultImpactAreaScore } from '../result-impact-area-scores/entities/result-impact-area-score.entity';
import { ImpactAreaNames } from './impact_areas_scores_components/enum/impact-area-names.enum';
import { ResultsByInstitutionsService } from './results_by_institutions/results_by_institutions.service';
import { ContributorsPartnersService } from '../results-framework-reporting/contributors-partners/contributors-partners.service';
import { SummaryService } from './summary/summary.service';
import { InnovationDevService } from '../results-framework-reporting/innovation_dev/innovation_dev.service';
import { InnovationUseService } from '../results-framework-reporting/innovation-use/innovation-use.service';
import { ResultCoreInnovUseSectionEnum } from '../results-framework-reporting/result_innov_section/enum/result_innov_section.enum';
import { UpdateTocMetadataDto } from './dto/update-toc-metadata.dto';
import { ResultsTocResultsService } from './results-toc-results/results-toc-results.service';
import { CapdevDto } from './summary/dto/create-capacity-developents.dto';
import { ShareResultRequestService } from './share-result-request/share-result-request.service';
import { PrimaryProgramRequestService } from './share-result-request/services/primary-program-request.service';
import { ShareResultRequestRepository } from './share-result-request/share-result-request.repository';
import {
  RequestTypeEnum,
  ShareResultRequest,
} from './share-result-request/entities/share-result-request.entity';
import { BilateralAccessService } from './bilateral-access/bilateral-access.service';
import { EvidencesService } from '../results/evidences/evidences.service';
import { resolveEvidenceVisibility } from './evidences/utils/evidence-visibility';
import { SavePartnersV2Dto } from './results_by_institutions/dto/save-partners-v2.dto';
import { ResultDeletionAuditService } from './result-deletion-audit/result-deletion-audit.service';
import { ResultDeletionAuditSource } from './result-deletion-audit/result-deletion-audit-source.enum';
import { exposedEvidenceIsPublic } from './evidences/utils/evidence-visibility';

/**
 * BIL-RAU-T-2 (design.md §5, DD-4): the W1/W2 status rule (originally inline at
 * `results.service.ts:949-956`), extracted as a pure function so `updateBilateralGeneralInfo`
 * (T-6) can reuse it without re-deriving it. **No** (`isDiscontinued = true`) on a type 7/2 result
 * always sets status 4. **Yes** on a type 7/2 result at status 4 sets 1; any other status is left
 * untouched. Any other result type never changes status here.
 */
export function resolveDiscontinuationStatus(
  typeId: number,
  isDiscontinued: boolean,
  currentStatus: number,
): number {
  if (typeId == 7 || typeId == 2) {
    return isDiscontinued ? 4 : currentStatus == 4 ? 1 : currentStatus;
  }
  return currentStatus;
}

/** Shape `applyInnovationDiscontinuation` needs out of the caller's answer (design.md §5). */
export interface InnovationDiscontinuationAnswer {
  resultTypeId: number;
  isDiscontinued: boolean;
  discontinuedOptions: ResultsInvestmentDiscontinuedOption[];
  mergeSplitTargets?: InnovationTransitionInput[];
}

@Injectable()
export class ResultsService {
  private readonly _logger: Logger = new Logger(ResultsService.name);
  constructor(
    private readonly _resultRepository: ResultRepository,
    private readonly _clarisaInitiativesRepository: ClarisaInitiativesRepository,
    private readonly _resultTypesService: ResultTypesService,
    private readonly _handlersError: HandlersError,
    private readonly _customResultRepository: ResultRepository,
    private readonly _yearRepository: YearRepository,
    private readonly _resultByEvidencesRepository: ResultByEvidencesRepository,
    private readonly _resultByIntitutionsRepository: ResultByIntitutionsRepository,
    private readonly _resultByInitiativesRepository: ResultByInitiativesRepository,
    private readonly _resultByIntitutionsTypeRepository: ResultByIntitutionsTypeRepository,
    private readonly _resultLevelRepository: ResultLevelRepository,
    private readonly _resultByLevelRepository: ResultByLevelRepository,
    private readonly _resultLegacyRepository: ResultLegacyRepository,
    private readonly _clarisaInstitutionsRepository: ClarisaInstitutionsRepository,
    private readonly _clarisaInstitutionsTypeRepository: ClarisaInstitutionsTypeRepository,
    private readonly _resultRegionsService: ResultRegionsService,
    private readonly _resultCountriesService: ResultCountriesService,
    private readonly _genderTagRepository: GenderTagRepository,
    private readonly _impactAreasScoresComponentRepository: ImpactAreasScoresComponentRepository,
    private readonly _resultRegionRepository: ResultRegionRepository,
    private readonly _resultCountryRepository: ResultCountryRepository,
    private readonly _resultKnowledgeProductRepository: ResultsKnowledgeProductsRepository,
    private readonly _elasticService: ElasticService,
    private readonly _resultValidationRepository: resultValidationRepository,
    @Inject(forwardRef(() => ResultsTocResultsService))
    private readonly _resultsTocResultsService: ResultsTocResultsService,
    private readonly _resultsKnowledgeProductAltmetricRepository: ResultsKnowledgeProductAltmetricRepository,
    private readonly _resultsKnowledgeProductAuthorRepository: ResultsKnowledgeProductAuthorRepository,
    private readonly _resultsKnowledgeProductInstitutionRepository: ResultsKnowledgeProductInstitutionRepository,
    private readonly _resultsKnowledgeProductKeywordRepository: ResultsKnowledgeProductKeywordRepository,
    private readonly _resultsKnowledgeProductMetadataRepository: ResultsKnowledgeProductMetadataRepository,
    private readonly _resultsKnowledgeProductFairScoreRepository: ResultsKnowledgeProductFairScoreRepository,
    private readonly _logRepository: LogRepository,
    private readonly _versioningService: VersioningService,
    private readonly _returnResponse: ReturnResponse,
    private readonly _resultsInvestmentDiscontinuedOptionRepository: ResultsInvestmentDiscontinuedOptionRepository,
    private readonly _resultInnovationMergeSplitRepository: ResultInnovationMergeSplitRepository,
    private readonly _resultsByInstitutionsService: ResultsByInstitutionsService,
    private readonly _resultInitiativeBudgetRepository: ResultInitiativeBudgetRepository,
    private readonly _resultsCenterRepository: ResultsCenterRepository,
    private readonly _resultsTocResultRepository: ResultsTocResultRepository,
    private readonly _tocResultsRepository: AoWBilateralRepository,
    private readonly _resultDeletionAuditService: ResultDeletionAuditService,
    private readonly _dataSource: DataSource,
    private readonly _resultImpactAreaScoresService: ResultImpactAreaScoresService,
    // design §5.1, DD-1 — the access helper for the bilateral review-time decisions (ToC write,
    // Decision). Required (not @Optional()): this class is declared directly in `ResultsModule`,
    // `DeleteRecoverDataModule` and `ResultsKnowledgeProductsModule`, all of which import
    // `BilateralAccessModule` (`bilateral-access/bilateral-access.module.ts`), which provides and
    // exports this service — that's what keeps a required param here bootstrap-safe.
    private readonly _bilateralAccessService: BilateralAccessService,
    private readonly _initiativeEntityMapRepository?: InitiativeEntityMapRepository,
    private readonly _roleByUserRepository?: RoleByUserRepository,
    private readonly _resultsInnovationsDevRepository?: ResultsInnovationsDevRepository,
    @Optional()
    private readonly _resultsByProjectsRepository?: ResultsByProjectsRepository,
    @Optional()
    private readonly _nonPooledProjectBudgetRepository?: NonPooledProjectBudgetRepository,
    @Optional()
    @Inject(forwardRef(() => GeographicLocationService))
    private readonly _geographicLocationService?: GeographicLocationService,
    @Optional()
    @Inject(AdUserService)
    private readonly _adUserService?: AdUserService,
    @Optional() private readonly _adUserRepository?: AdUserRepository,
    @Optional() private readonly _notificationService?: NotificationService,
    @Optional()
    @Inject(forwardRef(() => ContributorsPartnersService))
    private readonly _contributorsPartnersService?: ContributorsPartnersService,
    @Optional()
    private readonly _evidencesService?: EvidencesService,
    @Optional()
    private readonly _summaryService?: SummaryService,
    @Optional()
    @Inject(forwardRef(() => InnovationDevService))
    private readonly _innovationDevService?: InnovationDevService,
    @Optional()
    @Inject(forwardRef(() => InnovationUseService))
    private readonly _innovationUseService?: InnovationUseService,
    @Optional()
    @Inject(forwardRef(() => ShareResultRequestService))
    private readonly _shareResultRequestService?: ShareResultRequestService,
    @Optional()
    private readonly _shareResultRequestRepository?: ShareResultRequestRepository,
    // `PSR-T-6` issue 3 (Reviewer, user-approved spec amendment) — `PrimaryProgramRequestService`
    // is already a provider `ShareResultRequestModule` exports (same module `ShareResultRequestService`
    // comes from, already `forwardRef`'d above). Rework attempt 3 (Reviewer): `forwardRef` here
    // too, not just on the module import — there is an import cycle
    // (`primary-program-request.service` → `notification.service` → `share-result-request.service`
    // → …) and, depending on load order, the class token can still be undefined when
    // `ResultsService`'s own decorator runs, crashing Nest at boot. `@Optional()` for the same
    // reason as its sibling above: existing specs that build `ResultsService` without it keep
    // compiling.
    @Optional()
    @Inject(forwardRef(() => PrimaryProgramRequestService))
    private readonly _primaryProgramRequestService?: PrimaryProgramRequestService,
    @Optional()
    private readonly _resultReviewHistoryRepository?: ResultReviewHistoryRepository,
    // @Optional() on purpose: this keeps every existing spec that constructs ResultsService without
    // it compiling, instead of adding one more provider to dozens of test modules (the P2-3214
    // lesson). The one caller null-checks it.
    @Optional()
    private readonly _webhookDeliveryRepository?: WebhookDeliveryRepository,
  ) {}

  /**
   * Exact title lookup among active results in a reporting version (MySQL source of truth).
   */
  private async findActiveResultByExactTitle(
    trimmedTitle: string,
    versionId: number,
  ): Promise<Pick<
    Result,
    'id' | 'result_code' | 'title' | 'version_id'
  > | null> {
    if (!trimmedTitle) {
      return null;
    }
    const existing = await this._resultRepository.findOne({
      where: {
        title: trimmedTitle,
        is_active: true,
        version_id: versionId,
      },
      select: ['id', 'result_code', 'title', 'version_id'],
    });
    return existing ?? null;
  }

  /**
   * BIL-RAU-T-2 (design.md §5, DD-4): the discontinuation write, extracted from
   * `createResultGeneralInformation` (originally inline at `results.service.ts:832-896`) so
   * `updateBilateralGeneralInfo` (T-6) can call the same code inside its own transaction. Both
   * branches moved as-is — only the repository calls now go through the manager-aware wrappers
   * T-1 added (`findOneDiscontinuedOption` / `updateDiscontinuedOption` / `saveDiscontinuedOption`,
   * plus a trailing `manager` on `inactiveData` / `replaceForResult`), so an absent `manager`
   * behaves exactly like the inherited `findOne` / `update` / `save` did before.
   */
  private async applyInnovationDiscontinuation(
    resultId: number,
    answer: InnovationDiscontinuationAnswer,
    userId: number,
    manager?: EntityManager,
  ): Promise<void> {
    const isInnovationType =
      answer.resultTypeId == 7 || answer.resultTypeId == 2;

    if (answer.isDiscontinued && isInnovationType) {
      await this._resultsInvestmentDiscontinuedOptionRepository.inactiveData(
        answer.discontinuedOptions.map(
          (el) => el.investment_discontinued_option_id,
        ),
        resultId,
        userId,
        manager,
      );
      for (const i of answer.discontinuedOptions) {
        const res =
          await this._resultsInvestmentDiscontinuedOptionRepository.findOneDiscontinuedOption(
            {
              result_id: resultId,
              investment_discontinued_option_id:
                i.investment_discontinued_option_id,
            },
            manager,
          );

        if (res) {
          await this._resultsInvestmentDiscontinuedOptionRepository.updateDiscontinuedOption(
            res.results_investment_discontinued_option_id,
            {
              is_active: i.is_active,
              description: i?.description,
              last_updated_by: userId,
            },
            manager,
          );
        } else {
          await this._resultsInvestmentDiscontinuedOptionRepository.saveDiscontinuedOption(
            {
              result_id: resultId,
              investment_discontinued_option_id:
                i.investment_discontinued_option_id,
              description: i?.description,
              created_by: userId,
              last_updated_by: userId,
            },
            manager,
          );
        }
      }

      // P2-3292 Step 3: where this innovation continued. It rides the discontinuation save on
      // purpose — the statement only exists while the result is discontinued, so the same
      // answer that creates it is the one that must retire it.
      await this._resultInnovationMergeSplitRepository.replaceForResult(
        resultId,
        answer.mergeSplitTargets ?? [],
        userId,
        manager,
      );
    } else if (isInnovationType) {
      await this._resultsInvestmentDiscontinuedOptionRepository.inactiveData(
        [],
        resultId,
        userId,
        manager,
      );

      // No longer discontinued: the merge/split statement goes with it. Passing an empty set
      // deactivates the rows, it does not delete them, so re-answering "yes" brings them back.
      await this._resultInnovationMergeSplitRepository.replaceForResult(
        resultId,
        [],
        userId,
        manager,
      );
    }
  }

  /**
   * Blocks duplicate titles among active results within the same reporting version.
   * The same title may exist on another version (same result_code lineage, different id).
   * When updating general information, pass excludeResultId so the row can keep its title.
   */
  private async assertUniqueActiveResultTitle(
    rawTitle: string | undefined,
    versionId: number,
    excludeResultId?: number,
  ): Promise<string> {
    const trimmed = (rawTitle ?? '').trim();
    if (!trimmed) {
      return '';
    }
    const existing = await this.findActiveResultByExactTitle(
      trimmed,
      versionId,
    );
    if (
      existing?.id &&
      (excludeResultId === undefined || existing.id !== excludeResultId)
    ) {
      throw {
        response: {},
        message: 'A result with this title already exists.',
        status: HttpStatus.CONFLICT,
      };
    }
    return trimmed;
  }

  /**
   * Lightweight uniqueness check for the result creator UI.
   * Uses the same MySQL criteria as assertUniqueActiveResultTitle / create.
   */
  async checkTitleUniqueness(
    title: string,
    excludeResultId?: number,
  ): Promise<returnFormatService | returnErrorDto> {
    try {
      const version = await this._versioningService.$_findActivePhase(
        AppModuleIdEnum.REPORTING,
      );
      if (!version) {
        throw this._handlersError.returnErrorRes({
          error: version,
          debug: true,
        });
      }

      const trimmed = (title ?? '').trim();
      if (!trimmed) {
        return {
          response: { isUnique: true, existing: null },
          message: 'Empty title is treated as unique',
          status: HttpStatus.OK,
        };
      }

      const existing = await this.findActiveResultByExactTitle(
        trimmed,
        version.id,
      );
      const conflicts = Boolean(
        existing?.id &&
          (excludeResultId === undefined || existing.id !== excludeResultId),
      );

      return {
        response: {
          isUnique: !conflicts,
          existing: conflicts
            ? {
                id: existing.id,
                result_code: existing.result_code,
                title: existing.title,
                version_id: existing.version_id,
              }
            : null,
        },
        message: conflicts
          ? 'A result with this title already exists.'
          : 'Title is unique for the active reporting phase.',
        status: HttpStatus.OK,
      };
    } catch (error) {
      return this._handlersError.returnErrorRes({ error, debug: true });
    }
  }

  async createOwnerResult(
    createResultDto: CreateResultDto,
    user: TokenDto,
    isAdmin?: boolean,
    versionId?: number,
    source?: SourceEnum,
  ): Promise<returnFormatResult | returnErrorDto> {
    try {
      if (
        !createResultDto?.result_name ||
        !createResultDto?.initiative_id ||
        !createResultDto?.result_type_id ||
        !createResultDto?.result_level_id
      ) {
        throw this._handlersError.returnErrorRes({
          error: new Error(
            'Missing data: Result name, Initiative or Result type',
          ),
          debug: true,
        });
      }

      if (createResultDto?.result_type_id == 3) {
        throw {
          response: createResultDto?.result_type_id,
          message: 'Result type not allowed',
          status: HttpStatus.BAD_REQUEST,
        };
      }

      const initiative = await this._clarisaInitiativesRepository.findOne({
        where: { id: createResultDto.initiative_id },
      });
      if (!initiative) {
        throw {
          response: {},
          message: 'Initiative Not Found',
          status: HttpStatus.NOT_FOUND,
        };
      }

      const resultByLevel =
        await this._resultByLevelRepository.getByTypeAndLevel(
          createResultDto.result_level_id,
          createResultDto.result_type_id,
        );
      const resultLevel = await this._resultLevelRepository.findOne({
        where: { id: createResultDto.result_level_id },
      });
      const resultType = await this._resultTypesService.findOneResultType(
        createResultDto.result_type_id,
      );
      if (!resultLevel) {
        throw {
          response: {},
          message: 'Result Level not found',
          status: HttpStatus.NOT_FOUND,
        };
      }

      if (resultType.status >= 300) {
        throw this._handlersError.returnErrorRes({
          error: resultType,
          debug: true,
        });
      }

      if (!resultByLevel) {
        throw {
          response: {},
          message: 'The type or level is not compatible',
          status: HttpStatus.BAD_REQUEST,
        };
      }

      const rl: ResultLevel = <ResultLevel>resultLevel;
      const rt: ResultType = <ResultType>resultType.response;

      const version = await this._versioningService.$_findActivePhase(
        AppModuleIdEnum.REPORTING,
      );
      if (!version) {
        throw this._handlersError.returnErrorRes({
          error: version,
          debug: true,
        });
      }

      const year: Year = await this._yearRepository.findOne({
        where: { active: true },
      });
      if (!year) {
        throw {
          response: {},
          message: 'Active year Not Found',
          status: HttpStatus.NOT_FOUND,
        };
      }

      const targetVersionId =
        isAdmin != undefined && Boolean(isAdmin) && versionId
          ? versionId
          : version.id;

      const trimmedCreateTitle = await this.assertUniqueActiveResultTitle(
        createResultDto.result_name,
        targetVersionId,
      );

      const last_code = await this._resultRepository.getLastResultCode();
      const saveResult: Partial<Result> = {
        created_by: user.id,
        last_updated_by: user.id,
        result_type_id: rt.id,
        version_id: targetVersionId,
        title:
          trimmedCreateTitle.length > 0
            ? trimmedCreateTitle
            : createResultDto.result_name,
        reported_year_id: year.year,
        result_level_id: rl.id,
        result_code: last_code + 1,
      };

      if (source) {
        saveResult['source'] = source;
      }

      const trimmedDescription =
        typeof createResultDto.description === 'string'
          ? createResultDto.description.trim()
          : '';
      if (trimmedDescription) {
        saveResult.description = trimmedDescription;
      }

      const newResultHeader: Result =
        await this._resultRepository.save(saveResult);

      const resultByInitiative = await this._resultByInitiativesRepository.save(
        {
          created_by: newResultHeader.created_by,
          initiative_id: initiative.id,
          initiative_role_id: 1,
          result_id: newResultHeader.id,
        },
      );

      await this._resultInitiativeBudgetRepository.save({
        result_initiative_id: resultByInitiative.id,
        created_by: user.id,
        last_updated_by: user.id,
      });

      await this.insertResultIntoElastic(newResultHeader);

      return {
        response: newResultHeader,
        message: 'The Result has been created successfully',
        status: HttpStatus.CREATED,
      };
    } catch (error) {
      return this._handlersError.returnErrorRes({ error });
    }
  }

  private async insertResultIntoElastic(newResultHeader: Result) {
    const toAddFromElastic = await this.findAllSimplified(
      newResultHeader.id.toString(),
    );

    if (toAddFromElastic.status !== HttpStatus.OK) {
      this._logger.warn(
        `the result #${newResultHeader.id} could not be found to be inserted in the elastic search`,
      );
    } else {
      try {
        const elasticOperations = [
          new ElasticOperationDto('PATCH', toAddFromElastic.response[0]),
        ];

        const elasticJson = this._elasticService.getBulkElasticOperationResults(
          process.env.ELASTIC_DOCUMENT_NAME,
          elasticOperations,
        );

        await this._elasticService.sendBulkOperationToElastic(elasticJson);
      } catch (_error) {
        this._logger.warn(
          `the elastic upload failed for the result #${newResultHeader.id}`,
        );
      }
    }
  }

  /**
   * ! endpoint getAllInstitutions
   * @returns
   */
  async getAllInstitutions() {
    try {
      const entities =
        await this._clarisaInstitutionsRepository.getAllInstitutions();
      if (!entities.length) {
        throw {
          response: {},
          message: 'Institutions Not Found',
          status: HttpStatus.NOT_FOUND,
        };
      }

      return {
        response: entities,
        message: 'Successful response',
        status: HttpStatus.OK,
      };
    } catch (error) {
      return this._handlersError.returnErrorRes({ error, debug: true });
    }
  }

  async getChildlessInstitutionTypes() {
    try {
      const institutionTypes =
        await this._clarisaInstitutionsTypeRepository.getChildlessInstitutionTypes();
      return {
        response: institutionTypes,
        message: 'Successful response',
        status: HttpStatus.OK,
      };
    } catch (error) {
      return this._handlersError.returnErrorRes({ error, debug: true });
    }
  }

  async getAllInstitutionsType(legacy?: boolean) {
    try {
      const entities =
        await this._clarisaInstitutionsTypeRepository.getInstitutionsType(
          legacy,
        );
      if (!entities.length) {
        throw {
          response: {},
          message: 'Institutions Type Not Found',
          status: HttpStatus.NOT_FOUND,
        };
      }

      return {
        response: entities,
        message: 'Successful response',
        status: HttpStatus.OK,
      };
    } catch (error) {
      return this._handlersError.returnErrorRes({ error, debug: true });
    }
  }

  /**
   * PAU-R-2 admin check for the QA lock in `createResultGeneralInformation`, failing CLOSED: only a
   * proven active global admin gets through. No user / no usable `user.id`, or an admin lookup that
   * throws (DB error, deadlock, dropped connection), is a non-admin, so the caller answers 409. The
   * method's generic catch would otherwise turn the raw error into a 500.
   */
  private async isGlobalAdminForQaLock(rawUserId: unknown): Promise<boolean> {
    const userId = Number(rawUserId);
    if (!Number.isInteger(userId) || userId <= 0) return false;
    try {
      return await isActiveGlobalAdmin(this._dataSource, userId);
    } catch (error) {
      this._logger.warn(
        `QA lock admin check failed, treated as non-admin: ${(error as Error)?.message}`,
      );
      return false;
    }
  }

  /**
   * Create a new result general information
   * @param resultGeneralInformation
   * @param user
   */
  async createResultGeneralInformation(
    resultGeneralInformation: CreateGeneralInformationResultDto,
    user: TokenDto,
  ) {
    try {
      const {
        gender_impact_area_id,
        climate_impact_area_id,
        nutrition_impact_area_id,
        environmental_biodiversity_impact_area_id,
        poverty_impact_area_id,
      } = resultGeneralInformation;
      const result = await this._resultRepository.getResultById(
        resultGeneralInformation.result_id,
      );
      if (!result) {
        throw {
          response: {},
          message: 'The result does not exist',
          status: HttpStatus.NOT_FOUND,
        };
      }
      // QA review lock: while QA holds the result, nothing in it may change (same predicate as
      // the unsubmit guard). Checked before any lookup or write. A global admin is let through
      // (PAU-R-2); the admin check runs only when locked and fails closed (isGlobalAdminForQaLock).
      if (
        isResultUnderQaReview(result) &&
        !(await this.isGlobalAdminForQaLock(user?.id))
      ) {
        throw {
          response: {},
          message: RESULT_UNDER_QA_REVIEW_EDIT_MESSAGE,
          status: HttpStatus.CONFLICT,
        };
      }
      const resultType = await this._resultTypesService.findOneResultType(
        resultGeneralInformation.result_type_id,
      );
      if (resultType.status >= 300) {
        throw this._handlersError.returnErrorRes({
          error: resultType,
          debug: true,
        });
      }

      const resultByLevel =
        await this._resultByLevelRepository.getByTypeAndLevel(
          resultGeneralInformation.result_level_id,
          resultGeneralInformation.result_type_id,
        );
      if (!resultByLevel) {
        throw {
          response: {},
          message: 'The type or level is not compatible',
          status: HttpStatus.BAD_REQUEST,
        };
      }

      const genderTag = await this._genderTagRepository.findOne({
        where: { id: resultGeneralInformation.gender_tag_id },
      });
      if (!genderTag) {
        throw {
          response: {},
          message: 'The Gender tag does not exist',
          status: HttpStatus.NOT_FOUND,
        };
      }

      const resultImpactAreaScores: Partial<ResultImpactAreaScore>[] = [];

      if (Number(genderTag?.id) === 3 && !isEmpty(gender_impact_area_id)) {
        await this._resultImpactAreaScoresService.validateImpactAreaScores(
          gender_impact_area_id,
          resultImpactAreaScores,
        );
      }

      const climateTag = await this._genderTagRepository.findOne({
        where: { id: resultGeneralInformation.climate_change_tag_id },
      });
      if (!climateTag) {
        throw {
          response: {},
          message: 'The Climate change tag does not exist',
          status: HttpStatus.NOT_FOUND,
        };
      }

      if (Number(climateTag?.id) === 3 && !isEmpty(climate_impact_area_id)) {
        await this._resultImpactAreaScoresService.validateImpactAreaScores(
          climate_impact_area_id,
          resultImpactAreaScores,
        );
      }

      const nutritionTag = await this._genderTagRepository.findOne({
        where: { id: resultGeneralInformation.nutrition_tag_level_id },
      });
      if (!nutritionTag) {
        throw {
          response: {},
          message: 'The Nutrition tag does not exist',
          status: HttpStatus.NOT_FOUND,
        };
      }

      if (
        Number(nutritionTag?.id) === 3 &&
        !isEmpty(nutrition_impact_area_id)
      ) {
        await this._resultImpactAreaScoresService.validateImpactAreaScores(
          nutrition_impact_area_id,
          resultImpactAreaScores,
        );
      }

      const environmentalBiodiversityTag =
        await this._genderTagRepository.findOne({
          where: {
            id: resultGeneralInformation.environmental_biodiversity_tag_level_id,
          },
        });
      if (!environmentalBiodiversityTag) {
        throw {
          response: {},
          message: 'The Environmental or/and biodiversity tag does not exist',
          status: HttpStatus.NOT_FOUND,
        };
      }

      if (
        Number(environmentalBiodiversityTag?.id) === 3 &&
        !isEmpty(environmental_biodiversity_impact_area_id)
      ) {
        await this._resultImpactAreaScoresService.validateImpactAreaScores(
          environmental_biodiversity_impact_area_id,
          resultImpactAreaScores,
        );
      }

      const povertyTag = await this._genderTagRepository.findOne({
        where: { id: resultGeneralInformation.poverty_tag_level_id },
      });
      if (!povertyTag) {
        throw {
          response: {},
          message: 'The Poverty tag does not exist',
          status: HttpStatus.NOT_FOUND,
        };
      }

      if (Number(povertyTag?.id) === 3 && !isEmpty(poverty_impact_area_id)) {
        await this._resultImpactAreaScoresService.validateImpactAreaScores(
          poverty_impact_area_id,
          resultImpactAreaScores,
        );
      }

      if (resultGeneralInformation.institutions.length) {
        const validInstitutions =
          await this._clarisaInstitutionsRepository.getValidInstitution(
            resultGeneralInformation.institutions,
          );

        const isValidInst: any[] = validInstitutions.filter(
          (el) => el.valid === '0',
        );
        if (isValidInst.length) {
          throw {
            response: isValidInst,
            message: 'Institutions do not exist that are intended to assign',
            status: HttpStatus.BAD_REQUEST,
          };
        }
      }

      if (resultGeneralInformation.institutions_type.length) {
        const validInstitutionType =
          await this._clarisaInstitutionsTypeRepository.getValidInstitutionType(
            resultGeneralInformation.institutions_type,
          );
        const isValidInstType: any[] = validInstitutionType.filter(
          (el) => el.valid === '0',
        );
        if (isValidInstType.length) {
          throw {
            response: isValidInstType,
            message:
              'Institutions type do not exist that are intended to assign',
            status: HttpStatus.BAD_REQUEST,
          };
        }
      }

      if (!resultGeneralInformation.is_krs) {
        resultGeneralInformation.krs_url = null;
      }

      const version = await this._versioningService.$_findActivePhase(
        AppModuleIdEnum.REPORTING,
      );
      if (!version) {
        throw this._handlersError.returnErrorRes({
          error: version,
          debug: true,
        });
      }
      // P2-3597: the duplicate-title check has to run BEFORE the first write of this method.
      // It used to sit further down, after the discontinuation block had already committed six
      // writes with no transaction around them, so a 409 left the result half-answered: the
      // reason the person ticked was stored while the screen said nothing had been saved.
      // Everything above this line is read-only, so validating here means a rejected save
      // leaves the result exactly as it was. `createOwnerResult` already validates first.
      const trimmedGeneralTitle = await this.assertUniqueActiveResultTitle(
        resultGeneralInformation.result_name,
        result.version_id,
        result.id,
      );

      // BIL-RAU-T-2 (design.md §5, DD-4): moved into `applyInnovationDiscontinuation`, called
      // here at the same point (after the P2-3597 title check, before any other write), with no
      // `manager` — the same non-transactional behavior as before.
      await this.applyInnovationDiscontinuation(
        result.id,
        {
          resultTypeId: result.result_type_id,
          isDiscontinued: resultGeneralInformation?.is_discontinued,
          discontinuedOptions: resultGeneralInformation.discontinued_options,
          mergeSplitTargets: resultGeneralInformation.merge_split_targets,
        },
        user.id,
      );

      let leadContactPersonId: number = null;

      if (resultGeneralInformation.lead_contact_person_data?.mail) {
        if (this._adUserService) {
          const adUser = await this._adUserService.resolveOrCreateContact(
            resultGeneralInformation.lead_contact_person_data.mail,
            resultGeneralInformation.lead_contact_person_data,
          );
          leadContactPersonId = adUser?.id ?? null;
        } else {
          this._logger.warn(
            'AdUserService not available, skipping lead_contact_person_data processing',
          );
        }
      }

      const updateResult = await this._resultRepository.save({
        id: result.id,
        is_discontinued: resultGeneralInformation?.is_discontinued,
        title:
          trimmedGeneralTitle.length > 0
            ? trimmedGeneralTitle
            : resultGeneralInformation.result_name,
        result_type_id: resultByLevel.result_type_id,
        result_level_id: resultByLevel.result_level_id,
        description: resultGeneralInformation.result_description,
        gender_tag_level_id: resultGeneralInformation.gender_tag_id
          ? genderTag.id
          : null,
        gender_impact_area_id: null,
        climate_change_tag_level_id:
          resultGeneralInformation.climate_change_tag_id ? climateTag.id : null,
        climate_impact_area_id: null,
        nutrition_tag_level_id: resultGeneralInformation.nutrition_tag_level_id
          ? nutritionTag.id
          : null,
        nutrition_impact_area_id: null,
        environmental_biodiversity_tag_level_id:
          resultGeneralInformation.environmental_biodiversity_tag_level_id
            ? environmentalBiodiversityTag.id
            : null,
        environmental_biodiversity_impact_area_id: null,
        poverty_tag_level_id: resultGeneralInformation.poverty_tag_level_id
          ? povertyTag.id
          : null,
        poverty_impact_area_id: null,
        krs_url: resultGeneralInformation.krs_url,
        is_krs: resultGeneralInformation.is_krs,
        last_updated_by: user.id,
        lead_contact_person: resultGeneralInformation.lead_contact_person,
        lead_contact_person_id: leadContactPersonId,
        status_id: resolveDiscontinuationStatus(
          result.result_type_id,
          resultGeneralInformation?.is_discontinued,
          result.status_id,
        ),
      });

      await this._resultImpactAreaScoresService.create(
        result.id,
        resultImpactAreaScores,
        'impact_area_score_id',
        { userId: user.id },
      );

      const toAddFromElastic = await this.findAllSimplified(
        updateResult.id.toString(),
      );

      if (toAddFromElastic.status !== HttpStatus.OK) {
        this._logger.warn(
          `the result #${updateResult.id} could not be found to be updated in the elastic search`,
        );
      } else {
        try {
          const elasticOperations = [
            new ElasticOperationDto('PATCH', toAddFromElastic.response[0]),
          ];

          const elasticJson =
            this._elasticService.getBulkElasticOperationResults(
              process.env.ELASTIC_DOCUMENT_NAME,
              elasticOperations,
            );

          await this._elasticService.sendBulkOperationToElastic(elasticJson);
        } catch (_error) {
          this._logger.warn(
            `the elastic update failed for the result #${updateResult.id}`,
          );
        }
      }

      const institutions =
        await this._resultByIntitutionsRepository.updateInstitutions(
          resultGeneralInformation.result_id,
          resultGeneralInformation.institutions,
          user.id,
          false,
          [InstitutionRoleEnum.ACTOR],
        );
      const saveInstitutions: ResultsByInstitution[] = [];
      for (
        let index = 0;
        index < resultGeneralInformation.institutions.length;
        index++
      ) {
        const isInstitutions =
          await this._resultByIntitutionsRepository.getResultByInstitutionExists(
            resultGeneralInformation.result_id,
            resultGeneralInformation.institutions[index].institutions_id,
            InstitutionRoleEnum.ACTOR,
          );
        if (!isInstitutions) {
          const institutionsNew: ResultsByInstitution =
            new ResultsByInstitution();
          institutionsNew.created_by = user.id;
          institutionsNew.institution_roles_id = 1;
          institutionsNew.institutions_id =
            resultGeneralInformation.institutions[index].institutions_id;
          institutionsNew.last_updated_by = user.id;
          institutionsNew.result_id = resultGeneralInformation.result_id;
          institutionsNew.is_active = true;
          saveInstitutions.push(institutionsNew);
        }
      }
      const updateInstitutions =
        await this._resultByIntitutionsRepository.save(saveInstitutions);

      const institutionsType =
        await this._resultByIntitutionsTypeRepository.updateInstitutionsType(
          resultGeneralInformation.result_id,
          resultGeneralInformation.institutions_type,
          true,
          user.id,
        );
      const saveInstitutionsType: ResultsByInstitutionType[] = [];
      for (
        let index = 0;
        index < resultGeneralInformation.institutions_type.length;
        index++
      ) {
        const institutionsType =
          await this._resultByIntitutionsTypeRepository.getResultByInstitutionTypeExists(
            resultGeneralInformation.result_id,
            resultGeneralInformation.institutions_type[index]
              .institutions_type_id,
            true,
          );
        if (!institutionsType) {
          const institutionsTypeNew: ResultsByInstitutionType =
            new ResultsByInstitutionType();
          institutionsTypeNew.created_by = user.id;
          institutionsTypeNew.institution_roles_id = 1;
          institutionsTypeNew.institution_types_id =
            resultGeneralInformation.institutions_type[
              index
            ].institutions_type_id;
          institutionsTypeNew.last_updated_by = user.id;
          institutionsTypeNew.results_id = resultGeneralInformation.result_id;
          institutionsTypeNew.is_active = true;
          saveInstitutionsType.push(institutionsTypeNew);
        }
      }

      await this._resultByIntitutionsTypeRepository.save(saveInstitutionsType);
      return {
        response: {
          updateResult,
          institutions: {
            institutions,
            updateInstitutions,
          },
          institutionsType: {
            institutionsType,
            saveInstitutionsType,
          },
        },
        message: `Updated the general information of result ${resultGeneralInformation.result_id}`,
        status: HttpStatus.OK,
      };
    } catch (error) {
      return this._handlersError.returnErrorRes({ error, debug: true });
    }
  }

  /**
   * !dIMPORTANTE REVISAR
   * @param resultId
   * @returns
   */

  /**
   * P2-3946 — who may delete a result: an Admin (any result), the Lead / Co-Lead / Coordinator of
   * the result's owner Science Program (`validationRolePermissions` already treats Admin as
   * allowed), or a Center User (role 9) of the result's lead Center. Members and anyone else: 403.
   */
  private async assertCanDeleteResult(
    user: TokenDto,
    resultId: number,
  ): Promise<void> {
    const hasProgramRole =
      await this._roleByUserRepository.validationRolePermissions(
        user.id,
        resultId,
        [RoleEnum.ADMIN, RoleEnum.LEAD, RoleEnum.CO_LEAD, RoleEnum.COORDINATOR],
      );
    if (hasProgramRole) return;

    const centers =
      await this._resultsCenterRepository.getAllResultsCenterByResultId(
        resultId,
      );
    const leadCenter = (centers ?? []).find(
      (center) => Number(center?.is_leading_result) === 1,
    );
    if (leadCenter?.code) {
      const isCenterUser =
        await this._roleByUserRepository.validationCenterPermissions(
          user.id,
          String(leadCenter.code),
        );
      if (isCenterUser) return;
    }

    throw {
      response: {},
      message:
        "Only an Admin, the Lead, Co-Lead or Coordinator of the result's program, or a Center User of its lead center can delete a result.",
      status: HttpStatus.FORBIDDEN,
    };
  }

  async deleteResult(resultId: number, user: TokenDto, justification?: string) {
    try {
      const result: Result = await this._resultRepository.findOne({
        where: { id: resultId },
      });
      if (!result) {
        throw {
          response: {},
          message: 'The result does not exist',
          status: HttpStatus.NOT_FOUND,
        };
      }

      await this.assertCanDeleteResult(user, result.id);

      if (result.status_id == 2)
        throw this._returnResponse.format({
          message: 'Is already Quality Assessed',
          statusCode: HttpStatus.BAD_REQUEST,
          response: result,
        });

      await this._resultDeletionAuditService.recordDeletion({
        resultId: result.id,
        userId: user.id,
        deletionSource: ResultDeletionAuditSource.ResultsModule,
        justification,
      });

      result.is_active = false;

      await this._resultRepository.save(result);

      if (result?.legacy_id) {
        await this._resultLegacyRepository.update(result.legacy_id, {
          is_migrated: false,
        });
      }

      await this._resultByInitiativesRepository.logicalElimination(resultId);
      await this._resultByIntitutionsTypeRepository.logicalElimination(
        result.id,
      );
      await this._resultByIntitutionsRepository.logicalElimination(result.id);
      await this._resultByEvidencesRepository.logicalElimination(result.id);
      await this._resultValidationRepository.inactiveOldInserts(result.id);
      const toUpdateFromElastic = await this.findAllSimplified(
        result.id.toString(),
        true,
      );

      if (result.result_type_id == 6) {
        const { result_knowledge_product_id: kpId } =
          await this._resultKnowledgeProductRepository.findOne({
            where: { results_id: result.id },
          });
        await this._resultsKnowledgeProductAltmetricRepository.statusElement(
          kpId,
          false,
        );
        await this._resultsKnowledgeProductAuthorRepository.statusElement(
          kpId,
          false,
        );
        await this._resultsKnowledgeProductInstitutionRepository.statusElement(
          kpId,
          false,
        );
        await this._resultsKnowledgeProductKeywordRepository.statusElement(
          kpId,
          false,
        );
        await this._resultsKnowledgeProductMetadataRepository.statusElement(
          kpId,
          false,
        );
        await this._resultsKnowledgeProductFairScoreRepository.statusElement(
          kpId,
          false,
        );
        await this._resultKnowledgeProductRepository.statusElement(kpId, false);
      }

      if (toUpdateFromElastic.status !== HttpStatus.OK) {
        this._logger.warn(
          `the result #${result.id} could not be found to be deleted in the elastic search`,
        );
      } else {
        try {
          const elasticOperations = [
            new ElasticOperationDto('DELETE', toUpdateFromElastic.response[0]),
          ];

          const elasticJson =
            this._elasticService.getBulkElasticOperationResults(
              process.env.ELASTIC_DOCUMENT_NAME,
              elasticOperations,
            );

          await this._elasticService.sendBulkOperationToElastic(elasticJson);
          await this._logRepository.createLog(result, user, Actions.DELETE, {
            class: ResultsService.name,
            method: `deleteResult`,
          });
        } catch (_error) {
          this._logger.warn(
            `the elastic removal failed for the result #${result.id}`,
          );
        }
      }

      return {
        response: result,
        message: 'The result has been successfully deleted',
        status: HttpStatus.OK,
      };
    } catch (error) {
      return this._handlersError.returnErrorRes({ error });
    }
  }

  async findAll() {
    try {
      const result = await this._customResultRepository.AllResults();

      if (!result.length) {
        throw {
          response: {},
          message: 'Results Not Found',
          status: HttpStatus.NOT_FOUND,
        };
      }

      return {
        response: result,
        message: 'Successful response',
        status: HttpStatus.OK,
      };
    } catch (error) {
      return this._handlersError.returnErrorRes({ error, debug: true });
    }
  }

  async findForElasticSearch(documentName: string, id?: string) {
    return this._elasticService.findForElasticSearch(documentName, id);
  }

  async findAllSimplified(id?: string, allowDeleted = false) {
    try {
      const result = await this._customResultRepository.resultsForElasticSearch(
        id,
        allowDeleted,
      );

      if (!result.length) {
        throw {
          response: {},
          message: 'Results Not Found',
          status: HttpStatus.NOT_FOUND,
        };
      }

      return {
        response: result,
        message: 'Successful response',
        status: HttpStatus.OK,
      };
    } catch (error) {
      return this._handlersError.returnErrorRes({ error, debug: true });
    }
  }

  async findResultById(
    id: number,
  ): Promise<returnFormatResult | returnErrorDto> {
    try {
      const result: Result =
        await this._customResultRepository.getResultById(id);

      if (!result) {
        throw {
          response: {},
          message: 'Results Not Found',
          status: HttpStatus.NOT_FOUND,
        };
      }

      return {
        response: result,
        message: 'Successful response',
        status: HttpStatus.OK,
      };
    } catch (error) {
      return this._handlersError.returnErrorRes({ error, debug: true });
    }
  }

  async findAllByRole(userId: number, initiativeCode?: string) {
    try {
      let result: any[] =
        await this._customResultRepository.AllResultsByRoleUserAndInitiative(
          userId,
          undefined,
          initiativeCode,
        );

      const entity_init_map = await this._initiativeEntityMapRepository.find({
        where: { initiativeId: In(result.map((item) => item.submitter_id)) },
        relations: ['entity_obj'],
      });

      const userInitiatives = await this._roleByUserRepository.find({
        where: { user: userId, active: true },
        relations: ['obj_initiative'],
      });

      const initiativesPortfolio3 = userInitiatives.filter(
        (rbu) => rbu.obj_initiative?.portfolio_id === 3,
      );

      result = result.map((item) => {
        const submitterId = Number(item.submitter_id);
        const entityMaps = entity_init_map.filter(
          (map) => map.initiativeId === item.submitter_id,
        );
        return {
          ...item,
          initiative_entity_map: buildInitiativeEntityMapPayload(
            submitterId,
            {
              acronym: item.acronym,
              entityName: item.submitter_name ?? null,
            },
            entityMaps,
          ),
          initiative_entity_user: initiativesPortfolio3,
        };
      });

      if (!result.length) {
        throw {
          response: {},
          message: 'Results Not Found',
          status: HttpStatus.NOT_FOUND,
        };
      }

      return {
        response: result,
        message: 'Successful response',
        status: HttpStatus.OK,
      };
    } catch (error) {
      return this._handlersError.returnErrorRes({ error, debug: true });
    }
  }

  async findAllByRoleFiltered(
    userId: number,
    query: Record<string, any> = {},
    authUser?: TokenDto,
  ) {
    try {
      const parseQueryBool = (v: unknown): boolean =>
        v === true || v === 'true' || v === 1 || v === '1';

      const pageNum = Number(query.page);
      const limitNum = Number(query.limit);
      const page =
        Number.isFinite(pageNum) && pageNum > 0 ? pageNum : undefined;
      const limit =
        Number.isFinite(limitNum) && limitNum > 0 ? limitNum : undefined;
      const offset = page && limit ? (page - 1) * limit : undefined;

      const toNumberArray = (val: any): number[] | undefined => {
        if (val === undefined || val === null || val === '') return undefined;
        const asArray = Array.isArray(val) ? val : String(val).split(',');
        const nums = asArray
          .map((v) => Number(v))
          .filter((n) => Number.isFinite(n));
        return nums.length ? nums : undefined;
      };

      const toStringArray = (val: any): string[] | undefined => {
        if (val === undefined || val === null || val === '') return undefined;
        const asArray = Array.isArray(val) ? val : String(val).split(',');
        const strs = asArray
          .map((v) => String(v).trim())
          .filter((s) => s.length > 0);
        return strs.length ? strs : undefined;
      };

      const initiativeCode = toStringArray(
        query.initiative ?? query.initiativeCode ?? undefined,
      );

      // Process funding_source filter: map display names to source enum values
      const fundingSourceRaw = toStringArray(
        query.funding_source ?? query.fundingSource,
      );
      const fundingSource = fundingSourceRaw
        ?.map((fs) => {
          const normalized = fs.trim();
          if (normalized === 'W1/W2') return 'Result';
          if (normalized === 'W3/Bilaterals') return 'API';
          return null;
        })
        .filter((fs) => fs !== null) as string[] | undefined;

      const title = query.title ? String(query.title).trim() : undefined;

      const filterMyCreated = parseQueryBool(query.filter_created_by_me);
      const filterMySubmitted = parseQueryBool(query.filter_submitted_by_me);
      const useMyActivity =
        authUser?.id != null && (filterMyCreated || filterMySubmitted);

      const filters = {
        initiativeCode,
        versionId: toNumberArray(
          query.phase ?? query.version_id ?? query.versionId,
        ),
        submitterId: toNumberArray(query.submitter ?? query.submitter_id),
        resultTypeId: toNumberArray(
          query.result_type ?? query.result_type_id ?? query.type,
        ),
        portfolioId: toNumberArray(
          query.portfolio ?? query.portfolio_id ?? query.portfolioId,
        ),
        statusId: toNumberArray(query.status_id ?? query.status),
        fundingSource,
        title: title && title.length > 0 ? title : undefined,
        ...(useMyActivity
          ? {
              myActivityUserId: authUser.id,
              filterMyCreated,
              filterMySubmitted,
            }
          : {}),
      };

      const repoRes =
        await this._customResultRepository.AllResultsByRoleUserAndInitiativeFiltered(
          userId,
          filters,
          undefined,
          limit !== undefined ? { limit, offset: offset ?? 0 } : undefined,
        );
      let result: any[] = repoRes.results ?? [];
      const total = repoRes.total ?? result.length;

      const entity_init_map = await this._initiativeEntityMapRepository.find({
        where: { initiativeId: In(result.map((item) => item.submitter_id)) },
        relations: ['entity_obj'],
      });

      const userInitiatives = await this._roleByUserRepository.find({
        where: { user: userId, active: true },
        relations: ['obj_initiative'],
      });

      const initiativesPortfolio3 = userInitiatives.filter(
        (rbu) => rbu.obj_initiative?.portfolio_id === 3,
      );

      result = result.map((item) => {
        const submitterId = Number(item.submitter_id);
        const entityMaps = entity_init_map.filter(
          (map) => map.initiativeId === item.submitter_id,
        );
        return {
          ...item,
          initiative_entity_map: buildInitiativeEntityMapPayload(
            submitterId,
            {
              acronym: item.acronym,
              entityName: item.submitter_name ?? null,
            },
            entityMaps,
          ),
          initiative_entity_user: initiativesPortfolio3,
        };
      });

      // @akili-spec changes/my-work-board
      // MWB-R-8 / MWB-DD-1 / MWB-DD-2: opt-in completeness fold on the existing filter path.
      // Flag absent/false -> untouched (no key added, no validation call) so the default payload
      // stays byte-identical (MWB-AC-8). Flag true -> compute `completeness` for eligible items
      // only (status_id 1 Editing or 8 Draft, non-IPSR-package result types), newest
      // `created_date` first, capped at MWB_COMPLETENESS_CAP per request, `validateResultById`
      // called in chunks of MWB_COMPLETENESS_CHUNK_SIZE with per-item failure isolation.
      const includeCompleteness = parseQueryBool(query.include_completeness);
      if (includeCompleteness) {
        const isEligible = (item: any): boolean =>
          (Number(item.status_id) === 1 || Number(item.status_id) === 8) &&
          Number(item.result_type_id) !== ResultTypeEnum.INNOVATION_USE_IPSR;

        const eligibleItems = result
          .filter(isEligible)
          .sort(
            (a, b) =>
              new Date(b.created_date).getTime() -
              new Date(a.created_date).getTime(),
          )
          .slice(0, MWB_COMPLETENESS_CAP);

        const completenessById = new Map<
          number,
          ReturnType<typeof foldCompleteness> | null
        >();
        const MWB_COMPLETENESS_CHUNK_SIZE = 5;

        for (
          let i = 0;
          i < eligibleItems.length;
          i += MWB_COMPLETENESS_CHUNK_SIZE
        ) {
          const chunk = eligibleItems.slice(i, i + MWB_COMPLETENESS_CHUNK_SIZE);
          const settled = await Promise.allSettled(
            chunk.map((item) =>
              this._resultValidationRepository.validateResultById(item.id),
            ),
          );
          settled.forEach((outcome, idx) => {
            const chunkItem = chunk[idx];
            if (outcome.status === 'fulfilled') {
              completenessById.set(
                chunkItem.id,
                foldCompleteness(outcome.value),
              );
            } else {
              this._logger.warn('my-work completeness failed', {
                resultId: chunkItem.id,
              });
              completenessById.set(chunkItem.id, null);
            }
          });
        }

        const eligibleIds = new Set(eligibleItems.map((item) => item.id));
        result = result.map((item) => ({
          ...item,
          completeness: eligibleIds.has(item.id)
            ? (completenessById.get(item.id) ?? null)
            : null,
        }));
      }

      if (!result.length) {
        throw {
          response: {},
          message: 'Results Not Found',
          status: HttpStatus.NOT_FOUND,
        };
      }

      return {
        response:
          limit !== undefined
            ? {
                items: result,
                meta: {
                  total,
                  page: page ?? 1,
                  limit,
                  totalPages: Math.max(1, Math.ceil(total / limit)),
                },
              }
            : { items: result },
        message: 'Successful response',
        status: HttpStatus.OK,
      };
    } catch (error) {
      return this._handlersError.returnErrorRes({ error, debug: true });
    }
  }

  private computeProgressValue(
    targetValue: number,
    actualValue: number,
  ): number {
    let progressRaw = 0;
    if (targetValue > 0) {
      progressRaw = (actualValue / targetValue) * 100;
    } else if (targetValue === 0 && actualValue > 0) {
      progressRaw = actualValue * 100;
    }

    const progressRounded = Math.round(progressRaw * 10) / 10;
    return Number.isFinite(progressRounded) ? progressRounded : 0;
  }

  private async calculateInitiativeProgress(
    initiativeCode: string,
    year: number,
  ): Promise<{ progress: number; plannedKpis: number }> {
    try {
      const indicatorContributions =
        await this._tocResultsRepository.getIndicatorContributions(
          initiativeCode.toUpperCase(),
          year,
        );

      const plannedKpis = indicatorContributions?.size ?? 0;

      let totalProgressSum = 0;
      let totalIndicatorCount = 0;

      if (indicatorContributions) {
        for (const contribution of indicatorContributions.values()) {
          const targetValue = contribution.target_value_sum ?? 0;
          const actualValue = contribution.actual_achieved_value_sum ?? 0;

          const indicatorProgress = this.computeProgressValue(
            targetValue,
            actualValue,
          );

          totalProgressSum += indicatorProgress;
          totalIndicatorCount += 1;
        }
      }

      if (totalIndicatorCount === 0) {
        return { progress: 0, plannedKpis };
      }

      const averageProgress = totalProgressSum / totalIndicatorCount;
      return {
        progress: Math.round(averageProgress * 10) / 10,
        plannedKpis,
      };
    } catch (error) {
      this._logger.warn(
        `Failed to calculate progress for ${initiativeCode}: ${error?.message}`,
      );
      return { progress: 0, plannedKpis: 0 };
    }
  }

  private buildScienceProgramBuckets(
    rows: any[],
    initiativesSeed: ClarisaInitiative[],
    userRoles: Map<number, { hasEdit: boolean }>,
    progressMap: Map<number, number>,
    plannedKpisMap?: Map<number, number>,
  ): ScienceProgramProgressResponseDto {
    const metadata = new Map<
      number,
      {
        initiativeId: number;
        initiativeCode: string;
        initiativeName: string;
        initiativeShortName?: string;
        portfolioId?: number;
        portfolioName?: string;
        portfolioAcronym?: string;
        entityTypeCode?: number;
        entityTypeName?: string;
      }
    >();

    initiativesSeed?.forEach((initiative) => {
      metadata.set(initiative.id, {
        initiativeId: initiative.id,
        initiativeCode: initiative.official_code ?? '',
        initiativeName: initiative.name ?? '',
        initiativeShortName: initiative.short_name ?? undefined,
        portfolioId: initiative.portfolio_id ?? undefined,
        portfolioName: initiative.obj_portfolio?.name ?? undefined,
        portfolioAcronym: initiative.obj_portfolio?.acronym ?? undefined,
        entityTypeCode: initiative.obj_cgiar_entity_type?.code ?? undefined,
        entityTypeName: initiative.obj_cgiar_entity_type?.name ?? undefined,
      });
    });

    const initiatives = new Map<
      number,
      {
        dto: ScienceProgramProgressDto;
        editable: boolean;
        versionsMap: Map<
          number,
          {
            version: VersionProgressDto;
            statusesMap: Map<number, StatusBreakdownDto>;
          }
        >;
      }
    >();

    const resolveMetadata = (
      initiativeId: number,
      override?: Partial<{
        initiativeCode: string;
        initiativeName: string;
        initiativeShortName?: string;
        portfolioId?: number;
        portfolioName?: string;
        portfolioAcronym?: string;
        entityTypeCode?: number;
        entityTypeName?: string;
      }>,
    ) => {
      const current = metadata.get(initiativeId);
      const merged = {
        initiativeId,
        initiativeCode:
          override?.initiativeCode ?? current?.initiativeCode ?? '',
        initiativeName:
          override?.initiativeName ?? current?.initiativeName ?? '',
        initiativeShortName:
          override?.initiativeShortName ??
          current?.initiativeShortName ??
          undefined,
        portfolioId: override?.portfolioId ?? current?.portfolioId,
        portfolioName: override?.portfolioName ?? current?.portfolioName,
        portfolioAcronym:
          override?.portfolioAcronym ?? current?.portfolioAcronym,
        entityTypeCode: override?.entityTypeCode ?? current?.entityTypeCode,
        entityTypeName: override?.entityTypeName ?? current?.entityTypeName,
      };
      metadata.set(initiativeId, merged);
      return merged;
    };

    const ensureContainer = (
      initiativeId: number,
      meta?: ReturnType<typeof resolveMetadata>,
    ) => {
      let container = initiatives.get(initiativeId);
      if (!container) {
        const info =
          meta ?? metadata.get(initiativeId) ?? resolveMetadata(initiativeId);
        container = {
          dto: {
            initiativeId,
            initiativeCode: info.initiativeCode,
            initiativeName: info.initiativeName,
            initiativeShortName: info.initiativeShortName,
            portfolioId: info.portfolioId,
            portfolioName: info.portfolioName,
            portfolioAcronym: info.portfolioAcronym,
            entityTypeCode: info.entityTypeCode,
            entityTypeName: info.entityTypeName,
            totalResults: 0,
            progress: 0,
            plannedKpis: plannedKpisMap?.get(initiativeId) ?? 0,
            replicatedResults: 0,
            newResults: 0,
            versions: [],
          },
          editable: false,
          versionsMap: new Map(),
        };
        initiatives.set(initiativeId, container);
      } else if (meta) {
        container.dto.initiativeCode =
          container.dto.initiativeCode || meta.initiativeCode;
        container.dto.initiativeName =
          container.dto.initiativeName || meta.initiativeName;
        container.dto.initiativeShortName =
          container.dto.initiativeShortName || meta.initiativeShortName;
        container.dto.portfolioId =
          container.dto.portfolioId ?? meta.portfolioId;
        container.dto.portfolioName =
          container.dto.portfolioName ?? meta.portfolioName;
        container.dto.portfolioAcronym =
          container.dto.portfolioAcronym ?? meta.portfolioAcronym;
        container.dto.entityTypeCode =
          container.dto.entityTypeCode ?? meta.entityTypeCode;
        container.dto.entityTypeName =
          container.dto.entityTypeName ?? meta.entityTypeName;
      }
      return container;
    };

    rows.forEach((row) => {
      const initiativeId = Number(row?.submitter_id);
      if (!initiativeId) {
        return;
      }

      const meta = resolveMetadata(initiativeId, {
        initiativeCode: row?.submitter ?? undefined,
        initiativeName: row?.submitter_name ?? undefined,
        initiativeShortName: row?.submitter_short_name ?? undefined,
        portfolioId:
          row?.portfolio_id !== undefined
            ? Number(row.portfolio_id)
            : undefined,
        portfolioName: row?.portfolio_name ?? undefined,
        portfolioAcronym: row?.acronym ?? undefined,
        entityTypeCode:
          row?.entity_type_code !== undefined
            ? Number(row.entity_type_code)
            : undefined,
        entityTypeName: row?.entity_type_name ?? undefined,
      });

      const container = ensureContainer(initiativeId, meta);

      const roleId =
        row?.role_id !== null && row?.role_id !== undefined
          ? Number(row.role_id)
          : undefined;
      if (
        !container.editable &&
        roleId !== undefined &&
        roleId !== RoleEnum.GUEST
      ) {
        container.editable = true;
      }

      container.dto.totalResults += 1;

      const isReplicated = Boolean(row?.is_replicated);
      if (isReplicated) {
        container.dto.replicatedResults =
          (container.dto.replicatedResults ?? 0) + 1;
      } else {
        container.dto.newResults = (container.dto.newResults ?? 0) + 1;
      }

      const versionId = Number(row?.version_id);
      const phaseName = row?.phase_name ?? '';
      const phaseYear =
        row?.phase_year !== null && row?.phase_year !== undefined
          ? Number(row.phase_year)
          : null;

      let versionContainer = container.versionsMap.get(versionId);
      if (!versionContainer) {
        versionContainer = {
          version: {
            versionId,
            phaseName,
            phaseYear,
            totalResults: 0,
            plannedKpis: plannedKpisMap?.get(initiativeId) ?? 0,
            replicatedResults: 0,
            newResults: 0,
            statuses: [],
          },
          statusesMap: new Map(),
        };
        container.versionsMap.set(versionId, versionContainer);
      }

      versionContainer.version.totalResults += 1;
      if (isReplicated) {
        versionContainer.version.replicatedResults =
          (versionContainer.version.replicatedResults ?? 0) + 1;
      } else {
        versionContainer.version.newResults =
          (versionContainer.version.newResults ?? 0) + 1;
      }

      const statusId = Number(row?.status_id);
      const statusName = row?.status_name ?? '';
      let statusContainer = versionContainer.statusesMap.get(statusId);
      if (!statusContainer) {
        statusContainer = {
          statusId,
          statusName,
          count: 0,
        };
        versionContainer.statusesMap.set(statusId, statusContainer);
      }
      statusContainer.count += 1;
    });

    metadata.forEach((_value, initiativeId) => {
      ensureContainer(initiativeId);
    });

    const sortByCode = (
      a: ScienceProgramProgressDto,
      b: ScienceProgramProgressDto,
    ) =>
      a.initiativeCode.localeCompare(b.initiativeCode, undefined, {
        numeric: true,
        sensitivity: 'base',
      });

    const mySciencePrograms: ScienceProgramProgressDto[] = [];
    const otherSciencePrograms: ScienceProgramProgressDto[] = [];

    initiatives.forEach((container) => {
      const versions: VersionProgressDto[] = Array.from(
        container.versionsMap.values(),
      ).map(({ version, statusesMap }) => {
        const statuses = Array.from(statusesMap.values()).sort(
          (a, b) => a.statusId - b.statusId,
        );
        return {
          ...version,
          statuses,
        };
      });

      versions.sort((a, b) => {
        const yearDiff = (b.phaseYear ?? 0) - (a.phaseYear ?? 0);
        if (yearDiff !== 0) {
          return yearDiff;
        }
        return b.versionId - a.versionId;
      });

      const userRole = userRoles.get(container.dto.initiativeId);
      if (userRole?.hasEdit) {
        container.editable = true;
      }

      container.dto.versions = versions;

      const hasResults = (container.dto.totalResults ?? 0) > 0;
      const calculatedProgress =
        progressMap.get(container.dto.initiativeId) ?? 0;
      container.dto.progress = calculatedProgress;
      container.dto.plannedKpis =
        plannedKpisMap?.get(container.dto.initiativeId) ?? 0;
      container.dto.totalResults = hasResults
        ? container.dto.totalResults
        : null;

      if (container.editable) {
        mySciencePrograms.push(container.dto);
      } else {
        otherSciencePrograms.push(container.dto);
      }
    });

    mySciencePrograms.sort(sortByCode);
    otherSciencePrograms.sort(sortByCode);

    return {
      mySciencePrograms,
      otherSciencePrograms,
    };
  }

  async getScienceProgramProgress(
    user: TokenDto,
    versionId?: number,
  ): Promise<
    ReturnResponseDto<ScienceProgramProgressResponseDto> | returnErrorDto
  > {
    try {
      const filters: Record<string, number | number[] | string | string[]> = {
        portfolioId: 3,
        // The exact same array reference as OSF-T-3's scope-bucket query —
        // not a re-inlined literal — so the two populations cannot diverge.
        fundingSource: W1_W2_RESULT_SOURCE_FILTER as string[],
      };

      let effectiveVersionId = versionId;
      if (
        !(
          typeof effectiveVersionId === 'number' &&
          Number.isFinite(effectiveVersionId)
        )
      ) {
        const activePhase = await this._versioningService.$_findActivePhase(
          AppModuleIdEnum.REPORTING,
        );
        if (activePhase?.id) {
          effectiveVersionId = Number(activePhase.id);
        }
      }

      if (
        typeof effectiveVersionId === 'number' &&
        Number.isFinite(effectiveVersionId)
      ) {
        filters.versionId = effectiveVersionId;
      }

      const initiativesSeed = await this._clarisaInitiativesRepository.find({
        where: {
          portfolio_id: 3,
          active: true,
          cgiar_entity_type_id: In([22, 23, 24]),
        },
        relations: ['obj_portfolio', 'obj_cgiar_entity_type'],
      });

      const userRoleMap = new Map<number, { hasEdit: boolean }>();
      if (this._roleByUserRepository) {
        const userRoles = await this._roleByUserRepository.find({
          where: { user: user.id, active: true },
        });

        userRoles.forEach((role) => {
          if (!role?.initiative_id) {
            return;
          }
          const roleId = Number(role.role);
          if (!Number.isFinite(roleId)) {
            return;
          }
          const existing = userRoleMap.get(role.initiative_id) ?? {
            hasEdit: false,
          };
          if (roleId !== RoleEnum.GUEST) {
            existing.hasEdit = true;
          }
          userRoleMap.set(role.initiative_id, existing);
        });
      }

      const { results } =
        await this._customResultRepository.AllResultsByRoleUserAndInitiativeFiltered(
          user.id,
          filters,
        );

      const activeYear = await this._yearRepository.findOne({
        where: { active: true },
        select: ['year'],
      });

      const activeYearValue = activeYear?.year
        ? Number(activeYear.year)
        : new Date().getFullYear();

      const progressMap = new Map<number, number>();
      const plannedKpisMap = new Map<number, number>();

      let plannedKpisByCodeMap = new Map<string, number>();
      try {
        if (this._tocResultsRepository?.getPlannedKpisCountMap) {
          plannedKpisByCodeMap =
            await this._tocResultsRepository.getPlannedKpisCountMap(
              activeYearValue,
            );
        }
      } catch (error) {
        this._logger.warn(
          `Failed to get planned KPIs map for year ${activeYearValue}: ${error?.message}`,
        );
      }

      const progressPromises = initiativesSeed.map(async (initiative) => {
        if (!initiative.official_code) {
          return;
        }

        const codeUpper = initiative.official_code.trim().toUpperCase();

        const { progress, plannedKpis: calculatedPlannedKpis } =
          await this.calculateInitiativeProgress(
            initiative.official_code,
            activeYearValue,
          );

        const plannedKpis =
          plannedKpisByCodeMap.get(codeUpper) ?? calculatedPlannedKpis;

        progressMap.set(initiative.id, progress);
        plannedKpisMap.set(initiative.id, plannedKpis);
      });

      await Promise.all(progressPromises);

      const response = this.buildScienceProgramBuckets(
        results ?? [],
        initiativesSeed,
        userRoleMap,
        progressMap,
        plannedKpisMap,
      );

      return {
        response: response,
        message: 'Successful response',
        status: HttpStatus.OK,
      };
    } catch (error) {
      return this._handlersError.returnErrorRes({ error, debug: true });
    }
  }

  /**
   * Similar-results list for the result creator. `type`/`limit` are optional and only narrow the
   * search; the repository caps the page on its own when no limit is given (P2-3527).
   */
  async findAllResultsLegacyNew(
    title: string,
    options?: { type?: string; limit?: number },
  ) {
    try {
      const results: DepthSearch[] =
        await this._customResultRepository.AllResultsLegacyNewByTitle(
          title,
          options,
        );
      if (!results.length) {
        throw {
          response: {},
          message: 'Results Not Found',
          status: HttpStatus.NOT_FOUND,
        };
      }

      return {
        response: results,
        message: 'Successful response',
        status: HttpStatus.OK,
      };
    } catch (error) {
      return this._handlersError.returnErrorRes({ error, debug: true });
    }
  }

  /**
   *
   * @param mapLegacy
   * @param user
   * @returns
   */
  async mapResultLegacy(mapLegacy: MapLegacy, user: TokenDto) {
    try {
      const results =
        await this._customResultRepository.findResultsLegacyNewById(
          mapLegacy.legacy_id,
        );
      if (!results.id) {
        throw {
          response: {},
          message: 'This result is already part of the PRMS reporting',
          status: HttpStatus.NOT_FOUND,
        };
      }

      const initiative = await this._clarisaInitiativesRepository.findOne({
        where: { id: mapLegacy.initiative_id },
      });
      if (!initiative) {
        throw {
          response: {},
          message: 'Initiative Not Found',
          status: HttpStatus.NOT_FOUND,
        };
      }

      const resultByLevel =
        await this._resultByLevelRepository.getByTypeAndLevel(
          mapLegacy.result_level_id,
          mapLegacy.result_type_id,
        );
      const resultLevel = await this._resultLevelRepository.findOne({
        where: { id: mapLegacy.result_level_id },
      });
      const resultType = await this._resultTypesService.findOneResultType(
        mapLegacy.result_type_id,
      );
      if (!resultLevel) {
        throw {
          response: {},
          message: 'Result Level not found',
          status: HttpStatus.NOT_FOUND,
        };
      }

      if (resultType.status >= 300) {
        throw this._handlersError.returnErrorRes({
          error: resultType,
          debug: true,
        });
      }

      if (!resultByLevel) {
        throw {
          response: {},
          message: 'The type or level is not compatible',
          status: HttpStatus.BAD_REQUEST,
        };
      }

      const version = await this._versioningService.$_findActivePhase(
        AppModuleIdEnum.REPORTING,
      );
      if (!version) {
        throw this._handlersError.returnErrorRes({
          error: version,
          debug: true,
        });
      }

      const year: Year = await this._yearRepository.findOne({
        where: { active: true },
      });
      if (!year) {
        throw {
          response: {},
          message: 'Active year Not Found',
          status: HttpStatus.NOT_FOUND,
        };
      }

      const rl: ResultLevel = <ResultLevel>resultLevel;
      const rt: ResultType = <ResultType>resultType.response;

      const legacyResult = await this._resultLegacyRepository.findOne({
        where: { legacy_id: mapLegacy.legacy_id },
      });
      legacyResult.is_migrated = true;

      const partner = await this._customResultRepository.findLegacyPartner(
        mapLegacy.legacy_id,
      );

      const last_code = await this._resultRepository.getLastResultCode();
      const newResultHeader: Result = await this._resultRepository.save({
        created_by: user.id,
        last_updated_by: user.id,
        result_type_id: rt.id,
        version_id: version.id,
        title: legacyResult.title,
        description: legacyResult.description,
        reported_year_id: year.year,
        result_level_id: rl.id,
        legacy_id: legacyResult.legacy_id,
        is_retrieved: true,
        result_code: last_code + 1,
      });

      await this._resultByInitiativesRepository.save({
        created_by: newResultHeader.created_by,
        initiative_id: initiative.id,
        initiative_role_id: 1,
        result_id: newResultHeader.id,
      });

      await this._resultLegacyRepository.save(legacyResult);

      const saveInstitutions: ResultsByInstitution[] = [];
      for (let index = 0; index < partner.length; index++) {
        const isInstitutions =
          await this._resultByIntitutionsRepository.getResultByInstitutionExists(
            newResultHeader.id,
            partner[index].clarisa_id,
            InstitutionRoleEnum.ACTOR,
          );
        if (!isInstitutions) {
          const institutionsNew: ResultsByInstitution =
            new ResultsByInstitution();
          institutionsNew.created_by = user.id;
          institutionsNew.institution_roles_id = 1;
          institutionsNew.institutions_id = partner[index].clarisa_id;
          institutionsNew.last_updated_by = user.id;
          institutionsNew.result_id = newResultHeader.id;
          institutionsNew.is_active = true;
          saveInstitutions.push(institutionsNew);
        }
      }
      const newInstitutions =
        await this._resultByIntitutionsRepository.save(saveInstitutions);

      const toRemoveFromElastic = await this.findAllSimplified(
        legacyResult.legacy_id,
      );

      const toAddFromElastic = await this.findAllSimplified(
        newResultHeader.id.toString(),
      );

      if (toRemoveFromElastic.status !== HttpStatus.OK) {
        this._logger.warn(
          `the result #${legacyResult.legacy_id} could not be found to be removed in the elastic search`,
        );
      } else if (toAddFromElastic.status !== HttpStatus.OK) {
        this._logger.warn(
          `the result #${newResultHeader.id} could not be found to be added in the elastic search`,
        );
      } else {
        try {
          const elasticOperations = [
            new ElasticOperationDto('DELETE', toRemoveFromElastic.response[0]),
            new ElasticOperationDto('PATCH', toAddFromElastic.response[0]),
          ];

          const elasticJson =
            this._elasticService.getBulkElasticOperationResults(
              process.env.ELASTIC_DOCUMENT_NAME,
              elasticOperations,
            );

          await this._elasticService.sendBulkOperationToElastic(elasticJson);
        } catch (_error) {
          this._logger.warn(
            `the elastic update failed for the result #${legacyResult.legacy_id}`,
          );
        }
      }

      return {
        response: {
          newResultHeader,
          newInstitutions,
        },
        message: 'Successful response',
        status: HttpStatus.OK,
      };
    } catch (error) {
      return this._handlersError.returnErrorRes({ error, debug: true });
    }
  }

  /**
   * Get general information of a result
   * @param resultId
   * @returns
   */
  async getGeneralInformation(
    resultId: number,
  ): Promise<ReturnResponseDto<GeneralInformationDto> | returnErrorDto> {
    try {
      const result =
        await this._resultRepository.getResultAndLevelTypeById(resultId);
      if (!result?.id) {
        throw {
          response: {},
          message: 'Results Not Found',
          status: HttpStatus.NOT_FOUND,
        };
      }
      const initiativa =
        await this._resultByInitiativesRepository.getResultByInitiativeOwnerFull(
          result.id,
        );
      const institutions =
        await this._resultByIntitutionsRepository.getResultByInstitutionActorsFull(
          result.id,
        );
      const institutionsType =
        await this._resultByIntitutionsTypeRepository.getResultByInstitutionTypeActorFull(
          result.id,
        );
      const discontinued_options =
        await this._resultsInvestmentDiscontinuedOptionRepository.find({
          where: {
            result_id: result.id,
            is_active: true,
          },
        });

      // P2-3292 Step 3. Served always, not only for innovations: the screen decides whether to
      // paint it, and an empty array is the honest answer for every other type.
      const merge_split_targets =
        await this._resultInnovationMergeSplitRepository.findActiveByResult(
          result.id,
        );

      const resultImpactAreaScores =
        await this._resultImpactAreaScoresService.find(result.id, undefined, {
          impact_area_score: true,
        });

      const ender_impact_area = resultImpactAreaScores.filter(
        (r) => r.impact_area_score.impact_area === ImpactAreaNames.GENDER,
      );
      const climate_impact_area = resultImpactAreaScores.filter(
        (r) => r.impact_area_score.impact_area === ImpactAreaNames.CLIMATE,
      );
      const nutrition_impact_area = resultImpactAreaScores.filter(
        (r) => r.impact_area_score.impact_area === ImpactAreaNames.NUTRITION,
      );
      const environmental_biodiversity_impact_area =
        resultImpactAreaScores.filter(
          (r) =>
            r.impact_area_score.impact_area === ImpactAreaNames.ENVIRONMENTAL,
        );
      const poverty_impact_area = resultImpactAreaScores.filter(
        (r) => r.impact_area_score.impact_area === ImpactAreaNames.POVERTY,
      );

      let leadContactPersonData = null;
      if (result.lead_contact_person_id && this._adUserRepository) {
        try {
          leadContactPersonData = await this._adUserRepository.findOne({
            where: { id: result.lead_contact_person_id, is_active: true },
          });
        } catch (error) {
          this._logger.warn(
            `Failed to get lead contact person data: ${error.message}`,
          );
        }
      }

      return {
        response: {
          result_id: result.id,
          is_replicated: result.is_replicated,
          initiative_id: initiativa.id,
          result_type_id: result.result_type_id,
          result_type_name: result.result_type_name,
          result_level_id: result.result_level_id,
          result_level_name: result.result_level_name,
          result_name: result.title ?? null,
          result_description: result.description ?? null,
          gender_tag_id: result.gender_tag_level_id || null,
          gender_impact_area_id: extractPropertyValues(
            ender_impact_area,
            'impact_area_score_id',
          ) as number[],
          climate_change_tag_id: result.climate_change_tag_level_id || null,
          climate_impact_area_id: extractPropertyValues(
            climate_impact_area,
            'impact_area_score_id',
          ) as number[],
          nutrition_tag_level_id: result.nutrition_tag_level_id || null,
          nutrition_impact_area_id: extractPropertyValues(
            nutrition_impact_area,
            'impact_area_score_id',
          ) as number[],
          environmental_biodiversity_tag_level_id:
            result.environmental_biodiversity_tag_level_id || null,
          environmental_biodiversity_impact_area_id: extractPropertyValues(
            environmental_biodiversity_impact_area,
            'impact_area_score_id',
          ) as number[],
          poverty_tag_level_id: result.poverty_tag_level_id || null,
          poverty_impact_area_id: extractPropertyValues(
            poverty_impact_area,
            'impact_area_score_id',
          ) as number[],
          institutions: institutions,
          institutions_type: institutionsType,
          krs_url: result.krs_url ?? null,
          is_krs: result.is_krs ? true : false,
          lead_contact_person: result.lead_contact_person ?? null,
          lead_contact_person_data: leadContactPersonData,
          phase_name: result['phase_name'],
          phase_year: result['phase_year'],
          is_discontinued: result['is_discontinued'],
          discontinued_options: discontinued_options,
          merge_split_targets: merge_split_targets ?? [],
        },
        message: 'Successful response',
        status: HttpStatus.OK,
      };
    } catch (error) {
      return this._handlersError.returnErrorRes({ error, debug: true });
    }
  }

  /**
   * `docs/specs/bilateral/review-toc-only-editing/design.md` §5.1 — Center-write guard for the
   * v1 geography entry point. `saveGeoScope` below is the shared W1/W2 method (design §5.1: "v1
   * `saveGeoScope` also serve[s] W1/W2 ... never in the shared method"), so the check lives here
   * instead and is called once, from `ResultsController.saveGeographic`, BEFORE `saveGeoScope`
   * runs. A non-bilateral (or not-found) result never reaches `BilateralAccessService` at all —
   * falsifier case (d).
   */
  async assertGeographyCenterWrite(
    resultId: number,
    user: TokenDto,
  ): Promise<void> {
    const result = await this._resultRepository.findOne({
      where: { id: resultId },
      select: ['id', 'source', 'status_id'],
    });
    if (!result || result.source !== SourceEnum.Bilateral) {
      return;
    }
    await this._bilateralAccessService.assertCenterWrite(
      { id: result.id, status_id: result.status_id },
      'geography',
      user,
    );
  }

  async saveGeoScope(createResultGeo: CreateResultGeoDto, user: TokenDto) {
    try {
      await this._resultRegionsService.create(createResultGeo);
      await this._resultCountriesService.create(createResultGeo, user);

      const toUpdateFromElastic = await this.findAllSimplified(
        createResultGeo.result_id.toString(),
      );

      if (toUpdateFromElastic.status !== HttpStatus.OK) {
        this._logger.warn(
          `the result #${createResultGeo.result_id} could not be found to be updated in the elastic search`,
        );
      } else {
        try {
          const elasticOperations = [
            new ElasticOperationDto('PATCH', toUpdateFromElastic.response[0]),
          ];

          const elasticJson =
            this._elasticService.getBulkElasticOperationResults(
              process.env.ELASTIC_DOCUMENT_NAME,
              elasticOperations,
            );

          await this._elasticService.sendBulkOperationToElastic(elasticJson);
        } catch (_error) {
          this._logger.warn(
            `the elastic update of the geoscope failed for the result #${createResultGeo.result_id}`,
          );
        }
      }

      return {
        response: createResultGeo,
        message: 'Successful response',
        status: HttpStatus.OK,
      };
    } catch (error) {
      return this._handlersError.returnErrorRes({ error, debug: true });
    }
  }

  async getGeoScope(resultId: number) {
    try {
      const result = await this._resultRepository.getResultById(resultId);

      if (!result?.id) {
        throw {
          response: {},
          message: 'Results Not Found',
          status: HttpStatus.NOT_FOUND,
        };
      }

      const regions: (ResultRegion | string)[] =
        await this._resultRegionRepository.getResultRegionByResultId(resultId);
      const countries: (ResultCountry | string)[] =
        await this._resultCountryRepository.getResultCountriesByResultId(
          resultId,
        );

      let scope = 0;
      if (
        result.geographic_scope_id == 1 ||
        result.geographic_scope_id == 2 ||
        result.geographic_scope_id == 5
      ) {
        scope = result.geographic_scope_id;
      } else if (
        result.geographic_scope_id == 3 ||
        result.geographic_scope_id == 4
      ) {
        scope = 3;
      } else if (result.geographic_scope_id == 50) {
        scope = 50;
      }
      return {
        response: {
          regions: regions,
          countries,
          geo_scope_id: scope,
          has_countries: result?.has_countries,
          has_regions: result?.has_regions,
        },
        message: 'Successful response',
        status: HttpStatus.OK,
      };
    } catch (error) {
      return this._handlersError.returnErrorRes({ error, debug: true });
    }
  }

  async getResultDataForBasicReport(
    body: BasicReportFiltersDto,
    authUser: TokenDto,
  ) {
    try {
      const filters = this._normalizeBasicReportFilters(body, authUser);
      const result =
        await this._resultRepository.getResultDataForBasicReport(filters);

      return {
        response: result,
        message: 'Successful response',
        status: HttpStatus.OK,
      };
    } catch (error) {
      if (error instanceof BadRequestException) throw error;
      return this._handlersError.returnErrorRes({ error, debug: true });
    }
  }

  async getP25ExcelRowsByResultCodes(resultCodes: number[]) {
    try {
      const uniqueCodes = [...new Set(resultCodes)].filter(
        (c) => Number.isFinite(c) && c > 0,
      );
      const result =
        await this._resultRepository.getP25ExcelRowsByResultCodes(uniqueCodes);
      return {
        response: result,
        message: 'Successful response',
        status: HttpStatus.OK,
      };
    } catch (error) {
      return this._handlersError.returnErrorRes({ error, debug: true });
    }
  }

  /**
   * Normalizes and validates basic report filters from the request body.
   * When both initDate and endDate are present, validates the range.
   */
  private _normalizeBasicReportFilters(
    body: BasicReportFiltersDto,
    authUser: TokenDto,
  ): BasicReportFiltersNormalized {
    const { initDate, endDate } = this._parseBasicReportDateRange(body);
    const phaseIds = this._extractPhaseIds(body.phases);
    const initiativeIds = body.inits
      ?.filter((i) => i.id != null)
      .map((i) => i.id);
    const initiativeCodes = body.inits
      ?.filter((i) => i.official_code != null && i.official_code !== '')
      .map((i) => i.official_code);
    const resultTypeIds = body.indicatorCategories
      ?.filter((c) => c.id != null)
      .map((c) => c.id);
    const statusIds = body.status
      ?.map((s) =>
        typeof s.status_id === 'string'
          ? Number.parseInt(s.status_id, 10)
          : s.status_id,
      )
      .filter((id) => id != null && !Number.isNaN(id));
    const portfolioIds = body.clarisaPortfolios
      ?.filter((p) => p.id != null)
      .map((p) => p.id);
    const sourceValues = body.fundingSource
      ?.map((f) => this._mapFundingSourceToSourceValue(f.name))
      .filter((s): s is 'Result' | 'API' => s != null);
    const leadCenterCodes = body.leadCenters
      ?.filter((c) => c.code != null && c.code !== '')
      .map((c) => c.code);

    const filterMyCreated = body.filterCreatedByMe === true;
    const filterMySubmitted = body.filterSubmittedByMe === true;
    const useMyActivity =
      authUser?.id != null && (filterMyCreated || filterMySubmitted);

    return {
      initDate,
      endDate,
      phaseIds: this._emptyToUndefined(phaseIds),
      searchText: this._trimmedOrUndefined(body.searchText),
      initiativeIds: this._emptyToUndefined(initiativeIds),
      initiativeCodes: this._emptyToUndefined(initiativeCodes),
      resultTypeIds: this._emptyToUndefined(resultTypeIds),
      statusIds: this._emptyToUndefined(statusIds),
      portfolioIds: this._emptyToUndefined(portfolioIds),
      sourceValues: sourceValues?.length
        ? [...new Set(sourceValues)]
        : undefined,
      leadCenterCodes: this._emptyToUndefined(leadCenterCodes),
      // @akili-spec changes/complete-metadata-export/program-full-export (PFE-R-4)
      resultIds: validateBasicReportResultIds(body.resultIds),
      ...(useMyActivity
        ? {
            myActivityUserId: authUser.id,
            filterMyCreated,
            filterMySubmitted,
          }
        : {}),
    };
  }

  private _parseBasicReportDateRange(body: BasicReportFiltersDto): {
    initDate?: string;
    endDate?: string;
  } {
    const initDate =
      body.initDate != null && body.initDate !== ''
        ? this._parseAndValidateReportDate(body.initDate, 'initDate')
        : undefined;
    const endDate =
      body.endDate != null && body.endDate !== ''
        ? this._parseAndValidateReportDate(body.endDate, 'endDate')
        : undefined;
    if (initDate != null && endDate != null && initDate > endDate) {
      throw new BadRequestException(
        'initDate must be before or equal to endDate',
      );
    }
    return { initDate, endDate };
  }

  private _extractPhaseIds(phases?: BasicReportFiltersDto['phases']): number[] {
    if (!phases?.length) return [];
    return phases
      .map((p) => (typeof p.id === 'string' ? Number.parseInt(p.id, 10) : p.id))
      .filter((id): id is number => id != null && !Number.isNaN(id));
  }

  private _mapFundingSourceToSourceValue(
    name?: string,
  ): 'Result' | 'API' | null {
    const n = (name ?? '').toLowerCase();
    if (n.includes('w1') || n.includes('w2')) return 'Result';
    if (n.includes('w3') || n.includes('bilateral')) return 'API';
    return null;
  }

  private _emptyToUndefined<T>(arr: T[] | undefined): T[] | undefined {
    return arr?.length ? arr : undefined;
  }

  private _trimmedOrUndefined(
    value: string | null | undefined,
  ): string | undefined {
    const s = value == null ? '' : String(value).trim();
    return s === '' ? undefined : s;
  }

  /**
   * Parsea y valida una fecha para el reporte básico (rango por created_date).
   * Devuelve string YYYY-MM-DD para uso en la query MySQL.
   */
  private _parseAndValidateReportDate(
    value: string | Date,
    paramName: string,
  ): string {
    const date = typeof value === 'string' ? new Date(value) : value;
    if (Number.isNaN(date.getTime())) {
      throw new BadRequestException(
        `Invalid date for ${paramName}. Use format YYYY-MM-DD.`,
      );
    }
    const y = date.getFullYear();
    const m = String(date.getMonth() + 1).padStart(2, '0');
    const d = String(date.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }

  async transformResultCode(resultCode: number, phase_id: number = null) {
    try {
      const phase = await this._versioningService.$_findPhase(phase_id);
      const result = await this._resultRepository.transformResultCode(
        resultCode,
        phase ? phase.id : null,
      );

      if (!result) {
        throw this._returnResponse.format({
          message: 'Result Not Found',
          statusCode: HttpStatus.NOT_FOUND,
          response: resultCode,
        });
      }

      return this._returnResponse.format({
        message: 'Successful response',
        statusCode: HttpStatus.OK,
        response: result,
      });
    } catch (error) {
      return this._returnResponse.format(
        error,
        !EnvironmentExtractor.isProduction(),
      );
    }
  }

  async versioningResultsById(resultId: number, user: TokenDto) {
    const { id: result_id, result_code } = await this._resultRepository.findOne(
      { where: { id: resultId } },
    );
    this._logger.verbose(
      `The versioning process of the result with id ${result_id} and code ${result_code} was started by ${user.id}: ${user.first_name} ${user.last_name}.`,
    );
  }

  /**
   * P2-3157 AC4 — review trail for a bilateral result, so a centre can read the exact
   * justification the Science Program gave when rejecting it.
   */
  async getBilateralReviewHistory(resultId: number) {
    try {
      const parsedResultId = Number(resultId);
      if (
        !parsedResultId ||
        !Number.isFinite(parsedResultId) ||
        parsedResultId <= 0
      ) {
        return this._returnResponse.format({
          message: 'The resultId parameter must be a valid positive number.',
          statusCode: HttpStatus.BAD_REQUEST,
          response: [],
        });
      }

      if (!this._resultReviewHistoryRepository) {
        this._logger.warn('ResultReviewHistoryRepository is not available');
        return this._returnResponse.format({
          message: 'Review history is not available',
          statusCode: HttpStatus.OK,
          response: [],
        });
      }

      const history =
        await this._resultReviewHistoryRepository.getReviewHistoryByResultId(
          parsedResultId,
        );

      return this._returnResponse.format({
        message: 'Review history retrieved successfully',
        statusCode: HttpStatus.OK,
        response: history ?? [],
      });
    } catch (error) {
      return this._returnResponse.format(
        error,
        !EnvironmentExtractor.isProduction(),
      );
    }
  }

  async getCenters(resultId: number) {
    try {
      const centers =
        await this._resultsCenterRepository.getAllResultsCenterByResultId(
          resultId,
        );

      return this._returnResponse.format({
        message: 'Successful response',
        statusCode: HttpStatus.OK,
        response: centers,
      });
    } catch (error) {
      return this._returnResponse.format(
        error,
        !EnvironmentExtractor.isProduction(),
      );
    }
  }

  /**
   * P2-3157 — in-app notification for a bilateral review decision (Approve / Reject).
   *
   * Recipients are the submitter plus every active Center User of the result's lead centre, so the
   * centre still learns about the decision if the original submitter is gone. BR1 of the ticket
   * forbids email for these transitions, so this deliberately does NOT consult
   * `user_notification_settings` — those flags only gate email, and filtering on them here would
   * silently suppress the in-app notification too.
   *
   * Never throws: the review decision is already committed by the time this runs.
   *
   * `reviewHistoryId` (RRC-R-13, RRC-DD-6): the `result_review_history` row saved for this decision.
   * Reject only — it is stored on BOTH the submitter and the centre notification so the panel can
   * read back THAT rejection's justification. Approve ignores it (its rows stay unlinked).
   * Omitted by older callers -> the rows are written exactly as before.
   */
  private async emitBilateralReviewNotification(
    resultId: number,
    decision: ReviewDecisionEnum,
    user: TokenDto,
    reviewHistoryId?: number,
  ): Promise<void> {
    try {
      if (!this._notificationService) {
        this._logger.warn(
          `NotificationService unavailable; skipping bilateral review notification for result ${resultId}`,
        );
        return;
      }

      const { submitterIds, centerIds } =
        await this.getBilateralReviewRecipientIds(resultId, user.id, decision);

      if (!submitterIds.length && !centerIds.length) {
        this._logger.warn(
          `No recipients resolved for bilateral review notification on result ${resultId}`,
        );
        return;
      }

      const isApprove = decision === ReviewDecisionEnum.APPROVE;
      const notificationType = isApprove
        ? NotificationTypeEnum.BILATERAL_RESULT_APPROVED
        : NotificationTypeEnum.BILATERAL_RESULT_REJECTED;
      const linkedHistoryId = isApprove ? undefined : reviewHistoryId;

      // Submitter: no stored text, so the legacy "Your Result ..." wording applies.
      if (submitterIds.length) {
        await this._notificationService.emitResultNotification(
          NotificationLevelEnum.RESULT,
          notificationType,
          submitterIds,
          user.id,
          resultId,
          undefined,
          linkedHistoryId,
        );
      }

      // Center recipients (any active role on the lead center for Approve — SACN-R-1; existing
      // Center-User-only set for Reject, unchanged): the stored text names the relationship.
      if (centerIds.length) {
        const programCode =
          await this.resolveOwnerProgramCodeForResult(resultId);
        // SACN-R-3/DD-2: Approve stores the new lead sentence recognised by its fixed tail
        // (`buildBilateralReviewDescription`); Reject keeps the legacy center wording (NDCW,
        // out of scope for this spec — SACN disqualifier).
        const renderedText = isApprove
          ? programCode
            ? `${programCode}${BILATERAL_DECISION_NOTICE_COPY.verb}`
            : BILATERAL_DECISION_NOTICE_COPY.fallbackLead
          : `where your center was tagged, has been rejected${
              programCode
                ? ` by the Science Program ${programCode}`
                : ' by the Science Program'
            }.`;

        await this._notificationService.emitResultNotification(
          NotificationLevelEnum.RESULT,
          notificationType,
          centerIds,
          user.id,
          resultId,
          renderedText,
          linkedHistoryId,
        );
      }
    } catch (error) {
      this._logger.warn(
        `Failed to emit bilateral review notification for result ${resultId}`,
        error as Error,
      );
    }
  }

  /**
   * Official code of the owner Science Program (`initiative_role_id = 1`, active), or null.
   * Never throws: a failed lookup degrades to the no-code sentence.
   */
  private async resolveOwnerProgramCodeForResult(
    resultId: number,
  ): Promise<string | null> {
    try {
      const owner =
        await this._resultByInitiativesRepository.getResultByInitiativeOwnerFull(
          resultId,
        );
      // Raw SQL row: the DB column is spelled `inititiative_id` (entity property is `initiative_id`).
      const ownerInitiativeId =
        (owner as any)?.inititiative_id ?? owner?.initiative_id;
      if (!ownerInitiativeId) return null;
      const initiative = await this._clarisaInitiativesRepository.findOne({
        where: { id: ownerInitiativeId },
      });
      return initiative?.official_code || null;
    } catch (error) {
      this._logger.warn(
        `Failed to resolve owner program code for result ${resultId}`,
        error as Error,
      );
      return null;
    }
  }

  /**
   * Submitter and the other recipients, kept separate because their wording differs. Overall
   * de-duplicated: a submitter who is also a center recipient appears only in `submitterIds`. The
   * emitter is removed from both.
   *
   * SACN-R-1/DD-1: the center recipient set depends on the decision. Approve uses
   * `getUserIdsByCenterAnyRole` (every active role on the lead center, widened from Center User
   * only) — Reject keeps `getUserIdsByCenter` (Center User only, SACN-R-9) exactly as before.
   */
  private async getBilateralReviewRecipientIds(
    resultId: number,
    emitterUserId: number,
    decision: ReviewDecisionEnum,
  ): Promise<{ submitterIds: number[]; centerIds: number[] }> {
    const recipientIds = new Set<number>();
    const submitterIds = new Set<number>();

    const result = await this._resultRepository.findOne({
      where: { id: resultId },
      select: ['id', 'external_submitter', 'created_by'],
    });

    // `external_submitter` is the bilateral submitter resolved at ingestion; `created_by` is the
    // fallback when the payload carried no `submitted_by` block.
    const submitterId = Number(
      result?.external_submitter ?? result?.created_by,
    );
    if (Number.isFinite(submitterId) && submitterId > 0) {
      recipientIds.add(submitterId);
      submitterIds.add(submitterId);
    }

    const leadCenterCode = await this.getLeadCenterCode(resultId);
    if (leadCenterCode && this._roleByUserRepository) {
      try {
        const centerUserIds =
          decision === ReviewDecisionEnum.APPROVE
            ? await this._roleByUserRepository.getUserIdsByCenterAnyRole(
                leadCenterCode,
              )
            : await this._roleByUserRepository.getUserIdsByCenter(
                leadCenterCode,
              );
        centerUserIds.forEach((id) => recipientIds.add(id));
      } catch (error) {
        this._logger.warn(
          `Failed to resolve center users for center ${leadCenterCode}`,
          error as Error,
        );
      }
    }

    recipientIds.delete(emitterUserId);
    submitterIds.delete(emitterUserId);
    return {
      submitterIds: Array.from(submitterIds.values()),
      centerIds: Array.from(recipientIds.values()).filter(
        (id) => !submitterIds.has(id),
      ),
    };
  }

  /** CLARISA code of the result's lead centre, or null when none is flagged. */
  private async getLeadCenterCode(resultId: number): Promise<string | null> {
    try {
      const centers =
        await this._resultsCenterRepository.getAllResultsCenterByResultId(
          resultId,
        );

      const leadCenter = (centers ?? []).find(
        (center) => Number(center?.is_leading_result) === 1,
      );

      return leadCenter?.code ? String(leadCenter.code) : null;
    } catch (error) {
      this._logger.warn(
        `Failed to resolve lead center for result ${resultId}`,
        error as Error,
      );
      return null;
    }
  }

  /**
   * P2-3166 AC1/AC3 — queue an outbound webhook for a final review decision.
   *
   * Only enqueues. The payload is built and POSTed by `WebhookDispatchCron`, which is why this needs
   * nothing but a repository: `BilateralModule` already imports `ResultsModule`, so reaching for the
   * payload builder here would close a dependency cycle. See
   * `docs/specs/bilateral/webhook-external-platforms/design.md` §2.3.
   *
   * Non-blocking and never throws: the decision is committed by the time we get here, so a delivery
   * that cannot even be queued must not turn a successful review into a 500.
   */
  private async enqueueBilateralWebhook(
    resultId: number,
    decision: ReviewDecisionEnum,
  ): Promise<void> {
    try {
      if (!this._webhookDeliveryRepository) {
        this._logger.warn(
          `WebhookDeliveryRepository unavailable; skipping webhook enqueue for result ${resultId}`,
        );
        return;
      }

      const result = await this._resultRepository.findOne({
        where: { id: resultId },
        select: ['id', 'external_platform_id'],
      });

      // The predicate is `external_platform_id`, NOT `source`. `SourceEnum.Bilateral` has the literal
      // value 'API', which means "is W3/bilateral" and not "arrived through the external API" — a
      // centre creating a result in the PRMS UI, an AI draft promotion, and anything under SGP-02 all
      // carry 'API' with no API key and therefore no platform to notify. See the four null cases on
      // `result.entity.ts`.
      const platformId = Number(result?.external_platform_id);
      if (!Number.isFinite(platformId) || platformId <= 0) {
        // OQ-1: if product decides centre-authored results are also notified, the CENTER branch goes
        // here, resolving the recipient through `getLeadCenterCode`. `webhook_endpoint` already
        // carries the discriminator, so that is rows and a branch — no migration.
        this._logger.log(
          `Result ${resultId} has no originating external platform; no webhook queued`,
        );
        return;
      }

      const endpoint = await this._webhookDeliveryRepository.findActiveEndpoint(
        WebhookRecipientType.PLATFORM,
        platformId,
      );

      if (!endpoint) {
        // Not an error. A platform that pushes results without registering a callback endpoint is a
        // supported configuration.
        this._logger.log(
          `No active webhook endpoint for platform ${platformId}; no webhook queued for result ${resultId}`,
        );
        return;
      }

      const delivery = await this._webhookDeliveryRepository.enqueue(
        resultId,
        endpoint.id,
        decision,
      );

      this._logger.log(
        `Queued webhook delivery ${delivery.id} for result ${resultId} (${decision})`,
      );
    } catch (error) {
      this._logger.error(
        `Failed to queue webhook delivery for result ${resultId}`,
        error as Error,
      );
    }
  }

  private async emitResultCreatedNotification(
    result: Result,
    initiativeId: number,
    userId: number,
  ) {
    try {
      const recipientIds = new Set<number>(
        await this.getInitiativeUserIds(initiativeId),
      );
      const applicationRecipientIds = await this.getApplicationUserIds();
      applicationRecipientIds.forEach((id) => recipientIds.add(id));

      if (!recipientIds.size) {
        return;
      }

      this._logger.verbose(
        `Emitting result created notification for result ${result.id}`,
      );
      await this._notificationService.emitResultNotification(
        NotificationLevelEnum.RESULT,
        NotificationTypeEnum.RESULT_CREATED,
        Array.from(recipientIds.values()),
        userId,
        result.id,
      );
    } catch (error) {
      this._logger.warn(
        `Failed to emit result created notification for result ${result.id}`,
        error as Error,
      );
    }
  }

  private async getInitiativeUserIds(initiativeId: number): Promise<number[]> {
    if (!this._roleByUserRepository) {
      return [];
    }

    try {
      const roles = await this._roleByUserRepository.find({
        where: { initiative_id: initiativeId, active: true },
      });

      const ids = new Set<number>();
      roles.forEach((role) => {
        if (role?.user) {
          ids.add(Number(role.user));
        }
      });

      return Array.from(ids.values());
    } catch (error) {
      this._logger.warn(
        `Failed to resolve users for initiative ${initiativeId}`,
        error as Error,
      );
      return [];
    }
  }

  private async getApplicationUserIds(): Promise<number[]> {
    if (!this._roleByUserRepository) {
      return [];
    }

    try {
      const roles = await this._roleByUserRepository.find({
        select: ['user'],
        where: {
          active: true,
          initiative_id: IsNull(),
          action_area_id: IsNull(),
          role: In([RoleEnum.ADMIN]),
        },
      });

      const ids = new Set<number>();
      roles.forEach((role) => {
        if (role?.user) {
          ids.add(Number(role.user));
        }
      });

      return Array.from(ids.values());
    } catch (error) {
      this._logger.warn(
        'Failed to resolve application-level notification recipients',
        error as Error,
      );
      return [];
    }
  }

  async createOwnerResultV2(
    createResultDto: CreateResultDto,
    user: TokenDto,
    isAdmin?: boolean,
    versionId?: number,
  ): Promise<returnFormatResult | returnErrorDto> {
    const initiative = await this._dataSource
      .getRepository(ClarisaInitiative)
      .findOne({
        where: {
          id: createResultDto.initiative_id,
        },
      });

    let source: SourceEnum = null;
    if (initiative?.official_code === 'SGP-02') {
      source = SourceEnum.Bilateral;
    }

    const result = await this.createOwnerResult(
      createResultDto,
      user,
      isAdmin,
      versionId,
      source,
    );

    if (
      result.status === HttpStatus.CREATED &&
      result.response &&
      (result.response as Result).id
    ) {
      try {
        await this._resultsTocResultRepository.save({
          planned_result: false,
          toc_level_id: null,
          result_id: (result.response as Result).id,
          initiative_ids: createResultDto.initiative_id,
          created_by: user.id,
          last_updated_by: user.id,
          is_active: true,
        });
      } catch (error) {
        this._logger.error(
          `Failed to create ResultsTocResult for result ${(result.response as Result).id}`,
          error,
        );
      }

      await this._persistInnovationLinkOnCreate(
        createResultDto,
        (result.response as Result).id,
        user,
      );
    }

    return result;
  }

  /**
   * P2-3420 / P2-3421 — persists the "link to a QA'd Innovation Development result" answer taken on
   * the two W1/W2 creation surfaces (ToC-linked form and emergent-result modal).
   *
   * 🛑 Inside the create, NOT as a chained call from the client: the innovation-use PATCH rejects a
   * body without a valid `innovation_use_level_id`, and a result that has just been created has no
   * use level yet (`innovation-use.service.ts`).
   *
   * 🛑 Delegated to `ContributorsPartnersService` on purpose — Yeck's decision (31-ago-2026): the
   * link is saved and later edited through the question that ALREADY exists in Contributors and
   * partners, so there is exactly one writer for `results_innovations_use.has_innovation_link` and
   * the `linked_result` table. Duplicating that writer here is what broke the links once before
   * (P2-3199).
   *
   * Non-fatal: the result itself is already created, so a failure here must not turn a successful
   * creation into an error the user cannot recover from. It is logged and the link is re-editable
   * in Contributors and partners.
   */
  private async _persistInnovationLinkOnCreate(
    createResultDto: CreateResultDto,
    createdResultId: number,
    user: TokenDto,
  ): Promise<void> {
    const hasAnswer = Object.prototype.hasOwnProperty.call(
      createResultDto ?? {},
      'has_innovation_link',
    );
    const linkedResults = Array.isArray(createResultDto?.linked_results)
      ? createResultDto.linked_results
      : [];

    // "No" (the default) writes nothing: an untouched result must stay exactly as it is today.
    if (!hasAnswer || createResultDto.has_innovation_link !== true) return;
    if (!linkedResults.length) return;

    if (!this._contributorsPartnersService) {
      this._logger.warn(
        `ContributorsPartnersService not available _persistInnovationLinkOnCreate. resultId=${createdResultId}`,
      );
      return;
    }

    try {
      await this._contributorsPartnersService.updateContributorsAndPartners(
        createdResultId,
        {
          has_innovation_link: true,
          linked_results: linkedResults,
        } as any,
        user,
      );
    } catch (error) {
      this._logger.error(
        `Failed to persist the innovation link for result ${createdResultId}`,
        error,
      );
    }
  }

  /**
   * P2-3420 / P2-3421 — catalogue for the "link to a QA'd Innovation Development result" dropdown.
   * ONE endpoint for the two W1/W2 creation surfaces (ToC-linked form + emergent modal) so the
   * filter can never drift between them; the status filter itself lives in
   * `QA_LINKABLE_INNOVATION_STATUS_IDS` (result.repository.ts).
   *
   * Scope closed by Ángel Jarrín on 31-Aug-2026, after Nicoleta confirmed it: the dropdown offers the
   * Innovation Development results QA'd in **the previous reporting phase** — singular. He had first
   * written "previous phases" and retracted it 39 minutes later; the plural is NOT the rule.
   *
   * "The rule should remain generic and always refer to the previous reporting phase", so the year is
   * never hardcoded: it comes from `version.previous_phase` of the open reporting phase, and only
   * falls back to `openYear - 1` when that link is missing. Filtering by YEAR and not by version id is
   * deliberate — the same phase year holds one version per portfolio, and the rule says "all
   * portfolios / Science Programs in the previous phase".
   */
  async getQaInnovationDevelopmentResults() {
    try {
      const activePhase = await this._versioningService.$_findActivePhase(
        AppModuleIdEnum.REPORTING,
      );
      const openPhaseYear =
        Number(activePhase?.phase_year) || new Date().getFullYear();

      const previousPhaseYear =
        (await this._versioningService.$_findPreviousPhaseYear(
          AppModuleIdEnum.REPORTING,
        )) ?? openPhaseYear - 1;

      const results =
        await this._resultRepository.getQaEdInnovationDevelopmentResults(
          previousPhaseYear,
        );

      return {
        response: results,
        message: 'Results retrieved successfully',
        status: HttpStatus.OK,
      };
    } catch (error) {
      return this._handlersError.returnErrorRes({ error, debug: true });
    }
  }

  /**
   * P2-3292 Step 3A/3B — the innovations offered as MERGE or SPLIT targets when a reporter closes
   * an innovation and says where it continued.
   *
   * The result being discontinued is excluded by CODE, so no phase of itself can be picked as its
   * own continuation.
   *
   * ⚠️ `ownerInitiativeId` is left undefined here on purpose: Step 3 says "from the full PRMS
   * portfolio" in writing, so portfolio-wide is the specified behaviour. Narrowing the list to the
   * reporter's own Science Program is a one-argument change, kept available because it was raised
   * as a scope option — if it is taken, it must be written into the ticket as a reduction of what
   * Ángel specified, not applied silently.
   */
  async getMergeSplitTargetInnovations(
    resultId: number,
    search?: string,
    limit?: number,
  ) {
    try {
      const result = await this._resultRepository.getResultById(resultId);
      if (!result) {
        throw {
          response: {},
          message: `Result ID: ${resultId} not found`,
          status: HttpStatus.NOT_FOUND,
        };
      }

      const results =
        await this._resultRepository.getMergeSplitTargetInnovations({
          search,
          limit,
          excludeResultCode: Number(result.result_code),
        });

      return {
        response: results,
        message: 'Results retrieved successfully',
        status: HttpStatus.OK,
      };
    } catch (error) {
      return this._handlersError.returnErrorRes({ error, debug: true });
    }
  }

  async getAllResultsForInnovUse() {
    try {
      const results = await this._resultRepository.getResultsForInnovUse();

      return {
        response: results,
        message: 'Results retrieved successfully',
        status: 200,
      };
    } catch (error) {
      return this._handlersError.returnErrorRes({ error, debug: true });
    }
  }

  private async getTocMetadata(activeTocResults: any[], phaseYear: number) {
    if (!activeTocResults.length) return [];

    const tocResultIds = activeTocResults.map((toc) => toc.toc_result_id);

    const query = `
      SELECT
        tr.id as toc_result_id,
        tr.result_title,
        tri.related_node_id,
        tri.unit_messurament,
        tri.type_name,
        tri.indicator_description,
        trit.target_date,
        trit.target_value
      FROM ${process.env.DB_TOC}.toc_results tr
      LEFT JOIN ${process.env.DB_TOC}.toc_results_indicators tri ON tri.toc_results_id = tr.id
      LEFT JOIN ${process.env.DB_TOC}.toc_result_indicator_target trit ON tri.id = trit.id_indicator
        AND CONVERT(trit.toc_result_indicator_id USING utf8mb4) = CONVERT(tri.related_node_id USING utf8mb4)
        AND trit.target_date = ${phaseYear}
      WHERE tr.id IN (${tocResultIds.map(() => '?').join(',')})
        AND tri.is_active = 1
    `;

    try {
      const tocData = await this._resultRepository.query(query, tocResultIds);

      const groupedTocData = new Map();

      for (const toc of activeTocResults) {
        const tocResultData = tocData.filter(
          (td: any) => td.toc_result_id === toc.toc_result_id,
        );
        const indicators =
          toc.obj_results_toc_result_indicators?.filter(
            (ind: any) => ind.is_active,
          ) || [];

        const indicatorsWithContributions = indicators.map((indicator: any) => {
          const targets =
            indicator.obj_result_indicator_targets?.filter(
              (target: any) => target.is_active,
            ) || [];
          const contributingIndicator = targets.reduce(
            (sum: number, target: any) =>
              sum + (Number(target.contributing_indicator) || 0),
            0,
          );

          const tocIndicatorData = tocResultData.find(
            (td: any) =>
              td.related_node_id === indicator.toc_results_indicator_id,
          );

          return {
            indicator_description:
              tocIndicatorData?.indicator_description || null,
            type_name: tocIndicatorData?.type_name || null,
            unit_messurament: tocIndicatorData?.unit_messurament || null,
            target_date: tocIndicatorData?.target_date || null,
            target_value: tocIndicatorData?.target_value || null,
            contributing_indicator: contributingIndicator,
          };
        });

        groupedTocData.set(toc.toc_result_id, {
          toc_result_id: toc.toc_result_id,
          result_title: tocResultData[0]?.result_title || null,
          indicators: indicatorsWithContributions,
        });
      }

      return Array.from(groupedTocData.values());
    } catch (error) {
      this._logger.error('Error fetching TOC metadata:', error);
      return [];
    }
  }

  async getAIContext(resultId: number) {
    try {
      const result = await this._resultRepository.findOne({
        where: { id: resultId, is_active: true },
        relations: [
          'obj_result_type',
          'obj_result_level',
          'obj_gender_tag_level',
          'obj_gender_impact_area',
          'obj_climate_change_tag_level',
          'obj_climate_impact_area',
          'obj_nutrition_tag_level',
          'obj_nutrition_impact_area',
          'obj_environmental_biodiversity_tag_level',
          'obj_environmental_biodiversity_impact_area',
          'obj_poverty_tag_level_id',
          'obj_poverty_impact_area',
          'obj_geographic_scope',
          'result_region_array.region_object',
          'result_country_array.country_object',
          'obj_result_by_initiatives.obj_initiative',
          'evidence_array',
          'evidence_array.evidenceSharepointArray',
          'obj_results_toc_result.obj_results_toc_result_indicators.obj_result_indicator_targets',
          'obj_version',
          'result_center_array.clarisa_center_object.clarisa_institution',
        ],
      });

      if (!result) {
        throw {
          response: {},
          message: 'Result not found',
          status: HttpStatus.NOT_FOUND,
        };
      }

      let innovationsDev: ResultsInnovationsDev = null;
      if (result.result_type_id === ResultTypeEnum.INNOVATION_DEVELOPMENT) {
        innovationsDev = await this._resultsInnovationsDevRepository.query(
          `
            SELECT short_title, result_innovation_dev_id, results_id
            FROM results_innovations_dev
            WHERE results_id = ?
            ORDER BY is_active DESC, result_innovation_dev_id DESC
            LIMIT 1
          `,
          [resultId],
        );
      }

      const activeInitiatives =
        result.obj_result_by_initiatives?.filter((rbi) => rbi.is_active) || [];
      const primarySubmitter =
        activeInitiatives.find((rbi) => Number(rbi.initiative_role_id) === 1)
          ?.obj_initiative?.name || null;
      const primarySubmitterOfficialCode =
        activeInitiatives.find((rbi) => Number(rbi.initiative_role_id) === 1)
          ?.obj_initiative?.official_code || null;

      const activeEvidence =
        result.evidence_array?.filter((e) => e.is_active) || [];
      const isBilateralResult = result.source === SourceEnum.Bilateral;
      // The row filter looks at the stored link/description, so a withheld private link
      // does not drop the row (same as the T-7 AI quality mapper, which keeps every row).
      const evidence = activeEvidence
        .filter((e) => e.link || e.description)
        .map((e) => {
          const isPublic = exposedEvidenceIsPublic(e);
          return {
            // @akili-spec bilateral/evidence-privacy-tag (EVP-T-5 + validate F-3, NFR Security): bilateral private links withheld
            link: isBilateralResult && isPublic === false ? null : e.link,
            description: e.description,
            is_sharepoint: e.is_sharepoint,
            is_public_file:
              e.evidenceSharepointArray?.find(
                (sp) => sp?.is_public_file !== undefined,
              )?.is_public_file ?? null,
            is_public: isPublic,
          };
        });

      const tocMetadata = await this.getTocMetadata(
        result.obj_results_toc_result?.filter((toc) => toc.is_active) || [],
        result.obj_version.phase_year,
      );

      const activeCenters =
        result.result_center_array?.filter((c) => c.is_active) || [];
      const centers = activeCenters
        .map((c) => ({
          code: c.clarisa_center_object?.code || null,
          financial_code: c.clarisa_center_object?.financial_code || null,
          is_primary: c.is_primary || false,
          institution_name:
            c.clarisa_center_object?.clarisa_institution?.name || null,
          institution_acronym:
            c.clarisa_center_object?.clarisa_institution?.acronym || null,
          institution_website:
            c.clarisa_center_object?.clarisa_institution?.website_link || null,
        }))
        .filter((c) => c.code);

      const response = {
        id: result.id,
        result_code: result.result_code,
        result_type_name: result.obj_result_type?.name || null,
        result_level_id: result.result_level_id,
        result_level_name: result.obj_result_level?.name || null,
        result_name: result.title,
        result_description: result.description,
        short_title: innovationsDev?.[0]?.short_title || null,
        geographic_scope_name: result.obj_geographic_scope?.name || null,
        geographic_scope_description:
          result.obj_geographic_scope?.description || null,
        regions:
          result.result_region_array
            ?.filter((r) => r.is_active)
            .map((r) => r.region_object?.name)
            .filter(Boolean)
            .join(', ') || null,
        countries:
          result.result_country_array
            ?.filter((c) => c.is_active)
            .map((c) => c.country_object?.name)
            .filter(Boolean)
            .join(', ') || null,
        primary_submitter_initiative: primarySubmitter,
        primary_submitter_initiative_official_code:
          primarySubmitterOfficialCode,
        gender_tag_level_description:
          result.obj_gender_tag_level?.description || null,
        gender_impact_area_impact_area:
          result.obj_gender_impact_area?.name || null,
        climate_change_tag_level_description:
          result.obj_climate_change_tag_level?.description || null,
        climate_impact_area_impact_area:
          result.obj_climate_impact_area?.name || null,
        nutrition_tag_level_description:
          result.obj_nutrition_tag_level?.description || null,
        nutrition_impact_area_impact_area:
          result.obj_nutrition_impact_area?.name || null,
        environmental_biodiversity_tag_level_description:
          result.obj_environmental_biodiversity_tag_level?.description || null,
        environmental_biodiversity_impact_area_impact_area:
          result.obj_environmental_biodiversity_impact_area?.name || null,
        poverty_tag_level_description:
          result.obj_poverty_tag_level_id?.description || null,
        poverty_impact_area_impact_area:
          result.obj_poverty_impact_area?.name || null,
        evidence: evidence,
        centers: centers,
        toc_metadata: tocMetadata,
      };

      return {
        response,
        message: 'AI context retrieved successfully',
        status: HttpStatus.OK,
      };
    } catch (error) {
      return this._handlersError.returnErrorRes({ error, debug: true });
    }
  }

  async getPendingReviewCount(programId: string) {
    try {
      if (!programId?.trim()) {
        return {
          response: {},
          message: 'The programId parameter is required.',
          status: HttpStatus.BAD_REQUEST,
        };
      }

      const normalizedProgramId = programId.trim().toUpperCase();

      const result =
        await this._resultRepository.getPendingReviewCountByProgram(
          normalizedProgramId,
        );

      if (!result || !Array.isArray(result)) {
        this._logger.warn(
          `getPendingReviewCount: Invalid result format for programId ${normalizedProgramId}`,
        );
        return {
          response: {
            programId: normalizedProgramId,
            total_pending_review: 0,
            by_center: [],
          },
          message: 'No pending review results found',
          status: HttpStatus.OK,
        };
      }

      const totalRow = result.find((r: any) => r?.level === 'TOTAL');
      const totalPendingReview = totalRow
        ? Number(totalRow.pending_review) || 0
        : 0;

      const byCenter = result
        .filter((r: any) => r?.level === 'CENTER')
        .map((r: any) => ({
          center_id: r.center_id,
          pending_review: Number(r.pending_review) || 0,
        }));

      return {
        response: {
          programId: normalizedProgramId,
          total_pending_review: totalPendingReview,
          by_center: byCenter,
        },
        message: 'Pending review count retrieved successfully',
        status: HttpStatus.OK,
      };
    } catch (error) {
      this._logger.error(
        `Error in getPendingReviewCount for programId ${programId}:`,
        error,
      );
      return this._handlersError.returnErrorRes({ error, debug: true });
    }
  }

  async getResultsByProgramAndCenters(
    programId: string,
    centerIds?: string | string[],
    versionId?: string,
    statusIds?: string,
  ): Promise<ReturnResponseDto<any> | returnErrorDto> {
    try {
      if (!programId?.trim()) {
        return {
          response: {},
          message: 'The programId parameter is required.',
          status: HttpStatus.BAD_REQUEST,
        };
      }

      const normalizedProgramId = programId.trim().toUpperCase();

      let processedCenterIds: string[] | undefined = undefined;
      if (centerIds) {
        if (typeof centerIds === 'string') {
          processedCenterIds = centerIds
            .split(',')
            .map((id) => id.trim())
            .filter((id) => id.length > 0);
        } else if (Array.isArray(centerIds)) {
          processedCenterIds = centerIds
            .map((id) => String(id).trim())
            .filter((id) => id.length > 0);
        }

        if (processedCenterIds?.length === 0) {
          processedCenterIds = undefined;
        }
      }

      const rawResults =
        await this._resultRepository.getResultsByProgramAndCenters(
          normalizedProgramId,
          processedCenterIds,
          versionId,
          statusIds,
        );

      const mappedResults = rawResults.map((row) => ({
        id: row.id,
        project_id: row.project_id,
        project_name: row.project_name,
        result_code: row.result_code,
        result_title: row.result_title,
        indicator_category: row.result_category,
        status_id: row.result_status_id,
        status_name: row.status_name,
        acronym: row.acronym,
        toc_title: row.toc_title,
        indicator: row.indicator,
        submission_date: row.submission_date,
        lead_center: row.lead_center,
        initiative_role_id: row.initiative_role_id,
        initiative_role_name: row.initiative_role_name,
        creation_method: row.creation_method,
        external_platform_code: row.external_platform_code,
        reporter_name: row.reporter_name,
      }));

      const groupedByProject = mappedResults.reduce(
        (acc, result) => {
          const projectId = result.project_id;
          if (!acc[projectId]) {
            acc[projectId] = {
              project_id: projectId,
              project_name:
                result.project_name || 'Bilateral Project - Not specified',
              results: [],
            };
          }
          acc[projectId].results.push(result);
          return acc;
        },
        {} as Record<
          number,
          {
            project_id: number;
            project_name: string;
            results: typeof mappedResults;
          }
        >,
      );

      const response = Object.values(groupedByProject);

      return {
        response: response,
        message: 'Results retrieved and grouped by project successfully',
        status: HttpStatus.OK,
      };
    } catch (error) {
      return this._handlersError.returnErrorRes({ error, debug: true });
    }
  }

  async getBilateralResultById(
    resultId: number,
    versionId?: number,
  ): Promise<ReturnResponseDto<any> | returnErrorDto> {
    try {
      if (!resultId || resultId <= 0) {
        return {
          response: {},
          message: 'Invalid resultId. Must be a positive number.',
          status: HttpStatus.BAD_REQUEST,
        };
      }

      // P2-3228: `is_active` is load-bearing. A re-run rollover leaves an inactive copy of the same
      // result_code in the same phase, and `getCommonFieldsBilateralResultById` only reads active
      // rows — resolving to that copy failed the detail right after a successful phase change.
      const result = versionId
        ? await this._resultRepository.findOne({
            where: {
              result_code: resultId,
              version_id: versionId,
              source: SourceEnum.Bilateral,
              is_active: true,
            },
          })
        : await this._resultRepository.findOne({
            where: {
              id: resultId,
              source: SourceEnum.Bilateral,
              is_active: true,
            },
          });

      if (!result) {
        return {
          response: {},
          message: 'Bilateral result not found',
          status: HttpStatus.NOT_FOUND,
        };
      }

      const internalId = result.id;

      const [commonFields, tocMetadata, geoScope, contributingCenters] =
        await this._loadBilateralBaseData(internalId);

      const contributingInstitutions =
        await this._loadContributingInstitutions(internalId);

      // P2-3368 AC13/AC14 — the linked/bundled answer of the Contributors section. The flag rides
      // in `commonFields` (it is a `result` column); the ids come apart because they live in the
      // shared `linked_result` table. Without both the section cannot tell "answered No" from
      // "never answered" and reloads empty.
      const linkedResults =
        await this._resultRepository.getActiveLinkedResultIdsByOrigin(
          internalId,
        );

      const [contributingProjects, contributingInitiatives, evidence] =
        await this._loadBilateralRelatedData(internalId);

      const resultTypeResponse = await this._loadBilateralResultTypeData(
        internalId,
        result.result_type_id,
      );

      const tocResponse = (tocMetadata?.response as Record<string, any>) ?? {};

      const impactAreaScores = await this._resultImpactAreaScoresService.find(
        internalId,
        undefined,
        {
          impact_area_score: true,
        },
      );

      // BIL-RAU-T-5 (DD-8): the stored Annual updating answer, additive and types 7/2 only — for
      // any other type the key is absent, not `undefined`-valued, so a client that spreads the
      // response never sees an `annualUpdating` field to begin with.
      const annualUpdating =
        result.result_type_id === ResultTypeEnum.INNOVATION_DEVELOPMENT ||
        result.result_type_id === ResultTypeEnum.INNOVATION_USE
          ? await this._loadBilateralAnnualUpdatingData(internalId)
          : undefined;

      const mappedResult = {
        commonFields: commonFields ?? null,
        tocMetadata: tocResponse.result_toc_result ?? null,
        contributors_result_toc_result:
          tocResponse.contributors_result_toc_result ?? [],
        geographicScope: geoScope ?? null,
        contributingCenters: contributingCenters ?? [],
        contributingInstitutions: contributingInstitutions ?? [],
        linkedResults: linkedResults ?? [],
        contributingProjects: contributingProjects ?? [],
        contributingInitiatives: contributingInitiatives ?? [],
        evidence: evidence ?? [],
        resultTypeResponse: resultTypeResponse ?? [],
        impactAreaScores: (impactAreaScores ?? []).map((r: any) => ({
          id: r.id,
          impact_area_score_id: r.impact_area_score_id,
          impact_area: r.impact_area_score?.impact_area ?? null,
          name: r.impact_area_score?.name ?? null,
        })),
        ...(annualUpdating ? { annualUpdating } : {}),
      };

      return {
        response: mappedResult,
        message: 'Bilateral result retrieved successfully',
        status: HttpStatus.OK,
      };
    } catch (error) {
      return this._handlersError.returnErrorRes({ error, debug: true });
    }
  }

  /**
   * BIL-RAU-T-5 (DD-8) — the stored Annual updating answer for a replicated bilateral type 7/2
   * result: the active reason rows and the active merge/split targets. Called only for those two
   * types (the caller guards it), so a type-5 result never issues either query.
   */
  private async _loadBilateralAnnualUpdatingData(resultId: number) {
    const [discontinuedOptionRows, mergeSplitTargets] = await Promise.all([
      this._resultsInvestmentDiscontinuedOptionRepository.find({
        where: { result_id: resultId, is_active: true },
      }),
      this._resultInnovationMergeSplitRepository.findActiveByResult(resultId),
    ]);

    return {
      discontinued_options: (discontinuedOptionRows ?? []).map((row) => ({
        investment_discontinued_option_id:
          row.investment_discontinued_option_id,
        description: row.description,
      })),
      merge_split_targets: mergeSplitTargets ?? [],
    };
  }

  private async _loadBilateralBaseData(resultId: number) {
    const [commonFields, tocMetadata, contributingCenters] = await Promise.all([
      this._resultRepository.getCommonFieldsBilateralResultById(resultId),
      this._resultsTocResultsService.getTocByResultV2(resultId),
      this._resultsCenterRepository.getAllResultsCenterByResultId(resultId),
    ]);

    if (!commonFields) {
      this._logger.warn(
        `Common fields for Bilateral result data not found (resultId: ${resultId})`,
      );
    } else if (commonFields.lead_contact_person_id && this._adUserRepository) {
      try {
        commonFields.lead_contact_person_data =
          await this._adUserRepository.findOne({
            where: {
              id: commonFields.lead_contact_person_id,
              is_active: true,
            },
          });
      } catch (error) {
        this._logger.warn(
          `Failed to get lead contact person data for Bilateral result (resultId: ${resultId}): ${error.message}`,
        );
      }
    }

    if (!tocMetadata) {
      this._logger.warn(
        `Toc metadata for Bilateral result data not found (resultId: ${resultId})`,
      );
    }

    if (!contributingCenters) {
      this._logger.warn(
        `Contributing centers for Bilateral result data not found (resultId: ${resultId})`,
      );
    }

    const geoScope = await this._loadBilateralGeoScope(resultId);

    return [commonFields, tocMetadata, geoScope, contributingCenters];
  }

  private async _loadBilateralGeoScope(resultId: number): Promise<any> {
    if (!this._geographicLocationService) {
      this._logger.warn(
        `GeographicLocationService is not available for Bilateral result (resultId: ${resultId}). GeoScope will be null.`,
      );
      return null;
    }

    const geographicScope =
      await this._geographicLocationService.getGeoScopeV2(resultId);

    if (geographicScope?.status === HttpStatus.OK) {
      return geographicScope.response;
    }

    this._logger.warn(
      `GeoScope failed for Bilateral result (resultId: ${resultId}): ${geographicScope?.message ?? 'Unknown error'}`,
    );
    return null;
  }

  private async _loadContributingInstitutions(
    resultId: number,
  ): Promise<any[]> {
    const partnersSnapshot =
      await this._resultsByInstitutionsService.getInstitutionsPartnersByResultIdV2(
        resultId,
      );

    const partnersResponse = (partnersSnapshot?.response ?? {}) as Record<
      string,
      any
    >;

    const institutionsData = (partnersResponse.institutions ?? []).map(
      (inst: any) => ({
        ...inst,
        delivery: (inst.delivery ?? []).filter((d) => d.is_active),
      }),
    );

    return institutionsData;
  }

  private async _loadBilateralRelatedData(resultId: number) {
    const [contributingProjects, evidence] = await Promise.all([
      this._resultsByProjectsRepository?.findResultsByProjectsByResultId(
        resultId,
      ),
      this._resultRepository.getEvidenceBilateralResult(resultId),
    ]);

    const [conAccepted, conPending, contributingAndPrimary] = await Promise.all(
      [
        this._resultByInitiativesRepository.getContributorInitiativeByResult(
          resultId,
        ),
        // Editing/Draft included (2026-09-04): the centre form stages its contributing programs as
        // DRAFT requests (status 4), so the form must see them again on reload — not only once the
        // result reaches Pending Review, which is all the default covers.
        // Rejected included (RRC-P-13): the centre re-stages contributors at 7 and holds them until resubmission.
        this._resultByInitiativesRepository.getDraftInit(resultId, [
          ResultStatusData.Editing.value,
          ResultStatusData.Draft.value,
          ResultStatusData.PendingReview.value,
          ResultStatusData.Rejected.value,
        ]),
        this._resultByInitiativesRepository.getContributorInitiativeAndPrimaryByResult(
          resultId,
        ),
      ],
    );

    const contributingInitiatives = {
      contributing_and_primary_initiative: contributingAndPrimary ?? [],
      accepted_contributing_initiatives: conAccepted ?? [],
      pending_contributing_initiatives: conPending ?? [],
    };

    if (!contributingProjects) {
      this._logger.warn(
        `Contributing projects for Bilateral result data not found (resultId: ${resultId})`,
      );
    }

    if (!conAccepted) {
      this._logger.warn(
        `Contributing ACCEPTED initiatives for Bilateral result data not found (resultId: ${resultId})`,
      );
    }

    if (!conPending) {
      this._logger.warn(
        `Contributing PENDING initiatives for Bilateral result data not found (resultId: ${resultId})`,
      );
    }

    if (!contributingAndPrimary) {
      this._logger.warn(
        `Contributing AND PRIMARY initiatives for Bilateral result data not found (resultId: ${resultId})`,
      );
    }

    if (!evidence) {
      this._logger.warn(
        `Evidence for Bilateral result data not found (resultId: ${resultId})`,
      );
    }

    // @akili-spec bilateral/evidence-privacy-tag (EVP-T-6, EVP-R-7, EVP-R-8, EVP-DD-6)
    const mappedEvidence = evidence?.map((e: any) => ({
      id: e.id,
      link: e.link,
      is_sharepoint: e.is_sharepoint,
      description: e.description,
      is_public: resolveEvidenceVisibility({
        is_sharepoint: e.is_sharepoint,
        is_public: e.is_public,
        is_public_file: e.is_public_file,
      }).exposed,
    }));

    return [contributingProjects, contributingInitiatives, mappedEvidence];
  }

  private async _loadBilateralResultTypeData(
    resultId: number,
    resultTypeId: number,
  ): Promise<any> {
    let resultTypeResponse: any = null;

    switch (resultTypeId) {
      case ResultTypeEnum.CAPACITY_SHARING_FOR_DEVELOPMENT:
        resultTypeResponse =
          await this._resultRepository.getCapacitySharingBilateralResultById(
            resultId,
          );
        break;

      case ResultTypeEnum.KNOWLEDGE_PRODUCT:
        resultTypeResponse =
          await this._resultRepository.getKnowledgeProductBilateralResultById(
            resultId,
          );
        break;

      case ResultTypeEnum.INNOVATION_DEVELOPMENT:
        resultTypeResponse =
          await this._resultRepository.getInnovationDevBilateralResultById(
            resultId,
          );
        break;

      case ResultTypeEnum.POLICY_CHANGE:
        resultTypeResponse =
          await this._resultRepository.getPolicyChangeBilateralResultById(
            resultId,
          );
        break;

      case ResultTypeEnum.INNOVATION_USE:
        if (this._innovationUseService) {
          resultTypeResponse =
            await this._innovationUseService.getBilateralInnovationUseData(
              resultId,
            );
        } else {
          this._logger.warn(
            `InnovationUseService not available for resultId: ${resultId}`,
          );
          resultTypeResponse =
            await this._resultRepository.getInnovationUseBilateralResultById(
              resultId,
            );
        }
        break;

      default:
        this._logger.warn(
          `Unsupported result_type_id: ${resultTypeId} for Bilateral result (resultId: ${resultId}). Continuing with null resultTypeResponse.`,
        );
        break;
    }

    if (!resultTypeResponse) {
      this._logger.warn(
        `Result type response for Bilateral result data not found (resultId: ${resultId}, resultTypeId: ${resultTypeId})`,
      );
    }

    return resultTypeResponse;
  }

  async reviewBilateralResult(
    resultId: number,
    reviewDecisionDto: ReviewDecisionDto,
    user: TokenDto,
  ): Promise<ReturnResponseDto<any> | returnErrorDto> {
    try {
      const parsedResultId = Number(resultId);
      if (
        !parsedResultId ||
        !Number.isFinite(parsedResultId) ||
        parsedResultId <= 0
      ) {
        return {
          response: {},
          message: 'The resultId parameter must be a valid positive number.',
          status: HttpStatus.BAD_REQUEST,
        };
      }

      // RRC-T-5: id of the history row saved below, carried to the post-commit notification.
      let savedHistoryId: number | undefined;

      await this._dataSource.transaction(async (manager) => {
        const result = await manager.findOne(Result, {
          where: {
            id: parsedResultId,
            source: SourceEnum.Bilateral,
            is_active: true,
          },
        });

        if (!result) {
          throw new BadRequestException('Bilateral result not found');
        }

        // BIL-RTE-T-3 (design §5.1, R-6) — the Decision rule runs before the existing
        // status/justification checks below (task description). Admin, or the caller holds an
        // active role on any SP linked to the result; anyone else gets 403.
        await this._bilateralAccessService.assertDecision(
          result,
          'review-decision',
          user,
        );

        if (
          reviewDecisionDto.decision === ReviewDecisionEnum.REJECT &&
          !reviewDecisionDto.justification?.trim()
        ) {
          throw new BadRequestException(
            'Justification is required when decision is REJECT',
          );
        }

        const currentStatusId = Number(result.status_id);
        if (currentStatusId !== ResultStatusData.PendingReview.value) {
          throw new ConflictException(
            `Cannot review result. Current status is not PENDING_REVIEW (status_id: ${result.status_id})`,
          );
        }

        // `PNS-R-2` second `AND IT MUST` / `PNS-DD-4` reversion challenge — a result that
        // reached Pending Review ownerless (`PNS-R-2`'s submit-sends-the-request path) is
        // hidden from every SP review list (owner-based queries), but a platform admin could
        // still open and decide it here. Refuse until the primary accepts, whether the caller
        // is an admin or not.
        // @akili-spec notifications/primary-notify-on-submit
        const owner =
          await this._resultByInitiativesRepository.getOwnerInitiativeByResult(
            parsedResultId,
          );
        if (!owner?.id) {
          throw new BadRequestException(
            "This result is awaiting the primary Science Program's acceptance.",
          );
        }

        let newStatusId: number;
        if (reviewDecisionDto.decision === ReviewDecisionEnum.APPROVE) {
          newStatusId = ResultStatusData.Approved.value;
        } else {
          newStatusId = ResultStatusData.Rejected.value;
        }

        await manager.update(
          Result,
          { id: parsedResultId },
          {
            status_id: newStatusId,
            reviewed_by: user.id,
            reviewed_at: new Date(),
          },
        );

        const reviewHistory = manager.create(ResultReviewHistory, {
          result_id: parsedResultId,
          action: reviewDecisionDto.decision as any,
          comment: reviewDecisionDto.justification || null,
          initiative_id: owner.id,
          created_by: user.id,
        });
        const savedHistory = await manager.save(
          ResultReviewHistory,
          reviewHistory,
        );
        // The mysql driver may hand a bigint PK back as a string (typed `number`): normalise.
        const historyId = Number(savedHistory?.id);
        savedHistoryId = historyId > 0 ? historyId : undefined;
      });

      const decisionVerb =
        reviewDecisionDto.decision === ReviewDecisionEnum.APPROVE
          ? 'approved'
          : 'rejected';

      let newStatusId: number;
      if (reviewDecisionDto.decision === ReviewDecisionEnum.APPROVE) {
        // Rework attempt 3 (Reviewer) — `request_type: CONTRIBUTION` filters out an ACCEPTED
        // (status 2) `primary` row for this same result (the owner's own accepted primary
        // request): without it, that row would match this query too and — before this fix —
        // relied only on `_updateTocMapping`'s separate `id !== initSubmitter.initiative_id`
        // filter to be stripped back out, an incidental protection rather than a structural one.
        const shareResultRequests =
          await this._shareResultRequestRepository.find({
            where: {
              result_id: parsedResultId,
              request_type: RequestTypeEnum.CONTRIBUTION,
              is_active: true,
              request_status_id: In([2, 4]),
            },
          });

        const contributing_initiatives = {
          accepted_contributing_initiatives: shareResultRequests
            .filter((req) => req.request_status_id === 2)
            .map((req) => ({
              id: req.shared_inititiative_id,
            })),
          pending_contributing_initiatives: shareResultRequests
            .filter((req) => req.request_status_id === 4)
            .map((req) => ({
              id: req.shared_inititiative_id,
              share_result_request_id: req.share_result_request_id,
              is_active: req.is_active,
            })),
        };

        await this._updateTocMapping(
          parsedResultId,
          contributing_initiatives,
          user,
        );
      } else {
        // When result is rejected, deactivate all active share result requests for this result
        await this._shareResultRequestRepository.update(
          { result_id: parsedResultId, is_active: true },
          { is_active: false },
        );
      }

      // P2-3157: notify the centre in-app. Post-commit and non-blocking on purpose — the
      // decision is already persisted, so a notification failure must never fail the request.
      // RRC-T-5: a Reject links its history row so the notification can show THAT justification.
      await this.emitBilateralReviewNotification(
        parsedResultId,
        reviewDecisionDto.decision,
        user,
        reviewDecisionDto.decision === ReviewDecisionEnum.REJECT
          ? savedHistoryId
          : undefined,
      );

      // P2-3166 AC1: queue the outbound webhook. Same posture, and for a stronger reason — this one
      // ends in a third party's endpoint. Only the enqueue happens here; the POST is the cron's job.
      await this.enqueueBilateralWebhook(
        parsedResultId,
        reviewDecisionDto.decision,
      );

      return {
        response: {
          resultId: parsedResultId,
          status: newStatusId,
        },
        message: `Result ${decisionVerb} successfully`,
        status: HttpStatus.OK,
      };
    } catch (error) {
      if (
        error instanceof BadRequestException ||
        error instanceof ConflictException ||
        error instanceof ForbiddenException
      ) {
        return {
          response: {},
          message: error.message,
          status: error.getStatus(),
        };
      }
      return this._handlersError.returnErrorRes({ error, debug: true });
    }
  }

  async updateBilateralResultReview(
    resultId: number,
    reviewUpdateDto: ReviewUpdateDto,
    user: TokenDto,
  ): Promise<ReturnResponseDto<any> | returnErrorDto> {
    try {
      const parsedResultId = Number(resultId);
      if (
        !parsedResultId ||
        !Number.isFinite(parsedResultId) ||
        parsedResultId <= 0
      ) {
        return {
          response: {},
          message: 'The resultId parameter must be a valid positive number.',
          status: HttpStatus.BAD_REQUEST,
        };
      }

      if (
        reviewUpdateDto.commonFields?.id &&
        reviewUpdateDto.commonFields.id !== parsedResultId
      ) {
        return {
          response: {},
          message:
            'The result ID in commonFields must match the URL parameter.',
          status: HttpStatus.BAD_REQUEST,
        };
      }

      // P2-3154 BR1: the Minimum Data Standard fields belong to the reporting Centre. The client
      // stopped rendering this edit surface for non-admin reviewers (commit f142b8309), but the
      // ownership rule has to hold on the server too — otherwise any reviewer with a token could
      // still rewrite what the Centre reported. Platform administrators keep their existing
      // correction ability, exactly as the client does. The ToC-metadata endpoint is deliberately
      // NOT gated like this: AC2 keeps ToC alignment editable for the SP Leader.
      const isPlatformAdmin = await this._roleByUserRepository.isUserAdmin(
        user.id,
      );
      if (!isPlatformAdmin) {
        return {
          response: {},
          message:
            'Only platform administrators can modify the Minimum Data Standard fields of a bilateral result under review.',
          status: HttpStatus.FORBIDDEN,
        };
      }

      const currentCommonFields =
        await this._resultRepository.getCommonFieldsBilateralResultById(
          parsedResultId,
        );

      // Reviewer FAIL (attempt 1): `getCommonFieldsBilateralResultById`'s SQL
      // (`result.repository.ts`) filters only `r.id = ? AND r.is_active = 1` — it is NOT
      // bilateral-scoped, despite selecting `r.source`. The deleted validator's `manager.findOne`
      // DID filter `source: SourceEnum.Bilateral`; without checking it here, a non-admin W1/W2
      // result would (once past the platform-admin gate above, which every caller must also
      // clear) still be reachable. Widened per Reviewer remediation: check both "not found" and
      // "not bilateral" the same way title/general-info do.
      if (
        !currentCommonFields ||
        currentCommonFields.source !== SourceEnum.Bilateral
      ) {
        throw new BadRequestException('Bilateral result not found');
      }

      const hasMinDataStandardChanges = this._detectMinDataStandardChanges(
        reviewUpdateDto,
        currentCommonFields,
      );

      const hasOtherChanges = this._detectOtherChanges(reviewUpdateDto);
      const hasChanges = hasMinDataStandardChanges || hasOtherChanges;

      this._validateUpdateExplanation(hasChanges, reviewUpdateDto);

      // design §5.1, BIL-RTE-T-2 forward pointer — Minimum Data Standard fields (this method's
      // `description` write) are Center-reported data, the same `result.description` column
      // `general-info` writes. The platform-admin gate above (P2-3154 BR1) already guarantees
      // `user` is an admin by the time this runs, so this call is belt-and-suspenders — its
      // purpose is retiring the last remaining caller of the old status-inverted validator. Runs
      // before the transaction opens — still before any write.
      await this._bilateralAccessService.assertCenterWrite(
        {
          id: currentCommonFields.id,
          status_id: currentCommonFields.status_id,
        },
        'data-standard',
        user,
      );

      await this._dataSource.transaction(async (manager) => {
        //Update description
        await this._updateMinDataStandardFields(
          manager,
          parsedResultId,
          hasMinDataStandardChanges,
          reviewUpdateDto,
        );

        await this._createReviewHistory(
          manager,
          parsedResultId,
          reviewUpdateDto,
          user,
        );
      });

      // Update GeoScope
      await this._updateGeographicScope(parsedResultId, reviewUpdateDto, user);

      // Update Partners/Institutions - Projects - Centers
      await this._updatePartners(parsedResultId, reviewUpdateDto, user);

      // Update Initiatives/Science Programs
      await this._updateContributingInitiatives(
        parsedResultId,
        reviewUpdateDto,
        user,
      );

      // Update Evidence
      await this._updateEvidence(parsedResultId, reviewUpdateDto, user);

      // Update Result by Category Type
      await this._updateResultTypeResponse(
        parsedResultId,
        reviewUpdateDto,
        user,
      );

      const changedFields = {
        ...(hasMinDataStandardChanges ? { min_data_standard: 'updated' } : {}),
        ...(hasOtherChanges ? { other_fields: 'updated' } : {}),
      };

      return {
        response: {
          resultId: parsedResultId,
          changedFields:
            Object.keys(changedFields).length > 0 ? changedFields : undefined,
        },
        message: 'Result updated successfully',
        status: HttpStatus.OK,
      };
    } catch (error) {
      if (
        error instanceof BadRequestException ||
        error instanceof ConflictException
      ) {
        return {
          response: {},
          message: error.message,
          status: error.getStatus(),
        };
      }
      return this._handlersError.returnErrorRes({ error, debug: true });
    }
  }

  private _detectMinDataStandardChanges(
    reviewUpdateDto: ReviewUpdateDto,
    currentCommonFields: any,
  ): boolean {
    return (
      reviewUpdateDto.commonFields?.result_description !== undefined &&
      reviewUpdateDto.commonFields.result_description !==
        currentCommonFields?.result_description
    );
  }

  private _extractInitiativeIds(initiatives: any[]): number[] {
    return (initiatives || [])
      .map((i: any) => i?.id)
      .filter((id: any) => id !== undefined && id !== null)
      .sort((a: number, b: number) => a - b);
  }

  private _detectOtherChanges(reviewUpdateDto: ReviewUpdateDto): boolean {
    return (
      reviewUpdateDto.contributingInitiatives !== undefined ||
      reviewUpdateDto.contributingInstitutions !== undefined ||
      reviewUpdateDto.contributingCenters !== undefined ||
      reviewUpdateDto.contributingProjects !== undefined ||
      reviewUpdateDto.geographicScope !== undefined ||
      reviewUpdateDto.contributingCenters !== undefined ||
      reviewUpdateDto.contributingProjects !== undefined ||
      reviewUpdateDto.contributingInstitutions !== undefined ||
      reviewUpdateDto.evidence !== undefined ||
      reviewUpdateDto.resultTypeResponse !== undefined
    );
  }

  private _validateUpdateExplanation(
    hasChanges: boolean,
    reviewUpdateDto: ReviewUpdateDto,
  ): void {
    if (hasChanges && !reviewUpdateDto.updateExplanation?.trim()) {
      throw new BadRequestException(
        'updateExplanation is required when ToC fields or Minimum Data Standard fields are modified',
      );
    }
  }

  private async _updateMinDataStandardFields(
    manager: any,
    resultId: number,
    hasMinDataStandardChanges: boolean,
    reviewUpdateDto: ReviewUpdateDto,
  ): Promise<void> {
    if (!hasMinDataStandardChanges) return;

    const updateData: Partial<Result> = {};
    if (reviewUpdateDto.commonFields?.result_description !== undefined) {
      updateData.description = reviewUpdateDto.commonFields.result_description;
    }

    if (Object.keys(updateData).length > 0) {
      await manager.update(Result, { id: resultId }, updateData);
    }
  }

  private async _updateGeographicScope(
    resultId: number,
    reviewUpdateDto: ReviewUpdateDto,
    user: TokenDto,
  ): Promise<void> {
    if (
      reviewUpdateDto.geographicScope === undefined ||
      !this._geographicLocationService
    ) {
      return;
    }

    const geoScopeDto = {
      ...reviewUpdateDto.geographicScope,
      result_id: resultId,
    };
    const geoScopeResult = await this._geographicLocationService.saveGeoScopeV2(
      geoScopeDto,
      user,
    );
    if (geoScopeResult.status !== HttpStatus.OK) {
      this._logger.warn(
        `Failed to update geographic scope for result ${resultId}`,
      );
    }
  }

  private async _updatePartners(
    resultId: number,
    reviewUpdateDto: ReviewUpdateDto,
    user: TokenDto,
  ): Promise<void> {
    const hasPartnerChanges =
      reviewUpdateDto.contributingCenters !== undefined ||
      reviewUpdateDto.contributingProjects !== undefined ||
      reviewUpdateDto.contributingInstitutions !== undefined;

    if (!hasPartnerChanges || !this._contributorsPartnersService) {
      return;
    }

    const institutionsNormalized =
      reviewUpdateDto.contributingInstitutions?.map((ci) => ({
        ...ci,
        id: (ci as any).id ?? undefined,
      }));

    const partnersPayload: SavePartnersV2Dto = {
      result_id: resultId,
      contributing_center: reviewUpdateDto.contributingCenters,
      bilateral_project: reviewUpdateDto.contributingProjects,
      institutions: institutionsNormalized,
    };

    const partnersResult =
      await this._contributorsPartnersService.updatePartnersV2(
        resultId,
        partnersPayload,
        user,
        // Night sweep 2026-09-23, D-2 — the drawer omits `contributingCenters` when it could not
        // resolve them against the catalogue; absent must mean "leave the centres untouched".
        { preserveCentersWhenAbsent: true },
      );
    if (partnersResult.status !== HttpStatus.OK) {
      this._logger.warn(`Failed to update partners for result ${resultId}`);
    }
  }

  private async _updateTocMapping(
    resultId: number,
    contributingInitiatives: {
      accepted_contributing_initiatives: Array<{ id: number }>;
      pending_contributing_initiatives: Array<{
        id: number;
        share_result_request_id: number;
        is_active: boolean;
      }>;
    },
    user: TokenDto,
  ): Promise<void> {
    if (!contributingInitiatives) return;

    if (!this._contributorsPartnersService) {
      this._logger.warn(
        `ContributorsPartnersService not available _updateTocMapping. resultId=${resultId}`,
      );
      return;
    }

    const contributing = contributingInitiatives;

    let acceptedIds: number[] = (
      contributing.accepted_contributing_initiatives ?? []
    )
      .map(Number)
      .filter((n) => Number.isFinite(n) && n > 0);

    let pendingIds: number[] = (
      contributing.pending_contributing_initiatives ?? []
    )
      .map(Number)
      .filter((n) => Number.isFinite(n) && n > 0);

    const initSubmitter = await this._resultByInitiativesRepository.findOne({
      where: { result_id: resultId, initiative_role_id: 1 },
    });

    // `PSR-T-6` / `PSR-R-13`, DD-9 — the only caller of `_updateTocMapping` is
    // `reviewBilateralResult`, and it only reaches this point for a result whose primary Science
    // Program has not yet accepted (on hold) or was declined mid-review (both leave no active
    // role-1 row): `initSubmitter` is then `null`, and every read of `initSubmitter.initiative_id`
    // below would throw. Guard instead of crashing an otherwise-valid review decision.
    if (!initSubmitter) {
      this._logger.warn(
        `_updateTocMapping: result ${resultId} has no primary Science Program owner (on hold / sent back); skipping ToC contributor mapping update.`,
      );
      return;
    }

    if (contributing?.accepted_contributing_initiatives?.length) {
      acceptedIds = contributing.accepted_contributing_initiatives
        .map((i) => i.id)
        .filter((id) => id !== initSubmitter.initiative_id);
    } else {
      acceptedIds = acceptedIds.filter(
        (id) => id !== initSubmitter.initiative_id,
      );
    }
    if (contributing?.pending_contributing_initiatives?.length) {
      pendingIds = contributing.pending_contributing_initiatives.map(
        (i) => i.id,
      );
    }

    const contributingInit =
      await this._resultByInitiativesRepository.updateResultByInitiative(
        resultId,
        acceptedIds,
        user.id,
        false,
        pendingIds,
      );

    if (contributingInit.length > 0) {
      await this._resultsTocResultsService.sendEmailNotification(
        contributingInit,
        resultId,
        initSubmitter.initiative_id,
        user,
      );
    }

    // `PSR-T-6` issue 3 (Reviewer, user-approved spec amendment to design.md §5 item 6 / DD-9) —
    // that section's premise ("no status-4 rows remain after release") does not hold for every
    // bilateral result: API-ingest results (`bilateral.service.ts` L1496-1524) write status-4
    // drafts with the owner already set and are born straight into Pending Review, so they never
    // go through accept or a Center save; the same is true for results already in flight at
    // deploy time with an owner and status-4 drafts already sitting there. Review approval used
    // to be the only place those drafts were released — `releaseContributors` restores that for
    // both groups. It is safe to call unconditionally here: it resolves the owner itself (the
    // `initSubmitter` guard above already proved one exists) and touches ONLY active status-4
    // CONTRIBUTION rows, so a result whose contributors were already released (the common case,
    // `PSR-R-12`) finds none and is a no-op — no duplicate requests, per `PSR-R-13`.
    if (this._primaryProgramRequestService) {
      await this._primaryProgramRequestService.releaseContributors(resultId);
    } else {
      this._logger.warn(
        `_updateTocMapping: PrimaryProgramRequestService not available for result ${resultId}; any remaining draft contributor request(s) were not released.`,
      );
    }
  }

  private async _updateContributingInitiatives(
    resultId: number,
    reviewUpdateDto: ReviewUpdateDto,
    user: TokenDto,
  ): Promise<void> {
    if (
      !reviewUpdateDto.contributingInitiatives ||
      !this._shareResultRequestRepository ||
      !this._resultByInitiativesRepository
    ) {
      return;
    }

    const { contributingInitiatives } = reviewUpdateDto;
    const {
      accepted_contributing_initiatives,
      pending_contributing_initiatives,
    } = contributingInitiatives;
    const hasPendingPayload = Object.prototype.hasOwnProperty.call(
      contributingInitiatives,
      'pending_contributing_initiatives',
    );

    // Determine if Admin + Approved → create with request_status_id = 1
    const targetRequestStatusId = await this._resolveRequestStatusId(
      resultId,
      user,
    );

    // Get owner_initiative_id
    const ownerInitiative = await this._resultByInitiativesRepository.findOne({
      where: { result_id: resultId, initiative_role_id: 1, is_active: true },
    });

    if (!ownerInitiative) {
      this._logger.warn(
        `Owner initiative not found for result ${resultId}. Skipping contributing initiatives update.`,
      );
      return;
    }

    const ownerInitiativeId = ownerInitiative.initiative_id;

    // Verify accepted_contributing_initiatives exist in database
    if (accepted_contributing_initiatives?.length) {
      for (const acceptedInit of accepted_contributing_initiatives) {
        const exists = await this._resultByInitiativesRepository.findOne({
          where: {
            result_id: resultId,
            initiative_id: acceptedInit.id,
            initiative_role_id: 2,
            is_active: true,
          },
        });

        if (!exists) {
          this._logger.warn(
            `Accepted contributing initiative ${acceptedInit.id} does not exist in database for result ${resultId}`,
          );
        }
      }
    }

    if (!hasPendingPayload) {
      return;
    }

    // Handle pending_contributing_initiatives (explicit in payload)
    if (!pending_contributing_initiatives?.length) {
      // If there are no pending in the payload, delete all with the target request_status_id
      await this._shareResultRequestRepository.update(
        {
          result_id: resultId,
          request_status_id: targetRequestStatusId,
          is_active: true,
        },
        {
          is_active: false,
        },
      );
      return;
    }

    // Get existing share result requests with the target request_status_id
    const existingRequests = await this._shareResultRequestRepository.find({
      where: {
        result_id: resultId,
        request_status_id: targetRequestStatusId,
        is_active: true,
      },
    });

    const payloadInitiativeIds = pending_contributing_initiatives.map(
      (init) => init.id,
    );
    const existingInitiativeIds = existingRequests.map(
      (req) => req.shared_inititiative_id,
    );

    // Create new share result requests for initiatives that don't exist
    const newInitiativeIds = payloadInitiativeIds.filter(
      (id) => !existingInitiativeIds.includes(id),
    );

    if (newInitiativeIds.length > 0) {
      const newRequests: ShareResultRequest[] = newInitiativeIds.map(
        (initiativeId) => {
          const newRequest = new ShareResultRequest();
          newRequest.result_id = resultId;
          newRequest.owner_initiative_id = ownerInitiativeId;
          newRequest.shared_inititiative_id = initiativeId;
          newRequest.approving_inititiative_id = ownerInitiativeId;
          newRequest.requester_initiative_id = ownerInitiativeId;
          newRequest.request_status_id = targetRequestStatusId;
          newRequest.requested_by = user.id;
          newRequest.is_map_to_toc = false;
          newRequest.is_active = true;
          return newRequest;
        },
      );

      await this._shareResultRequestRepository.save(newRequests);
    }

    // Delete (is_active=false) those that exist in DB but not in payload
    const toDeleteInitiativeIds = existingInitiativeIds.filter(
      (id) => !payloadInitiativeIds.includes(id),
    );

    if (toDeleteInitiativeIds.length > 0) {
      await this._shareResultRequestRepository.update(
        {
          result_id: resultId,
          shared_inititiative_id: In(toDeleteInitiativeIds),
          request_status_id: targetRequestStatusId,
          is_active: true,
        },
        {
          is_active: false,
        },
      );
    }

    // Update those that exist (keep active if they are in the payload)
    const toUpdateInitiativeIds = payloadInitiativeIds.filter((id) =>
      existingInitiativeIds.includes(id),
    );

    if (toUpdateInitiativeIds.length > 0) {
      // Ensure they are active
      await this._shareResultRequestRepository.update(
        {
          result_id: resultId,
          shared_inititiative_id: In(toUpdateInitiativeIds),
          request_status_id: targetRequestStatusId,
        },
        {
          is_active: true,
        },
      );
    }
  }

  /**
   * Determines the request_status_id to use when creating contributing initiatives.
   * If user is Admin and the result status is Approved (6), returns 1 (accepted).
   * Otherwise, returns 4 (draft).
   */
  private async _resolveRequestStatusId(
    resultId: number,
    user: TokenDto,
  ): Promise<number> {
    if (!this._roleByUserRepository) {
      return 4;
    }

    const isAdmin = await this._roleByUserRepository.validationRolePermissions(
      user.id,
      resultId,
      [RoleEnum.ADMIN],
    );

    if (!isAdmin) {
      return 4;
    }

    const result = await this._resultRepository.findOne({
      where: { id: resultId, is_active: true },
      select: ['id', 'status_id'],
    });

    if (
      result &&
      Number(result.status_id) === ResultStatusData.Approved.value
    ) {
      return 1;
    }

    return 4;
  }

  private async _updateEvidence(
    resultId: number,
    reviewUpdateDto: ReviewUpdateDto,
    user: TokenDto,
  ): Promise<void> {
    if (reviewUpdateDto.evidence === undefined || !this._evidencesService) {
      return;
    }

    const evidenceResult = await this._evidencesService.updateEvidencesPartial(
      reviewUpdateDto.evidence,
      resultId,
      user,
    );
    if (evidenceResult.status !== HttpStatus.OK) {
      this._logger.warn(`Failed to update evidence for result ${resultId}`);
    }
  }

  private async _updateResultTypeResponse(
    resultId: number,
    reviewUpdateDto: ReviewUpdateDto,
    user: TokenDto,
  ): Promise<void> {
    if (
      reviewUpdateDto.resultTypeResponse === undefined ||
      !reviewUpdateDto.commonFields?.result_type_id
    ) {
      return;
    }

    const resultTypeId = Number(reviewUpdateDto.commonFields.result_type_id);

    try {
      await this._handleResultTypeUpdate(
        resultTypeId,
        resultId,
        reviewUpdateDto,
        user,
      );
    } catch (error) {
      this._logger.error(
        `Failed to update resultTypeResponse for result ${resultId}, type ${resultTypeId}: ${error.message}`,
      );
      throw error;
    }
  }

  private async _handleResultTypeUpdate(
    resultTypeId: number,
    resultId: number,
    reviewUpdateDto: ReviewUpdateDto,
    user: TokenDto,
  ): Promise<void> {
    switch (resultTypeId) {
      case ResultTypeEnum.CAPACITY_SHARING_FOR_DEVELOPMENT: // 5
        if (this._summaryService) {
          await this._ensureCapacityDevRecord(resultId, user.id);
          const reviewerPayload = reviewUpdateDto.resultTypeResponse as any;

          // The reviewer's payload only carries the data-standards block, so anything it does not
          // mention must be READ BACK, never assumed. `is_attending_for_organization` used to be
          // hardcoded to false here, which wiped the reporter's answer every time a reviewer pressed
          // "Save changes" — and the green check requires it, so the section stopped being green.
          // `institutions` is left out of the DTO on purpose, and `preserveInstitutionsWhenAbsent`
          // is what makes that true: without it `saveCapacityDevelopents` took the absent key down
          // its `else` branch and de-activated every stored organization (night sweep 2026-09-23,
          // R-1 — the comment here used to claim omission preserved them; it did not).
          const storedAttending =
            await this._readStoredAttendingForOrganization(resultId);

          const capdevDto: CapdevDto = {
            ...reviewerPayload,
            is_attending_for_organization:
              reviewerPayload?.is_attending_for_organization ??
              storedAttending ??
              false,
          };
          await this._summaryService.saveCapacityDevelopents(
            capdevDto,
            resultId,
            user,
            { preserveInstitutionsWhenAbsent: true },
          );
        } else {
          this._logger.warn(
            `SummaryService not available for result ${resultId}`,
          );
        }
        break;

      case ResultTypeEnum.INNOVATION_DEVELOPMENT: // 7
        if (this._innovationDevService) {
          await this._ensureInnovationDevRecord(resultId, user.id);
          await this._innovationDevService.updateInnovationDevPartial(
            resultId,
            reviewUpdateDto.resultTypeResponse as any,
            user,
          );
        } else {
          this._logger.warn(
            `InnovationDevService not available for result ${resultId}`,
          );
        }
        break;

      case ResultTypeEnum.POLICY_CHANGE: // 1
        if (this._summaryService) {
          await this._ensurePolicyChangeRecord(resultId, user.id);
          await this._summaryService.updatePolicyChangesPartial(
            resultId,
            reviewUpdateDto.resultTypeResponse as any,
            user,
          );
        } else {
          this._logger.warn(
            `SummaryService not available for result ${resultId}`,
          );
        }
        break;

      case ResultTypeEnum.INNOVATION_USE: // 2
        await this._ensureInnovationUseRecord(resultId, user.id);
        await this._updateInnovationUsePartial(resultId, reviewUpdateDto, user);
        break;

      default:
        this._logger.warn(
          `Unsupported result_type_id: ${resultTypeId} for result ${resultId}`,
        );
        break;
    }
  }

  /**
   * Reads back the reporter's answer to "Were the trainees attending on behalf of an organization?".
   *
   * The reviewer drawer posts only the data-standards fields, so this value has to come from what is
   * stored: writing a default over it loses an answer the reporter gave and that the completion check
   * requires. Returns null when there is nothing stored yet, so the caller can fall back explicitly.
   */
  private async _readStoredAttendingForOrganization(
    resultId: number,
  ): Promise<boolean | null> {
    const repo = this._dataSource.getRepository(ResultsCapacityDevelopments);
    const stored = await repo.findOne({
      where: { result_object: { id: resultId } },
    });

    return stored?.is_attending_for_organization ?? null;
  }

  private async _ensureCapacityDevRecord(
    resultId: number,
    userId: number,
  ): Promise<void> {
    const repo = this._dataSource.getRepository(ResultsCapacityDevelopments);

    const existing = await repo.findOne({
      where: { result_object: { id: resultId } },
    });

    if (existing) {
      if (!existing.is_active) {
        existing.is_active = true;
        existing.last_updated_by = userId;
        await repo.save(existing);
        this._logger.log(
          `Reactivated capacity development record for result ${resultId}`,
        );
      }
      return;
    }

    const newRecord = repo.create({
      result_object: { id: resultId } as Result,
      created_by: userId,
      last_updated_by: userId,
      is_active: true,
    });
    await repo.save(newRecord);
    this._logger.log(
      `Created capacity development record for result ${resultId}`,
    );
  }

  private async _ensureInnovationDevRecord(
    resultId: number,
    userId: number,
  ): Promise<void> {
    const repo = this._dataSource.getRepository(ResultsInnovationsDev);

    const existing = await repo.findOne({
      where: { result_object: { id: resultId } },
    });

    if (existing) {
      if (!existing.is_active) {
        existing.is_active = true;
        existing.last_updated_by = userId;
        await repo.save(existing);
        this._logger.log(
          `Reactivated innovation development record for result ${resultId}`,
        );
      }
      return;
    }

    const newRecord = repo.create({
      results_id: resultId,
      result_object: { id: resultId } as Result,
      created_by: userId,
      last_updated_by: userId,
      is_active: true,
    });
    await repo.save(newRecord);
    this._logger.log(
      `Created innovation development record for result ${resultId}`,
    );
  }

  private async _ensurePolicyChangeRecord(
    resultId: number,
    userId: number,
  ): Promise<void> {
    const repo = this._dataSource.getRepository(ResultsPolicyChanges);

    const existing = await repo.findOne({
      where: { result_id: resultId },
    });

    if (existing) {
      if (!existing.is_active) {
        existing.is_active = true;
        existing.last_updated_by = userId;
        await repo.save(existing);
        this._logger.log(
          `Reactivated policy change record for result ${resultId}`,
        );
      }
      return;
    }

    const newRecord = repo.create({
      result_id: resultId,
      obj_result: { id: resultId } as Result,
      created_by: userId,
      last_updated_by: userId,
      is_active: true,
    });
    await repo.save(newRecord);
    this._logger.log(`Created policy change record for result ${resultId}`);
  }

  private async _ensureInnovationUseRecord(
    resultId: number,
    userId: number,
  ): Promise<void> {
    const repo = this._dataSource.getRepository(ResultsInnovationsUse);

    const existing = await repo.findOne({
      where: { results_id: resultId },
    });

    if (existing) {
      if (!existing.is_active) {
        existing.is_active = true;
        existing.last_updated_by = userId;
        await repo.save(existing);
        this._logger.log(
          `Reactivated innovation use record for result ${resultId}`,
        );
      }
      return;
    }

    const newRecord = repo.create({
      results_id: resultId,
      obj_result: { id: resultId } as Result,
      created_by: userId,
      last_updated_by: userId,
      is_active: true,
    });
    await repo.save(newRecord);
    this._logger.log(`Created innovation use record for result ${resultId}`);
  }

  private async _updateInnovationUsePartial(
    resultId: number,
    reviewUpdateDto: ReviewUpdateDto,
    user: TokenDto,
  ): Promise<void> {
    if (!this._innovationUseService) {
      this._logger.warn(
        `InnovationUseService not available for result ${resultId}`,
      );
      return;
    }

    // resultTypeResponse can come as array or as object
    const resultTypeResponse = reviewUpdateDto.resultTypeResponse as any;
    const resultTypeData = Array.isArray(resultTypeResponse)
      ? resultTypeResponse[0]
      : resultTypeResponse;

    // Save actors, organizations and measures in the CURRENT section
    const innovationUseGroups = {
      actors: resultTypeData?.actors ?? [],
      organization: resultTypeData?.organizations ?? [],
      measures: resultTypeData?.measures ?? [],
    };

    await this._innovationUseService.saveAnticipatedInnoUser(
      resultId,
      user.id,
      innovationUseGroups,
      ResultCoreInnovUseSectionEnum.CURRENT,
      resultTypeData?.innov_use_to_be_determined ?? null,
    );

    // Save investment_partners
    if (resultTypeData?.investment_partners) {
      await this._innovationUseService.savePartnerInvestment(
        resultId,
        user.id,
        { investment_partners: resultTypeData.investment_partners } as any,
      );
    }

    // Save or update investment_projects (investment_bilateral)
    if (
      resultTypeData?.investment_projects &&
      Array.isArray(resultTypeData.investment_projects) &&
      resultTypeData.investment_projects.length > 0
    ) {
      const investmentData = resultTypeData.investment_projects;
      await this._innovationUseService.saveBillateralInvestment(
        resultId,
        user.id,
        { investment_bilateral: investmentData } as any,
      );
    } else {
      // If investment_projects doesn't come or is empty, delete existing budgets
      await this._deleteProjectBudgetsForResult(resultId, user.id);
    }
  }

  private async _deleteProjectBudgetsForResult(
    resultId: number,
    userId: number,
  ): Promise<void> {
    if (
      !this._resultsByProjectsRepository ||
      !this._nonPooledProjectBudgetRepository
    ) {
      this._logger.warn(
        `Repositories not available for deleting budgets for result ${resultId}`,
      );
      return;
    }

    try {
      // Get all result_project_id for this result
      const resultProjects = await this._resultsByProjectsRepository.find({
        where: { result_id: resultId, is_active: true },
      });

      if (!resultProjects || resultProjects.length === 0) {
        return;
      }

      const resultProjectIds = resultProjects.map((rp) => rp.id);

      // Delete (deactivate) all associated budgets
      const budgets = await this._nonPooledProjectBudgetRepository.find({
        where: {
          result_project_id: In(resultProjectIds),
          is_active: true,
        },
      });

      if (budgets && budgets.length > 0) {
        for (const budget of budgets) {
          budget.is_active = false;
          budget.last_updated_by = userId;
        }
        await this._nonPooledProjectBudgetRepository.save(budgets);
      }
    } catch (error) {
      this._logger.error(
        `Error deleting project budgets for result ${resultId}: ${error.message}`,
      );
      // No throw error to not interrupt the main flow
    }
  }

  private async _createReviewHistory(
    manager: any,
    resultId: number,
    reviewUpdateDto: ReviewUpdateDto,
    user: TokenDto,
  ): Promise<void> {
    const reviewHistory = manager.create(ResultReviewHistory, {
      result_id: resultId,
      action: ReviewActionEnum.UPDATE,
      comment: reviewUpdateDto.updateExplanation || null,
      created_by: user.id,
    });
    await manager.save(ResultReviewHistory, reviewHistory);
  }

  async updateBilateralResultTocMetadata(
    resultId: number,
    updateTocMetadataDto: UpdateTocMetadataDto,
    user: TokenDto,
  ): Promise<ReturnResponseDto<any> | returnErrorDto> {
    try {
      const parsedResultId = Number(resultId);
      if (
        !parsedResultId ||
        !Number.isFinite(parsedResultId) ||
        parsedResultId <= 0
      ) {
        return {
          response: {},
          message: 'The resultId parameter must be a valid positive number.',
          status: HttpStatus.BAD_REQUEST,
        };
      }

      // A malformed `result_toc_results` (not an array) would otherwise reach the DD-7 loop
      // inside `assertTocWrite` and throw a raw TypeError, surfacing as an unhandled 500. This is
      // client input validation, not an authorization decision, so it's a 400 before the helper
      // is ever called.
      if (
        updateTocMetadataDto.tocMetadata?.result_toc_results !== undefined &&
        !Array.isArray(updateTocMetadataDto.tocMetadata.result_toc_results)
      ) {
        return {
          response: {},
          message: '"result_toc_results" must be an array.',
          status: HttpStatus.BAD_REQUEST,
        };
      }

      return await this._dataSource.transaction(async (manager) => {
        const result = await manager.findOne(Result, {
          where: {
            id: parsedResultId,
            source: SourceEnum.Bilateral,
            is_active: true,
          },
        });

        if (!result) {
          throw new BadRequestException('Bilateral result not found');
        }

        // design §5.1, R-5 — the ToC-write decision replaces `_validateBilateralResultForUpdate`
        // here: admin; or status = 5 AND the caller holds an active role on the payload's
        // initiative AND that initiative is actively linked to the result AND all three DD-7
        // checks pass (all applied inside the helper). Keeps the existing 409 for a non-admin at
        // a status other than 5.
        await this._bilateralAccessService.assertTocWrite(
          result,
          updateTocMetadataDto.tocMetadata?.initiative_id,
          'toc-metadata',
          user,
          updateTocMetadataDto.tocMetadata?.result_toc_results,
        );

        if (!updateTocMetadataDto.updateExplanation?.trim()) {
          throw new BadRequestException(
            'updateExplanation is required when ToC metadata is modified',
          );
        }

        if (!this._resultsTocResultsService) {
          this._logger.warn('ResultsTocResultsService is not available');
          return;
        }

        const tocResult =
          await this._resultsTocResultsService.updateTocResultPartial(
            parsedResultId,
            updateTocMetadataDto.tocMetadata,
            user,
          );

        if (tocResult.status !== HttpStatus.OK) {
          throw new BadRequestException(
            `Failed to update ToC metadata: ${tocResult.message || 'Unknown error'}`,
          );
        }

        const reviewHistory = manager.create(ResultReviewHistory, {
          result_id: parsedResultId,
          action: ReviewActionEnum.UPDATE,
          comment: updateTocMetadataDto.updateExplanation,
          created_by: user.id,
        });
        await manager.save(ResultReviewHistory, reviewHistory);

        return {
          response: {
            resultId: parsedResultId,
            tocMetadata: tocResult.response,
          },
          message: 'ToC metadata updated successfully',
          status: HttpStatus.OK,
        };
      });
    } catch (error) {
      if (
        error instanceof BadRequestException ||
        error instanceof ConflictException ||
        error instanceof ForbiddenException
      ) {
        return {
          response: {},
          message: error.message,
          status: error.getStatus(),
        };
      }
      return this._handlersError.returnErrorRes({ error, debug: true });
    }
  }

  async updateBilateralResultTitle(
    resultId: number,
    title: string,
    user: TokenDto,
  ): Promise<ReturnResponseDto<any> | returnErrorDto> {
    try {
      const parsedResultId = Number(resultId);
      if (
        !parsedResultId ||
        !Number.isFinite(parsedResultId) ||
        parsedResultId <= 0
      ) {
        return {
          response: {},
          message: 'The resultId parameter must be a valid positive number.',
          status: HttpStatus.BAD_REQUEST,
        };
      }

      if (!title?.trim()) {
        return {
          response: {},
          message: 'The title cannot be empty.',
          status: HttpStatus.BAD_REQUEST,
        };
      }

      const bilateralResult = await this._resultRepository.findOne({
        where: { id: parsedResultId, is_active: true },
        select: ['id', 'version_id', 'status_id', 'source'],
      });
      if (!bilateralResult) {
        return {
          response: {},
          message: 'The result does not exist',
          status: HttpStatus.NOT_FOUND,
        };
      }

      // Reviewer FAIL (attempt 1): the deleted validator's `manager.findOne` also filtered
      // `source: SourceEnum.Bilateral` — the load above does not. Without this check, ANY W1/W2
      // result (never at status 5) would pass `assertCenterWrite` for a non-admin, since it only
      // blocks Pending Review. `api/results/CLAUDE.md` §7: "source = SourceEnum.Bilateral drives
      // review-workflow branching… Don't normalise this away."
      if (bilateralResult.source !== SourceEnum.Bilateral) {
        return {
          response: {},
          message: 'Bilateral result not found',
          status: HttpStatus.BAD_REQUEST,
        };
      }

      const existingResult = await this._resultRepository.findOne({
        where: {
          title: title.trim(),
          is_active: true,
          version_id: bilateralResult.version_id,
        },
      });

      if (existingResult?.id && existingResult.id !== parsedResultId) {
        return {
          response: {},
          message: 'A result with this title already exists.',
          status: HttpStatus.CONFLICT,
        };
      }

      // design §5.1, BIL-RTE-T-2 — Center-write decision (R-2, R-4.a): admin, or status ≠
      // Pending Review. Replaces the old status-inverted validator (409 whenever status ≠ 5).
      // Runs before the transaction opens — still before any write.
      await this._bilateralAccessService.assertCenterWrite(
        { id: bilateralResult.id, status_id: bilateralResult.status_id },
        'title',
        user,
      );

      await this._dataSource.transaction(async (manager) => {
        await manager.update(Result, parsedResultId, {
          title: title.trim(),
        });
      });

      return {
        response: { id: parsedResultId, title: title.trim() },
        message: 'Result title updated successfully.',
        status: HttpStatus.OK,
      };
    } catch (error) {
      if (
        error instanceof BadRequestException ||
        error instanceof ConflictException
      ) {
        return {
          response: {},
          message: error.message,
          status: error.getStatus(),
        };
      }
      return this._handlersError.returnErrorRes({ error, debug: true });
    }
  }

  async updateBilateralGeneralInfo(
    resultId: number,
    dto: UpdateBilateralGeneralInfoDto,
    user: TokenDto,
  ): Promise<ReturnResponseDto<any> | returnErrorDto> {
    try {
      const parsedResultId = Number(resultId);
      if (
        !parsedResultId ||
        !Number.isFinite(parsedResultId) ||
        parsedResultId <= 0
      ) {
        return {
          response: {},
          message: 'The resultId must be a valid positive number.',
          status: HttpStatus.BAD_REQUEST,
        };
      }

      if (
        !dto.title?.trim() &&
        !dto.description?.trim() &&
        dto.lead_contact_person === undefined &&
        dto.lead_contact_person_data === undefined &&
        dto.gender_tag_level_id === undefined &&
        dto.climate_change_tag_level_id === undefined &&
        dto.nutrition_tag_level_id === undefined &&
        dto.environmental_biodiversity_tag_level_id === undefined &&
        dto.poverty_tag_level_id === undefined &&
        dto.gender_impact_area_ids === undefined &&
        dto.climate_impact_area_ids === undefined &&
        dto.nutrition_impact_area_ids === undefined &&
        dto.environmental_biodiversity_impact_area_ids === undefined &&
        dto.poverty_impact_area_ids === undefined &&
        // BIL-RAU-T-6 (design.md §5, DD-7): key presence, not truthiness, is content — a payload
        // carrying only `is_discontinued: false` is a real answer, not "nothing to save".
        dto.is_discontinued === undefined
      ) {
        return {
          response: {},
          // This message reaches the editor's Save-draft alert verbatim, so it has to explain the
          // rule, not just state the rejection: the common way to land here is clearing the title
          // (or description) and saving — empty text for a required field is ignored, never stored.
          message:
            'Nothing was saved: title and description are required and cannot be emptied — the stored text is kept. Provide at least one field with a value.',
          status: HttpStatus.BAD_REQUEST,
        };
      }

      const bilateralResult = await this._resultRepository.findOne({
        where: { id: parsedResultId, is_active: true },
        select: [
          'id',
          'version_id',
          'source',
          'title',
          'status_id',
          // BIL-RAU-T-6: needed to decide whether the discontinuation answer applies (type 7/2 only).
          'result_type_id',
        ],
      });
      if (!bilateralResult) {
        return {
          response: {},
          message: 'Result not found.',
          status: HttpStatus.NOT_FOUND,
        };
      }

      // Reviewer FAIL (attempt 1): `source` was already selected above but never checked. The
      // deleted validator's `manager.findOne` filtered `source: SourceEnum.Bilateral` — without
      // this check, ANY W1/W2 result (never at status 5) would pass `assertCenterWrite` for a
      // non-admin, since it only blocks Pending Review. `api/results/CLAUDE.md` §7: "source =
      // SourceEnum.Bilateral drives review-workflow branching… Don't normalise this away."
      if (bilateralResult.source !== SourceEnum.Bilateral) {
        return {
          response: {},
          message: 'Bilateral result not found',
          status: HttpStatus.BAD_REQUEST,
        };
      }

      // design §5.1, BIL-RTE-T-2 — Center-write decision (R-2, R-4.a): admin, or status ≠
      // Pending Review. Replaces the old status-inverted validator (409 whenever status ≠ 5).
      // Covers the DAC-tag / impact-area fields this same method writes below — they share this
      // one call, not a second one. Reviewer FAIL (attempt 2): this must run BEFORE `updates` is
      // built, not just before `transaction(` — `dto.lead_contact_person_data` below can call
      // `_adUserService.resolveOrCreateContact`, which writes an `ad_users` row
      // (`ad_users.service.ts` `saveFromADUser`) even though that write isn't inside this
      // method's own transaction.
      await this._bilateralAccessService.assertCenterWrite(
        { id: bilateralResult.id, status_id: bilateralResult.status_id },
        'general-info',
        user,
      );

      // BIL-RAU-T-6 (requirements.md S-11.3, owner decision 2026-09-29): a discontinued bilateral
      // result must carry a reason. Runs after authorization, before any write. `is_discontinued:
      // false` needs no reasons — only the Yes/discontinue answer requires one.
      if (
        'is_discontinued' in dto &&
        dto.is_discontinued === true &&
        (bilateralResult.result_type_id ===
          ResultTypeEnum.INNOVATION_DEVELOPMENT ||
          bilateralResult.result_type_id === ResultTypeEnum.INNOVATION_USE) &&
        (!Array.isArray(dto.discontinued_options) ||
          dto.discontinued_options.length === 0)
      ) {
        throw new BadRequestException('Please provide a reason.');
      }

      const updates: Partial<Result> = {};

      // BIL-RAU-T-6 (design.md §5, point 2): the key must be present (DD-7), the type must be an
      // innovation type (same rule `resolveDiscontinuationStatus` encodes), and the value must
      // actually be a boolean. Any other type ignores the key entirely (point 4) — no status
      // recompute, no helper call.
      let discontinuationAnswer: InnovationDiscontinuationAnswer | undefined;
      if (
        'is_discontinued' in dto &&
        (bilateralResult.result_type_id ===
          ResultTypeEnum.INNOVATION_DEVELOPMENT ||
          bilateralResult.result_type_id === ResultTypeEnum.INNOVATION_USE) &&
        typeof dto.is_discontinued === 'boolean'
      ) {
        (updates as any).is_discontinued = dto.is_discontinued;
        (updates as any).status_id = resolveDiscontinuationStatus(
          bilateralResult.result_type_id,
          dto.is_discontinued,
          bilateralResult.status_id,
        );
        discontinuationAnswer = {
          resultTypeId: bilateralResult.result_type_id,
          isDiscontinued: dto.is_discontinued,
          discontinuedOptions: dto.discontinued_options,
          mergeSplitTargets: dto.merge_split_targets,
        };
      }

      if (dto.title?.trim()) {
        if (dto.title.trim() !== bilateralResult.title) {
          const existing = await this._resultRepository.findOne({
            where: {
              title: dto.title.trim(),
              is_active: true,
              version_id: bilateralResult.version_id,
            },
          });
          if (existing?.id && existing.id !== parsedResultId) {
            return {
              response: {},
              message: 'A result with this title already exists.',
              status: HttpStatus.CONFLICT,
            };
          }
          (updates as any).title = dto.title.trim();
        }
      }

      if (dto.description?.trim() !== undefined) {
        (updates as any).description = dto.description.trim();
      }

      if (dto.lead_contact_person !== undefined) {
        (updates as any).lead_contact_person = dto.lead_contact_person || null;
      }

      if (dto.lead_contact_person_data?.mail && this._adUserService) {
        const adUser = await this._adUserService.resolveOrCreateContact(
          dto.lead_contact_person_data.mail,
          dto.lead_contact_person_data,
        );
        (updates as any).lead_contact_person_id = adUser?.id ?? null;
      } else if (dto.lead_contact_person_data !== undefined) {
        (updates as any).lead_contact_person_id = null;
      }

      const DAC_TAG_FIELDS: { dtoKey: string; col: string }[] = [
        { dtoKey: 'gender_tag_level_id', col: 'gender_tag_level_id' },
        {
          dtoKey: 'climate_change_tag_level_id',
          col: 'climate_change_tag_level_id',
        },
        { dtoKey: 'nutrition_tag_level_id', col: 'nutrition_tag_level_id' },
        {
          dtoKey: 'environmental_biodiversity_tag_level_id',
          col: 'environmental_biodiversity_tag_level_id',
        },
        { dtoKey: 'poverty_tag_level_id', col: 'poverty_tag_level_id' },
      ];
      for (const { dtoKey, col } of DAC_TAG_FIELDS) {
        if ((dto as any)[dtoKey] !== undefined) {
          (updates as any)[col] = (dto as any)[dtoKey];
        }
      }

      const DAC_IMPACT_FIELDS = [
        { dtoKey: 'gender_impact_area_ids' },
        { dtoKey: 'climate_impact_area_ids' },
        { dtoKey: 'nutrition_impact_area_ids' },
        { dtoKey: 'environmental_biodiversity_impact_area_ids' },
        { dtoKey: 'poverty_impact_area_ids' },
      ];
      const hasImpactAreaUpdates = DAC_IMPACT_FIELDS.some(
        (f) => (dto as any)[f.dtoKey] !== undefined,
      );

      if (Object.keys(updates).length === 0 && !hasImpactAreaUpdates) {
        return {
          response: { id: parsedResultId },
          message: 'No changes to apply.',
          status: HttpStatus.OK,
        };
      }

      await this._dataSource.transaction(async (manager) => {
        if (Object.keys(updates).length > 0) {
          await manager.update(Result, parsedResultId, updates);
        }

        // BIL-RAU-T-6 (design.md §5, point 2 / DD-6): runs inside this same transaction, with the
        // manager, so a failure here rolls back the `Result` update above together with it.
        if (discontinuationAnswer) {
          try {
            await this.applyInnovationDiscontinuation(
              parsedResultId,
              discontinuationAnswer,
              user.id,
              manager,
            );
          } catch (discontinuationError) {
            // design.md §9 Observability: warn (no payload bodies), then rethrow so the
            // transaction still rolls back the `Result` update above.
            this._logger.warn(
              `Discontinuation write failed for result ${parsedResultId}: ${discontinuationError?.message}`,
            );
            throw discontinuationError;
          }
        }

        const hasAnyImpactUpdate = DAC_IMPACT_FIELDS.some(
          (f) => (dto as any)[f.dtoKey] !== undefined,
        );

        if (hasAnyImpactUpdate) {
          const allScores: { impact_area_score_id: number }[] = [];
          for (const { dtoKey } of DAC_IMPACT_FIELDS) {
            const ids = (dto as any)[dtoKey];
            if (ids && Array.isArray(ids)) {
              for (const id of ids) {
                allScores.push({ impact_area_score_id: Number(id) });
              }
            }
          }
          await this._resultImpactAreaScoresService.create(
            parsedResultId,
            allScores,
            'impact_area_score_id',
            { userId: user.id, manager },
          );
        }
      });

      return {
        response: { id: parsedResultId, ...updates },
        message: 'General info updated successfully.',
        status: HttpStatus.OK,
      };
    } catch (error) {
      if (
        error instanceof BadRequestException ||
        error instanceof ConflictException
      ) {
        return {
          response: {},
          message: error.message,
          status: error.getStatus(),
        };
      }
      return this._handlersError.returnErrorRes({ error, debug: true });
    }
  }

  /** SR-164368 — figures of the center Overview "Total results" card (see the repository method). */
  async getBilateralCenterOverviewTotals(centerId: string, versionId: string) {
    try {
      const parsedVersionId = Number(versionId);

      if (!centerId?.trim()) {
        return {
          response: null,
          message: 'centerId is required.',
          status: HttpStatus.BAD_REQUEST,
        };
      }

      if (!parsedVersionId || isNaN(parsedVersionId)) {
        return {
          response: null,
          message: 'versionId is required and must be a valid number.',
          status: HttpStatus.BAD_REQUEST,
        };
      }

      const totals =
        await this._resultRepository.getBilateralCenterOverviewTotals(
          centerId,
          parsedVersionId,
        );

      return {
        response: totals,
        message: 'Bilateral center overview totals retrieved successfully.',
        status: HttpStatus.OK,
      };
    } catch (error) {
      return this._handlersError.returnErrorRes({ error, debug: true });
    }
  }

  async getBilateralCenterResults(
    centerId: string,
    versionId: string,
    includeProjectTagging = false,
    bilateralScope = false,
  ) {
    try {
      const parsedVersionId = Number(versionId);

      if (!centerId?.trim()) {
        return {
          response: [],
          message: 'centerId is required.',
          status: HttpStatus.BAD_REQUEST,
        };
      }

      if (!parsedVersionId || isNaN(parsedVersionId)) {
        return {
          response: [],
          message: 'versionId is required and must be a valid number.',
          status: HttpStatus.BAD_REQUEST,
        };
      }

      const results = await this._resultRepository.getResultsByBilateralCenter(
        centerId,
        parsedVersionId,
        includeProjectTagging,
        bilateralScope,
      );

      return {
        response: results,
        message: 'Bilateral center results retrieved successfully.',
        status: HttpStatus.OK,
      };
    } catch (error) {
      return this._handlersError.returnErrorRes({ error, debug: true });
    }
  }
}
