import {
  Injectable,
  HttpStatus,
  BadRequestException,
  ConflictException,
  NotFoundException,
  Logger,
  Optional,
} from '@nestjs/common';
import { RoleByUserRepository } from '../../auth/modules/role-by-user/RoleByUser.repository';
import { NotificationService } from '../notification/notification.service';
import { ResultTaggedNotificationService } from '../notification/services/result-tagged-notification.service';
import {
  NotificationLevelEnum,
  NotificationTypeEnum,
} from '../notification/enum/notification.enum';
import {
  ResultBilateralDto,
  RootResultsDto,
  CreateBilateralDto,
} from './dto/create-bilateral.dto';
import { ResultRepository } from '../results/result.repository';
import { VersioningService } from '../versioning/versioning.service';
import { AppModuleIdEnum } from '../../shared/constants/role-type.enum';
import { ResultTypeEnum } from '../../shared/constants/result-type.enum';
import { ResultStatusData } from '../../shared/constants/result-status.enum';
import { resolveInitialStatusId } from './constants/initial-status.constants';
import { EvidenceTypeEnum } from '../../shared/constants/evidence-type.enum';
import { exposedEvidenceIsPublic } from '../results/evidences/utils/evidence-visibility';
import { CENTER_ALIAS_TO_CLARISA_CENTER_CODE } from './constants/w3-center-alias.constants';
import {
  buildCenterIndex,
  resolveProjectOwnerCenter,
} from './utils/project-owner-center.util';
import { HandlersError } from '../../shared/handlers/error.utils';
import { Result, SourceEnum } from '../results/entities/result.entity';
import { ResultCreationMethod } from '../../shared/constants/result-creation-method.enum';
import { UserRepository } from '../../auth/modules/user/repositories/user.repository';
import { AdUserService } from '../ad_users/ad_users.service';
import { ClarisaRegionsRepository } from '../../clarisa/clarisa-regions/ClariasaRegions.repository';
import {
  DataSource,
  Equal,
  In,
  IsNull,
  Like,
  Not,
  Or,
  SelectQueryBuilder,
} from 'typeorm';
import { GenderTagLevel } from '../results/gender_tag_levels/entities/gender_tag_level.entity';
import { ResultImpactAreaScore } from '../result-impact-area-scores/entities/result-impact-area-score.entity';
import {
  ListResultsQueryDto,
  ListResultsResultTypeEnum,
  ListResultsSourceEnum,
  LIST_RESULTS_PAGINATION,
} from './dto/list-results-query.dto';
import { ClarisaGeographicScopeRepository } from '../../clarisa/clarisa-geographic-scopes/clarisa-geographic-scopes.repository';
import { ResultRegionRepository } from '../results/result-regions/result-regions.repository';
import { ClarisaCountriesRepository } from '../../clarisa/clarisa-countries/ClarisaCountries.repository';
import { ResultCountryRepository } from '../results/result-countries/result-countries.repository';
import { ClarisaSubnationalScopeRepository } from '../../clarisa/clarisa-subnational-scope/clarisa-subnational-scope.repository';
import { ResultCountrySubnationalRepository } from '../results/result-countries-sub-national/repositories/result-country-subnational.repository';
import { ResultCountry } from '../results/result-countries/entities/result-country.entity';
import { YearRepository } from '../results/years/year.repository';
import { ResultRegion } from '../results/result-regions/entities/result-region.entity';
import { InstitutionRoleEnum } from '../results/results_by_institutions/entities/institution_role.enum';
import { ResultByIntitutionsRepository } from '../results/results_by_institutions/result_by_intitutions.repository';
import { ResultsByInstitution } from '../results/results_by_institutions/entities/results_by_institution.entity';
import { ResultInstitutionsBudgetRepository } from '../results/result_budget/repositories/result_institutions_budget.repository';
import { ResultInstitutionsBudget } from '../results/result_budget/entities/result_institutions_budget.entity';
import { ClarisaInstitutionsRepository } from '../../clarisa/clarisa-institutions/ClariasaInstitutions.repository';
import { EvidencesService } from '../results/evidences/evidences.service';
import { EvidencesRepository } from '../results/evidences/evidences.repository';
import { Evidence } from '../results/evidences/entities/evidence.entity';
import { ResultsKnowledgeProductsRepository } from '../results/results-knowledge-products/repositories/results-knowledge-products.repository';
import { ResultsKnowledgeProductsService } from '../results/results-knowledge-products/results-knowledge-products.service';
import { ClarisaCentersRepository } from '../../clarisa/clarisa-centers/clarisa-centers.repository';
import { UserService } from '../../auth/modules/user/user.service';
import { CreateUserDto } from '../../auth/modules/user/dto/create-user.dto';
import { ResultsTocResultRepository } from '../results/results-toc-results/repositories/results-toc-results.repository';
import { ClarisaInitiativesRepository } from '../../clarisa/clarisa-initiatives/ClarisaInitiatives.repository';
import { ResultsTocResultIndicatorsRepository } from '../results/results-toc-results/repositories/results-toc-results-indicators.repository';
import { ResultsTocTargetIndicatorRepository } from '../results/results-toc-results/repositories/result-toc-result-target-indicator.repository';
import { ResultsCenterRepository } from '../results/results-centers/results-centers.repository';
import { ClarisaProjectsRepository } from '../../clarisa/clarisa-projects/clarisa-projects.repository';
import { ResultsByProjectsRepository } from '../results/results_by_projects/results_by_projects.repository';
import { ClarisaCenter } from '../../clarisa/clarisa-centers/entities/clarisa-center.entity';
import { ClarisaInstitution } from '../../clarisa/clarisa-institutions/entities/clarisa-institution.entity';
import { TokenDto } from '../../shared/globalInterfaces/token.dto';
import { KnowledgeProductBilateralHandler } from './handlers/knowledge-product.handler';
import { CapacityChangeBilateralHandler } from './handlers/capacity-change.handler';
import { InnovationDevelopmentBilateralHandler } from './handlers/innovation-development.handler';
import { InnovationUseBilateralHandler } from './handlers/innovation-use.handler';
import { PolicyChangeBilateralHandler } from './handlers/policy-change.handler';
import {
  BilateralActorWarning,
  BilateralResultTypeHandler,
} from './handlers/bilateral-result-type-handler.interface';
import { NoopBilateralHandler } from './handlers/noop.handler';
import { ResultByInitiativesRepository } from '../results/results_by_inititiatives/resultByInitiatives.repository';
import { ShareResultRequestRepository } from '../results/share-result-request/share-result-request.repository';
import { NonPooledProjectBudgetRepository } from '../results/result_budget/repositories/non_pooled_proyect_budget.repository';
import { InnovationReadinessLevelByLevel } from '../results-framework-reporting/innovation_dev/enum/innov-readiness-level.enum';
import { ResultActor } from '../results/result-actors/entities/result-actor.entity';
import { ResultIpMeasure } from '../ipsr/result-ip-measures/entities/result-ip-measure.entity';
import { ResultsByInstitutionType } from '../results/results_by_institution_types/entities/results_by_institution_type.entity';
import { ResultInitiativeBudget } from '../results/result_budget/entities/result_initiative_budget.entity';
import { ResultScalingStudyUrl } from '../results-framework-reporting/result_scaling_study_urls/entities/result_scaling_study_url.entity';
import { ClarisaInnovationCharacteristic } from '../../clarisa/clarisa-innovation-characteristics/entities/clarisa-innovation-characteristic.entity';
import { ClarisaInnovationType } from '../../clarisa/clarisa-innovation-type/entities/clarisa-innovation-type.entity';
import { ClarisaInnovationReadinessLevel } from '../../clarisa/clarisa-innovation-readiness-levels/entities/clarisa-innovation-readiness-level.entity';
import { ClarisaInnovationUseLevel } from '../../clarisa/clarisa-innovation-use-levels/entities/clarisa-innovation-use-level.entity';
import { InnovationUseLevel } from '../results-framework-reporting/innovation-use/enum/innov-use-levels.enum';
import { ResultsInnovationsUseRepository } from '../results/summary/repositories/results-innovations-use.repository';
import { ResultsCapacityDevelopmentsRepository } from '../results/summary/repositories/results-capacity-developments.repository';
import { CapdevsDeliveryMethod } from '../results/capdevs-delivery-methods/entities/capdevs-delivery-method.entity';
import { ClarisaPolicyType } from '../../clarisa/clarisa-policy-types/entities/clarisa-policy-type.entity';
import { ClarisaPolicyStage } from '../../clarisa/clarisa-policy-stages/entities/clarisa-policy-stage.entity';
import { ResultsPolicyChangesRepository } from '../results/summary/repositories/results-policy-changes.repository';
import { ResultQuestionsService } from '../results/result-questions/result-questions.service';
import { PathwayService } from '../ipsr-framework/pathway/pathway.service';
import { ResultType } from '../results/result_types/entities/result_type.entity';
import { ClarisaInitiative } from '../../clarisa/clarisa-initiatives/entities/clarisa-initiative.entity';
import { AssessedDuringExpertWorkshop } from '../ipsr/assessed-during-expert-workshop/entities/assessed-during-expert-workshop.entity';
import { ClarisaApiKeyValidationMis } from './interfaces/clarisa-api-key-validation.interface';
import { BilateralVersioningRulesService } from './versioning-rules/bilateral-versioning-rules.service';
import {
  BilateralResubmissionService,
  resubmissionStatusRefusal,
  ResubmissionKnowledgeProductPort,
  ResubmissionPreflightPort,
  ResubmissionWritersPort,
  ResubmissionWriteArgs,
} from './services/bilateral-resubmission.service';
import { ExternalPlatformIdentity } from './interfaces/external-platform-identity.interface';
import { PrimaryProgramRequestService } from '../results/share-result-request/services/primary-program-request.service';

/** Anticipated innovation user — organization-type rows (same role as PRMS Innovation Dev). */
const INNOVATION_DEV_ANTICIPATED_USER_ORG_ROLE_ID = 5;
/** `clarisa_institution_types.code` for "Other" (anticipated user organizations). */
const INNOVATION_DEV_INSTITUTION_TYPE_OTHER_CODE = 78;

/** PRMS Innovation Use — current (reporting year) vs 2030 sections on actors / orgs / measures. */
const INNOVATION_USE_SECTION_CURRENT = 1;
const INNOVATION_USE_SECTION_2030 = 2;
/**
 * Night sweep 2026-09-23, BIL-2 — which `section_id` values mean "current use" when READING.
 * The W3/bilateral form's writer (`results/summary/innovation_dev.service.ts`
 * `saveAnticipatedInnoUser`) stamps only the 2030 projection (`section_id = 2`) and leaves current
 * rows at NULL, while the ingest API writes 1. Reading only 1 hid every row a reporter added in the
 * form from this summary (measured on prtest, result 9519). NULL is read as current; 2 never is.
 */
const INNOVATION_USE_SECTION_CURRENT_READ = Or(
  Equal(INNOVATION_USE_SECTION_CURRENT),
  IsNull(),
);

/** Capacity sharing — implementing organizations (`summary.service` / PRMS role 3). */
const CAPACITY_SHARING_IMPLEMENTING_ORG_ROLE_ID = 3;

/** Policy change — implementing organizations (`summary.service` / PRMS role 4). */
const POLICY_CHANGE_IMPLEMENTING_ORG_ROLE_ID = 4;

/** Fields stripped from each `ipsr_materials` evidence row in bilateral step 4. */
const IPSR_BILATERAL_STEP_FOUR_MATERIAL_OMIT_KEYS = new Set([
  'creation_date',
  'last_updated_date',
  'description',
  'gender_related',
  'youth_related',
  'nutrition_related',
  'environmental_biodiversity_related',
  'poverty_related',
  'is_supplementary',
  'is_sharepoint',
  'innovation_readiness_related',
  'innovation_use_related',
  'innov_dev_user_demand',
  'evidence_type_id',
]);

/** Map result_type name (ListResultsResultTypeEnum) to result_type.id */
const RESULT_TYPE_NAME_TO_ID: Partial<
  Record<ListResultsResultTypeEnum, number>
> = {
  [ListResultsResultTypeEnum.PolicyChange]: 1,
  [ListResultsResultTypeEnum.InnovationUse]: 2,
  [ListResultsResultTypeEnum.OtherOutcome]: 4,
  [ListResultsResultTypeEnum.CapacitySharingForDevelopment]: 5,
  [ListResultsResultTypeEnum.KnowledgeProduct]: 6,
  [ListResultsResultTypeEnum.InnovationDevelopment]: 7,
  [ListResultsResultTypeEnum.OtherOutput]: 8,
  [ListResultsResultTypeEnum.ImpactContribution]: 9,
  [ListResultsResultTypeEnum.InnovationPackage]: 10,
};

/**
 * When *_tag_level_id equals this, include impact_area_names from result_impact_area_score.
 * (Some legacy migrations used level 3 for the same pattern; adjust if your data uses 3.)
 */
const DAC_IMPACT_AREA_TAG_LEVEL_ID = 3;

const DAC_PILLAR_CONFIG = [
  {
    key: 'gender',
    tagLevelIdField: 'gender_tag_level_id',
    impactAreaCode: 'Gender',
  },
  {
    key: 'climate_change',
    tagLevelIdField: 'climate_change_tag_level_id',
    impactAreaCode: 'Climate',
  },
  {
    key: 'nutrition',
    tagLevelIdField: 'nutrition_tag_level_id',
    impactAreaCode: 'Nutrition',
  },
  {
    key: 'environmental_biodiversity',
    tagLevelIdField: 'environmental_biodiversity_tag_level_id',
    impactAreaCode: 'Environmental',
  },
  {
    key: 'poverty',
    tagLevelIdField: 'poverty_tag_level_id',
    impactAreaCode: 'Poverty',
  },
] as const;

// @akili-spec changes/bilateral-create-upsert-by-code — UBC-T-2. What `resolveResultCodeTarget`
// hands back to `create()` for an eligible target so the header-insert step can restore the
// source's code (`DD-2`) and the outcome can say `versioned` instead of `created`.
// `bilateral/resubmit-rejected-result` RSB-T-2 adds the `'updated'` member: the open-phase
// Rejected result `create()` hands to `BilateralResubmissionService.resubmit` (no insert here).
type ResolvedResultCodeTarget =
  | { operation: 'versioned'; resultCode: number }
  | { operation: 'updated'; target: Result };

/**
 * P2-4067 — one `contributing_partners[]` entry that was NOT linked to the result, returned on
 * `response.outcomes[].warnings` so the platform is told instead of the partner disappearing.
 */
export interface BilateralPartnerWarning {
  field: 'contributing_partners';
  /** Position of the entry in the payload's `contributing_partners[]`. */
  index: number;
  code: 'partner_unresolved' | 'partner_ambiguous' | 'partner_is_cgiar_center';
  message: string;
  institution_id: number | null;
  name: string | null;
  acronym: string | null;
  /** `partner_ambiguous` only: the CLARISA ids that matched. */
  candidate_institution_ids?: number[];
  /** `partner_is_cgiar_center` only: the CLARISA institution the entry resolved to. */
  resolved_institution_id?: number;
}

/**
 * @akili-spec bilateral/innovation-use-actor-follow-up (BIF-T-4, BIF-DD-5): `outcomes[].warnings`
 * carries partner warnings first (P2-4067, unchanged) and then the actor warnings of the result's
 * type handler. `field` tells the two kinds apart.
 */
export type BilateralOutcomeWarning =
  | BilateralPartnerWarning
  | BilateralActorWarning;

@Injectable()
export class BilateralService {
  constructor(
    private readonly dataSource: DataSource,
    private readonly _resultRepository: ResultRepository,
    private readonly _handlersError: HandlersError,
    private readonly _versioningService: VersioningService,
    private readonly _userRepository: UserRepository,
    private readonly _clarisaRegionsRepository: ClarisaRegionsRepository,
    private readonly _yearRepository: YearRepository,
    private readonly _geoScopeRepository: ClarisaGeographicScopeRepository,
    private readonly _resultRegionRepository: ResultRegionRepository,
    private readonly _clarisaCountriesRepository: ClarisaCountriesRepository,
    private readonly _resultCountryRepository: ResultCountryRepository,
    private readonly _clarisaSubnationalAreasRepository: ClarisaSubnationalScopeRepository,
    private readonly _resultCountrySubnationalRepository: ResultCountrySubnationalRepository,
    private readonly _resultByIntitutionsRepository: ResultByIntitutionsRepository,
    private readonly _resultInstitutionsBudgetRepository: ResultInstitutionsBudgetRepository,
    private readonly _clarisaInstitutionsRepository: ClarisaInstitutionsRepository,
    private readonly _evidencesRepository: EvidencesRepository,
    private readonly _evidencesService: EvidencesService,
    private readonly _resultsKnowledgeProductsRepository: ResultsKnowledgeProductsRepository,
    private readonly _resultsKnowledgeProductsService: ResultsKnowledgeProductsService,
    private readonly _clarisaCenters: ClarisaCentersRepository,
    private readonly _userService: UserService,
    private readonly _resultsTocResultsRepository: ResultsTocResultRepository,
    private readonly _clarisaInitiatives: ClarisaInitiativesRepository,
    private readonly _resultsTocResultsIndicatorsRepository: ResultsTocResultIndicatorsRepository,
    private readonly _resultsTocTargetIndicatorRepository: ResultsTocTargetIndicatorRepository,
    private readonly _resultsCenterRepository: ResultsCenterRepository,
    private readonly _clarisaProjectsRepository: ClarisaProjectsRepository,
    private readonly _resultsByProjectsRepository: ResultsByProjectsRepository,
    private readonly _resultByInitiativesRepository: ResultByInitiativesRepository,
    private readonly _shareResultRequestRepository: ShareResultRequestRepository,
    private readonly _nonPooledProjectBudgetRepository: NonPooledProjectBudgetRepository,
    private readonly _resultsInnovationsUseRepository: ResultsInnovationsUseRepository,
    private readonly _resultsCapacityDevelopmentsRepository: ResultsCapacityDevelopmentsRepository,
    private readonly _resultsPolicyChangesRepository: ResultsPolicyChangesRepository,
    private readonly _resultQuestionsService: ResultQuestionsService,
    private readonly _pathwayService: PathwayService,
    private readonly _knowledgeProductHandler: KnowledgeProductBilateralHandler,
    private readonly _capacityChangeHandler: CapacityChangeBilateralHandler,
    private readonly _innovationDevelopmentHandler: InnovationDevelopmentBilateralHandler,
    private readonly _innovationUseHandler: InnovationUseBilateralHandler,
    private readonly _policyChangeHandler: PolicyChangeBilateralHandler,
    private readonly _otherOutputHandler: NoopBilateralHandler,
    private readonly _otherOutcomeHandler: NoopBilateralHandler,
    private readonly _adUserService: AdUserService,
    private readonly _roleByUserRepository: RoleByUserRepository,
    // `PSR-T-5` (design.md DD-2/DD-3) — `populateInitiativeAndTocFromProgramCode` (promoteDraft's
    // only caller, P-3) requests a primary Science Program instead of writing role 1 directly.
    // Already exported by `ShareResultRequestModule`, which `bilateral.module.ts` imports
    // (`PSR-T-2`) — no new module wiring needed.
    private readonly _primaryProgramRequestService: PrimaryProgramRequestService,
    // @akili-spec changes/bilateral-create-upsert-by-code — UBC-DD-1/DD-6: the shared
    // ownership/KP/phase rules `create`'s resolve step reuses, so a `result_code` reuses the
    // exact same eligibility checks `/version` already enforces.
    private readonly _bilateralVersioningRulesService: BilateralVersioningRulesService,
    // @akili-spec bilateral/resubmit-rejected-result — RSB-T-2: where the `updated` branch of the
    // resolve step hands a Rejected result (lock -> re-read status -> pipeline). Required (not
    // @Optional): a missing provider must fail the DI graph, not silently skip a resubmission.
    private readonly _bilateralResubmissionService: BilateralResubmissionService,
    @Optional()
    private readonly _notificationService?: NotificationService,
    // BCT-T-5 / design §5.5 — trailing @Optional() like `_notificationService` above, so a
    // caller that constructs this service without it (or with `undefined`) keeps compiling and
    // keeps emitting the submitted-for-review notification; only the contributor tagging half of
    // `announcePendingReview` is skipped, with a log.
    @Optional()
    private readonly _resultTaggedNotificationService?: ResultTaggedNotificationService,
  ) {
    this.resultTypeHandlerMap = new Map<number, BilateralResultTypeHandler>([
      [_knowledgeProductHandler.resultType, _knowledgeProductHandler],
      [ResultTypeEnum.CAPACITY_SHARING_FOR_DEVELOPMENT, _capacityChangeHandler],
      [_innovationDevelopmentHandler.resultType, _innovationDevelopmentHandler],
      [_innovationUseHandler.resultType, _innovationUseHandler],
      [_policyChangeHandler.resultType, _policyChangeHandler],
      [_otherOutputHandler.resultType, _otherOutputHandler],
      [_otherOutcomeHandler.resultType, _otherOutcomeHandler],
    ]);
  }

  private readonly logger = new Logger(BilateralService.name);
  private readonly resultTypeHandlerMap: Map<
    number,
    BilateralResultTypeHandler
  >;

  async create(
    rootResultsDto: RootResultsDto,
    platform?: ClarisaApiKeyValidationMis,
  ) {
    const incomingResults = this.unwrapIncomingResults(rootResultsDto);

    if (!incomingResults.length) {
      throw new BadRequestException(
        'At least one result payload is required in either "results" or "result".',
      );
    }

    const createdResults = [];
    let resultInfo: any = null;

    for (const result of incomingResults) {
      try {
        // Validate basic data before transaction
        if (!result?.data || typeof result.data !== 'object') {
          throw new BadRequestException(
            'Each result entry must include a "data" object with the bilateral payload.',
          );
        }

        const bilateralDto = result.data;

        // @akili-spec changes/bilateral-create-upsert-by-code — UBC-DD-1: resolve `result_code`
        // before any write (users, contacts and the header are all still ahead of this). A miss
        // of any kind (not found, foreign platform, KP, non-editable status) rejects with a 4xx
        // here and nothing below runs for this result (R-8). An eligible `versioned` target
        // (T-2) flows into the normal create path below; `resultCodeTarget` is what tells the
        // header-insert step to restore the source's code (DD-2) and the outcome to say
        // `versioned` instead of `created`. An `updated` target (RSB-T-2) is handed to
        // `BilateralResubmissionService` right below and never reaches the create sequence.
        const resultCodeTarget = await this.resolveResultCodeTarget(
          bilateralDto,
          platform,
        );

        // P2-4067: the partners this result will NOT link (unresolved, ambiguous, CGIAR centre),
        // reported on its outcome row. A read, resolved by the same lookup `handleInstitutions`
        // makes below, so the warning and the write cannot disagree.
        const partnerWarnings = Array.isArray(
          bilateralDto.contributing_partners,
        )
          ? (
              await this.resolvePartnerInstitutions(
                bilateralDto.contributing_partners,
                bilateralDto.result_type_id,
              )
            ).warnings
          : [];

        // @akili-spec bilateral/innovation-use-actor-follow-up (BIF-T-4, BIF-DD-1): the type
        // handler's warnings hook runs HERE, before the `updated` branch and before
        // `dataSource.transaction`. It writes nothing and throws the 400s of its type, so a bad
        // payload fails before the first write (the transaction below does not roll back, see the
        // orphan incident noted at the preflight). Partner warnings stay first, unchanged.
        const outcomeWarnings: BilateralOutcomeWarning[] = [...partnerWarnings];
        const actorWarnings =
          await this.collectHandlerOutcomeWarnings(bilateralDto);
        outcomeWarnings.push(...actorWarnings);

        // @akili-spec bilateral/resubmit-rejected-result — RSB-T-2/DD-1: only an `updated`
        // target (open-phase, Rejected, owned, same type) leaves the normal create sequence. A
        // no-code create and a `versioned` target never enter this branch: their order and
        // messages are unchanged.
        if (resultCodeTarget?.operation === 'updated') {
          const resubmitted = await this._bilateralResubmissionService.resubmit(
            {
              target: resultCodeTarget.target,
              bilateralDto,
              platform,
              // RSB-T-3: the read-only preflight checks, built from this service own helpers.
              // Passed in (not injected) because this service already injects the resubmission
              // service: the other direction would be a DI cycle.
              preflight: this.buildResubmissionPreflightPort(),
              // RSB-T-5: the writers of the pipeline, same reason.
              writers: this.buildResubmissionWritersPort(),
              // KPC-T-3: the reads of the KP preflight (handle compare, DSpace fetch). Only a KP
              // target carries them, so the params of every other type are exactly what they were.
              ...(Number(resultCodeTarget.target.result_type_id) ===
              ResultTypeEnum.KNOWLEDGE_PRODUCT
                ? {
                    knowledgeProduct:
                      this.buildResubmissionKnowledgeProductPort(),
                  }
                : {}),
            },
          );
          createdResults.push({
            id: resubmitted.id,
            result_code: resubmitted.result_code,
            external_reference: bilateralDto.external_reference?.trim() || null,
            is_duplicate_kp: false,
            warnings: outcomeWarnings,
            operation: 'updated',
            status_id: resubmitted.status_id,
            status: resubmitted.status,
          });
          // RSB-R-17: the resubmission is COMMITTED here. The response body below is enrichment:
          // if reading it fails the platform must still get its `updated` outcome (the status
          // flipped, and a retry would only be refused with a 409). Logged without the payload.
          try {
            resultInfo = await this._resultRepository.findOne({
              where: { id: resubmitted.id },
              relations: this.buildResultRelations(bilateralDto.result_type_id),
            });
            if (resultInfo) {
              resultInfo = this.filterActiveRelations(resultInfo);
              await this.enrichBilateralResultResponse(resultInfo);
            }
          } catch (enrichmentError) {
            // An empty body still carries `outcomes[]` (attached after the loop).
            resultInfo = {};
            this.logger.error(
              `Resubmission of result ${resubmitted.result_code} was committed, but its response could not be built; returning the outcome only.`,
              enrichmentError instanceof Error
                ? enrichmentError.stack
                : undefined,
            );
          }
          continue;
        }

        await this.runResultTypePreflight(bilateralDto);

        // Validate science_program_id BEFORE starting the transaction
        await this.validateTocMappingInitiatives(
          bilateralDto.toc_mapping,
          bilateralDto.contributing_programs,
        );

        // 🛑 The active year and the contributing projects are resolved here, before the first
        // write, for the same reason the two validations above are: `dataSource.transaction`
        // below does NOT enrol these repositories — its manager parameter is unused, so every
        // write inside runs on its own auto-committed connection and nothing can be rolled
        // back. An unresolvable project thrown from inside would leave an orphan result behind
        // (verified 2026-09-21: result 11984 survived a 400). It has to fail before anything
        // is written.
        const year = await this._yearRepository.findOne({
          where: { active: true },
        });
        if (!year) throw new NotFoundException('Active year not found');

        const resolvedProjects = await this.resolveContributingProjects(
          bilateralDto.contributing_bilateral_projects,
          year.year,
        );

        // Captured inside the transaction, consumed AFTER it commits: the submitted-for-review
        // notification must never ride inside the transaction (a notification failure cannot be
        // allowed to roll an ingested result back, and rows written mid-transaction would
        // reference a result that may still vanish).
        let createdResultId: number | null = null;
        let submitterUserId: number | null = null;

        await this.dataSource.transaction(
          async (_transactionalEntityManager) => {
            const adminUser = await this._userRepository.findOne({
              where: { email: 'admin@prms.pr' },
            });

            const createdByUser = await this.findOrCreateUser(
              bilateralDto.created_by,
              adminUser,
            );
            const userId = createdByUser.id;

            const submittedPayload = this.resolveSubmitterPayload(bilateralDto);
            const submittedUser = await this.findOrCreateUser(
              submittedPayload,
              createdByUser,
            );
            const submittedUserId = submittedUser.id;

            const version = await this._versioningService.$_findActivePhase(
              AppModuleIdEnum.REPORTING,
            );
            if (!version)
              throw this._handlersError.returnErrorRes({
                error: version,
                debug: true,
              });

            if (
              bilateralDto.result_type_id ===
                ResultTypeEnum.KNOWLEDGE_PRODUCT &&
              bilateralDto.knowledge_product?.metadataCG?.issue_year != null
            ) {
              const issueYearVal =
                bilateralDto.knowledge_product.metadataCG.issue_year;
              const issueYearRecord = await this._yearRepository.findOne({
                where: { year: issueYearVal },
              });
              if (!issueYearRecord) {
                throw new BadRequestException(
                  `issue_year (${issueYearVal}) is not a valid year in the system. Please use a year that exists in the system.`,
                );
              }
            }

            if (
              bilateralDto.result_type_id === ResultTypeEnum.KNOWLEDGE_PRODUCT
            ) {
              await this.validateKnowledgeProductBeforeCreate(
                bilateralDto,
                version,
                userId,
              );
            } else {
              await this.ensureUniqueTitle(
                bilateralDto.title ?? '',
                version.id,
              );
            }

            // Built per result, not per request: `external_reference` is this result's own id in
            // the calling platform, so it cannot be hoisted out of the loop.
            const externalIdentity = this.buildExternalIdentity(
              bilateralDto,
              platform,
            );

            const resultHeader = await this.initializeResultHeader({
              bilateralDto,
              userId,
              submittedUserId,
              version,
              year,
              externalIdentity,
            });
            const newResultHeader = resultHeader;
            const resultId = resultHeader.id;
            createdResultId = resultId;
            submitterUserId = submittedUserId ?? userId;

            // @akili-spec changes/bilateral-create-upsert-by-code — UBC-T-2/DD-2: right after
            // the header insert, the same place `versionProcessV2` restores it (`vs:300-306`).
            // `result_auto_code` (the trigger, `P-9`) stamps every insert with the next
            // auto-increment value, so a version target's row is born with the wrong code and
            // has to be corrected here, before anything else reads or writes it. The source row
            // is never touched (`R-3`): only this brand-new row's code changes.
            if (resultCodeTarget?.operation === 'versioned') {
              await this._resultRepository.update(resultId, {
                result_code: resultCodeTarget.resultCode,
              });
              newResultHeader.result_code = resultCodeTarget.resultCode;
            }

            await this.handleLeadCenter(
              resultId,
              bilateralDto.lead_center,
              userId,
            );

            const isKpType =
              bilateralDto.result_type_id === ResultTypeEnum.KNOWLEDGE_PRODUCT;

            if (isKpType) {
              // For KP, save without geographic_scope_id (will be set from CGSpace)
              await this._resultRepository.save({
                ...newResultHeader,
              });
            } else if (bilateralDto.geo_focus) {
              const {
                scope_code,
                scope_label,
                regions,
                countries,
                subnational_areas,
              } = bilateralDto.geo_focus;
              const scope = await this.findScope(scope_code, scope_label);
              this.validateGeoFocus(
                scope,
                regions,
                countries,
                subnational_areas,
              );

              await this.handleRegions(newResultHeader, scope, regions);
              await this.handleCountries(
                newResultHeader,
                countries,
                subnational_areas,
                scope.id,
                userId,
              );

              await this._resultRepository.save({
                ...newResultHeader,
                geographic_scope_id: this.resolveScopeId(scope.id, countries),
              });
            } else {
              // For non-KP types, geo_focus is required
              throw new BadRequestException(
                'geo_focus is required for non-Knowledge Product results.',
              );
            }

            await this.handleTocMapping(
              bilateralDto.toc_mapping,
              bilateralDto.contributing_programs,
              userId,
              resultId,
              bilateralDto.result_type_id,
            );
            await this.handleInstitutions(
              resultId,
              bilateralDto.contributing_partners || [],
              userId,
              bilateralDto.result_type_id,
            );
            // KP evidence is created only in populateKPFromCGSpace; avoid double/malformed evidence
            if (!isKpType) {
              await this.handleEvidence(
                resultId,
                bilateralDto.evidence,
                userId,
              );
            }
            await this.handleNonPooledProject(
              resultId,
              userId,
              bilateralDto.contributing_bilateral_projects,
              bilateralDto.result_type_id,
              resolvedProjects,
            );

            await this.runResultTypeHandlers({
              resultId,
              userId,
              bilateralDto,
              isDuplicateResult: false,
            });

            await this.handleContributingCenters(
              resultId,
              bilateralDto.contributing_center || [],
              userId,
              bilateralDto.lead_center,
            );

            // BCT-T-3 — derive owner Centers of the just-persisted contributing projects. Runs
            // inside the closure like its siblings (BCT-P-5: the ingest "transaction" enlists no
            // repository) and never throws, so it cannot fail the ingest.
            await this.ensureDerivedContributingCenters(resultId, userId);

            let kpExtra: any = {};
            if (isKpType) {
              const kp = await this._resultsKnowledgeProductsRepository.findOne(
                {
                  where: { results_id: resultId },
                },
              );
              if (kp) {
                kpExtra = {
                  knowledge_product_id: kp.result_knowledge_product_id,
                  knowledge_product_handle: kp.handle,
                };
              }
            }

            createdResults.push({
              id: resultId,
              result_code: newResultHeader.result_code,
              // Echoed so the caller can pair `result_code` with its own record in a batch
              // response without holding on to request order.
              external_reference: externalIdentity.external_reference,
              is_duplicate_kp: false,
              warnings: outcomeWarnings,
              // @akili-spec changes/bilateral-create-upsert-by-code — UBC-DD-5/R-10: this is
              // always a fresh insert (DD-2 restores the code afterwards for a version target),
              // so `operation` is 'created' unless the resolve step matched an eligible
              // prior-phase source, in which case it is 'versioned' (T-2). T-3's `updated`
              // outcome is a different path (header in place, no insert here).
              operation: resultCodeTarget?.operation ?? 'created',
              status_id: newResultHeader.status_id,
              status:
                ResultStatusData.getFromValue(Number(newResultHeader.status_id))
                  ?.name ?? null,
              ...kpExtra,
            });

            resultInfo = await this._resultRepository.findOne({
              where: { id: newResultHeader.id },
              relations: this.buildResultRelations(bilateralDto.result_type_id),
            });
            if (resultInfo) {
              resultInfo = this.filterActiveRelations(resultInfo);
              await this.enrichBilateralResultResponse(resultInfo);
            }

            this.logger.log(
              `Successfully created bilateral result ${resultId} (code: ${newResultHeader.result_code})`,
            );
          },
        );

        // Ingested results are born in Pending Review, so the Pending Review announcements fire
        // here — post-commit, mirroring the centre form's submitForReview. BCT-T-5: this now goes
        // through the shared orchestrator (submitted notification, then contributor tagging)
        // instead of calling the submitted emitter directly. A `keep_editing: true` ingest lands
        // in Editing, not Pending Review, so both announcements inside no-op on their own status
        // guards without any special-casing here.
        if (createdResultId) {
          await this.announcePendingReview(
            createdResultId,
            submitterUserId ?? 0,
          );
        }
      } catch (error) {
        this.logger.error('Error creating bilateral', error);
        this.logger.error(
          error instanceof Error ? error.stack : JSON.stringify(error),
        );
        throw error;
      }
    }

    // @akili-spec changes/bilateral-create-upsert-by-code — UBC-DD-5/R-10: additive, on
    // `response` itself (not a new top-level key), so the Fetcher's own count
    // (`external-api.mjs:139-157`, which only special-cases `response` being an array or
    // carrying `response.results[]`) is unaffected. One row per result in the request, named
    // `outcomes` rather than `results` for the same reason.
    if (resultInfo) {
      (resultInfo as any).outcomes = createdResults.map((created) => ({
        result_code: created.result_code,
        operation: created.operation,
        status_id: created.status_id,
        status: created.status,
        external_reference: created.external_reference,
        // P2-4067: additive. Always an array; empty when every partner was linked.
        warnings: created.warnings ?? [],
      }));
    }

    return {
      response: resultInfo,
      message: 'Results Bilateral created successfully.',
      status: 201,
    };
  }

  /**
   * BCT-T-5 / design §5.5, §2.2, DD-3 — the one orchestrator both Pending Review hooks call: the
   * centre form's `submitForReview` (`BilateralCenterService`) and the API ingest (`create`,
   * above), always AFTER the state is committed. Replaces the two direct
   * `emitBilateralSubmittedNotification` calls that used to sit at each hook.
   *
   * Two independent try/catch blocks, in that order — submitted, then tagging — so a throwing
   * emitter on one side can never suppress the other (BCT-NFR-1). Neither branch actually needs
   * the wrapper to avoid throwing (both `emitBilateralSubmittedNotification` and
   * `notifyBilateralContributorsOnSubmission` already swallow their own errors), but the two
   * blocks are what makes that independence true even if a caller's test double replaces either
   * method with one that rejects.
   */
  // @akili-spec notifications/bilateral-contributor-tagging
  async announcePendingReview(
    resultId: number,
    emitterUserId: number,
  ): Promise<void> {
    try {
      await this.emitBilateralSubmittedNotification(resultId, emitterUserId);
    } catch (error) {
      this.logger.error(
        `Failed to emit the submitted-for-review notification for result ${resultId}`,
        error as Error,
      );
    }

    try {
      if (!this._resultTaggedNotificationService) {
        this.logger.warn(
          `ResultTaggedNotificationService unavailable; skipping contributor tagging notifications for result ${resultId}`,
        );
        return;
      }
      await this._resultTaggedNotificationService.notifyBilateralContributorsOnSubmission(
        resultId,
        emitterUserId,
      );
    } catch (error) {
      this.logger.error(
        `Failed to emit contributor tagging notifications for result ${resultId}`,
        error as Error,
      );
    }
  }

  /**
   * 2026-09-05 — tells the primary Science Program's members a bilateral result reached Pending
   * Review. Before this, the SP only found out through the review-queue counter; the decision
   * notifications (P2-3157) flow centre-ward, so nothing ever announced the arrival.
   *
   * Called by `announcePendingReview` (BCT-T-5) from BOTH entry paths, always AFTER the state is
   * committed: the centre form's `submitForReview` (BilateralCenterService) and the API ingest
   * (`create`, where results are born already in Pending Review). Recipients are every user with
   * an active role in the primary (role-1) initiative — matching who can actually review today
   * (any member; the role guard is P2-3414/P2-3155 territory). The emitter is filtered out
   * downstream.
   *
   * The suffix is composed here (the P2-3214/P2-3188 split): the lead centre's acronym is not
   * derivable client-side from the notification payload. Never throws — a notification failure
   * must not fail a submit or an ingest that already succeeded.
   */
  async emitBilateralSubmittedNotification(
    resultId: number,
    emitterUserId: number,
  ): Promise<void> {
    try {
      if (!this._notificationService) {
        this.logger.warn(
          `NotificationService unavailable; skipping submitted-for-review notification for result ${resultId}`,
        );
        return;
      }

      // Self-guarding on status: the ingest can re-process a duplicate (knowledge products return
      // their existing header), and a result that is no longer Pending Review must not re-announce.
      const result = await this._resultRepository.findOne({
        where: { id: resultId, is_active: true },
        select: ['id', 'status_id'],
      });
      if (Number(result?.status_id) !== ResultStatusData.PendingReview.value) {
        return;
      }

      const owner =
        await this._resultByInitiativesRepository.getOwnerInitiativeByResult(
          resultId,
        );
      const ownerId = owner?.id != null ? Number(owner.id) : null;
      if (!ownerId) {
        this.logger.log(
          `Result ${resultId} has no primary Science Program; no submitted-for-review notification sent`,
        );
        return;
      }

      const recipients =
        await this._roleByUserRepository.getUserIdsByInitiative(ownerId);
      if (!recipients.length) {
        this.logger.log(
          `No Science Program users to notify for result ${resultId} (initiative ${ownerId})`,
        );
        return;
      }

      let centerText = '';
      try {
        const centers =
          await this._resultsCenterRepository.getAllResultsCenterByResultId(
            resultId,
          );
        const lead = (centers ?? []).find(
          (center: any) => Number(center?.is_leading_result) === 1,
        );
        const label = lead?.acronym || lead?.code;
        if (label) centerText = ` by ${label}`;
      } catch {
        // The centre name is decoration; the notification goes out without it.
      }

      await this._notificationService.emitResultNotification(
        NotificationLevelEnum.RESULT,
        NotificationTypeEnum.BILATERAL_RESULT_SUBMITTED,
        recipients,
        emitterUserId,
        resultId,
        `was submitted for your review${centerText}.`,
      );
    } catch (error) {
      this.logger.error(
        `Failed to emit the submitted-for-review notification for result ${resultId}`,
        error as Error,
      );
    }
  }

  async findOne(id: number) {
    if (!id) {
      throw new BadRequestException('Result id is required.');
    }

    const result = await this._resultRepository.findOne({
      where: { id, source: SourceEnum.Bilateral },
    });

    if (!result) {
      throw new NotFoundException('Bilateral result not found.');
    }

    const resultTypeId = result.result_type_id;
    const resultInfo = await this._resultRepository.findOne({
      where: { id },
      relations: this.buildResultRelations(resultTypeId),
    });

    if (!resultInfo) {
      throw new NotFoundException('Bilateral result not found.');
    }

    const filteredResult = this.filterActiveRelations(resultInfo);
    await this.enrichBilateralResultResponse(filteredResult);

    return {
      response: filteredResult,
      message: 'Bilateral result retrieved successfully.',
      status: 200,
    };
  }

  async findAll(limit: number = 10) {
    const takeLimit = limit && limit > 0 ? limit : 10;

    const results = await this._resultRepository.find({
      where: { source: SourceEnum.Bilateral, is_active: true },
      order: { id: 'DESC' },
      take: takeLimit,
    });

    const resultsWithRelations = await Promise.all(
      results.map(async (result) => {
        const resultTypeId = result.result_type_id;
        const resultWithRelations = await this._resultRepository.findOne({
          where: { id: result.id },
          relations: this.buildResultRelations(resultTypeId),
        });
        const filtered = this.filterActiveRelations(resultWithRelations);
        await this.enrichBilateralResultResponse(filtered);
        return filtered;
      }),
    );

    return {
      response: resultsWithRelations,
      message: 'Bilateral results retrieved successfully.',
      status: 200,
    };
  }

  /**
   * Escapes a string for safe use in LIKE patterns (avoids % and _ as wildcards).
   * Parameterized queries prevent SQL injection; this avoids accidental wildcard behavior.
   */
  private escapeForLike(value: string): string {
    const backslash = '\x5c';
    return value
      .split(backslash)
      .join(String.raw`\\`)
      .split('%')
      .join(String.raw`\%`)
      .split('_')
      .join(String.raw`\_`);
  }

  private applyListResultsFilters(
    qb: SelectQueryBuilder<Result>,
    query: ListResultsQueryDto,
  ): void {
    this.applyListResultsFiltersSourceVersionAndType(qb, query);
    this.applyListResultsFiltersStatus(qb, query);
    this.applyListResultsFiltersDateRange(qb, query);
    this.applyListResultsFiltersCenterAndInitiative(qb, query);
    this.applyListResultsFiltersSearch(qb, query);
  }

  private applyListResultsFiltersSourceVersionAndType(
    qb: SelectQueryBuilder<Result>,
    query: ListResultsQueryDto,
  ): void {
    if (query.source !== undefined) {
      const sourceValue =
        query.source === ListResultsSourceEnum.API
          ? SourceEnum.Bilateral
          : SourceEnum.Result;
      qb.andWhere('r.source = :source', { source: sourceValue });
    }
    if (query.portfolio !== undefined || query.phase_year !== undefined) {
      qb.leftJoin('r.obj_version', 'v');
      if (query.portfolio !== undefined) {
        qb.leftJoin('v.obj_portfolio', 'portfolio').andWhere(
          'portfolio.acronym = :portfolioAcronym',
          { portfolioAcronym: query.portfolio },
        );
      }
      if (query.phase_year !== undefined) {
        qb.andWhere('v.phase_year = :phaseYear', {
          phaseYear: query.phase_year,
        });
      }
    }
    if (query.result_type !== undefined) {
      const resultTypeId = RESULT_TYPE_NAME_TO_ID[query.result_type];
      if (resultTypeId !== undefined) {
        qb.andWhere('r.result_type_id = :resultTypeId', { resultTypeId });
      }
    }
  }

  private applyListResultsFiltersStatus(
    qb: SelectQueryBuilder<Result>,
    query: ListResultsQueryDto,
  ): void {
    if (query.status_id !== undefined) {
      qb.andWhere('r.status_id = :statusId', { statusId: query.status_id });
    }
    if (query.status !== undefined) {
      qb.leftJoin('r.obj_status', 'rs').andWhere(
        'rs.status_name = :statusName',
        { statusName: query.status },
      );
    }
  }

  private applyListResultsFiltersDateRange(
    qb: SelectQueryBuilder<Result>,
    query: ListResultsQueryDto,
  ): void {
    if (query.last_updated_from) {
      qb.andWhere('r.last_updated_date >= :lastUpdatedFrom', {
        lastUpdatedFrom: query.last_updated_from,
      });
    }
    if (query.last_updated_to) {
      qb.andWhere('r.last_updated_date <= :lastUpdatedTo', {
        lastUpdatedTo: query.last_updated_to,
      });
    }
    if (query.created_from) {
      qb.andWhere('r.created_date >= :createdFrom', {
        createdFrom: query.created_from,
      });
    }
    if (query.created_to) {
      qb.andWhere('r.created_date <= :createdTo', {
        createdTo: query.created_to,
      });
    }
  }

  private applyListResultsFiltersCenterAndInitiative(
    qb: SelectQueryBuilder<Result>,
    query: ListResultsQueryDto,
  ): void {
    if (query.center) {
      qb.andWhere(
        `r.id IN (
          SELECT rc.result_id FROM results_center rc
          LEFT JOIN clarisa_center cc ON cc.code = rc.center_id
          LEFT JOIN clarisa_institutions ci ON ci.id = cc.institutionId
          WHERE rc.is_leading_result = 1 AND rc.is_active = 1
          AND (rc.center_id = :centerFilter OR ci.acronym = :centerFilter)
        )`,
        { centerFilter: query.center },
      );
    }
    if (query.initiative_lead_code) {
      qb.andWhere(
        `r.id IN (
          SELECT rbi.result_id FROM results_by_inititiative rbi
          INNER JOIN clarisa_initiatives ci ON ci.id = rbi.inititiative_id AND ci.active = 1
          WHERE rbi.is_active = 1 AND rbi.initiative_role_id = 1
          AND ci.official_code = :initiativeCode
        )`,
        { initiativeCode: query.initiative_lead_code },
      );
    }
  }

  private applyListResultsFiltersSearch(
    qb: SelectQueryBuilder<Result>,
    query: ListResultsQueryDto,
  ): void {
    if (query.search) {
      const escaped = this.escapeForLike(query.search);
      qb.andWhere('r.title LIKE :titleSearch', { titleSearch: `%${escaped}%` });
    }
  }

  async listAllResults(query: ListResultsQueryDto) {
    const pageNum = Number(query.page);
    const limitNum = Number(query.limit);
    const page =
      Number.isFinite(pageNum) && pageNum > 0
        ? pageNum
        : LIST_RESULTS_PAGINATION.defaultPage;
    const limit = Math.min(
      Math.max(
        1,
        Number.isFinite(limitNum)
          ? limitNum
          : LIST_RESULTS_PAGINATION.defaultLimit,
      ),
      LIST_RESULTS_PAGINATION.maxLimit,
    );
    const skip = (page - 1) * limit;

    const qb = this._resultRepository
      .createQueryBuilder('r')
      .orderBy('r.result_code', 'DESC');

    this.applyListResultsFilters(qb, query);

    const [results, total] = await qb.skip(skip).take(limit).getManyAndCount();
    const totalPages = Math.max(1, Math.ceil(total / limit));

    const items = await Promise.all(
      results.map(async (result) => {
        const resultTypeId = result.result_type_id;
        const resultWithRelations = await this._resultRepository.findOne({
          where: { id: result.id },
          relations: this.buildResultRelations(resultTypeId),
        });
        const filtered = this.filterActiveRelations(resultWithRelations);
        await this.enrichBilateralResultResponse(filtered);
        this.attachResultLinks(filtered);
        return filtered;
      }),
    );

    return {
      response: {
        items,
        meta: { total, page, limit, totalPages },
      },
      message: 'Results list retrieved successfully.',
      status: 200,
    };
  }

  /**
   * Attaches the public links documented in the bilateral contract:
   * `pdf_link` (PDF / report view) and `prms_link` (web UI deep link).
   * Same pattern as result.repository.ts (pdf_link) and the fetcher mapper.
   */
  private attachResultLinks(result: any): void {
    if (!result?.result_code) return;
    const phase = result.version_id ?? result.obj_version?.id ?? 6;
    const pdfBase = (
      process.env.FRONT_END_PDF_ENDPOINT ??
      'https://reporting.cgiar.org/reports/result-details/'
    ).replace(/\/+$/, '');
    const frontendBase =
      pdfBase.replace(/\/reports\/result-details$/, '') ||
      'https://reporting.cgiar.org';
    result.pdf_link = `${pdfBase}/${result.result_code}?phase=${phase}`;
    result.prms_link = `${frontendBase}/result/result-detail/${result.result_code}/general-information?phase=${phase}`;
  }

  async getResultsForSync(
    bilateral?: boolean,
    type?: string,
  ): Promise<Array<{ type: string; result_id: number; data: any }>> {
    // Build where clause
    const where: any = {
      source: SourceEnum.Bilateral,
      is_active: true,
    };

    // Filter by result type if provided
    if (type) {
      const typeMap: Record<string, number> = {
        knowledge_product: ResultTypeEnum.KNOWLEDGE_PRODUCT,
        capacity_sharing: ResultTypeEnum.CAPACITY_SHARING_FOR_DEVELOPMENT,
        innovation_development: ResultTypeEnum.INNOVATION_DEVELOPMENT,
        innovation_use: ResultTypeEnum.INNOVATION_USE,
        other_output: ResultTypeEnum.OTHER_OUTPUT,
        other_outcome: ResultTypeEnum.OTHER_OUTCOME,
        policy_change: ResultTypeEnum.POLICY_CHANGE,
      };

      const resultTypeId = typeMap[type.toLowerCase()];
      if (resultTypeId) {
        where.result_type_id = resultTypeId;
      } else {
        this.logger.warn(`Unknown result type: ${type}`);
      }
    }

    // Get all results matching the criteria (no limit)
    let results = await this._resultRepository.find({
      where,
      order: { id: 'DESC' },
    });

    // Filter by bilateral flag if true (only results with contributing_bilateral_projects)
    if (bilateral === true) {
      const resultIdsWithProjects = await this._resultsByProjectsRepository
        .createQueryBuilder('rbp')
        .select('DISTINCT rbp.result_id', 'result_id')
        .getRawMany();

      const ids = resultIdsWithProjects.map((r) => r.result_id);
      if (ids.length > 0) {
        results = results.filter((r) => ids.includes(r.id));
      } else {
        // No results have projects, return empty array
        results = [];
      }
    }

    // Build relations and filter active relations for each result
    const resultsWithRelations = await Promise.all(
      results.map(async (result) => {
        const resultTypeId = result.result_type_id;
        const resultWithRelations = await this._resultRepository.findOne({
          where: { id: result.id },
          relations: this.buildResultRelations(resultTypeId),
        });
        const filteredResult = this.filterActiveRelations(resultWithRelations);
        await this.enrichBilateralResultResponse(filteredResult);

        // Map result type ID to string type name
        const typeMap: Record<number, string> = {
          [ResultTypeEnum.KNOWLEDGE_PRODUCT]: 'knowledge_product',
          [ResultTypeEnum.CAPACITY_SHARING_FOR_DEVELOPMENT]: 'capacity_sharing',
          [ResultTypeEnum.INNOVATION_DEVELOPMENT]: 'innovation_development',
          [ResultTypeEnum.INNOVATION_USE]: 'innovation_use',
          [ResultTypeEnum.INNOVATION_USE_IPSR]: 'innovation_package',
          [ResultTypeEnum.OTHER_OUTPUT]: 'other_output',
          [ResultTypeEnum.OTHER_OUTCOME]: 'other_outcome',
          [ResultTypeEnum.POLICY_CHANGE]: 'policy_change',
        };

        return {
          type: typeMap[resultTypeId] || 'unknown',
          result_id: result.id,
          data: filteredResult,
        };
      }),
    );

    return resultsWithRelations;
  }

  private buildResultRelations(resultTypeId?: number) {
    const isKpType = resultTypeId === ResultTypeEnum.KNOWLEDGE_PRODUCT;
    const isInnovationDev =
      resultTypeId === ResultTypeEnum.INNOVATION_DEVELOPMENT;
    const isInnovationUse = resultTypeId === ResultTypeEnum.INNOVATION_USE;
    return {
      obj_result_by_initiatives: {
        obj_initiative: true,
      },
      obj_version: true,
      obj_geographic_scope: true,
      obj_result_type: true,
      obj_result_level: true,
      obj_status: true,
      obj_created: true,
      obj_external_submitter: true,
      result_region_array: {
        region_object: true,
      },
      result_country_array: {
        country_object: true,
        result_countries_subnational_array: {
          clarisa_subnational_scope_object: true,
        },
      },
      result_center_array: {
        clarisa_center_object: {
          clarisa_institution: true,
        },
      },
      obj_results_toc_result: true,
      evidence_array: {
        evidenceSharepointArray: true,
      },
      ...(isKpType && {
        result_knowledge_product_array: {
          result_knowledge_product_keyword_array: true,
          result_knowledge_product_metadata_array: true,
          result_knowledge_product_author_array: true,
        },
      }),
      ...(isInnovationDev && {
        results_innovations_dev_object: {
          innovation_characterization: true,
          innovation_nature: true,
          innovation_readiness_level: true,
        },
      }),
      ...(isInnovationUse && {
        results_innovations_use_object: {
          obj_innovation_use_level: true,
        },
      }),
    };
  }

  private async validateTocMappingInitiatives(
    tocMapping?: any,
    contributingPrograms?: any[],
  ): Promise<void> {
    this.logger.debug(
      `Validating TOC mapping initiatives. tocMapping: ${JSON.stringify(tocMapping)}, contributingPrograms: ${JSON.stringify(contributingPrograms)}`,
    );

    const scienceProgramIds = this.collectScienceProgramIds(
      tocMapping,
      contributingPrograms,
    );

    if (scienceProgramIds.length === 0) {
      this.logger.debug(
        'No science_program_id found to validate. Skipping validation.',
      );
      return;
    }

    this.logger.debug(
      `Validating ${scienceProgramIds.length} science_program_id(s): ${scienceProgramIds.join(', ')}`,
    );

    const invalidPrograms = await this.validateInitiatives(scienceProgramIds);

    if (invalidPrograms.length > 0) {
      const errorMessage = `The following science_program_id(s) do not exist in CLARISA: ${invalidPrograms.join(', ')}. Please provide valid initiative codes.`;
      this.logger.error(errorMessage);
      throw new BadRequestException(errorMessage);
    }

    this.logger.debug('All science_program_id(s) are valid.');
  }

  private collectScienceProgramIds(
    tocMapping?: any,
    contributingPrograms?: any[],
  ): string[] {
    const scienceProgramIds: string[] = [];

    const tocProgramId = this.extractProgramIdFromTocMapping(tocMapping);
    if (tocProgramId) {
      scienceProgramIds.push(tocProgramId);
    }

    const contributingIds =
      this.extractProgramIdsFromContributing(contributingPrograms);
    scienceProgramIds.push(...contributingIds);

    return scienceProgramIds;
  }

  private extractProgramIdFromTocMapping(tocMapping?: any): string | null {
    if (!tocMapping || typeof tocMapping !== 'object') {
      this.logger.debug(
        `toc_mapping is not a valid object: ${typeof tocMapping}`,
      );
      return null;
    }

    if (
      'science_program_id' in tocMapping &&
      tocMapping.science_program_id != null
    ) {
      const programId = String(tocMapping.science_program_id).trim();
      if (programId) {
        this.logger.debug(
          `Found science_program_id in toc_mapping: ${programId}`,
        );
        return programId;
      }
      this.logger.warn(
        'toc_mapping.science_program_id is empty or whitespace only',
      );
    } else {
      this.logger.debug(
        'toc_mapping.science_program_id is missing or null/undefined',
      );
    }

    return null;
  }

  private extractProgramIdsFromContributing(
    contributingPrograms?: any[],
  ): string[] {
    const programIds: string[] = [];

    if (!Array.isArray(contributingPrograms)) {
      return programIds;
    }

    contributingPrograms.forEach((program, index) => {
      if (
        program &&
        typeof program === 'object' &&
        program.science_program_id
      ) {
        const programId = String(program.science_program_id).trim();
        if (programId) {
          programIds.push(programId);
          this.logger.debug(
            `Found science_program_id in contributing_programs[${index}]: ${programId}`,
          );
        }
      }
    });

    return programIds;
  }

  private async validateInitiatives(
    scienceProgramIds: string[],
  ): Promise<string[]> {
    const invalidPrograms: string[] = [];

    for (const programId of scienceProgramIds) {
      const normalizedCode = programId.trim().toUpperCase();
      this.logger.debug(
        `Checking initiative with code: ${programId} (normalized: ${normalizedCode})`,
      );

      const init = await this._clarisaInitiatives.findOne({
        where: { official_code: normalizedCode },
      });

      if (!init) {
        this.logger.warn(
          `Initiative not found for science_program_id: ${programId} (normalized: ${normalizedCode})`,
        );
        invalidPrograms.push(programId);
      } else {
        this.logger.debug(
          `Initiative found: id=${init.id}, code=${init.official_code}`,
        );
      }
    }

    return invalidPrograms;
  }

  private unwrapIncomingResults(
    rootResultsDto: RootResultsDto,
  ): ResultBilateralDto[] {
    if (!rootResultsDto) {
      return [];
    }

    if (
      Array.isArray(rootResultsDto.results) &&
      rootResultsDto.results.length > 0
    ) {
      return rootResultsDto.results;
    }

    if (rootResultsDto.result) {
      return [rootResultsDto.result];
    }

    if (
      rootResultsDto.data &&
      typeof rootResultsDto.data === 'object' &&
      Object.keys(rootResultsDto.data).length > 0
    ) {
      return [
        {
          type: rootResultsDto.type ?? 'BILATERAL',
          data: rootResultsDto.data,
        },
      ];
    }

    return [];
  }

  private async findOrCreateUser(userData, adminUser): Promise<any> {
    if (!userData?.email) {
      throw new BadRequestException('User email is required.');
    }

    const user = await this._userRepository.findOne({
      where: { email: userData.email },
    });

    if (!user) {
      const emailDomain = (userData.email.split('@')[1] || '').toLowerCase();
      const isCgiar = /cgiar/.test(emailDomain);
      const createUserDto: CreateUserDto = {
        first_name:
          typeof userData.name === 'string' && userData.name.trim() !== ''
            ? userData.name
            : '(no name)',
        last_name: '(external)',
        email: userData.email,
        is_cgiar: isCgiar,
        created_by: adminUser?.id,
      };

      this.logger.log(`Creating new user for email: ${createUserDto.email}`);
      try {
        const createdUserWrapper = await this._userService.createFull(
          createUserDto,
          adminUser?.id,
          {
            skipCgiarAdLookup: true,
            skipAllEmails: true,
            skipCognitoRegistration: true,
          },
        );

        let createdUser: any = createdUserWrapper;
        if (
          createdUserWrapper &&
          typeof createdUserWrapper === 'object' &&
          'response' in createdUserWrapper &&
          createdUserWrapper.response
        ) {
          createdUser = createdUserWrapper.response;
        }

        if (!createdUser?.id) {
          const failure = `message=${createdUserWrapper?.message ?? 'n/a'}, status=${createdUserWrapper?.status ?? 'n/a'}`;
          throw new Error(
            `User creation failed: createFull did not return a valid user object for email=${createUserDto.email} (${failure})`,
          );
        }

        this.logger.debug(
          `Created user unwrapped: ${JSON.stringify({ id: createdUser.id, email: createUserDto.email })}`,
        );
        return createdUser;
      } catch (error) {
        this.logger.error(
          `Failed to create user for email ${createUserDto.email}: message=${(error as any)?.message ?? 'n/a'}, status=${(error as any)?.status ?? 'n/a'}`,
          error instanceof Error ? error.stack : JSON.stringify(error),
        );
        throw new BadRequestException(
          `Unable to create user account for ${createUserDto.email}. Please contact support.`,
        );
      }
    }

    this.logger.debug(
      `Found existing user: ${JSON.stringify({ id: user.id, email: user.email })}`,
    );
    return user;
  }

  private async getSystemUserToken(): Promise<TokenDto> {
    const adminUser = await this._userRepository.findOne({
      where: { email: 'admin@prms.pr' },
    });

    if (adminUser) {
      return {
        id: adminUser.id,
        email: adminUser.email,
        first_name: adminUser.first_name ?? 'Admin',
        last_name: adminUser.last_name ?? 'PRMS',
      };
    }

    return {
      id: 0,
      email: 'system@prms.pr',
      first_name: 'System',
      last_name: 'Bilateral',
    };
  }

  private resolveSubmitterPayload(bilateralDto: CreateBilateralDto) {
    if (bilateralDto?.submitted_by?.email) {
      return bilateralDto.submitted_by;
    }
    return bilateralDto?.created_by;
  }

  private async handleTocMapping(
    toc,
    contributingPrograms: any[],
    userId,
    resultId,
    resultTypeId?: number,
    // RSB-T-5 / DD-5: the resubmission passes `suppressPrimaryRole` when the payload's primary is
    // not the current owner. Role 1 is then written by `PrimaryProgramRequestService.transferPrimary`
    // in the resubmission's final transaction (`RRC-R-17`), never here, so the previous owner stays
    // active until that transaction commits. Everything else about the mapping is unchanged: the
    // ToC row is still written for the requested primary, and the contributor drafts still hang off
    // it (DD-6). The create path never passes it.
    options?: { suppressPrimaryRole?: boolean },
  ) {
    if (!toc || typeof toc !== 'object') {
      this.logger.warn(
        'handleTocMapping received invalid toc object; skipping',
      );
      return;
    }

    const mappings: Array<
      {
        science_program_id?: string;
        aow_compose_code?: string;
        result_title?: string;
        result_indicator_description?: string;
        result_indicator_type_name?: string;
        target_contribution?: number;
      } & { roleId: number }
    > = [];

    mappings.push({ ...toc, roleId: 1 });

    if (Array.isArray(contributingPrograms)) {
      contributingPrograms.forEach((contrib) =>
        mappings.push({ ...contrib, roleId: 2 }),
      );
    }

    let ownerInitiativeId: number | null = null;
    const REQUEST_STATUS_CONTRIBUTING = 4;

    for (const mapping of mappings) {
      const {
        science_program_id,
        aow_compose_code,
        result_title,
        result_indicator_description,
        result_indicator_type_name,
        target_contribution,
        roleId,
      } = mapping;

      this.logger.debug(
        `Processing TOC mapping: science_program_id=${science_program_id}, roleId=${roleId}, hasData=${!!(aow_compose_code || result_title)}`,
      );

      // Minimum validation: science_program_id is required
      if (!science_program_id) {
        this.logger.warn(
          `TOC mapping missing required field: science_program_id (role ${roleId})`,
        );
        continue;
      }

      // Search for the initiative (normalize the code for search)
      const normalizedCode = science_program_id?.trim().toUpperCase();
      const init = await this._clarisaInitiatives.findOne({
        where: { official_code: normalizedCode },
      });

      if (!init) {
        this.logger.error(
          `TOC mapping initiative not found for official_code=${science_program_id} (normalized: ${normalizedCode}, role ${roleId}). Cannot create TOC mapping without initiative.`,
        );
        continue;
      }

      // Contributing programs (roleId 2): store in share_result_request with request_status_id = 4 only
      if (roleId === 2) {
        if (ownerInitiativeId == null) {
          this.logger.warn(
            'Contributing program processed before owner initiative; skipping. Ensure toc_mapping (role 1) is sent first.',
          );
          continue;
        }
        try {
          const existingShare =
            await this._shareResultRequestRepository.findOne({
              where: {
                result_id: resultId,
                owner_initiative_id: ownerInitiativeId,
                shared_inititiative_id: init.id,
                request_status_id: REQUEST_STATUS_CONTRIBUTING,
                is_active: true,
              },
            });
          if (!existingShare) {
            await this._shareResultRequestRepository.save({
              result_id: resultId,
              owner_initiative_id: ownerInitiativeId,
              shared_inititiative_id: init.id,
              approving_inititiative_id: init.id,
              request_status_id: REQUEST_STATUS_CONTRIBUTING,
              requested_by: userId,
              is_active: true,
            });
            this.logger.debug(
              `Created share_result_request (request_status_id=${REQUEST_STATUS_CONTRIBUTING}) for result ${resultId}, owner=${ownerInitiativeId}, shared=${init.id} (${science_program_id})`,
            );
          }
        } catch (err) {
          this.logger.error(
            `Error saving share_result_request for contributing program ${science_program_id}: ${(err as Error).message}`,
          );
          throw err;
        }
        continue;
      }

      // From here: roleId === 1 (main toc) — full flow: results_by_initiative + results_toc_result
      ownerInitiativeId = init.id;

      // Flexible: attempt toc_result_id mapping when we have at least result_title (from ToC); otherwise initiative-only
      const hasTitleForToc = !!result_title?.trim();
      const hasFullMappingData =
        hasTitleForToc &&
        (!!aow_compose_code?.trim() ||
          !!result_indicator_description?.trim() ||
          !!result_indicator_type_name?.trim());
      const attemptTocSearch = hasTitleForToc;

      if (!attemptTocSearch) {
        this.logger.log(
          `[TOC] No result_title provided for ${science_program_id} → initiative-only mapping (no toc_result_id lookup)`,
        );
      } else if (!hasFullMappingData) {
        this.logger.log(
          `[TOC] result_title provided for ${science_program_id} → attempting ToC search by title (and initiative); optional aow/indicator fields may be empty`,
        );
      }

      this.logger.debug(
        `Processing TOC mapping for ${science_program_id} (role ${roleId}): attemptTocSearch=${attemptTocSearch}, hasFullMappingData=${hasFullMappingData}`,
      );

      try {
        let mapToToc: any[] | null = null;
        let firstMap: any = null;
        let isInitiativeOnlyMapping = true; // By default, assume basic mapping

        // If we have result_title, attempt to find ToC mapping (flexible: by title + initiative; aow/indicator optional)
        if (attemptTocSearch) {
          this.logger.log(
            `[TOC] Attempting ToC mapping search for ${science_program_id} (result_title length=${result_title?.length ?? 0})`,
          );
          mapToToc =
            await this._resultsTocResultsRepository.findTocResultsForBilateral({
              ...mapping,
              // toc_work_packages.initiativeId stores the program CODE ('SP13'), not the PRMS
              // id (62): passing init.id made the indicator query never match, so only the
              // title-only fallback answered and the indicator + target_contribution were lost.
              initiative_id: init.official_code,
            });

          const foundWithTocResultId =
            Array.isArray(mapToToc) &&
            mapToToc.length > 0 &&
            mapToToc[0].toc_result_id;

          if (foundWithTocResultId) {
            firstMap = mapToToc[0];
            isInitiativeOnlyMapping = false;
            this.logger.debug(
              `ToC mapping found for ${science_program_id}: toc_result_id=${firstMap.toc_result_id}`,
            );
          } else {
            this.logger.warn(
              `TOC search did not match any ToC results for ${science_program_id}. Will create initiative-only mapping (toc_result_id=null).`,
            );
          }
        } else {
          this.logger.debug(
            `No result_title for ${science_program_id}, will create initiative-only mapping`,
          );
        }

        // If there is no full mapping, create basic initiative-only mapping
        if (isInitiativeOnlyMapping) {
          firstMap = {
            toc_result_id: null,
            toc_results_indicator_id: null,
            science_program_id: science_program_id,
            category: null,
            number_target: null,
            target_date: null,
          };
          this.logger.debug(
            `Prepared basic initiative mapping for ${science_program_id}`,
          );
        }

        if (!init.active) {
          this.logger.warn(
            `TOC mapping initiative found but is not active: id=${init.id}, official_code=${init.official_code} (role ${roleId}). Proceeding anyway.`,
          );
        }

        this.logger.debug(
          `Found initiative: id=${init.id}, name=${init.name}, official_code=${init.official_code}, active=${init.active}. Processing TOC mapping (role: ${roleId}, isInitiativeOnly: ${isInitiativeOnlyMapping})`,
        );

        // Create/update result_by_initiative relationship (main toc only)
        this.logger.debug(
          `Upserting result_by_initiative: resultId=${resultId}, initiativeId=${init.id}, roleId=${roleId}`,
        );
        try {
          if (options?.suppressPrimaryRole) {
            // DD-5 (amended): no new ACTIVE role 1 here (that is ownership, and the direct transfer
            // writes it, `RRC-R-17`). The lead-program investment still needs a row to hang off, so
            // it goes on an INACTIVE role-1 row that the transfer reactivates in its ownership write.
            const pendingRowId = await this.findOrCreatePendingPrimaryRow(
              resultId,
              init.id,
              userId,
            );
            await this.saveLeadProgramInvestment(
              resultId,
              init.id,
              toc,
              resultTypeId,
              userId,
              pendingRowId,
            );
          } else {
            await this.upsertResultInitiative(
              resultId,
              init.id,
              roleId,
              userId,
            );
            this.logger.debug(
              `Successfully upserted result_by_initiative for result ${resultId}, initiative ${init.id}`,
            );
          }
          if (!options?.suppressPrimaryRole) {
            await this.saveLeadProgramInvestment(
              resultId,
              init.id,
              toc,
              resultTypeId,
              userId,
            );
          }
        } catch (err) {
          this.logger.error(
            `Error upserting result_by_initiative for result ${resultId}, initiative ${init.id}: ${(err as Error).message}`,
          );
          throw err; // Re-throw to be caught by outer catch
        }

        // Determine toc_level_id if we have category
        const categoryToLevelMap = {
          OUTPUT: 1,
          OUTCOME: 2,
          EOI: 3,
        };

        const tocLevelId = firstMap.category
          ? categoryToLevelMap[firstMap.category.toUpperCase()]
          : null;

        if (firstMap.category && !tocLevelId) {
          this.logger.warn(
            `TOC mapping has invalid category: ${firstMap.category}`,
          );
        }

        // Search if a TOC mapping already exists for this result and initiative
        // Use IsNull() when toc_result_id is null for correct search
        const whereCondition: any = {
          result_id: resultId,
          initiative_id: init.id,
          is_active: true,
        };

        if (firstMap.toc_result_id === null) {
          whereCondition.toc_result_id = IsNull();
          this.logger.debug(
            `Searching for existing TOC mapping with null toc_result_id for result ${resultId}, initiative ${init.id}`,
          );
        } else {
          whereCondition.toc_result_id = firstMap.toc_result_id;
          this.logger.debug(
            `Searching for existing TOC mapping with toc_result_id=${firstMap.toc_result_id} for result ${resultId}, initiative ${init.id}`,
          );
        }

        const existingToc = await this._resultsTocResultsRepository.findOne({
          where: whereCondition,
        });

        // Create or update the basic record in results_toc_result
        let tocMapping;

        // Validate that the found record actually corresponds to the correct initiative
        if (existingToc && existingToc.initiative_id !== init.id) {
          this.logger.warn(
            `Found TOC mapping (id: ${existingToc.result_toc_result_id}) but initiative_id mismatch: expected ${init.id}, found ${existingToc.initiative_id}. Will create new mapping.`,
          );
          // Don't use this record, create a new one
          const newTocMappingData = {
            created_by: userId,
            toc_result_id: firstMap.toc_result_id,
            initiative_ids: init.id,
            initiative_id: init.id,
            result_id: resultId,
            toc_level_id: tocLevelId,
            planned_result: true,
          };
          this.logger.debug(
            `Creating new TOC mapping due to initiative_id mismatch`,
          );
          tocMapping =
            await this._resultsTocResultsRepository.save(newTocMappingData);
          this.logger.debug(
            `Successfully created new TOC mapping (id: ${tocMapping.result_toc_result_id}) for result ${resultId}, initiative ${init.id} (${science_program_id})`,
          );
        } else if (existingToc) {
          // The record exists and corresponds to the correct initiative
          this.logger.debug(
            `Found existing TOC mapping (id: ${existingToc.result_toc_result_id}) for result ${resultId}, initiative ${init.id} (${science_program_id})`,
          );
          // Update planned_result to true if not already set
          if (existingToc.planned_result !== true) {
            await this._resultsTocResultsRepository.update(
              { result_toc_result_id: existingToc.result_toc_result_id },
              { planned_result: true, last_updated_by: userId },
            );
            existingToc.planned_result = true;
            this.logger.debug(
              `Updated planned_result to true for existing TOC mapping ${existingToc.result_toc_result_id}`,
            );
          }
          tocMapping = existingToc;
        } else {
          this.logger.debug(
            `No existing TOC mapping found. Creating new one for result ${resultId}, initiative ${init.id} (${science_program_id})`,
          );
          try {
            const newTocMappingData = {
              created_by: userId,
              toc_result_id: firstMap.toc_result_id,
              initiative_ids: init.id,
              initiative_id: init.id,
              result_id: resultId,
              toc_level_id: tocLevelId,
              planned_result: true, // Mark as planned_result = 1
            };
            this.logger.debug(
              `Attempting to save TOC mapping with data: ${JSON.stringify(newTocMappingData)}`,
            );
            const newTocMapping =
              await this._resultsTocResultsRepository.save(newTocMappingData);
            this.logger.debug(
              `Successfully created new TOC mapping (id: ${newTocMapping.result_toc_result_id}) for result ${resultId}, initiative ${init.id} (${science_program_id}) with planned_result=true, toc_result_id=${firstMap.toc_result_id}`,
            );
            tocMapping = newTocMapping;
          } catch (saveError) {
            this.logger.error(
              `Error saving TOC mapping for result ${resultId}, initiative ${init.id} (${science_program_id}): ${(saveError as Error).message}`,
            );
            this.logger.error(`Error stack: ${(saveError as Error).stack}`);
            throw saveError; // Re-throw to be caught by outer catch
          }
        }

        // BTC-R-2: a sent target_contribution with nothing to attach it to (no indicator
        // match, or an indicator with no target) is dropped, not rejected — the ToC match is
        // fuzzy, and rejecting would fail pushes that succeed today (BTC-DD-2). Never log the
        // payload, only the result id and the reason.
        const contributionWasSent =
          target_contribution !== undefined && target_contribution !== null;

        // If we have full mapping (with indicator), create/update indicators
        if (!isInitiativeOnlyMapping && firstMap.toc_results_indicator_id) {
          const existingIndicator =
            await this._resultsTocResultsIndicatorsRepository.findOne({
              where: {
                results_toc_results_id: tocMapping.result_toc_result_id,
                toc_results_indicator_id: firstMap.toc_results_indicator_id,
              },
            });

          const indicatorRecord =
            existingIndicator ??
            (await this._resultsTocResultsIndicatorsRepository.save({
              created_by: userId,
              results_toc_results_id: tocMapping.result_toc_result_id,
              toc_results_indicator_id: firstMap.toc_results_indicator_id,
            }));

          if (firstMap.number_target) {
            const targetDate = firstMap.target_date
              ? Number(firstMap.target_date)
              : null;

            const existingTarget =
              await this._resultsTocTargetIndicatorRepository.findOne({
                where: {
                  result_toc_result_indicator_id:
                    indicatorRecord.result_toc_result_indicator_id,
                  number_target: firstMap.number_target,
                },
              });

            if (!existingTarget) {
              await this._resultsTocTargetIndicatorRepository.save({
                number_target: firstMap.number_target,
                result_toc_result_indicator_id:
                  indicatorRecord.result_toc_result_indicator_id,
                contributing_indicator: target_contribution ?? 1,
                target_date: targetDate,
                created_by: userId,
                last_updated_by: userId,
                is_active: true,
              });
            }
          } else if (contributionWasSent) {
            this.logger.warn(
              `TOC mapping target_contribution was sent for result ${resultId} but the matched indicator has no target; contribution was not stored.`,
            );
          }
        } else if (contributionWasSent) {
          this.logger.warn(
            `TOC mapping target_contribution was sent for result ${resultId} but the ToC match resolved no indicator (initiative-only or title-only match); contribution was not stored.`,
          );
        }

        const mappingType = isInitiativeOnlyMapping
          ? 'basic initiative'
          : 'full TOC';
        this.logger.debug(
          `TOC mapping processed successfully for program ${science_program_id} (role ${roleId}) - ${mappingType} mapping`,
        );
      } catch (err) {
        this.logger.error(
          `TOC mapping unexpected error for program ${mapping.science_program_id} (role ${roleId}): ${
            (err as Error).message
          }`,
        );
        this.logger.error(`TOC mapping error stack: ${(err as Error).stack}`);
        // Don't continue with next mapping if there's a critical error
        // but also don't fail the entire process
        continue;
      }
    }
  }

  private async resetTocData(resultId: number) {
    await this._resultsTocTargetIndicatorRepository.logicalDelete(resultId);
    await this._resultsTocResultsIndicatorsRepository.logicalDelete(resultId);
    await this._resultsTocResultsRepository.logicalDelete(resultId);
    await this._resultByInitiativesRepository.logicalDelete(resultId);
    await this._shareResultRequestRepository.logicalDelete(resultId);
  }

  /** Bilateral JSON: region rows without internal ids / audit columns. */
  private slimBilateralResultRegionRow(rr: any) {
    return {
      region_id: rr.region_id ?? null,
      geo_scope_role_id: rr.geo_scope_role_id ?? null,
      region_object: rr.region_object ?? null,
    };
  }

  /** Bilateral JSON: country rows without internal ids / audit columns. */
  private slimBilateralResultCountrySubnationalRow(sn: any) {
    return {
      clarisa_subnational_scope_code: sn.clarisa_subnational_scope_code ?? null,
      geo_scope_role_id: sn.geo_scope_role_id ?? null,
      clarisa_subnational_scope_object:
        sn.clarisa_subnational_scope_object ?? null,
    };
  }

  private slimBilateralResultCountryRow(
    rc: any,
    onlyActive: (arr: any[]) => any[],
  ) {
    const subs = onlyActive(rc?.result_countries_subnational_array).map((sn) =>
      this.slimBilateralResultCountrySubnationalRow(sn),
    );
    return {
      country_id: rc.country_id ?? null,
      geo_scope_role_id: rc.geo_scope_role_id ?? null,
      country_object: rc.country_object ?? null,
      result_countries_subnational_array: subs,
    };
  }

  private filterActiveRelations(result: any) {
    if (!result) return result;
    const onlyActive = (arr: any[]) =>
      Array.isArray(arr)
        ? arr.filter(
            (item) =>
              item?.is_active === undefined ||
              item.is_active === null ||
              item.is_active === true ||
              item.is_active === 1,
          )
        : arr;

    result.result_region_array = onlyActive(result.result_region_array)?.map(
      (rr) => this.slimBilateralResultRegionRow(rr),
    );
    result.result_country_array = onlyActive(result.result_country_array)?.map(
      (rc) => this.slimBilateralResultCountryRow(rc, onlyActive),
    );
    result.result_by_institution_array = onlyActive(
      result.result_by_institution_array,
    );
    result.result_center_array = onlyActive(result.result_center_array);
    result.obj_results_toc_result = onlyActive(result.obj_results_toc_result);
    result.obj_result_by_project = onlyActive(result.obj_result_by_project);
    const activeEvidence = onlyActive(result.evidence_array);
    result.evidence_array = Array.isArray(activeEvidence)
      ? activeEvidence
          .filter((e) => Number(e?.evidence_type_id) === EvidenceTypeEnum.MAIN)
          .map((e) => {
            // @akili-spec bilateral/evidence-privacy-tag (EVP-T-5, EVP-R-6, EVP-DD-5)
            e.is_public = exposedEvidenceIsPublic(e);
            return e;
          })
      : activeEvidence;
    result.result_knowledge_product_array = onlyActive(
      result.result_knowledge_product_array,
    );

    if (result.obj_version && typeof result.obj_version === 'object') {
      result.obj_version = {
        id: result.obj_version.id,
        phase_year: result.obj_version.phase_year,
        phase_name: result.obj_version.phase_name,
      };
    }

    return result;
  }

  /**
   * Leading org for the result: when `is_lead_by_partner` is true, the **partner** row
   * with `is_leading_result` (Clarisa institution); otherwise the **lead centre** from
   * `result_center_array` (Clarisa center code + institution).
   */
  private async buildLeadingResult(result: any): Promise<{
    lead_kind: 'center' | 'partner';
    id: number | null;
    code: string | null;
    name: string;
    acronym: string;
  } | null> {
    const isLeadByPartner =
      result?.is_lead_by_partner === true || result?.is_lead_by_partner === 1;

    if (isLeadByPartner && result?.id != null) {
      const rows = await this._resultByIntitutionsRepository.find({
        where: {
          result_id: result.id,
          is_active: true,
          institution_roles_id: InstitutionRoleEnum.PARTNER,
          is_leading_result: true,
        },
        relations: { obj_institutions: true },
      });
      const row = rows[0];
      const inst = row?.obj_institutions;
      if (!inst) return null;
      return {
        lead_kind: 'partner',
        id: inst.id ?? null,
        code: null,
        name: inst.name ?? '',
        acronym: inst.acronym ?? '',
      };
    }

    const centers = result?.result_center_array;
    if (!Array.isArray(centers)) return null;
    const leading = centers.find(
      (c: any) => c?.is_leading_result === true || c?.is_leading_result === 1,
    );
    if (!leading?.clarisa_center_object) return null;
    const cc = leading.clarisa_center_object;
    const inst = cc?.clarisa_institution;
    let institutionId: number | null = null;
    if (cc.institutionId != null) {
      const n = Number(cc.institutionId);
      if (Number.isFinite(n)) institutionId = n;
    } else if (inst?.id != null) {
      const n = Number(inst.id);
      if (Number.isFinite(n)) institutionId = n;
    }
    return {
      lead_kind: 'center',
      id: institutionId,
      code: cc.code ?? null,
      name: inst?.name ?? '',
      acronym: inst?.acronym ?? '',
    };
  }

  /**
   * Latest active submission row for QA / Submitted results (who submitted and when).
   */
  private async buildLastSubmissionMetadata(resultId: number): Promise<{
    id: number;
    created_date: Date;
    comment: string | null;
    status: boolean;
    status_id: number | null;
    submitted_by: {
      user_id: number;
      first_name: string | null;
      last_name: string | null;
    };
  } | null> {
    const rows = (await this.dataSource.query(
      `SELECT s.id, s.created_date, s.comment, s.status, s.status_id, s.user_id,
              u.first_name, u.last_name
       FROM submission s
       LEFT JOIN users u ON u.id = s.user_id
       WHERE s.results_id = ? AND s.is_active = 1
       ORDER BY s.created_date DESC
       LIMIT 1`,
      [resultId],
    )) as Array<{
      id: number;
      created_date: Date;
      comment: string | null;
      status: boolean | number;
      status_id: number | null;
      user_id: number;
      first_name: string | null;
      last_name: string | null;
    }>;

    const row = rows[0];
    if (!row) return null;

    return {
      id: Number(row.id),
      created_date: row.created_date,
      comment: row.comment ?? null,
      status: row.status === true || row.status === 1,
      status_id: row.status_id == null ? null : Number(row.status_id),
      submitted_by: {
        user_id: Number(row.user_id),
        first_name: row.first_name ?? null,
        last_name: row.last_name ?? null,
      },
    };
  }

  /**
   * Bilateral-only slim project list: Clarisa project short name, institution acronym
   * (exposed as organization_code in the API payload) and the project external code
   * (exposed as external_code).
   */
  private async buildBilateralProjectsSummary(resultId: number): Promise<
    Array<{
      short_name: string | null;
      organization_code: string | null;
      external_code: string | null;
    }>
  > {
    const rows = await this._resultsByProjectsRepository.find({
      where: {
        result_id: resultId,
        is_active: true,
        obj_result_project: { is_active: true },
      },
      relations: {
        obj_clarisa_project: {
          obj_organization: true,
        },
      },
    });

    return rows
      .filter((r) => r.obj_clarisa_project)
      .map((r) => {
        const p = r.obj_clarisa_project;
        const org = p.obj_organization;
        return {
          short_name: p.shortName ?? null,
          organization_code: org?.acronym ?? null,
          external_code: p.externalCode ?? null,
        };
      });
  }

  /**
   * Bilateral / OpenSearch: only partner institutions (role 2), minimal fields.
   */
  private async buildBilateralPartnerInstitutionsSummary(
    resultId: number,
  ): Promise<
    Array<{
      institutions_id: number;
      name: string | null;
      acronym: string | null;
      is_predicted: boolean;
      is_leading_result: boolean;
      institution_type_name: string | null;
    }>
  > {
    const rows = await this._resultByIntitutionsRepository.find({
      where: {
        result_id: resultId,
        is_active: true,
        institution_roles_id: InstitutionRoleEnum.PARTNER,
        obj_result: { is_active: true },
      },
      relations: {
        obj_institutions: {
          obj_institution_type_code: true,
        },
      },
    });

    return rows
      .filter((row) => {
        if (row.obj_institutions) return true;
        if (row.institutions_id != null) {
          this.logger.warn(
            `Bilateral partner row for result ${resultId} (results_by_institution id=${row.id}): institutions_id set but institution not found`,
          );
        }
        return false;
      })
      .map((row) => {
        const inst = row.obj_institutions;
        const typeObj = inst.obj_institution_type_code;
        return {
          institutions_id: row.institutions_id ?? inst.id,
          name: inst.name ?? null,
          acronym: inst.acronym ?? null,
          is_predicted: !!row.is_predicted,
          is_leading_result: Boolean(row.is_leading_result),
          institution_type_name: typeObj?.name ?? null,
        };
      });
  }

  /**
   * Knowledge products: bilateral payload exposes only the public **handle**.
   */
  private buildKnowledgeProductBilateralSummary(result: any) {
    const onlyActive = (arr: any[] | undefined) =>
      Array.isArray(arr)
        ? arr.filter(
            (item) =>
              item?.is_active === undefined ||
              item?.is_active === null ||
              item.is_active === true ||
              item.is_active === 1,
          )
        : [];

    const kps = onlyActive(result?.result_knowledge_product_array);
    const kp = kps[0];
    if (!kp) return null;

    return {
      handle: kp.handle ?? null,
    };
  }

  /**
   * Slim DAC payload: tag description only from GenderTagLevel; when tag level id is
   * {@link DAC_IMPACT_AREA_TAG_LEVEL_ID}, impact_area_names from result_impact_area_score
   * (ImpactAreasScoresComponent.name), filtered by impact_area pillar.
   */
  private async buildDacScoresSummary(
    resultId: number,
    row: Record<string, unknown>,
  ): Promise<
    Record<string, { tag_title: string | null; impact_area_names: string[] }>
  > {
    const tagLevelIds = DAC_PILLAR_CONFIG.map((p) => row[p.tagLevelIdField])
      .filter((id) => id != null && Number.isFinite(Number(id)))
      .map(Number);
    const uniqueTagIds = [...new Set(tagLevelIds)];

    const titleById = new Map<number, string>();
    if (uniqueTagIds.length > 0) {
      const levels = await this.dataSource.getRepository(GenderTagLevel).find({
        where: { id: In(uniqueTagIds) },
        select: ['id', 'description'],
      });
      for (const l of levels) {
        titleById.set(Number(l.id), l.description ?? '');
      }
    }

    const riasRows = await this.dataSource
      .getRepository(ResultImpactAreaScore)
      .find({
        where: { result_id: resultId, is_active: true },
        relations: { impact_area_score: true },
      });

    const out: Record<
      string,
      { tag_title: string | null; impact_area_names: string[] }
    > = {};
    for (const pillar of DAC_PILLAR_CONFIG) {
      const tid = row[pillar.tagLevelIdField];
      const tagTitle =
        tid != null && Number.isFinite(Number(tid))
          ? (titleById.get(Number(tid)) ?? null)
          : null;

      let impact_area_names: string[] = [];
      if (Number(tid) === DAC_IMPACT_AREA_TAG_LEVEL_ID) {
        impact_area_names = riasRows
          .filter((r) => {
            const comp = r.impact_area_score;
            return (
              comp &&
              comp.is_active !== false &&
              comp.impact_area === pillar.impactAreaCode
            );
          })
          .map((r) => r.impact_area_score.name)
          .filter((n): n is string => typeof n === 'string' && n.length > 0);
      }

      out[pillar.key] = { tag_title: tagTitle, impact_area_names };
    }

    return out;
  }

  /** Numeric budget field for bilateral summaries (null when missing / non-finite). */
  private bilateralBudgetAmountOrNull(value: unknown): number | null {
    if (value === null || value === undefined) return null;
    const n = Number(value);
    return Number.isFinite(n) ? n : null;
  }

  /**
   * Slim initiative budget row — shared by Innovation Dev / Innovation Use summaries
   * and IPSR bilateral `step_four` (same inner shape; no PRMS join PKs or audit fields).
   */
  private slimBilateralInitiativeBudgetRow(
    row: unknown,
  ): Record<string, unknown> | null {
    if (!row || typeof row !== 'object' || Array.isArray(row)) return null;
    const b = row as Record<string, unknown>;
    const ri = b['obj_result_initiative'] as
      | Record<string, unknown>
      | undefined;
    const ini = ri?.['obj_initiative'] as Record<string, unknown> | undefined;
    const idRaw = ini?.['id'];
    const initiative =
      ini == null
        ? null
        : {
            id:
              idRaw == null || !Number.isFinite(Number(idRaw))
                ? null
                : Number(idRaw),
            official_code: (ini['official_code'] as string | null) ?? null,
            name: (ini['name'] as string | null) ?? null,
          };
    return {
      current_year: this.bilateralBudgetAmountOrNull(b['current_year']),
      next_year: this.bilateralBudgetAmountOrNull(b['next_year']),
      kind_cash: this.bilateralBudgetAmountOrNull(b['kind_cash']),
      is_determined: b['is_determined'] ?? null,
      initiative,
    };
  }

  private slimBilateralProjectBudgetRow(
    row: unknown,
  ): Record<string, unknown> | null {
    if (!row || typeof row !== 'object' || Array.isArray(row)) return null;
    const b = row as Record<string, unknown>;
    const rp = b['obj_result_project'] as Record<string, unknown> | undefined;
    const proj = rp?.['obj_clarisa_project'] as
      | Record<string, unknown>
      | undefined;
    const idRaw = proj?.['id'];
    const project =
      proj == null
        ? null
        : {
            id:
              idRaw == null || !Number.isFinite(Number(idRaw))
                ? null
                : Number(idRaw),
            short_name: (proj['shortName'] as string | null) ?? null,
            full_name: (proj['fullName'] as string | null) ?? null,
          };
    return {
      in_cash: this.bilateralBudgetAmountOrNull(b['in_cash']),
      in_kind: this.bilateralBudgetAmountOrNull(b['in_kind']),
      kind_cash: this.bilateralBudgetAmountOrNull(b['kind_cash']),
      is_determined: b['is_determined'] ?? null,
      project,
    };
  }

  private slimBilateralPartnerBudgetRow(
    row: unknown,
  ): Record<string, unknown> | null {
    if (!row || typeof row !== 'object' || Array.isArray(row)) return null;
    const b = row as Record<string, unknown>;
    const rbi = b['obj_result_institution'] as
      | Record<string, unknown>
      | undefined;
    const inst = rbi?.['obj_institutions'] as
      | Record<string, unknown>
      | undefined;
    const typeObj = inst?.['obj_institution_type_code'] as
      | Record<string, unknown>
      | undefined;
    const linkId = rbi?.['institutions_id'];
    const instIdRaw = inst?.['id'];
    let clarisaInstId: number | null = null;
    if (linkId != null && Number.isFinite(Number(linkId))) {
      clarisaInstId = Number(linkId);
    } else if (instIdRaw != null && Number.isFinite(Number(instIdRaw))) {
      clarisaInstId = Number(instIdRaw);
    }
    const institution =
      inst == null
        ? null
        : {
            id:
              instIdRaw == null || !Number.isFinite(Number(instIdRaw))
                ? null
                : Number(instIdRaw),
            name: (inst['name'] as string | null) ?? null,
            acronym: (inst['acronym'] as string | null) ?? null,
            institution_type_name: (typeObj?.['name'] as string | null) ?? null,
          };
    return {
      kind_cash: this.bilateralBudgetAmountOrNull(b['kind_cash']),
      in_cash: this.bilateralBudgetAmountOrNull(b['in_cash']),
      in_kind: this.bilateralBudgetAmountOrNull(b['in_kind']),
      is_determined: b['is_determined'] ?? null,
      institutions_id: clarisaInstId,
      institution,
    };
  }

  private mapBilateralBudgetArray(
    raw: unknown,
    mapper: (row: unknown) => Record<string, unknown> | null,
  ): Record<string, unknown>[] {
    if (raw == null) return [];
    if (!Array.isArray(raw)) return [];
    const out: Record<string, unknown>[] = [];
    for (const row of raw) {
      const mapped = mapper(row);
      if (mapped) out.push(mapped);
    }
    return out;
  }

  /**
   * Initiative / bilateral / partner budgets; optionally reference materials &
   * user-need evidence (Inno Dev only — Inno Use bilateral omits the latter two).
   */
  private async buildInnovationSharedBudgetAndEvidenceExtras(
    resultId: number,
    options?: { includeReferenceAndUserNeedEvidence?: boolean },
  ) {
    const includeEvidence =
      options?.includeReferenceAndUserNeedEvidence !== false;

    const [initiatives, rbpRows, institutions] = await Promise.all([
      this._resultByInitiativesRepository.find({
        where: { result_id: resultId, is_active: true },
      }),
      this._resultsByProjectsRepository.find({
        where: { result_id: resultId, is_active: true },
      }),
      this._resultByIntitutionsRepository.find({
        where: { result_id: resultId, is_active: true },
      }),
    ]);

    let refs: Evidence[] = [];
    let userNeedDemandEvidence: Evidence[] = [];
    if (includeEvidence) {
      [refs, userNeedDemandEvidence] = await Promise.all([
        this._evidencesRepository.find({
          where: {
            result_id: resultId,
            evidence_type_id: EvidenceTypeEnum.MATERIALS,
            is_active: 1,
          },
        }),
        this._evidencesRepository.find({
          where: {
            result_id: resultId,
            evidence_type_id: EvidenceTypeEnum.USER_NEED_USER_DEMAND,
            is_active: 1,
          },
        }),
      ]);
    }

    let initiativeBudgetRows: ResultInitiativeBudget[] = [];
    if (initiatives.length) {
      initiativeBudgetRows = await this.dataSource
        .getRepository(ResultInitiativeBudget)
        .find({
          where: {
            result_initiative_id: In(initiatives.map((i) => i.id)),
            is_active: true,
          },
          relations: {
            obj_result_initiative: { obj_initiative: true },
          },
        });
    }

    let bilateralBudgetRows: any[] = [];
    if (rbpRows.length) {
      bilateralBudgetRows = await this._nonPooledProjectBudgetRepository.find({
        where: {
          result_project_id: In(rbpRows.map((r) => r.id)),
          is_active: true,
        },
        relations: {
          obj_result_project: { obj_clarisa_project: true },
        },
      });
    }

    let partnerBudgetRows: ResultInstitutionsBudget[] = [];
    if (institutions.length) {
      partnerBudgetRows = await this._resultInstitutionsBudgetRepository.find({
        where: {
          result_institution_id: In(institutions.map((i) => i.id)),
          is_active: true,
        },
        relations: {
          obj_result_institution: {
            obj_institutions: { obj_institution_type_code: true },
          },
        },
      });
    }

    return {
      initiative_budget: initiativeBudgetRows
        .map((b) => this.slimBilateralInitiativeBudgetRow(b))
        .filter((x): x is Record<string, unknown> => x != null),
      bilateral_project_budget: bilateralBudgetRows
        .map((b) => this.slimBilateralProjectBudgetRow(b))
        .filter((x): x is Record<string, unknown> => x != null),
      partner_budget: partnerBudgetRows
        .map((b) => this.slimBilateralPartnerBudgetRow(b))
        .filter((x): x is Record<string, unknown> => x != null),
      ...(includeEvidence
        ? {
            reference_materials: refs.map((e) => ({ link: e.link })),
            evidence_of_user_need_user_demand: userNeedDemandEvidence.map(
              (e) => ({
                link: e.link,
              }),
            ),
          }
        : {}),
    };
  }

  private async buildInnovationDevelopmentBilateralExtra(
    resultId: number,
    dev: any,
  ) {
    const anticipated_user_demand = {
      actors: [] as Array<{
        actor_type_name: string | null;
        other_actor_type?: string | null;
        sex_and_age_disaggregation: boolean | null;
        addressing_demands: string | null;
        has_women?: boolean | null;
        has_women_youth?: boolean | null;
        has_men?: boolean | null;
        has_men_youth?: boolean | null;
      }>,
      organizations: [] as Array<{
        institution_type_name: string | null;
        addressing_demands: string | null;
        other_institution?: string | null;
      }>,
      measures: [] as Array<{
        unit_of_measure: string | null;
        quantity: number | null;
        addressing_demands: string | null;
      }>,
    };

    const [actors, measures, orgTypes, sharedBudget] = await Promise.all([
      this.dataSource.getRepository(ResultActor).find({
        where: { result_id: resultId, is_active: true },
        relations: { obj_actor_type: true },
      }),
      this.dataSource.getRepository(ResultIpMeasure).find({
        where: { result_id: resultId, is_active: true },
      }),
      this.dataSource.getRepository(ResultsByInstitutionType).find({
        where: {
          results_id: resultId,
          institution_roles_id: INNOVATION_DEV_ANTICIPATED_USER_ORG_ROLE_ID,
          is_active: true,
        },
        relations: { obj_institution_types: true },
      }),
      this.buildInnovationSharedBudgetAndEvidenceExtras(resultId),
    ]);

    anticipated_user_demand.actors = actors.map((a) => {
      const disagg = a.sex_and_age_disaggregation === true;
      let sexAndAgeDisaggregation: boolean | null = null;
      if (a.sex_and_age_disaggregation === true) {
        sexAndAgeDisaggregation = true;
      } else if (a.sex_and_age_disaggregation === false) {
        sexAndAgeDisaggregation = false;
      }
      const actorTypeId = Number(
        a.actor_type_id ?? a.obj_actor_type?.actor_type_id,
      );
      const isOtherActorType =
        Number.isFinite(actorTypeId) && actorTypeId === 5;
      const base = {
        actor_type_name: a.obj_actor_type?.name ?? null,
        ...(isOtherActorType
          ? { other_actor_type: a.other_actor_type ?? null }
          : {}),
        sex_and_age_disaggregation: sexAndAgeDisaggregation,
        addressing_demands: a.addressing_demands ?? null,
      };
      if (disagg) {
        return base;
      }
      return {
        ...base,
        has_women: a.has_women ?? null,
        has_women_youth: a.has_women_youth ?? null,
        has_men: a.has_men ?? null,
        has_men_youth: a.has_men_youth ?? null,
      };
    });

    anticipated_user_demand.measures = measures.map((m) => ({
      unit_of_measure: m.unit_of_measure ?? null,
      quantity: m.quantity == null ? null : Number(m.quantity),
      addressing_demands: m.addressing_demands ?? null,
    }));

    anticipated_user_demand.organizations = orgTypes.map((o) => {
      const institutionTypeId = Number(
        o.institution_types_id ?? o.obj_institution_types?.code,
      );
      const isOtherInstitutionType =
        Number.isFinite(institutionTypeId) &&
        institutionTypeId === INNOVATION_DEV_INSTITUTION_TYPE_OTHER_CODE;
      const base = {
        institution_type_name: o.obj_institution_types?.name ?? null,
        addressing_demands: o.addressing_demands ?? null,
      };
      return isOtherInstitutionType
        ? { ...base, other_institution: o.other_institution ?? null }
        : base;
    });

    let scaling_study_urls: string[] = [];
    const readinessId = Number(dev?.innovation_readiness_level_id);
    if (
      Number.isFinite(readinessId) &&
      readinessId >= InnovationReadinessLevelByLevel.Level_6 &&
      dev?.result_innovation_dev_id
    ) {
      const urls = await this.dataSource
        .getRepository(ResultScalingStudyUrl)
        .find({
          where: {
            result_innov_dev_id: dev.result_innovation_dev_id,
            is_active: true,
          },
        });
      scaling_study_urls = urls
        .map((u) => u.study_url)
        .filter((s): s is string => typeof s === 'string' && s.length > 0);
    }

    return {
      anticipated_user_demand,
      ...sharedBudget,
      scaling_study_urls,
    };
  }

  private resolveInnovationDevTypologyPromise(
    dev: any,
    natureCode: number,
  ): Promise<ClarisaInnovationType | null> {
    if (dev.innovation_nature) {
      return Promise.resolve(dev.innovation_nature);
    }
    if (Number.isFinite(natureCode)) {
      return this.dataSource
        .getRepository(ClarisaInnovationType)
        .findOne({ where: { code: natureCode } });
    }
    return Promise.resolve(null);
  }

  private resolveInnovationDevReadinessPromise(
    dev: any,
    readinessFk: number,
  ): Promise<ClarisaInnovationReadinessLevel | null> {
    if (dev.innovation_readiness_level) {
      return Promise.resolve(dev.innovation_readiness_level);
    }
    if (Number.isFinite(readinessFk)) {
      return this.dataSource
        .getRepository(ClarisaInnovationReadinessLevel)
        .findOne({ where: { id: readinessFk } });
    }
    return Promise.resolve(null);
  }

  private resolveInnovationDevCharacterizationPromise(
    dev: any,
    charFk: number,
  ): Promise<ClarisaInnovationCharacteristic | null> {
    if (dev.innovation_characterization) {
      return Promise.resolve(dev.innovation_characterization);
    }
    if (Number.isFinite(charFk)) {
      return this.dataSource
        .getRepository(ClarisaInnovationCharacteristic)
        .findOne({ where: { id: charFk } });
    }
    return Promise.resolve(null);
  }

  private mapInnovationDevBilateralCoreSummary(
    dev: any,
    characterization: ClarisaInnovationCharacteristic | null,
    typology: ClarisaInnovationType | null,
    readinessEntity: ClarisaInnovationReadinessLevel | null,
  ) {
    return {
      short_name: dev.short_title ?? null,
      characterization: characterization
        ? {
            id: characterization.id,
            name: characterization.name ?? null,
            definition: characterization.definition ?? null,
          }
        : null,
      typology: typology
        ? {
            id: typology.code == null ? null : Number(typology.code),
            code: typology.code ?? null,
            name: typology.name ?? null,
            definition: typology.definition ?? null,
          }
        : null,
      innovation_user_to_be_determined: !!dev.innovation_user_to_be_determined,
      innovation_developers: dev.innovation_developers ?? null,
      innovation_collaborators: dev.innovation_collaborators ?? null,
      innovation_readiness_level: readinessEntity
        ? {
            id: readinessEntity.id,
            level:
              readinessEntity.level == null
                ? null
                : Number(readinessEntity.level),
            name: readinessEntity.name ?? null,
            definition: readinessEntity.definition ?? null,
          }
        : null,
      evidences_justification: dev.evidences_justification ?? null,
      has_scaling_studies: !!dev.has_scaling_studies,
    };
  }

  private async buildInnovationDevelopmentBilateralSummary(filtered: any) {
    const dev = filtered?.results_innovations_dev_object;
    if (!dev || dev.is_active === false) return null;

    const natureCode = Number(dev.innovation_nature_id);
    const readinessFk = Number(dev.innovation_readiness_level_id);
    const charFk = Number(dev.innovation_characterization_id);

    const [characterization, typology, readinessEntity] = await Promise.all([
      this.resolveInnovationDevCharacterizationPromise(dev, charFk),
      this.resolveInnovationDevTypologyPromise(dev, natureCode),
      this.resolveInnovationDevReadinessPromise(dev, readinessFk),
    ]);

    const core = this.mapInnovationDevBilateralCoreSummary(
      dev,
      characterization,
      typology,
      readinessEntity,
    );

    const extra = await this.buildInnovationDevelopmentBilateralExtra(
      filtered.id,
      dev,
    );
    return { ...core, ...extra };
  }

  private mapInnovationUseBilateralActor(a: ResultActor) {
    const disagg = a.sex_and_age_disaggregation === true;
    let sexAndAgeDisaggregation: boolean | null = null;
    if (a.sex_and_age_disaggregation === true) {
      sexAndAgeDisaggregation = true;
    } else if (a.sex_and_age_disaggregation === false) {
      sexAndAgeDisaggregation = false;
    }
    const actorTypeId = Number(
      a.actor_type_id ?? a.obj_actor_type?.actor_type_id,
    );
    const isOtherActorType = Number.isFinite(actorTypeId) && actorTypeId === 5;
    const base = {
      actor_type_name: a.obj_actor_type?.name ?? null,
      ...(isOtherActorType
        ? { other_actor_type: a.other_actor_type ?? null }
        : {}),
      sex_and_age_disaggregation: sexAndAgeDisaggregation,
      addressing_demands: a.addressing_demands ?? null,
      // @akili-spec bilateral/innovation-use-actor-follow-up (BIF-T-4, BIF-R-8, P-10): additive.
      // @akili-spec changes/innovation-use-nature-all-actors (INA-T-4): `use_nature` is stored for
      // any actor type, `count_unit` for Farmers only (the writers' whitelist); an unanswered or
      // unsupported value reads `null`.
      count_unit: a.count_unit ?? null,
      use_nature: a.use_nature ?? null,
    };
    if (disagg) {
      return {
        ...base,
        how_many: a.how_many == null ? null : Number(a.how_many),
      };
    }
    return {
      ...base,
      women: a.women == null ? null : Number(a.women),
      women_youth: a.women_youth == null ? null : Number(a.women_youth),
      men: a.men == null ? null : Number(a.men),
      men_youth: a.men_youth == null ? null : Number(a.men_youth),
    };
  }

  private mapInnovationUseBilateralOrganization(o: ResultsByInstitutionType) {
    const institutionTypeId = Number(
      o.institution_types_id ?? o.obj_institution_types?.code,
    );
    const isOtherInstitutionType =
      Number.isFinite(institutionTypeId) &&
      institutionTypeId === INNOVATION_DEV_INSTITUTION_TYPE_OTHER_CODE;
    const base = {
      institution_type_name: o.obj_institution_types?.name ?? null,
      addressing_demands: o.addressing_demands ?? null,
      how_many: o.how_many == null ? null : Number(o.how_many),
      graduate_students:
        o.graduate_students == null ? null : Number(o.graduate_students),
    };
    return isOtherInstitutionType
      ? { ...base, other_institution: o.other_institution ?? null }
      : base;
  }

  private mapInnovationUseBilateralMeasure(m: ResultIpMeasure) {
    return {
      unit_of_measure: m.unit_of_measure ?? null,
      quantity: m.quantity == null ? null : Number(m.quantity),
      addressing_demands: m.addressing_demands ?? null,
    };
  }

  /** IPSR `innovatonUse` → same shape as innovation use bilateral `current_section` inner payload. */
  private mapIpsrInnovatonUseToTargetInnovationUseShape(
    innovatonUse: unknown,
  ): {
    actors: unknown[];
    organizations: unknown[];
    other_quantitative: unknown[];
  } {
    const raw = innovatonUse as
      | {
          actors?: ResultActor[];
          organization?: ResultsByInstitutionType[];
          measures?: ResultIpMeasure[];
        }
      | undefined;
    const actors = Array.isArray(raw?.actors)
      ? raw!.actors!.map((a) => this.mapInnovationUseBilateralActor(a))
      : [];
    const organizations = Array.isArray(raw?.organization)
      ? raw!.organization!.map((o) =>
          this.mapInnovationUseBilateralOrganization(o),
        )
      : [];
    const other_quantitative = Array.isArray(raw?.measures)
      ? raw!.measures!.map((m) => this.mapInnovationUseBilateralMeasure(m))
      : [];
    return { actors, organizations, other_quantitative };
  }

  private clarisaInnovationReadinessLevelBilateralSlim(
    e: ClarisaInnovationReadinessLevel | null | undefined,
  ): {
    id: number;
    level: number | null;
    name: string | null;
    definition: string | null;
  } | null {
    if (!e) return null;
    return {
      id: Number(e.id),
      level: e.level == null ? null : Number(e.level),
      name: e.name ?? null,
      definition: e.definition ?? null,
    };
  }

  private clarisaInnovationUseLevelBilateralSlim(
    e: ClarisaInnovationUseLevel | null | undefined,
  ): {
    id: number;
    level: number | null;
    name: string | null;
    definition: string | null;
  } | null {
    if (!e) return null;
    return {
      id: Number(e.id),
      level: e.level == null ? null : Number(e.level),
      name: e.name ?? null,
      definition: e.definition ?? null,
    };
  }

  private resolveClarisaReadinessSlimForIpsrStep3(
    fk: unknown,
    obj: ClarisaInnovationReadinessLevel | undefined | null,
    byId: Map<number, ClarisaInnovationReadinessLevel>,
  ) {
    if (obj) return this.clarisaInnovationReadinessLevelBilateralSlim(obj);
    const n = Number(fk);
    if (!Number.isFinite(n) || n <= 0) return null;
    return this.clarisaInnovationReadinessLevelBilateralSlim(byId.get(n));
  }

  private resolveClarisaUseSlimForIpsrStep3(
    fk: unknown,
    obj: ClarisaInnovationUseLevel | undefined | null,
    byId: Map<number, ClarisaInnovationUseLevel>,
  ) {
    if (obj) return this.clarisaInnovationUseLevelBilateralSlim(obj);
    const n = Number(fk);
    if (!Number.isFinite(n) || n <= 0) return null;
    return this.clarisaInnovationUseLevelBilateralSlim(byId.get(n));
  }

  private collectIpsrStep3ClarisaLevelIds(
    rows: any[],
    packageRow?: any,
  ): { readiness: Set<number>; use: Set<number> } {
    const readiness = new Set<number>();
    const use = new Set<number>();
    const addRead = (v: unknown) => {
      const n = Number(v);
      if (Number.isFinite(n) && n > 0) readiness.add(n);
    };
    const addUse = (v: unknown) => {
      const n = Number(v);
      if (Number.isFinite(n) && n > 0) use.add(n);
    };
    const scan = (row: any) => {
      if (!row || typeof row !== 'object') return;
      addRead(row.readiness_level_evidence_based);
      addUse(row.use_level_evidence_based);
      addRead(row.current_innovation_readiness_level);
      addUse(row.current_innovation_use_level);
      addRead(row.potential_innovation_readiness_level);
      addUse(row.potential_innovation_use_level);
    };
    for (const row of rows) scan(row);
    if (packageRow) scan(packageRow);
    return { readiness, use };
  }

  private mapIpsrStepThreeEvidenceBasedRow(
    row: any,
    readinessById: Map<number, ClarisaInnovationReadinessLevel>,
    useById: Map<number, ClarisaInnovationUseLevel>,
  ): Record<string, unknown> {
    return {
      result_title: row?.obj_result?.title ?? null,
      result_code:
        row?.obj_result?.result_code == null
          ? null
          : Number(row.obj_result.result_code),
      innovation_readiness_level_evidence_based:
        this.resolveClarisaReadinessSlimForIpsrStep3(
          row?.readiness_level_evidence_based,
          row?.obj_readiness_level_evidence_based,
          readinessById,
        ),
      readinees_evidence_link: row?.readinees_evidence_link ?? null,
      readiness_details_of_evidence: row?.readiness_details_of_evidence ?? null,
      innovation_use_level_evidence_based:
        this.resolveClarisaUseSlimForIpsrStep3(
          row?.use_level_evidence_based,
          row?.obj_use_level_evidence_based,
          useById,
        ),
      use_evidence_link: row?.use_evidence_link ?? null,
      use_details_of_evidence: row?.use_details_of_evidence ?? null,
    };
  }

  private mapIpsrPathwayStepThreeWorkshopLevelRow(
    row: any,
    packageElement: string,
    complementaryIndex: number | null,
    mode: 'current_only' | 'current_and_potential',
    readinessById: Map<number, ClarisaInnovationReadinessLevel>,
    useById: Map<number, ClarisaInnovationUseLevel>,
  ): Record<string, unknown> {
    const current = {
      innovation_readiness_level: this.resolveClarisaReadinessSlimForIpsrStep3(
        row?.current_innovation_readiness_level,
        undefined,
        readinessById,
      ),
      innovation_use_level: this.resolveClarisaUseSlimForIpsrStep3(
        row?.current_innovation_use_level,
        undefined,
        useById,
      ),
    };
    const base: Record<string, unknown> = {
      package_element: packageElement,
      complementary_index: complementaryIndex,
      result_title: row?.obj_result?.title ?? null,
      result_code:
        row?.obj_result?.result_code == null
          ? null
          : Number(row.obj_result.result_code),
      current,
    };
    if (mode === 'current_and_potential') {
      base.potential = {
        innovation_readiness_level:
          this.resolveClarisaReadinessSlimForIpsrStep3(
            row?.potential_innovation_readiness_level,
            undefined,
            readinessById,
          ),
        innovation_use_level: this.resolveClarisaUseSlimForIpsrStep3(
          row?.potential_innovation_use_level,
          undefined,
          useById,
        ),
      };
    }
    return base;
  }

  /**
   * IPSR pathway step 3 for bilateral: mirror PRMS step 3 (expert workshop selection + conditional
   * readiness/use self-assessment table, evidence-based levels + links + details, current use).
   */
  private async mapIpsrPathwayStepThreeForBilateral(
    stepThreeRaw: unknown,
  ): Promise<unknown> {
    if (!stepThreeRaw || typeof stepThreeRaw !== 'object') {
      return stepThreeRaw;
    }
    const body = stepThreeRaw as Record<string, unknown>;
    const rip = body['result_innovation_package'] as any;
    const rawCore = body['result_ip_result_core'] as any;
    const rawComp = Array.isArray(body['result_ip_result_complementary'])
      ? (body['result_ip_result_complementary'] as any[])
      : [];

    const assessedRows = await this.dataSource
      .getRepository(AssessedDuringExpertWorkshop)
      .find({ select: ['id', 'name'] });
    const assessedNameById = new Map(
      assessedRows.map((a) => [Number(a.id), a.name ?? null]),
    );

    const rowsForIds = [rawCore, ...rawComp].filter(Boolean);
    const { readiness: readinessIds, use: useIds } =
      this.collectIpsrStep3ClarisaLevelIds(rowsForIds, rip);

    const [readinessEntities, useEntities] = await Promise.all([
      readinessIds.size > 0
        ? this.dataSource.getRepository(ClarisaInnovationReadinessLevel).find({
            where: { id: In([...readinessIds]) },
          })
        : Promise.resolve([] as ClarisaInnovationReadinessLevel[]),
      useIds.size > 0
        ? this.dataSource.getRepository(ClarisaInnovationUseLevel).find({
            where: { id: In([...useIds]) },
          })
        : Promise.resolve([] as ClarisaInnovationUseLevel[]),
    ]);
    const readinessById = new Map(
      readinessEntities.map((e) => [Number(e.id), e]),
    );
    const useById = new Map(useEntities.map((e) => [Number(e.id), e]));

    const assessedId = Number(rip?.assessed_during_expert_workshop_id);
    const assessedSelection =
      Number.isFinite(assessedId) && assessedId > 0
        ? {
            id: assessedId,
            name: assessedNameById.get(assessedId) ?? null,
          }
        : null;

    const organized = !!rip?.is_expert_workshop_organized;
    let expert_workshop: Record<string, unknown> | null = null;
    if (organized) {
      const noneOfAbove = assessedId === 3;
      const modeCurrentAndPotential = assessedId === 2;
      const modeCurrentOnly = assessedId === 1;
      const mode:
        | 'none_of_above'
        | 'current_only'
        | 'current_and_potential'
        | null = noneOfAbove
        ? 'none_of_above'
        : modeCurrentAndPotential
          ? 'current_and_potential'
          : modeCurrentOnly
            ? 'current_only'
            : null;

      let workshop_level_assignments: unknown = null;
      if (mode === 'current_only' || mode === 'current_and_potential') {
        const innerMode =
          mode === 'current_and_potential'
            ? 'current_and_potential'
            : 'current_only';
        workshop_level_assignments = {
          core_innovation: this.mapIpsrPathwayStepThreeWorkshopLevelRow(
            rawCore,
            'core_innovation',
            null,
            innerMode,
            readinessById,
            useById,
          ),
          complementary_innovations: rawComp.map((row, i) =>
            this.mapIpsrPathwayStepThreeWorkshopLevelRow(
              row,
              'complementary_innovation',
              i + 1,
              innerMode,
              readinessById,
              useById,
            ),
          ),
        };
      }

      expert_workshop = {
        is_expert_workshop_organized: true,
        what_was_assessed_during_expert_workshop: assessedSelection,
        assessment_mode: mode,
        workshop_level_assignments,
      };
    }

    // PRMS step 3 binds evidence-based readiness/use to core/complementary IPSR rows — not to
    // `result_innovation_package` columns (often null). See `evidence_based_assessment`.
    const result_innovation_package = rip
      ? {
          is_expert_workshop_organized:
            rip.is_expert_workshop_organized ?? null,
        }
      : null;

    return {
      result_core_innovation: body['result_core_innovation'] ?? null,
      result_innovation_package,
      expert_workshop,
      evidence_based_assessment: {
        core_innovation: rawCore
          ? this.mapIpsrStepThreeEvidenceBasedRow(
              rawCore,
              readinessById,
              useById,
            )
          : null,
        complementary_innovations: rawComp.map((row) =>
          this.mapIpsrStepThreeEvidenceBasedRow(row, readinessById, useById),
        ),
      },
      target_innovation_use: this.mapIpsrInnovatonUseToTargetInnovationUseShape(
        body['innovatonUse'],
      ),
    };
  }

  private slimIpsrStepFourMaterialRow(row: unknown): Record<string, unknown> {
    if (!row || typeof row !== 'object' || Array.isArray(row)) {
      return {};
    }
    const o = row as Record<string, unknown>;
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(o)) {
      if (IPSR_BILATERAL_STEP_FOUR_MATERIAL_OMIT_KEYS.has(k)) continue;
      out[k] = v;
    }
    return out;
  }

  /** IPSR pathway step 4 for bilateral: investments, materials, scaling flags only. */
  private mapIpsrPathwayStepFourForBilateral(
    stepFourRaw: unknown,
  ): Record<string, unknown> | null {
    if (!stepFourRaw || typeof stepFourRaw !== 'object') return null;
    const r = stepFourRaw as Record<string, unknown>;
    const urls = r['scaling_studies_urls'];
    const hasScaling = r['has_scaling_studies'];
    const materialsRaw = r['ipsr_materials'];
    const ipsr_materials =
      materialsRaw == null
        ? null
        : Array.isArray(materialsRaw)
          ? (materialsRaw as unknown[]).map((m) =>
              this.slimIpsrStepFourMaterialRow(m),
            )
          : materialsRaw;
    return {
      initiative_budget: this.mapBilateralBudgetArray(
        r['initiative_expected_investment'],
        (row) => this.slimBilateralInitiativeBudgetRow(row),
      ),
      bilateral_project_budget: this.mapBilateralBudgetArray(
        r['bilateral_expected_investment'],
        (row) => this.slimBilateralProjectBudgetRow(row),
      ),
      partner_budget: this.mapBilateralBudgetArray(
        r['institutions_expected_investment'],
        (row) => this.slimBilateralPartnerBudgetRow(row),
      ),
      ipsr_materials,
      has_scaling_studies:
        hasScaling === true ||
        hasScaling === 1 ||
        hasScaling === '1' ||
        hasScaling === 'true',
      scaling_studies_urls: Array.isArray(urls) ? urls : [],
    };
  }

  /**
   * IPSR pathway step 1 for bilateral list: drop geo / partners (on common `data`),
   * rename EOI block, align target innovation use with innovation-use summary actors/orgs/measures.
   */
  private mapIpsrPathwayStepOneForBilateral(
    stepOneRaw: Record<string, unknown> | null,
    filtered: { id?: number; reported_year_id?: number | null },
  ): Record<string, unknown> | null {
    if (!stepOneRaw || typeof stepOneRaw !== 'object') return null;

    const resultIdRaw = filtered?.id ?? stepOneRaw['result_id'];
    const result_id =
      resultIdRaw == null || !Number.isFinite(Number(resultIdRaw))
        ? null
        : Number(resultIdRaw);

    const reportedYear = filtered?.reported_year_id;
    const year =
      reportedYear == null || !Number.isFinite(Number(reportedYear))
        ? null
        : Number(reportedYear);

    const coreRaw = stepOneRaw['coreResult'];
    const coreResult =
      coreRaw && typeof coreRaw === 'object' && !Array.isArray(coreRaw)
        ? { ...(coreRaw as Record<string, unknown>), year }
        : { year };

    const workshopRaw = stepOneRaw['result_ip_expert_workshop_organized'];
    const result_ip_expert_workshop_organized = Array.isArray(workshopRaw)
      ? (workshopRaw as Array<Record<string, unknown>>).map((w) => ({
          result_id:
            w['result_id'] == null ? null : String(w['result_id']).trim(),
          first_name:
            w['first_name'] == null ? null : String(w['first_name']).trim(),
          last_name:
            w['last_name'] == null ? null : String(w['last_name']).trim(),
          email: w['email'] == null ? null : String(w['email']).trim(),
          workshop_role:
            w['workshop_role'] == null
              ? null
              : String(w['workshop_role']).trim(),
        }))
      : [];

    return {
      result_id,
      coreResult,
      specify_aspired_outcomes_impact: stepOneRaw['eoiOutcomes'] ?? null,
      target_innovation_use: this.mapIpsrInnovatonUseToTargetInnovationUseShape(
        stepOneRaw['innovatonUse'],
      ),
      scalig_ambition: stepOneRaw['scalig_ambition'] ?? null,
      result_ip_expert_workshop_organized,
    };
  }

  /**
   * IPSR pathway step 2 (complementary innovations) for bilateral: expose initiative
   * `official_code`, drop linkage ids, expose result type `name` instead of id.
   */
  private async mapIpsrPathwayStepTwoForBilateral(
    stepTwoRaw: unknown,
  ): Promise<unknown> {
    if (!Array.isArray(stepTwoRaw)) {
      return stepTwoRaw;
    }
    if (stepTwoRaw.length === 0) {
      return [];
    }

    const typeIds = new Set<number>();
    const initiativeIdsMissingCode = new Set<number>();

    for (const raw of stepTwoRaw) {
      const r = raw as Record<string, unknown>;
      const rt = Number(r['result_type_id']);
      if (Number.isFinite(rt) && rt > 0) {
        typeIds.add(rt);
      }
      const codeRaw = r['initiative_official_code'];
      const codeStr =
        codeRaw == null || String(codeRaw).trim() === ''
          ? ''
          : String(codeRaw).trim();
      const iid = Number(r['initiative_id']);
      if (codeStr === '' && Number.isFinite(iid) && iid > 0) {
        initiativeIdsMissingCode.add(iid);
      }
    }

    const [types, clarisaInits] = await Promise.all([
      typeIds.size > 0
        ? this.dataSource.getRepository(ResultType).find({
            where: { id: In([...typeIds]) },
            select: ['id', 'name'],
          })
        : Promise.resolve([] as ResultType[]),
      initiativeIdsMissingCode.size > 0
        ? this.dataSource.getRepository(ClarisaInitiative).find({
            where: { id: In([...initiativeIdsMissingCode]) },
            select: ['id', 'official_code'],
          })
        : Promise.resolve([] as ClarisaInitiative[]),
    ]);

    const resultTypeNameById = new Map(
      types.map((t) => [Number(t.id), t.name ?? null]),
    );
    const officialCodeByInitiativeId = new Map(
      clarisaInits.map((i) => [Number(i.id), i.official_code ?? null]),
    );

    const omitKeys = new Set([
      'result_by_innovation_package_id',
      'initiative_id',
      'result_type_id',
      'initiative_official_code',
    ]);

    return stepTwoRaw.map((raw) => {
      const r = raw as Record<string, unknown>;
      const rtid = Number(r['result_type_id']);
      const result_type_name =
        Number.isFinite(rtid) && rtid > 0
          ? (resultTypeNameById.get(rtid) ?? null)
          : null;

      const fromJoin = r['initiative_official_code'];
      const officialFromJoin =
        fromJoin == null || String(fromJoin).trim() === ''
          ? null
          : String(fromJoin).trim();
      const iid = Number(r['initiative_id']);
      const official_code =
        officialFromJoin ??
        (Number.isFinite(iid) && iid > 0
          ? (officialCodeByInitiativeId.get(iid) ?? null)
          : null);

      const out: Record<string, unknown> = {};
      for (const [k, v] of Object.entries(r)) {
        if (omitKeys.has(k)) continue;
        out[k] = v;
      }
      out.official_code = official_code;
      out.result_type_name = result_type_name;
      return out;
    });
  }

  private async resolveInnovationUseLevelForSummary(
    use: any,
  ): Promise<ClarisaInnovationUseLevel | null> {
    if (use?.obj_innovation_use_level) {
      return use.obj_innovation_use_level;
    }
    const fk = Number(use?.innovation_use_level_id);
    if (!Number.isFinite(fk)) {
      return null;
    }
    return this.dataSource.getRepository(ClarisaInnovationUseLevel).findOne({
      where: { id: fk },
    });
  }

  private async buildInnovationUseLinkedResultsList(originResultId: number) {
    const ids =
      await this._resultsInnovationsUseRepository.getLinkedResultsByOrigin(
        originResultId,
      );
    if (!ids.length) {
      return [];
    }
    const rows = await this.dataSource.getRepository(Result).find({
      where: { id: In(ids), is_active: true },
      relations: { obj_result_type: true },
    });
    const byId = new Map(rows.map((r) => [r.id, r]));
    return ids.map((id) => {
      const r = byId.get(id);
      return {
        result_id: id,
        title: r?.title ?? null,
        result_type_id: r?.result_type_id ?? null,
        result_type_name: r?.obj_result_type?.name ?? null,
      };
    });
  }

  private async buildInnovationUseBilateralSummary(filtered: any) {
    const use = filtered?.results_innovations_use_object;
    if (!use || use.is_active === false) {
      return null;
    }

    const resultId = filtered.id;
    const innov_use_to_be_determined = !!use.innov_use_to_be_determined;
    const innov_use_2030_to_be_determined =
      !!use.innov_use_2030_to_be_determined;

    const [
      sharedBudget,
      linked_results,
      actorsS1,
      orgsS1,
      measuresS1,
      actorsS2,
      orgsS2,
      measuresS2,
      useLevelEntity,
    ] = await Promise.all([
      this.buildInnovationSharedBudgetAndEvidenceExtras(resultId, {
        includeReferenceAndUserNeedEvidence: false,
      }),
      this.buildInnovationUseLinkedResultsList(resultId),
      this.dataSource.getRepository(ResultActor).find({
        where: {
          result_id: resultId,
          is_active: true,
          section_id: INNOVATION_USE_SECTION_CURRENT_READ,
        },
        relations: { obj_actor_type: true },
      }),
      this.dataSource.getRepository(ResultsByInstitutionType).find({
        where: {
          results_id: resultId,
          institution_roles_id: INNOVATION_DEV_ANTICIPATED_USER_ORG_ROLE_ID,
          is_active: true,
          section_id: INNOVATION_USE_SECTION_CURRENT_READ,
        },
        relations: { obj_institution_types: true },
      }),
      this.dataSource.getRepository(ResultIpMeasure).find({
        where: {
          result_id: resultId,
          is_active: true,
          section_id: INNOVATION_USE_SECTION_CURRENT_READ,
        },
      }),
      this.dataSource.getRepository(ResultActor).find({
        where: {
          result_id: resultId,
          is_active: true,
          section_id: INNOVATION_USE_SECTION_2030,
        },
        relations: { obj_actor_type: true },
      }),
      this.dataSource.getRepository(ResultsByInstitutionType).find({
        where: {
          results_id: resultId,
          institution_roles_id: INNOVATION_DEV_ANTICIPATED_USER_ORG_ROLE_ID,
          is_active: true,
          section_id: INNOVATION_USE_SECTION_2030,
        },
        relations: { obj_institution_types: true },
      }),
      this.dataSource.getRepository(ResultIpMeasure).find({
        where: {
          result_id: resultId,
          is_active: true,
          section_id: INNOVATION_USE_SECTION_2030,
        },
      }),
      this.resolveInnovationUseLevelForSummary(use),
    ]);

    const innovation_use_level = useLevelEntity
      ? {
          id: useLevelEntity.id,
          level:
            useLevelEntity.level == null ? null : Number(useLevelEntity.level),
          name: useLevelEntity.name ?? null,
          definition: useLevelEntity.definition ?? null,
        }
      : null;

    let scaling_study_urls: string[] = [];
    const levelNum = innovation_use_level?.level;
    if (
      levelNum != null &&
      Number.isFinite(Number(levelNum)) &&
      Number(levelNum) >= InnovationUseLevel.Level_6 &&
      use?.result_innovation_use_id
    ) {
      const urls = await this.dataSource
        .getRepository(ResultScalingStudyUrl)
        .find({
          where: {
            result_innov_use_id: use.result_innovation_use_id,
            is_active: true,
          },
        });
      scaling_study_urls = urls
        .map((u) => u.study_url)
        .filter((s): s is string => typeof s === 'string' && s.length > 0);
    }

    const male_using = use.male_using == null ? null : Number(use.male_using);
    const female_using =
      use.female_using == null ? null : Number(use.female_using);

    const current_section = innov_use_to_be_determined
      ? null
      : {
          actors: actorsS1.map((a) => this.mapInnovationUseBilateralActor(a)),
          organizations: orgsS1.map((o) =>
            this.mapInnovationUseBilateralOrganization(o),
          ),
          other_quantitative: measuresS1.map((m) =>
            this.mapInnovationUseBilateralMeasure(m),
          ),
        };

    const innovation_use_2030_section = innov_use_2030_to_be_determined
      ? null
      : {
          actors: actorsS2.map((a) => this.mapInnovationUseBilateralActor(a)),
          organizations: orgsS2.map((o) =>
            this.mapInnovationUseBilateralOrganization(o),
          ),
          other_quantitative: measuresS2.map((m) =>
            this.mapInnovationUseBilateralMeasure(m),
          ),
        };

    return {
      has_innovation_link: !!use.has_innovation_link,
      linked_results,
      innov_use_to_be_determined,
      current_core_innovation_use_supported_by_evidence:
        innov_use_to_be_determined ? { male_using, female_using } : null,
      current_section,
      innovation_use_level,
      readiness_level_explanation: use.readiness_level_explanation ?? null,
      has_scaling_studies: !!use.has_scaling_studies,
      scaling_study_urls,
      innov_use_2030_to_be_determined,
      innovation_use_2030_section,
      ...sharedBudget,
    };
  }

  private mapCapacitySharingImplementingInstitution(row: any) {
    const rawId = row.institutions_id;
    const id =
      rawId != null && Number.isFinite(Number(rawId)) ? Number(rawId) : null;
    return {
      id,
      name: row.institutions_name ?? null,
      acronym: row.institutions_acronym ?? null,
      institution_type_name: row.institutions_type_name ?? null,
    };
  }

  private toCapdevCount(value: unknown): number | null {
    if (value === null || value === undefined) return null;
    const n = Number(value);
    return Number.isFinite(n) ? n : null;
  }

  private shapeCapacityDevelopmentBilateralPayload(
    capDev: any,
    onBehalfOrganizationsMapped: Array<{
      id: number | null;
      name: string | null;
      acronym: string | null;
      institution_type_name: string | null;
    }>,
    deliveryMethod: CapdevsDeliveryMethod | null,
  ) {
    const training_length =
      capDev.capdev_term_name != null ||
      capDev.capdev_term_term != null ||
      capDev.capdev_term_description != null
        ? {
            name:
              capDev.capdev_term_name != null
                ? String(capDev.capdev_term_name)
                : null,
            term:
              capDev.capdev_term_term != null
                ? String(capDev.capdev_term_term)
                : null,
            description:
              capDev.capdev_term_description != null
                ? String(capDev.capdev_term_description)
                : null,
          }
        : null;

    const delivery_method = deliveryMethod
      ? {
          name: deliveryMethod.name ?? null,
          description: deliveryMethod.description ?? null,
        }
      : null;

    const orgFlag = capDev.is_attending_for_organization;
    let is_attending_for_organization: boolean | null = null;
    if (orgFlag === true || orgFlag === 1 || orgFlag === '1') {
      is_attending_for_organization = true;
    } else if (orgFlag === false || orgFlag === 0 || orgFlag === '0') {
      is_attending_for_organization = false;
    }

    return {
      male_using: this.toCapdevCount(capDev.male_using),
      female_using: this.toCapdevCount(capDev.female_using),
      non_binary_using: this.toCapdevCount(capDev.non_binary_using),
      has_unkown_using: this.toCapdevCount(capDev.has_unkown_using),
      is_attending_for_organization,
      delivery_method,
      training_length,
      on_behalf_organizations: onBehalfOrganizationsMapped,
    };
  }

  /** Bilateral CapDev: human-readable delivery method & training length (no lookup FKs). */
  private async buildCapacityDevelopmentBilateralSummary(resultId: number) {
    const [capDev, institutions] = await Promise.all([
      this._resultsCapacityDevelopmentsRepository.capDevExists(resultId),
      this._resultByIntitutionsRepository.getGenericAllResultByInstitutionByRole(
        resultId,
        CAPACITY_SHARING_IMPLEMENTING_ORG_ROLE_ID,
      ),
    ]);

    const onBehalfOrganizationsMapped = (institutions ?? []).map((r: any) =>
      this.mapCapacitySharingImplementingInstitution(r),
    );

    if (!capDev) {
      return {
        male_using: null,
        female_using: null,
        non_binary_using: null,
        has_unkown_using: null,
        is_attending_for_organization: null,
        delivery_method: null,
        training_length: null,
        on_behalf_organizations: onBehalfOrganizationsMapped,
      };
    }

    const dmId = Number(capDev.capdev_delivery_method_id);
    let deliveryMethod: CapdevsDeliveryMethod | null = null;
    if (Number.isFinite(dmId) && dmId > 0) {
      deliveryMethod = await this.dataSource
        .getRepository(CapdevsDeliveryMethod)
        .findOne({
          where: { capdev_delivery_method_id: dmId },
        });
    }

    return this.shapeCapacityDevelopmentBilateralPayload(
      capDev,
      onBehalfOrganizationsMapped,
      deliveryMethod,
    );
  }

  private mapPolicyChangeAmountStatusLabel(status: unknown): string | null {
    const n = Number(status);
    if (n === 1) return 'Confirmed';
    if (n === 2) return 'Estimated';
    if (n === 3) return 'Unknown';
    return null;
  }

  /**
   * "Is this result related to" — same source as `ResultQuestionsService.findQuestionPolicyChange`
   * (`result_questions` + `result_answers`, options with `answer_boolean` true).
   */
  private formatPolicyChangeRelatedToSelections(block: any): Array<{
    parent_question: string | null;
    option_text: string | null;
  }> {
    if (!block || typeof block !== 'object') {
      return [];
    }
    const parent =
      block.question_text != null ? String(block.question_text) : null;
    const opts = block.optionsWithAnswers;
    if (!Array.isArray(opts)) {
      return [];
    }
    return opts
      .filter((o) => o?.answer_boolean === true || o?.answer_boolean === 1)
      .map((o) => ({
        parent_question: parent,
        option_text: o?.question_text != null ? String(o.question_text) : null,
      }));
  }

  private async loadPolicyChangeRelatedToSelections(
    resultId: number,
  ): Promise<
    Array<{ parent_question: string | null; option_text: string | null }>
  > {
    try {
      const res =
        await this._resultQuestionsService.findQuestionPolicyChange(resultId);
      if (!res || res.status !== HttpStatus.OK || !res.response) {
        return [];
      }
      return this.formatPolicyChangeRelatedToSelections(res.response);
    } catch {
      return [];
    }
  }

  /** Bilateral policy change: same data as `SummaryService.getPolicyChanges`, Clarisa labels instead of FK ids. */
  private async buildPolicyChangeBilateralSummary(resultId: number) {
    const [row, institutions, result_related_to] = await Promise.all([
      this._resultsPolicyChangesRepository.ResultsPolicyChangesExists(resultId),
      this._resultByIntitutionsRepository.getGenericAllResultByInstitutionByRole(
        resultId,
        POLICY_CHANGE_IMPLEMENTING_ORG_ROLE_ID,
      ),
      this.loadPolicyChangeRelatedToSelections(resultId),
    ]);

    const institutionsMapped = (institutions ?? []).map((r: any) =>
      this.mapCapacitySharingImplementingInstitution(r),
    );

    const rawRow = row as any;
    const inactive =
      rawRow &&
      (rawRow.is_active === false ||
        rawRow.is_active === 0 ||
        rawRow.is_active === '0');
    if (!row || inactive) {
      return {
        amount: null,
        amount_status_label: null,
        policy_type: null,
        policy_stage: null,
        linked_innovation_dev: null,
        linked_innovation_use: null,
        result_related_to,
        policy_implementing_organizations: institutionsMapped,
      };
    }

    const ptId = Number(row.policy_type_id);
    const psId = Number(row.policy_stage_id);
    const [policyType, policyStage] = await Promise.all([
      Number.isFinite(ptId) && ptId > 0
        ? this.dataSource.getRepository(ClarisaPolicyType).findOne({
            where: { id: ptId },
          })
        : Promise.resolve(null),
      Number.isFinite(psId) && psId > 0
        ? this.dataSource.getRepository(ClarisaPolicyStage).findOne({
            where: { id: psId },
          })
        : Promise.resolve(null),
    ]);

    return {
      amount: row.amount == null ? null : Number(row.amount),
      amount_status_label: this.mapPolicyChangeAmountStatusLabel(
        row.status_amount,
      ),
      policy_type: policyType
        ? {
            id: policyType.id,
            name: policyType.name ?? null,
            definition: policyType.definition ?? null,
          }
        : null,
      policy_stage: policyStage
        ? {
            id: policyStage.id,
            name: policyStage.name ?? null,
            definition: policyStage.definition ?? null,
          }
        : null,
      linked_innovation_dev: !!row.linked_innovation_dev,
      linked_innovation_use: !!row.linked_innovation_use,
      result_related_to,
      policy_implementing_organizations: institutionsMapped,
    };
  }

  private async enrichBilateralResultResponse(filtered: any): Promise<void> {
    if (!filtered?.id) return;
    filtered.obj_results_toc_result =
      await this._resultRepository.getTocMappingsByResultId(filtered.id);
    filtered.leading_result = await this.buildLeadingResult(filtered);
    const statusId = Number(filtered.status_id);
    if (
      statusId === ResultStatusData.QualityAssessed.value ||
      statusId === ResultStatusData.Submitted.value
    ) {
      filtered.last_submission = await this.buildLastSubmissionMetadata(
        filtered.id,
      );
    }
    filtered.dac_scores = await this.buildDacScoresSummary(
      filtered.id,
      filtered,
    );
    filtered.bilateral_projects = await this.buildBilateralProjectsSummary(
      filtered.id,
    );
    filtered.result_by_institution_array =
      await this.buildBilateralPartnerInstitutionsSummary(filtered.id);
    if (filtered.result_type_id === ResultTypeEnum.KNOWLEDGE_PRODUCT) {
      filtered.knowledge_product_summary =
        this.buildKnowledgeProductBilateralSummary(filtered);
      delete filtered.result_knowledge_product_array;
    }
    if (filtered.result_type_id === ResultTypeEnum.INNOVATION_DEVELOPMENT) {
      const innovationDevelopmentCoreSummary =
        await this.buildInnovationDevelopmentBilateralSummary(filtered);
      let innovation_development_questionnaire: {
        responsible_innovation_and_scaling: unknown[];
        intellectual_property_rights: unknown[];
        innovation_team_diversity: unknown[];
        megatrends: unknown[];
      } = {
        responsible_innovation_and_scaling: [],
        intellectual_property_rights: [],
        innovation_team_diversity: [],
        megatrends: [],
      };
      try {
        const header = await this._resultRepository.getResultById(filtered.id);
        innovation_development_questionnaire =
          await this._resultQuestionsService.buildInnovationDevelopmentQuestionnaireForBilateral(
            filtered.id,
            header?.portfolio,
          );
      } catch {
        this.logger.warn(
          `Bilateral enrich: could not load innovation dev questions/answers for result ${filtered.id}`,
        );
      }
      filtered.innovation_development_summary =
        innovationDevelopmentCoreSummary == null
          ? { innovation_development_questionnaire }
          : {
              ...innovationDevelopmentCoreSummary,
              innovation_development_questionnaire,
            };
      delete filtered.results_innovations_dev_object;
    }
    if (filtered.result_type_id === ResultTypeEnum.INNOVATION_USE) {
      filtered.innovation_use_summary =
        await this.buildInnovationUseBilateralSummary(filtered);
      delete filtered.results_innovations_use_object;
    }
    if (
      filtered.result_type_id ===
      ResultTypeEnum.CAPACITY_SHARING_FOR_DEVELOPMENT
    ) {
      filtered.capacity_development_summary =
        await this.buildCapacityDevelopmentBilateralSummary(filtered.id);
      delete filtered.results_capacity_development_object;
    }
    if (filtered.result_type_id === ResultTypeEnum.POLICY_CHANGE) {
      filtered.policy_change_summary =
        await this.buildPolicyChangeBilateralSummary(filtered.id);
      delete filtered.results_policy_changes_object;
    }
    if (filtered.result_type_id === ResultTypeEnum.INNOVATION_USE_IPSR) {
      try {
        const ipsrPathwaySummary =
          await this._pathwayService.getPathwayMetadataForBilateral(
            filtered.id,
          );
        if (ipsrPathwaySummary?.step_one != null) {
          ipsrPathwaySummary.step_one = this.mapIpsrPathwayStepOneForBilateral(
            ipsrPathwaySummary.step_one as Record<string, unknown>,
            filtered,
          );
        }
        if (ipsrPathwaySummary?.step_two != null) {
          ipsrPathwaySummary.step_two =
            await this.mapIpsrPathwayStepTwoForBilateral(
              ipsrPathwaySummary.step_two,
            );
        }
        if (ipsrPathwaySummary?.step_three != null) {
          ipsrPathwaySummary.step_three =
            await this.mapIpsrPathwayStepThreeForBilateral(
              ipsrPathwaySummary.step_three,
            );
        }
        if (ipsrPathwaySummary?.step_four != null) {
          ipsrPathwaySummary.step_four =
            this.mapIpsrPathwayStepFourForBilateral(
              ipsrPathwaySummary.step_four,
            );
        }
        filtered.ipsr_pathway_summary = ipsrPathwaySummary;
      } catch {
        this.logger.warn(
          `Bilateral enrich: could not load IPSR pathway summary for result ${filtered.id}`,
        );
        filtered.ipsr_pathway_summary = null;
      }
    }
    delete filtered.obj_result_by_project;
  }

  /**
   * Preflight: resolves every incoming `grant_title` to a project of the phase being reported,
   * BEFORE the first write.
   *
   * 🛑 This used to be a `continue` deep inside `handleNonPooledProject`. The row was dropped,
   * the result was still created, and the producer got a 200 — so a grant_title that resolved
   * to nothing, or to a stale-phase row, was indistinguishable from success. Throwing from down
   * there is not enough either: the enclosing `dataSource.transaction` never enrols these
   * repositories (its manager parameter is unused), so a late throw leaves an orphan result —
   * verified 2026-09-21, result 11984 survived its own 400. Resolution therefore happens here,
   * with nothing written yet, the same posture as `runResultTypePreflight` and
   * `validateTocMappingInitiatives`.
   *
   * Returns each project keyed by the exact `grant_title` the producer sent, so the writer does
   * not re-query.
   */
  private async resolveContributingProjects(
    bilateralProjects: any[] | undefined,
    reportingYear: number,
  ): Promise<Map<string, any>> {
    const resolved = new Map<string, any>();

    if (!Array.isArray(bilateralProjects)) return resolved;

    for (const nonpp of bilateralProjects) {
      const grantTitle = nonpp?.grant_title;
      if (!grantTitle || resolved.has(grantTitle)) continue;

      const project = await this.findProjectByGrantTitle(
        grantTitle,
        reportingYear,
      );

      if (!project) {
        throw new BadRequestException(
          `contributing_bilateral_projects: no project of the ${reportingYear} reporting phase ` +
            `matches grant_title "${grantTitle}". Send the project's registry code ` +
            `(its \`external_code\` / short name) rather than its full title.`,
        );
      }

      resolved.set(grantTitle, project);
    }

    return resolved;
  }

  private async handleNonPooledProject(
    resultId: number,
    userId: number,
    bilateralProjects: any[],
    resultTypeId: number,
    resolvedProjects: Map<string, any>,
  ) {
    if (
      !bilateralProjects ||
      !Array.isArray(bilateralProjects) ||
      !bilateralProjects.length
    ) {
      return;
    }

    const isInnovationDevOrUse = this.isInnovationType(resultTypeId);
    const isSingleProject = bilateralProjects.length === 1;

    for (const nonpp of bilateralProjects) {
      if (!nonpp?.grant_title) continue;

      // Already resolved before any write by `resolveContributingProjects`. A miss here would
      // mean the two ran out of step — an invariant breach, not bad input — and skipping is the
      // safe read of it, since the payload never reached this method unvalidated.
      const project = resolvedProjects?.get(nonpp.grant_title);
      if (!project) continue;

      const isLead = this.determineIsLead(isSingleProject, nonpp);
      const savedResultProject = await this.saveResultProject(
        resultId,
        project.id,
        userId,
        isLead,
      );

      if (isInnovationDevOrUse && savedResultProject) {
        await this.createOrUpdateBudget(
          savedResultProject,
          this.normalizeInnovationUseInvestment(nonpp, resultTypeId),
          userId,
        );
      }
    }
  }

  private isInnovationType(resultTypeId: number): boolean {
    return [
      ResultTypeEnum.INNOVATION_DEVELOPMENT,
      ResultTypeEnum.INNOVATION_USE,
      ResultTypeEnum.INNOVATION_USE_IPSR,
    ].includes(resultTypeId);
  }

  /** P2-3819: Innovation Use treats an omitted or zero amount as yet to be determined. */
  private normalizeInnovationUseInvestment(source: any, resultTypeId?: number) {
    if (
      resultTypeId !== ResultTypeEnum.INNOVATION_USE ||
      !source ||
      typeof source !== 'object'
    ) {
      return source;
    }
    const amount = source.usd_budget;
    if (amount === null || amount === undefined || Number(amount) === 0) {
      return { ...source, usd_budget: null, is_determined: true };
    }
    return source;
  }

  /**
   * Resolves an incoming `grant_title` to a project **of the phase being reported**.
   *
   * ⚠️ The phase scope is the whole point. `clarisa_projects` holds two generations of
   * rows: the pre-registry ones, which migration `1786980549228` stamped `phase = 2025`
   * wholesale, and the W3 Registry catalogue, which carries the current phase. The legacy
   * rows store the code and the title **concatenated** — `T-PJ-003772-TAAT Clearinghouse: …`
   * — in BOTH columns, so a producer sending that exact string matched the stale row. The
   * ingest then persisted everything correctly against a project that
   * `BilateralProjectsService` filters out of every catalogue by phase: a result bound to a
   * project no screen can show, which reads to the producer as "nothing was saved".
   *
   * Resolution order is `external_code` → `short_name` → `full_name`, so the registry's own
   * code is the canonical key and a concatenated legacy title can no longer win over it.
   *
   * 🛑 Deliberately does NOT require `hasProgramMapping` the way the read path does. That
   * guard carries a deploy-order hazard (see `BilateralProjectsService.hasProgramMapping`):
   * until both syncs re-run, registry-fed projects sit at `Pending`, and enforcing it here
   * would reject every ingest rather than merely hide a picker entry. A producer also states
   * its own science program in `toc_mapping`, so it does not depend on the mapping the
   * wizard reads.
   */
  private async findProjectByGrantTitle(
    grantTitle: string,
    reportingYear: number,
  ) {
    const title = grantTitle.trim();

    for (const identifier of [
      { externalCode: title },
      { shortName: title },
      { fullName: title },
    ]) {
      const matches = await this._clarisaProjectsRepository.find({
        where: { ...identifier, phase: reportingYear },
      });

      const usable = matches.filter(
        (candidate) => candidate.isActive !== false,
      );
      if (!usable.length) continue;

      // These columns carry no uniqueness guarantee, so break any tie on the lowest id:
      // a deterministic binding beats one that depends on row order.
      return usable.reduce((a, b) => (Number(a.id) <= Number(b.id) ? a : b));
    }

    return null;
  }

  private determineIsLead(isSingleProject: boolean, nonpp: any): boolean {
    return isSingleProject
      ? true
      : nonpp?.is_lead === 1 || nonpp?.is_lead === true;
  }

  private async saveResultProject(
    resultId: number,
    projectId: number,
    userId: number,
    isLead: boolean,
  ) {
    return await this._resultsByProjectsRepository.save({
      result_id: resultId,
      project_id: projectId,
      created_by: userId,
      is_lead: isLead,
    });
  }

  private async createOrUpdateBudget(
    savedResultProject: any,
    nonpp: any,
    userId: number,
  ) {
    const resultProjectId = Array.isArray(savedResultProject)
      ? savedResultProject[0].id
      : savedResultProject.id;

    const existingBudget = await this._nonPooledProjectBudgetRepository.findOne(
      {
        where: {
          result_project_id: resultProjectId,
          is_active: true,
        },
      },
    );

    const kindCashValue = this.calculateKindCash(nonpp);

    if (existingBudget) {
      await this.updateExistingBudget(
        existingBudget,
        kindCashValue,
        nonpp,
        userId,
      );
    } else {
      await this.createNewBudget(resultProjectId, kindCashValue, nonpp, userId);
    }
  }

  private calculateKindCash(nonpp: any): number | null {
    if (nonpp.is_determined === true) {
      return null;
    }

    if (nonpp.usd_budget === null || nonpp.usd_budget === undefined) {
      return null;
    }

    return Number(nonpp.usd_budget);
  }

  /**
   * Reads the `usd_budget` / `is_determined` pair off any incoming block that carries one.
   *
   * The three investment blocks (bilateral projects, contributing partners, the lead program)
   * share this shape in the payload and in their three tables, which all store the amount in
   * `kind_cash` alongside `is_determined`. `is_determined: true` means "yet to be determined",
   * so it nulls the amount — the same rule `calculateKindCash` already applies to projects.
   */
  private readIncomingInvestment(source: any): {
    amount: number | null;
    isDetermined: boolean | null;
  } {
    if (!source || typeof source !== 'object') {
      return { amount: null, isDetermined: null };
    }

    const isDetermined =
      typeof source.is_determined === 'boolean' ? source.is_determined : null;
    const rawAmount = source.usd_budget;
    const hasAmount = rawAmount !== null && rawAmount !== undefined;
    const amount =
      isDetermined === true || !hasAmount || Number.isNaN(Number(rawAmount))
        ? null
        : Number(rawAmount);

    return { amount, isDetermined };
  }

  private async updateExistingBudget(
    existingBudget: any,
    kindCashValue: number | null,
    nonpp: any,
    userId: number,
  ) {
    existingBudget.kind_cash = kindCashValue;
    existingBudget.is_determined = nonpp.is_determined;
    existingBudget.last_updated_by = userId;
    existingBudget.non_pooled_projetct_id = null;

    await this._nonPooledProjectBudgetRepository.save(existingBudget);
  }

  private async createNewBudget(
    resultProjectId: number,
    kindCashValue: number | null,
    nonpp: any,
    userId: number,
  ) {
    const newBudget = this._nonPooledProjectBudgetRepository.create({
      result_project_id: resultProjectId,
      non_pooled_projetct_id: null,
      kind_cash: kindCashValue,
      is_determined: nonpp.is_determined,
      created_by: userId,
      last_updated_by: userId,
      is_active: true,
    });

    await this._nonPooledProjectBudgetRepository.save(newBudget);
  }

  /**
   * Validates KP payload before any insert: handle required, no duplicate handle, MQAP year match.
   * Call this only when result_type_id is KNOWLEDGE_PRODUCT; throws if validation fails.
   */
  private async validateKnowledgeProductBeforeCreate(
    bilateralDto: CreateBilateralDto,
    version: { phase_year?: number; cgspace_year?: number },
    userId: number,
  ): Promise<void> {
    if (!bilateralDto.knowledge_product) {
      throw new BadRequestException(
        'knowledge_product object is required for KNOWLEDGE_PRODUCT results.',
      );
    }
    const handleRaw = bilateralDto.knowledge_product.handle?.trim?.() ?? '';
    if (!handleRaw) {
      throw new BadRequestException(
        'knowledge_product.handle is required for KNOWLEDGE_PRODUCT results.',
      );
    }

    // Normalize handle the same way CGSpace/mapper do (e.g. "10568/12345" from URL or raw)
    const handle =
      this._resultsKnowledgeProductsService.extractHandleIdentifier(handleRaw);

    const existingKp =
      await this._resultsKnowledgeProductsService.validateKPExistanceByHandle(
        handle,
      );
    if (existingKp) {
      this.logger.warn(
        `Knowledge Product with handle ${handle} already exists, aborting bilateral creation.`,
      );
      throw new BadRequestException(
        existingKp.message ??
          `Knowledge Product with handle ${handle} already exists.`,
      );
    }

    const versionYear = version?.phase_year ?? version?.cgspace_year;
    const userToken: TokenDto = { id: userId } as TokenDto;
    const mqapValidation =
      await this._resultsKnowledgeProductsService.findOnCGSpace(
        handle,
        userToken,
        versionYear,
        false,
      );
    if ((mqapValidation as any)?.status !== HttpStatus.OK) {
      const message =
        (mqapValidation as any)?.message ||
        'The Knowledge Product could not be validated against CGSpace for this reporting cycle.';
      throw new BadRequestException(message);
    }
  }

  /**
   * Columns for the lead contact person.
   *
   * The email is matched against the directory. A match contributes both the FK and the
   * directory's own `display_name`, which is better data than the payload's `name` — producers
   * routinely send the email in that field. No match keeps the payload name as free text with a
   * null FK: every reader of the FK is null-guarded and notifications do not use it, so a
   * contact who legitimately sits outside CGIAR AD (a consultant, partner staff) is stored
   * rather than refused.
   *
   * Deliberately does NOT invent a directory row from the payload. `AdUserService.searchUsers`
   * is cache-first and `searchLocalUsers` filters only by `is_active`, so a row created here
   * would be indistinguishable from a real person in the reporting tool's contact picker.
   *
   * Returns null when nothing was sent, so the caller can spread it without introducing the
   * columns at all — writing an explicit null here is what used to clear a stored contact.
   */
  private async resolveLeadContactColumns(
    bilateralDto: CreateBilateralDto,
  ): Promise<{
    lead_contact_person: string;
    lead_contact_person_id: number | null;
  } | null> {
    const contact = bilateralDto.lead_contact_person;
    if (!contact?.email) return null;

    const adUser = await this._adUserService.resolveOrCreateContact(
      contact.email,
    );

    return {
      lead_contact_person: adUser?.display_name?.trim() || contact.name,
      lead_contact_person_id: adUser?.id ?? null,
    };
  }

  private async initializeResultHeader({
    bilateralDto,
    userId,
    submittedUserId,
    version,
    year,
    externalIdentity,
  }: {
    bilateralDto: CreateBilateralDto;
    userId: number;
    submittedUserId: number;
    version: any;
    year: any;
    externalIdentity?: ExternalPlatformIdentity;
  }): Promise<Result> {
    // Resolved up front so BOTH branches below persist it before their closing `findOne`.
    // That ordering is the whole point: the returned entity must already carry the contact, or
    // the later `save({ ...newResultHeader })` in `create` spreads stale nulls back over it.
    const leadContact = await this.resolveLeadContactColumns(bilateralDto);

    const handler = this.resultTypeHandlerMap.get(bilateralDto.result_type_id);
    if (handler?.initializeResultHeader) {
      const custom = await handler.initializeResultHeader({
        bilateralDto,
        userId,
        submittedUserId,
        version,
        year,
      });
      if (custom?.resultHeader) {
        // The type handler builds its own header (knowledge products do), so the identity is
        // applied here rather than duplicated inside every handler.
        await this.applyExternalIdentity(
          custom.resultHeader.id,
          externalIdentity,
        );
        if (leadContact) {
          await this._resultRepository.update(
            custom.resultHeader.id,
            leadContact,
          );
        }
        return this._resultRepository.findOne({
          where: { id: custom.resultHeader.id },
        });
      }
    }

    const saved = await this._resultRepository.save({
      ...(externalIdentity ?? {}),
      created_by: userId,
      version_id: version.id,
      title: bilateralDto.title,
      description: bilateralDto.description,
      reported_year_id: year.year,
      result_code: 0,
      result_type_id: bilateralDto.result_type_id,
      result_level_id: bilateralDto.result_level_id,
      external_submitter: submittedUserId,
      external_submitted_date:
        bilateralDto.submitted_by?.submitted_date ?? null,
      external_submitted_comment: bilateralDto.submitted_by?.comment ?? null,
      ...(bilateralDto.created_date && {
        created_date: bilateralDto.created_date,
      }),
      source: SourceEnum.Bilateral,
      creation_method: ResultCreationMethod.EXTERNAL,
      status_id: resolveInitialStatusId(bilateralDto),
      ...(leadContact ?? {}),
    });

    return this._resultRepository.findOne({
      where: { id: saved.id },
    });
  }

  /**
   * P2-3166. Which external platform this request came from.
   *
   * `platform` is resolved by CLARISA from the API key, so it is authenticated. The body's
   * `tenant` field carries a similar-looking string but is declared by the caller, so it is
   * deliberately NOT used here — routing a webhook on a self-declared value would let a caller
   * point our callbacks anywhere.
   *
   * `external_reference` is the platform's **own** identifier for this result — per result, taken
   * verbatim from the payload. It is deliberately not the envelope's `idempotencyKey`: that is a
   * composed deduplication key (`{tenant}:{type}:{op}:{uniqueId}`) the producer never chose, so it
   * cannot be matched against anything on their side without parsing.
   *
   * Blank is normalised to `null`. A result created in the PRMS UI has no external system behind
   * it, and `null` says that; an empty string would claim an id exists and is empty.
   */
  private buildExternalIdentity(
    bilateralDto: CreateBilateralDto,
    platform?: ClarisaApiKeyValidationMis,
  ): ExternalPlatformIdentity {
    return {
      external_platform_id: platform?.id ?? null,
      external_platform_code: platform?.acronym ?? null,
      external_reference: bilateralDto?.external_reference?.trim() || null,
    };
  }

  /**
   * P2-3166. Only writes when there is something to write, so a result created without an
   * authenticated platform (or before this shipped) keeps its nulls instead of being stamped with
   * empty strings.
   */
  private async applyExternalIdentity(
    resultId: number,
    identity?: ExternalPlatformIdentity,
  ): Promise<void> {
    if (!identity) return;
    const hasAnything =
      identity.external_platform_id != null ||
      identity.external_platform_code != null ||
      identity.external_reference != null;
    if (!hasAnything) return;

    await this._resultRepository.update(resultId, identity);
  }

  private async runResultTypeHandlers(context: {
    resultId: number;
    userId: number;
    bilateralDto: CreateBilateralDto;
    isDuplicateResult: boolean;
  }) {
    const handler = this.resultTypeHandlerMap.get(
      context.bilateralDto.result_type_id,
    );
    if (!handler?.afterCreate) return;
    await handler.afterCreate({
      resultId: context.resultId,
      userId: context.userId,
      bilateralDto: context.bilateralDto,
      isDuplicateResult: context.isDuplicateResult,
    });
  }

  /**
   * @akili-spec changes/bilateral-create-upsert-by-code — UBC-DD-1.
   *
   * No-op when the payload carries no `result_code` (`UBC-R-1`): callers that never mention
   * an existing result see no change at all. Otherwise, in the order `design.md` `DD-1`
   * fixes:
   *
   * 1. `findInPhase(open)` — a hit is the `updated` target.
   * 2. On a miss, `resolveVersionableResult` — a hit is the `versioned` target (this call
   *    already enforces bilateral-only, not-a-KP and Approved internally).
   * 3. The shared ownership rule (`rules.assertCallerMayVersion`, `UBC-R-4`), then — for the
   *    `updated` target only, since `resolveVersionableResult` already ran it — the KP guard
   *    (`UBC-R-6`), then the Rejected-only status guard (`RSB-R-2`) and the same-type guard (`RSB-R-22`).
   *
   * An eligible `versioned` target (`UBC-T-2`, `DD-2`) resolves to `{ operation: 'versioned',
   * resultCode }` — `create()` uses it to restore the source's code after the header insert and
   * to stamp the outcome. An eligible `updated` target (`RSB-T-2`: open phase, Rejected, owned,
   * same type) resolves to `{ operation: 'updated', target }` and `create()` delegates it to
   * `BilateralResubmissionService.resubmit`, so a `result_code` can never fall through to an
   * unconditional create (`R-8`): every path through this method either throws, returns the
   * versioned or updated target, or (no code at all) returns `undefined`.
   */
  private async resolveResultCodeTarget(
    bilateralDto: CreateBilateralDto,
    platform?: ClarisaApiKeyValidationMis,
  ): Promise<ResolvedResultCodeTarget | undefined> {
    const resultCode =
      typeof bilateralDto?.result_code === 'string'
        ? bilateralDto.result_code.trim()
        : '';
    if (!resultCode) return undefined;

    const activePhase =
      await this._bilateralVersioningRulesService.getActiveReportingPhase();

    const openPhaseResult =
      await this._bilateralVersioningRulesService.findInPhase(
        resultCode,
        activePhase.id,
      );

    if (openPhaseResult) {
      // R-8 observability (advisory): a guard rejection logs the real status, never the payload
      // body nor a key. A candidate that clears every guard is NOT logged here: its outcome
      // (accepted / refused under the lock) is `BilateralResubmissionService`'s one line
      // (RSB-R-21).
      //
      // RSB-DD-1 order (design §4 step 1): bilateral -> ownership -> KP -> Rejected -> same type.
      // A stored KP skips the KP step and is allowed from Rejected or Editing (KPC-DD-1, KPC-DD-2).
      try {
        this._bilateralVersioningRulesService.assertIsBilateral(
          openPhaseResult,
          resultCode,
        );
        await this._bilateralVersioningRulesService.assertCallerMayVersion(
          openPhaseResult,
          resultCode,
          platform,
        );
        // KPC-T-5 / KPC-DD-1: a Knowledge Product in the open phase is a correction (`KPC-R-1`), so
        // it skips the KP guard; every other type keeps it. The `versioned` branch below is untouched.
        if (
          Number(openPhaseResult.result_type_id) !==
          ResultTypeEnum.KNOWLEDGE_PRODUCT
        ) {
          this._bilateralVersioningRulesService.assertNotKnowledgeProduct(
            openPhaseResult,
            resultCode,
          );
        }
        this.assertResultCodeStatusIsEditable(openPhaseResult, resultCode);
        this.assertSameResultType(openPhaseResult, resultCode, bilateralDto);
      } catch (error) {
        this.logResultCodeResolution(resultCode, 'updated', platform, error);
        throw error;
      }

      // RSB-T-2: the target is handed back; `create()` delegates it to
      // `BilateralResubmissionService.resubmit` (lock, re-read, pipeline).
      return { operation: 'updated', target: openPhaseResult };
    }

    let source: Result;
    try {
      source =
        await this._bilateralVersioningRulesService.resolveVersionableResult(
          resultCode,
          activePhase.id,
        );
      await this._bilateralVersioningRulesService.assertCallerMayVersion(
        source,
        resultCode,
        platform,
      );
    } catch (error) {
      this.logResultCodeResolution(resultCode, 'versioned', platform, error);
      throw error;
    }

    // R-8 observability (advisory), mirroring the block above: one line, never the payload.
    // Unlike the `updated` branch, this candidate is not rejected — `create()` carries it into
    // a real write (`UBC-T-2`), so the outcome logged is the operation itself, not a guard
    // status.
    this.logger.log(
      `result_code=${resultCode} operation=versioned platform=${
        platform?.acronym ?? platform?.id ?? 'unknown'
      } outcome=resolved`,
    );

    // @akili-spec changes/bilateral-create-upsert-by-code — UBC-T-2/DD-2: the source's own
    // `result_code` (not the trimmed request string) is what gets restored onto the new row,
    // since `Result.result_code` is numeric.
    return { operation: 'versioned', resultCode: source.result_code };
  }

  /**
   * R-8 observability (advisory): `result_code`, the candidate `operation`, the calling
   * `platform`, and the `outcome` — never a payload body, never a key. `outcome` is either the
   * HTTP status a guard rejected with.
   */
  private logResultCodeResolution(
    resultCode: string,
    operation: 'updated' | 'versioned',
    platform: ClarisaApiKeyValidationMis | undefined,
    outcome: unknown,
  ): void {
    const outcomeLabel = `rejected(${(outcome as any)?.getStatus?.() ?? 'error'})`;
    this.logger.log(
      `result_code=${resultCode} operation=${operation} platform=${platform?.acronym ?? platform?.id ?? 'unknown'} outcome=${outcomeLabel}`,
    );
  }

  /**
   * `RSB-R-2` (narrows `UBC-R-5`): an open-phase result is overwritten only from the statuses of
   * `KPC-DD-2`: **Rejected** for every type except a Knowledge Product, which is also allowed from
   * **Editing**. Any other status is a 409 naming the code and the status.
   */
  private assertResultCodeStatusIsEditable(
    target: Result,
    resultCode: string,
  ): void {
    // KPC-DD-2: the status rule is a function of the stored type (Rejected; plus Editing for a KP).
    const refusal = resubmissionStatusRefusal(
      resultCode,
      target.status_id,
      target.result_type_id,
    );
    if (refusal) throw new ConflictException(refusal);
  }

  /**
   * `RSB-R-22` / `RSB-DD-8`: the type of a result never changes through a resubmission; a
   * different type means a new result.
   */
  private assertSameResultType(
    target: Result,
    resultCode: string,
    bilateralDto: CreateBilateralDto,
  ): void {
    if (Number(target.result_type_id) === Number(bilateralDto.result_type_id)) {
      return;
    }
    const typeName = (typeId: unknown) =>
      (ResultTypeEnum[Number(typeId)] ?? String(typeId))
        .toString()
        .toLowerCase()
        .replace(/_/g, ' ');
    throw new ConflictException(
      `Result ${resultCode} is a ${typeName(target.result_type_id)}; the payload is a ${typeName(bilateralDto.result_type_id)}.`,
    );
  }

  private async runResultTypePreflight(
    bilateralDto: CreateBilateralDto,
  ): Promise<void> {
    const handler = this.resultTypeHandlerMap.get(bilateralDto.result_type_id);
    if (!handler?.validateBeforeCreate) return;
    await handler.validateBeforeCreate({ bilateralDto });
  }

  /**
   * @akili-spec bilateral/innovation-use-actor-follow-up (BIF-T-4, BIF-DD-1, BIF-DD-5, design §9).
   *
   * Calls the optional `collectOutcomeWarnings` hook of the payload's result type handler (the
   * same `resultTypeHandlerMap` lookup as `runResultTypePreflight`). A type without the hook
   * returns `[]` and nothing else happens. The hook may throw a 400, which is left to propagate.
   * Logs the counts by code only: never the messages, the payload or the actors.
   */
  private async collectHandlerOutcomeWarnings(
    bilateralDto: CreateBilateralDto,
  ): Promise<BilateralActorWarning[]> {
    const handler = this.resultTypeHandlerMap.get(bilateralDto.result_type_id);
    if (!handler?.collectOutcomeWarnings) return [];
    const warnings = await handler.collectOutcomeWarnings({ bilateralDto });
    if (warnings.length) {
      const byCode = new Map<string, number>();
      for (const w of warnings)
        byCode.set(w.code, (byCode.get(w.code) ?? 0) + 1);
      this.logger.log(
        `create: result_type ${bilateralDto.result_type_id} has ${warnings.length} actor warning(s) (${[
          ...byCode,
        ]
          .map(([code, n]) => `${code}=${n}`)
          .join(', ')}).`,
      );
    }
    return warnings;
  }

  /**
   * @akili-spec bilateral/resubmit-rejected-result — RSB-T-3.
   *
   * The read-only checks `BilateralResubmissionService` runs BEFORE its first write. Each member
   * is the very helper the no-code create runs later (after the header), moved earlier for this
   * branch only (`RSB-DD-1`): the no-code path keeps its own order, messages and pre-existing
   * orphans. Nothing returned here writes (`RSB-R-8`).
   */
  private buildResubmissionPreflightPort(): ResubmissionPreflightPort {
    return {
      validateTypeSpecificPayload: (dto) =>
        this.preflightTypeSpecificPayload(dto),
      validateGeoFocus: (dto) => this.preflightGeoFocus(dto),
      assertNoDuplicateEvidenceLinks: (evidence) =>
        this.assertNoDuplicateEvidenceLinks(evidence),
      validateTocMappingInitiatives: (tocMapping, contributingPrograms) =>
        this.validateTocMappingInitiatives(tocMapping, contributingPrograms),
      resolveContributingProjects: async (projects) => {
        const year = await this._yearRepository.findOne({
          where: { active: true },
        });
        if (!year) throw new NotFoundException('Active year not found');
        const resolvedProjects = await this.resolveContributingProjects(
          projects,
          year.year,
        );
        return {
          resolvedProjects,
          payloadLeadProjectId: this.findPayloadLeadProjectId(
            projects,
            resolvedProjects,
          ),
          leadProjectCount: this.countPayloadLeadProjects(
            projects,
            resolvedProjects,
          ),
        };
      },
      resolveInitiative: async (officialCode) => {
        const initiative = await this._clarisaInitiatives.findOne({
          where: { official_code: officialCode },
        });
        return initiative
          ? { id: initiative.id, code: initiative.official_code }
          : null;
      },
      isAligned: (leadProjectId, initiativeId) =>
        this._primaryProgramRequestService.isAligned(
          leadProjectId,
          initiativeId,
        ),
      ensureUniqueTitle: (title, versionId, excludeResultId) =>
        this.ensureUniqueTitle(title, versionId, excludeResultId),
      // RSF-T-4: both are reads. `findLeadCenter` is the lookup `handleLeadCenter` persists from.
      isLeadCenterResolvable: async (leadCenter) =>
        !leadCenter ||
        typeof leadCenter !== 'object' ||
        (await this.findLeadCenter(leadCenter)) !== null,
      resolveContributorInitiativeIds: (contributingPrograms) =>
        this.resolveContributorInitiativeIds(contributingPrograms),
      resolveUsers: (dto) => this.resolveResubmissionUsers(dto),
    };
  }

  /**
   * @akili-spec changes/bilateral-kp-correction — KPC-T-3 (`KPC-DD-4`).
   *
   * The reads of the KP preflight. Neither writes: `readStoredHandle` is a SELECT and
   * `fetchDspaceMetadata` only reads DSpace and the KP row (`KPC-DD-3`, no admin Journal Article gate).
   * The fetch needs a user because `findOnCGSpace` applies the reporting-cycle year rule to non-admins
   * (`KPC-R-8`, the 422): it is the platform user of the payload, looked up WITHOUT creating it (the
   * preflight creates users last, after every refusal). An email nobody has yet cannot be an admin, so
   * the id `0` makes the non-admin rule apply, as it will for the user `resolveUsers` creates.
   */
  private buildResubmissionKnowledgeProductPort(): ResubmissionKnowledgeProductPort {
    return {
      normalizeHandle: (raw) =>
        this._resultsKnowledgeProductsService.extractHandleIdentifier(raw),
      readStoredHandle: async (resultId) => {
        const stored = await this._resultsKnowledgeProductsRepository.findOne({
          where: { results_id: resultId },
          select: ['handle'],
        });
        return stored?.handle ?? null;
      },
      readMqapLinkedPartnerRowIds: (resultId) =>
        this._resultByIntitutionsRepository.getMqapLinkedPartnerRowIds(
          resultId,
        ),
      fetchMetadata: async (resultId, dto) => {
        const email = dto.created_by?.email;
        const platformUser = email
          ? await this._userRepository.findOne({ where: { email } })
          : null;
        return this._resultsKnowledgeProductsService.fetchDspaceMetadata(
          resultId,
          { id: platformUser?.id ?? 0, email: email ?? '' } as TokenDto,
        );
      },
    };
  }

  /**
   * @akili-spec bilateral/resubmit-rejected-result — RSB-T-5.
   *
   * The writers and collaborators `BilateralResubmissionService` needs once the preflight has
   * passed. Each member is a thin wrapper over a helper this service already owns (the create path
   * runs the same ones); the ORDER of the pipeline stages lives in the resubmission service.
   */
  private buildResubmissionWritersPort(): ResubmissionWritersPort {
    return {
      countResolvablePartners: (dto) => this.countResolvablePartners(dto),
      // The stored owner is the active role-1 initiative, the same read the review decision uses to
      // refuse "awaiting the primary Science Program's acceptance" (`results.service.ts:4323`).
      readOwnerInitiativeId: async (resultId) => {
        const owner =
          await this._resultByInitiativesRepository.getOwnerInitiativeByResult(
            resultId,
          );
        return owner?.id ?? null;
      },
      writeResult: (args) => this.writeResubmittedResult(args),
      // `RRC-R-17` / `RRC-DD-7` (supersedes `RSB-R-14` / `PNS-R-2`): a resubmission that changes the
      // primary SP assigns it DIRECTLY, with no ownership request and no acceptance round. The
      // manager is the one of the resubmission's final transaction (NFR §7), where the `Result` row
      // is already locked by the CAS. `releaseContributors: true`: the result is sent at once, so
      // the contributor drafts go out now. The id is a number (the core compares strictly).
      transferPrimary: (resultId, initiativeId, userId, manager) =>
        this._primaryProgramRequestService.transferPrimary(
          resultId,
          Number(initiativeId),
          { id: userId } as TokenDto,
          manager,
          { releaseContributors: true },
        ),
      // `PNR-T-2`: re-dates the primary card inside the resubmission's final transaction.
      stampPrimaryCardSubmitted: (resultId, manager) =>
        this._primaryProgramRequestService.stampPrimaryCardSubmitted(
          resultId,
          manager,
        ),
      announcePendingReview: (resultId, emitterUserId) =>
        this.announcePendingReview(resultId, emitterUserId),
    };
  }

  /**
   * @akili-spec bilateral/resubmit-rejected-result — RSB-T-5 (design §4 step 4): the header updated
   * IN PLACE (same `id`, same `result_code`, `RSB-R-3`) and then every section writer, in the order
   * the no-code create runs them. It runs AFTER the section reset and the status is NOT touched here:
   * the result stays Rejected until `BilateralResubmissionService.commitResubmission` flips it, so a
   * failure anywhere in this sequence leaves a retryable Rejected result (`RSB-DD-3`).
   *
   * What differs from the create path, and only that:
   *  - the header is UPDATED, never inserted, and `keep_editing` is ignored (`RSB-R-5`);
   *  - `handleLeadCenter` demotes the previous lead and rethrows (`replacePreviousLead`);
   *  - `handleCountries` writes the subnationals of EVERY country (`writeSubnationalsForAllCountries`);
   *  - `handleTocMapping` does not write role 1 when the primary changes (`suppressPrimaryRole`).
   *
   * `geo_focus` is guaranteed by the preflight, and a resubmission is never a Knowledge Product
   * (`RSB-R-7`), so there is no KP branch.
   */
  private async writeResubmittedResult(
    args: ResubmissionWriteArgs,
  ): Promise<void> {
    const {
      target,
      bilateralDto: dto,
      userId,
      resolvedProjects,
      suppressPrimaryRole,
      kp,
    } = args;
    const resultId = target.id;

    // The fresh row the geo writers save on top of (`handleRegions` saves the whole entity, so it
    // must carry what the update below wrote).
    const header = await this.updateResubmissionHeader(args);

    await this.handleLeadCenter(resultId, dto.lead_center, userId, {
      replacePreviousLead: true,
    });

    // `KPC-DD-5`: a Knowledge Product has no geo writer (its geography is DSpace-owned, applied last).
    if (!kp) {
      const { scope_code, scope_label, regions, countries, subnational_areas } =
        dto.geo_focus;
      const scope = await this.findScope(scope_code, scope_label);
      this.validateGeoFocus(scope, regions, countries, subnational_areas);

      await this.handleRegions(header, scope, regions);
      await this.handleCountries(
        header,
        countries,
        subnational_areas,
        scope.id,
        userId,
        { writeSubnationalsForAllCountries: true },
      );
      await this._resultRepository.save({
        ...header,
        geographic_scope_id: this.resolveScopeId(scope.id, countries),
      });
    }

    await this.handleTocMapping(
      dto.toc_mapping,
      dto.contributing_programs,
      userId,
      resultId,
      dto.result_type_id,
      { suppressPrimaryRole },
    );
    const partnerArgs = [
      resultId,
      dto.contributing_partners || [],
      userId,
      dto.result_type_id,
    ] as const;
    await (kp
      ? this.handleInstitutions(...partnerArgs, kp.keepPartnerRowIds)
      : this.handleInstitutions(...partnerArgs));
    // The handle link of a KP is its evidence and cannot change (`KPC-DD-5`).
    if (!kp) await this.handleEvidence(resultId, dto.evidence, userId);
    await this.handleNonPooledProject(
      resultId,
      userId,
      dto.contributing_bilateral_projects,
      dto.result_type_id,
      resolvedProjects,
    );

    // The KP handler would `populateKPFromCGSpace` a second KP row; the DSpace apply below replaces it.
    if (!kp) {
      await this.runResultTypeHandlers({
        resultId,
        userId,
        bilateralDto: dto,
        isDuplicateResult: false,
      });
    }

    await this.handleContributingCenters(
      resultId,
      dto.contributing_center || [],
      userId,
      dto.lead_center,
    );
    await this.ensureDerivedContributingCenters(resultId, userId);

    // `KPC-DD-5`: LAST, so the apply has the last word on the rows DSpace owns (title, description,
    // KP row, MQAP institutions, geography). It never touches the payload rows written above.
    if (kp) {
      await this._resultsKnowledgeProductsService.applyDspaceMetadata(
        kp.metadata.resultKnowledgeProduct,
        kp.metadata.newMetadata,
        { id: userId } as TokenDto,
      );
    }
  }

  /**
   * The payload's header columns, written onto the existing row with ONE `update` (the same columns
   * `initializeResultHeader` writes on insert, minus the ones that identify or classify the record:
   * `id`, `result_code`, `status_id`, `created_by`, `created_date`, `version_id`, `source`,
   * `creation_method`, `result_type_id`, `reported_year_id`, `external_platform_*` are never
   * touched, the last two because the preflight guaranteed the same platform). The payload is the
   * new truth (`RSB-R-4`): a description or submitter comment it omits clears the old one.
   * `external_reference` and the platform identity are rewritten only when the payload / the key
   * carries them, like `applyExternalIdentity`.
   */
  private async updateResubmissionHeader(
    args: ResubmissionWriteArgs,
  ): Promise<Result> {
    const {
      target,
      bilateralDto: dto,
      platform,
      userId,
      submittedUserId,
    } = args;
    const leadContact = await this.resolveLeadContactColumns(dto);
    const identity = this.buildExternalIdentity(dto, platform);

    const columns: Record<string, unknown> = {
      // `KPC-DD-5`: a KP's title and description are DSpace-owned (applied last, never the payload's).
      ...(args.kp
        ? {}
        : { title: dto.title, description: dto.description ?? null }),
      result_level_id: dto.result_level_id,
      external_submitter: submittedUserId,
      external_submitted_date: dto.submitted_by?.submitted_date ?? null,
      external_submitted_comment: dto.submitted_by?.comment ?? null,
      last_updated_by: userId,
      ...(leadContact ?? {}),
      ...Object.fromEntries(
        Object.entries(identity ?? {}).filter(([, value]) => value != null),
      ),
    };
    // TypeORM treats `undefined` as "leave alone" in some versions and as an error in others: never
    // send it.
    for (const key of Object.keys(columns)) {
      if (columns[key] === undefined) delete columns[key];
    }

    await this._resultRepository.update(target.id, columns);
    return this._resultRepository.findOne({ where: { id: target.id } });
  }

  /**
   * `RSB-T-4` (T-3 review carry-over): the two `findOrCreateUser` calls the create path makes at
   * the top of its transaction (`created_by`, then the submitter, which falls back to `created_by`),
   * moved BEFORE the first result write for this branch. It can REFUSE (400 "User email is
   * required.") and, like the create path, it may CREATE a user row when the email is unknown.
   * Same calls, same order; the create path itself is untouched (`RSB-R-1`).
   */
  private async resolveResubmissionUsers(
    dto: CreateBilateralDto,
  ): Promise<{ userId: number; submittedUserId: number }> {
    const adminUser = await this._userRepository.findOne({
      where: { email: 'admin@prms.pr' },
    });
    const createdByUser = await this.findOrCreateUser(
      dto.created_by,
      adminUser,
    );
    const submittedUser = await this.findOrCreateUser(
      this.resolveSubmitterPayload(dto),
      createdByUser,
    );
    return { userId: createdByUser.id, submittedUserId: submittedUser.id };
  }

  /**
   * Step 1 of the preflight: the type MDS gate the create runs first (`runResultTypePreflight`)
   * plus the handler's `resolveAndValidate` (level, actors, numbers; `afterCreate` consumes the
   * same logic after the header). Handlers without one (Noop, Knowledge Product) add nothing.
   */
  private async preflightTypeSpecificPayload(
    dto: CreateBilateralDto,
  ): Promise<void> {
    await this.runResultTypePreflight(dto);
    const handler = this.resultTypeHandlerMap.get(dto.result_type_id);
    await handler?.resolveAndValidate?.({ bilateralDto: dto });
  }

  /**
   * Step 2 of the preflight: every refusal the create raises from its geo block AFTER the header
   * (`geo_focus` missing, scope, `validateGeoFocus`, and the region / country / subnational
   * lookups inside `handleRegions` / `handleCountries` / `handleSubnationals`), run in the same
   * order with the same messages and none of the writes. A resubmission is never a Knowledge
   * Product (`RSB-R-7`), so `geo_focus` is always required.
   */
  private async preflightGeoFocus(dto: CreateBilateralDto): Promise<void> {
    if (!dto.geo_focus) {
      throw new BadRequestException(
        'geo_focus is required for non-Knowledge Product results.',
      );
    }
    const { scope_code, scope_label, regions, countries, subnational_areas } =
      dto.geo_focus;
    const scope = await this.findScope(scope_code, scope_label);
    this.validateGeoFocus(scope, regions, countries, subnational_areas);

    if (!this.regionsAreCleared(scope, regions)) {
      await this.lookupRegions(regions);
    }
    if (Array.isArray(countries) && countries.length > 0) {
      await this.lookupCountries(countries);
      // `handleCountries` hands the subnational areas on only when it found countries.
      if (scope.id === 5) {
        await this.lookupSubnationalAreas(subnational_areas);
      }
    }
  }

  /**
   * The lead project of the payload, as `handleNonPooledProject` will flag it (`determineIsLead`:
   * a single project, or the one flagged `is_lead`; the last flagged wins like the later
   * `id DESC` read in `findLeadProjectId`). `null` when the payload names no project, or none is
   * flagged lead: the resubmission is then refused (`RSB-R-23`); there is no stored fallback.
   */
  private findPayloadLeadProjectId(
    bilateralProjects: any[] | undefined,
    resolvedProjects: Map<string, any>,
  ): number | null {
    if (!Array.isArray(bilateralProjects)) return null;
    const isSingleProject = bilateralProjects.length === 1;
    let leadProjectId: number | null = null;
    for (const nonpp of bilateralProjects) {
      if (!nonpp?.grant_title) continue;
      const project = resolvedProjects.get(nonpp.grant_title);
      if (!project) continue;
      if (this.determineIsLead(isSingleProject, nonpp)) {
        leadProjectId = Number(project.id);
      }
    }
    return leadProjectId;
  }

  /**
   * `RSF-R-6`: how many projects `handleNonPooledProject` will flag as lead for this payload (the
   * same `determineIsLead` rule and the same skips as `findPayloadLeadProjectId`). The no-code
   * create does not use it: several flags stay last-wins there.
   */
  private countPayloadLeadProjects(
    bilateralProjects: any[] | undefined,
    resolvedProjects: Map<string, any>,
  ): number {
    if (!Array.isArray(bilateralProjects)) return 0;
    const isSingleProject = bilateralProjects.length === 1;
    let leads = 0;
    for (const nonpp of bilateralProjects) {
      if (!nonpp?.grant_title) continue;
      if (!resolvedProjects.get(nonpp.grant_title)) continue;
      if (this.determineIsLead(isSingleProject, nonpp)) leads += 1;
    }
    return leads;
  }

  /**
   * `RSF-P-13`: the CLARISA initiative ids of the `contributing_programs` codes, by the same
   * normalised `official_code` lookup `handleTocMapping` uses. Read-only; a code CLARISA does not
   * know is skipped (`validateTocMappingInitiatives` already refused it earlier in the preflight).
   */
  private async resolveContributorInitiativeIds(
    contributingPrograms: any[] | undefined,
  ): Promise<number[]> {
    const ids: number[] = [];
    for (const code of this.extractProgramIdsFromContributing(
      contributingPrograms,
    )) {
      const init = await this._clarisaInitiatives.findOne({
        where: { official_code: code.trim().toUpperCase() },
      });
      if (init && !ids.includes(init.id)) ids.push(init.id);
    }
    return ids;
  }

  /**
   * `excludeResultId` (`RSB-R-16`, pattern of `results.service.ts:5558-5571`): a resubmission
   * keeps its own title, so the lookup must not match the result being resubmitted. The no-code
   * create passes nothing and the query is unchanged.
   */
  private async ensureUniqueTitle(
    title: string,
    versionId: number,
    excludeResultId?: number,
  ) {
    const normalizedTitle = (title || '').trim();
    if (!normalizedTitle) {
      throw new BadRequestException('Result title is required.');
    }

    const existing = await this._resultRepository.findOne({
      where: {
        title: normalizedTitle,
        is_active: true,
        version_id: versionId,
        ...(excludeResultId != null && { id: Not(excludeResultId) }),
      },
      select: { id: true },
    });

    if (existing) {
      this.logger.warn(
        `Duplicate result title rejected: "${normalizedTitle}" (existing result id: ${existing.id})`,
      );
      throw new BadRequestException(
        `A result with the title "${normalizedTitle}" already exists.`,
      );
    }
  }

  /** Target institution name for Alliance of Bioversity and CIAT (used when mapping known aliases). */
  private static readonly ALLIANCE_BIOVERSITY_CIAT_NAME =
    'Alliance of Bioversity and CIAT - Headquarter (Bioversity International)';

  /** Aliases that map to ALLIANCE_BIOVERSITY_CIAT_NAME (compared case-insensitively, trimmed). */
  private static readonly ALLIANCE_ALIASES = new Set([
    'ABC',
    'CIAT-BIOVERSITY',
    'CIAT (ALLIANCE)',
    'BIOVERSITY (ALLIANCE)',
    'CIAT ALLIANCE',
    'BIOVERSITY ALLIANCE',
  ]);

  /** Upper-cased, whitespace collapsed — the shape the centre alias table is keyed in. */
  private normalizeCenterAliasKey(value?: string): string | null {
    if (!value) return null;
    const key = value.trim().replace(/\s+/g, ' ').toUpperCase();
    return key.length ? key : null;
  }

  /**
   * Resolves a centre straight from the alias table, bypassing institution matching.
   *
   * Only the two Alliance-descended centres are listed there, and only because their
   * institution names cannot tell them apart — see
   * `CENTER_ALIAS_TO_CLARISA_CENTER_CODE`. Everything else returns null and goes through
   * the normal path.
   */
  private async resolveAliasedCenter(
    name?: string,
    acronym?: string,
  ): Promise<ClarisaCenter | null> {
    for (const value of [acronym, name]) {
      const key = this.normalizeCenterAliasKey(value);
      if (!key) continue;

      const code = CENTER_ALIAS_TO_CLARISA_CENTER_CODE[key];
      if (!code) continue;

      const center = await this._clarisaCenters.findOne({
        where: { code },
      });
      if (!center) {
        // The alias table names a code CLARISA does not have. Falling through to the
        // normal path would resolve it to the wrong centre silently, which is the very
        // thing this table exists to prevent.
        this.logger.error(
          `Centre alias "${value}" maps to ${code}, which is not in clarisa_center. Not resolving it.`,
        );
        return null;
      }

      this.logger.debug(`Resolved centre alias "${value}" to ${code}`);
      return center;
    }

    return null;
  }

  /**
   * Normalizes institution name/acronym values.
   * Maps known aliases (ABC, CIAT-BIOVERSITY, CIAT (Alliance), Bioversity (Alliance))
   * to the full institution name for matching in Clarisa.
   *
   * Institutions only — centres go through `resolveAliasedCenter`. Collapsing both
   * Alliance spellings onto one institution is acceptable for a contributing *partner*,
   * where the Alliance is one organisation; it is wrong for a *centre*, where CLARISA
   * deliberately separates CENTER-02 and CENTER-03 and the 2026 mapping is done per
   * centre.
   */
  private normalizeInstitutionValue(
    value: string | undefined,
  ): string | undefined {
    if (!value) return value;
    const normalized = value.trim().toUpperCase();
    if (BilateralService.ALLIANCE_ALIASES.has(normalized)) {
      this.logger.debug(
        `Normalizing "${value.trim()}" to Alliance of Bioversity and CIAT for institution matching`,
      );
      return BilateralService.ALLIANCE_BIOVERSITY_CIAT_NAME;
    }
    return value;
  }

  public async handleLeadCenter(
    resultId: number,
    leadCenter: { name?: string; acronym?: string; institution_id?: number },
    userId: number,
    options?: { replacePreviousLead?: boolean },
  ) {
    if (!leadCenter || typeof leadCenter !== 'object') {
      this.logger.debug(
        'No lead_center object; skipping results_center creation',
      );
      return;
    }

    const selectedCenter = await this.findLeadCenter(leadCenter);
    if (!selectedCenter) return;

    await this.persistLeadCenter(resultId, selectedCenter, userId, options);
  }

  /**
   * RNB-2 (P2-3941): the CLARISA code (`CENTER-xx`) of the centre a `lead_center` payload resolves
   * to, through the same read-only lookup `handleLeadCenter` persists from — so a permission check
   * and the row that gets written can never disagree about which centre it is. `null` when the
   * input is empty or matches nothing.
   */
  async resolveLeadCenterCode(
    leadCenter:
      | { name?: string; acronym?: string; institution_id?: number }
      | null
      | undefined,
  ): Promise<string | null> {
    if (!leadCenter || typeof leadCenter !== 'object') return null;
    const center = await this.findLeadCenter(leadCenter);
    return center?.code ? String(center.code) : null;
  }

  /**
   * `RSF-T-4` / `RSF-DD-6`: the READ-ONLY half of `handleLeadCenter`, lifted out unchanged so the
   * resubmission preflight resolves the lead centre with the very lookup the writer uses (alias
   * table, then CLARISA institutions, then `clarisa_center`). It only calls `findOne` / `find`; the
   * persisting stays in `persistLeadCenter`. `null` when nothing matches (the warn lines are the
   * ones the no-code create has always logged: that path still warns and continues).
   */
  private async findLeadCenter(leadCenter: {
    name?: string;
    acronym?: string;
    institution_id?: number;
  }): Promise<ClarisaCenter | null> {
    // Alliance-descended centres resolve from the alias table before anything else: both
    // of their institution names contain "Bioversity", so institution matching cannot
    // tell CENTER-02 from CENTER-03.
    const aliasedCenter = await this.resolveAliasedCenter(
      leadCenter.name,
      leadCenter.acronym,
    );
    if (aliasedCenter) return aliasedCenter;

    const normalizedName = this.normalizeInstitutionValue(leadCenter.name);
    const normalizedAcronym = this.normalizeInstitutionValue(
      leadCenter.acronym,
    );
    const { institution_id } = leadCenter;
    const name = normalizedName;
    const acronym = normalizedAcronym;
    if (!name && !acronym && !institution_id) {
      this.logger.warn(
        'lead_center must include at least one of name, acronym, institution_id',
      );
      return null;
    }

    const institutionCandidates = [];

    if (institution_id) {
      const inst = await this._clarisaInstitutionsRepository.findOne({
        where: { id: institution_id },
      });
      if (inst) institutionCandidates.push(inst);
      else
        this.logger.warn(
          `No institution found for institution_id=${institution_id}`,
        );
    }

    const fuzzyConditions = [];
    // Build flexible search conditions: if name is provided, search in both name and acronym
    // and vice versa to handle cases where users send acronym in name field or name in acronym field
    if (name) {
      fuzzyConditions.push({ name: Like(`%${name}%`) });
      // Also search in acronym field using the name value (flexible matching)
      fuzzyConditions.push({ acronym: Like(`%${name}%`) });
    }
    if (acronym) {
      fuzzyConditions.push({ acronym: Like(`%${acronym}%`) });
      // Also search in name field using the acronym value (flexible matching)
      fuzzyConditions.push({ name: Like(`%${acronym}%`) });
    }
    if (fuzzyConditions.length) {
      const fuzzy = await this._clarisaInstitutionsRepository.find({
        where: fuzzyConditions,
      });
      for (const f of fuzzy) {
        if (!institutionCandidates.find((c) => c.id === f.id)) {
          institutionCandidates.push(f);
        }
      }
    }

    if (!institutionCandidates.length) {
      this.logger.warn(
        `No institutions matched lead_center input (name='${name || ''}', acronym='${acronym || ''}', institution_id='${institution_id || ''}')`,
      );
      return null;
    }

    let selectedCenter: ClarisaCenter | null = null;
    for (const inst of institutionCandidates) {
      const centers = await this._clarisaCenters.find({
        where: { institutionId: inst.id },
      });
      if (centers && centers.length) {
        selectedCenter = centers[0];
        break;
      }
    }

    if (!selectedCenter) {
      this.logger.warn(
        'Institutions matched but none have associated clarisa_center records',
      );
      return null;
    }

    return selectedCenter;
  }

  /**
   * Flags a centre as the result's lead, whether the row already exists or not.
   *
   * `RSB-T-4`: an existing row is REACTIVATED too (the section reset may have deactivated it), and
   * with `replacePreviousLead` (the resubmission passes it; the create path never does, so its calls
   * are exactly what they were) any OTHER centre that still holds the lead flag on this result is
   * demoted and deactivated first: a result has one lead centre, and replace semantics (`RSB-R-4`)
   * mean the payload's lead is the only one. If the old lead is also listed as a contributing
   * centre, `persistContributingCenter` reactivates it as one.
   */
  private async persistLeadCenter(
    resultId: number,
    center: ClarisaCenter,
    userId: number,
    options?: { replacePreviousLead?: boolean },
  ): Promise<void> {
    try {
      if (options?.replacePreviousLead) {
        await this._resultRepository.query(
          `update results_center set is_leading_result = 0, is_primary = 0, is_active = 0, last_updated_date = NOW(), last_updated_by = ? where result_id = ? and center_id <> ? and is_leading_result = 1`,
          [userId, resultId, center.code],
        );
      }
      const existing =
        await this._resultsCenterRepository.getAllResultsCenterByResultIdAndCenterId(
          resultId,
          center.code,
        );
      if (existing) {
        await this._resultRepository.query(
          `update results_center set is_primary = 1, is_leading_result = 1, is_active = 1, last_updated_date = NOW(), last_updated_by = ? where id = ?`,
          [userId, existing.id],
        );
        this.logger.debug(
          `Updated existing lead center flags (center=${center.code}, result=${resultId})`,
        );
        return;
      }
      await this._resultsCenterRepository.save({
        result_id: resultId,
        center_id: center.code,
        is_primary: true,
        is_leading_result: true,
        from_cgspace: false,
        is_active: true,
        created_by: userId,
      });
      this.logger.log(
        `Lead center stored for result ${resultId}: center_id=${center.code}`,
      );
    } catch (err) {
      this.logger.error(
        `Failed to save lead center for result ${resultId}: ${center.code}`,
        err instanceof Error ? err.stack : JSON.stringify(err),
      );
      // RSB-T-5 (T-4 forward pointer 3). On the resubmission a failed demotion would leave zero or
      // two leads without a trace: let it fail, so the result stays Rejected and retryable (DD-3).
      // The create path keeps swallowing it exactly as it always has.
      if (options?.replacePreviousLead) throw err;
    }
  }

  /**
   * Populates result-association tables from `extracted_mds` produced by the AI draft pipeline.
   * Called during draft promotion so that lead center, contributing partners, and geo focus
   * are written to the DB without going through the full bilateral ingestion pipeline.
   *
   * `options.leadCenter` is the centre the document was uploaded under (the job's centre). When
   * it is given it is ALWAYS the lead: a centre the model read in the document text is content,
   * not ownership — an AfricaRice upload whose study said "commissioned by ILRI" came out with
   * ILRI as lead centre (2026-09-07). That extracted centre is kept as a contributor instead,
   * unless it resolves to the same centre as the lead. Without `options.leadCenter` the
   * extracted `lead_center` still leads, as before.
   */
  public async populateResultFromExtractedMds(
    result: Result,
    extractedMds: Record<string, any> | null,
    userId: number,
    options?: {
      leadCenter?: { name?: string; acronym?: string; institution_id?: number };
    },
  ): Promise<void> {
    const jobLeadCenter = options?.leadCenter;
    if (!extractedMds && !jobLeadCenter) return;
    extractedMds = extractedMds ?? {};

    if (jobLeadCenter) {
      await this.handleLeadCenter(result.id, jobLeadCenter, userId);
      if (extractedMds.lead_center) {
        await this.handleContributingCenters(
          result.id,
          [extractedMds.lead_center],
          userId,
          jobLeadCenter,
        );
      }
    } else if (extractedMds.lead_center) {
      await this.handleLeadCenter(result.id, extractedMds.lead_center, userId);
    }

    const partners = extractedMds.contributing_partners;
    if (Array.isArray(partners) && partners.length) {
      await this.handleInstitutions(
        result.id,
        partners,
        userId,
        result.result_type_id,
      );
    }

    const geoFocus = extractedMds.geo_focus;
    if (geoFocus) {
      try {
        const scope = await this.findScope(
          geoFocus.scope_code,
          geoFocus.scope_label,
        );
        let subnationalAreas = geoFocus.subnational_areas ?? [];
        let effectiveScopeId = scope.id;
        if (scope.id === 5 && geoFocus.countries?.length) {
          // Resolve before any write, so a CLARISA failure leaves nothing half-written.
          const { areas, unresolved } =
            await this.resolveAiSubnationalAreas(geoFocus);
          subnationalAreas = areas;
          if (!areas.length) {
            effectiveScopeId = geoFocus.countries.length > 1 ? 3 : 4;
          }
          if (unresolved.length || !areas.length) {
            this.logger.warn(
              `populateResultFromExtractedMds: sub-national codes not resolved for result ${result.id} [${unresolved.join(', ')}]${areas.length ? '' : ` — falling back to scope ${effectiveScopeId}`}`,
            );
          }
        }
        await this.handleRegions(result, scope, geoFocus.regions ?? []);
        await this.handleCountries(
          result,
          geoFocus.countries ?? [],
          subnationalAreas,
          effectiveScopeId,
          userId,
        );
        await this._resultRepository.save({
          ...result,
          geographic_scope_id: this.resolveScopeId(
            effectiveScopeId,
            geoFocus.countries,
          ),
        });
      } catch (err) {
        this.logger.warn(
          `populateResultFromExtractedMds: geo_focus skipped for result ${result.id} — ${err instanceof Error ? err.message : JSON.stringify(err)}`,
        );
      }
    }
  }

  // @akili-spec bugfix/ai-draft-subnational-geo
  /**
   * Translates the sub-national codes an AI draft carries (`CO-CUN`) into `{ id }` objects that
   * `lookupSubnationalAreas` accepts. Read-only; codes of other countries or unknown codes are
   * returned as `unresolved`.
   */
  private async resolveAiSubnationalAreas(
    geoFocus: Record<string, any>,
  ): Promise<{
    areas: { id?: number; name?: string }[];
    unresolved: string[];
  }> {
    const countries: any[] = geoFocus.countries ?? [];
    const entries = [
      ...countries.flatMap((c) => c?.subnational_areas ?? []),
      ...(geoFocus.subnational_areas ?? []),
    ];
    const codes = new Set<string>();
    const passThrough: { id?: number; name?: string }[] = [];
    for (const entry of entries) {
      if (typeof entry === 'string') codes.add(entry);
      else if (entry?.code) codes.add(entry.code);
      else if (entry?.id != null || entry?.name != null) {
        passThrough.push(entry);
      }
    }
    if (!codes.size) return { areas: passThrough, unresolved: [] };

    const allowed = new Set<string>(
      countries.map((c) => c?.iso_alpha_2).filter(Boolean),
    );
    const rows = await this._clarisaSubnationalAreasRepository.find({
      where: { code: In([...codes]), is_active: true },
    });
    const kept = rows.filter((row) => {
      const iso = row.country_iso_alpha_2 ?? row.code?.split('-')[0];
      return !allowed.size || allowed.has(iso);
    });
    const keptCodes = new Set(kept.map((row) => row.code));
    return {
      areas: [...kept.map((row) => ({ id: row.id })), ...passThrough],
      unresolved: [...codes].filter((code) => !keptCodes.has(code)),
    };
  }

  /**
   * Runs the type-specific handler (same as bilateral ingest `afterCreate`) against
   * AI-extracted data during draft promotion. Failures are logged as warnings rather
   * than propagated, because AI-extracted fields may be partial.
   */
  public async populateTypeSpecificFromExtractedMds(
    result: Result,
    extractedMds: Record<string, any>,
    userId: number,
  ): Promise<void> {
    const handler = this.resultTypeHandlerMap.get(result.result_type_id);
    if (!handler?.afterCreate) return;

    const partialDto = {
      result_type_id: result.result_type_id,
      title: result.title,
      innovation_development: extractedMds['innovation_development'],
      capacity_sharing: extractedMds['capacity_sharing'],
      innovation_use: extractedMds['innovation_use'],
      policy_change: extractedMds['policy_change'],
      knowledge_product: extractedMds['knowledge_product'],
    } as any;

    try {
      await handler.afterCreate({
        bilateralDto: partialDto,
        resultId: result.id,
        userId,
        isDuplicateResult: false,
      });
    } catch (err) {
      // Deliberately non-fatal (see the doc comment above), but logged at error level:
      // a swallowed warning here is how P2-3359 stayed invisible — the result was
      // created and the type-specific section silently stayed empty.
      this.logger.error(
        `populateTypeSpecificFromExtractedMds: type-specific data NOT stored for result ${result.id} (type ${result.result_type_id}) — ${err instanceof Error ? err.message : JSON.stringify(err)}`,
        err instanceof Error ? err.stack : undefined,
      );
    }
  }

  public async populateInitiativeAndTocFromProgramCode(
    resultId: number,
    programCode: string | null | undefined,
    userId: number,
  ): Promise<void> {
    if (!programCode) return;

    const initiative = await this._clarisaInitiatives.findOne({
      where: { official_code: programCode.toUpperCase() },
    });

    if (!initiative) {
      this.logger.warn(
        `populateInitiativeAndTocFromProgramCode: no initiative found for program_code=${programCode}`,
      );
      return;
    }

    // A promoted AI draft's chosen Science Program owns the result at once (role 1 + ToC stub, no
    // acceptance round), so the Contributors section shows it and its default ToC linkage
    // (confirmed by product 2026-10-07; supersedes the `PNS-R-1` draft request). Non-fatal so
    // `promoteDraft` still succeeds: a failure is logged and the result stays ownerless, and the
    // Center can pick the SP again from Section 0.
    try {
      await this.dataSource.transaction(async (manager) => {
        await manager.findOne(Result, {
          where: { id: resultId },
          lock: { mode: 'pessimistic_write' },
        });
        await this._primaryProgramRequestService.transferPrimary(
          resultId,
          Number(initiative.id),
          { id: userId } as TokenDto,
          manager,
          { releaseContributors: false },
        );
      });
    } catch (error) {
      this.logger.warn(
        `populateInitiativeAndTocFromProgramCode: primary assignment failed for result ${resultId} (${error instanceof Error ? error.message : 'unknown error'})`,
      );
    }
  }

  /**
   * Stores contributing centers (non lead) into results_center.
   * Input objects follow InstitutionDto shape: may include institution_id, acronym, or name.
   * Avoids duplicating the lead center if already stored.
   */
  private async handleContributingCenters(
    resultId: number,
    centers: { name?: string; acronym?: string; institution_id?: number }[],
    userId: number,
    leadCenter?: { name?: string; acronym?: string; institution_id?: number },
  ) {
    if (!Array.isArray(centers) || !centers.length) return;

    // Resolved once: an Alliance centre sent as the lead has to be recognised as the same
    // centre here too, whichever spelling each field uses.
    const aliasedLeadCenter = leadCenter
      ? await this.resolveAliasedCenter(leadCenter.name, leadCenter.acronym)
      : null;

    for (const centerInput of centers) {
      if (!centerInput) continue;

      // Same reason as in handleLeadCenter: institution matching cannot separate
      // CENTER-02 from CENTER-03, so the alias table decides before the fuzzy search.
      const aliasedCenter = await this.resolveAliasedCenter(
        centerInput.name,
        centerInput.acronym,
      );
      if (aliasedCenter) {
        if (aliasedLeadCenter?.code === aliasedCenter.code) continue;
        await this.persistContributingCenter(resultId, aliasedCenter, userId);
        continue;
      }

      const normalizedName = this.normalizeInstitutionValue(centerInput.name);
      const normalizedAcronym = this.normalizeInstitutionValue(
        centerInput.acronym,
      );
      const { institution_id } = centerInput;
      const name = normalizedName;
      const acronym = normalizedAcronym;
      if (!name && !acronym && !institution_id) continue;

      // Normalize leadCenter values for comparison
      const normalizedLeadName = this.normalizeInstitutionValue(
        leadCenter?.name,
      );
      const normalizedLeadAcronym = this.normalizeInstitutionValue(
        leadCenter?.acronym,
      );

      if (
        leadCenter &&
        ((leadCenter.institution_id &&
          institution_id &&
          leadCenter.institution_id === institution_id) ||
          (acronym &&
            normalizedLeadAcronym?.toLowerCase() === acronym?.toLowerCase()) ||
          (name && normalizedLeadName?.toLowerCase() === name?.toLowerCase()))
      ) {
        continue;
      }

      const institutionCandidates = [];
      if (institution_id) {
        const inst = await this._clarisaInstitutionsRepository.findOne({
          where: { id: institution_id },
        });
        if (inst) institutionCandidates.push(inst);
      }
      const fuzzyConditions = [];
      // Build flexible search conditions: if name is provided, search in both name and acronym
      // and vice versa to handle cases where users send acronym in name field or name in acronym field
      if (name) {
        fuzzyConditions.push({ name: Like(`%${name}%`) });
        // Also search in acronym field using the name value (flexible matching)
        fuzzyConditions.push({ acronym: Like(`%${name}%`) });
      }
      if (acronym) {
        fuzzyConditions.push({ acronym: Like(`%${acronym}%`) });
        // Also search in name field using the acronym value (flexible matching)
        fuzzyConditions.push({ name: Like(`%${acronym}%`) });
      }
      if (!institution_id && fuzzyConditions.length) {
        const fuzzy = await this._clarisaInstitutionsRepository.find({
          where: fuzzyConditions,
        });
        for (const f of fuzzy) {
          if (!institutionCandidates.find((c) => c.id === f.id)) {
            institutionCandidates.push(f);
          }
        }
      }
      if (!institutionCandidates.length) continue;

      let selectedCenter: ClarisaCenter = null;
      for (const inst of institutionCandidates) {
        const centersFound = await this._clarisaCenters.find({
          where: { institutionId: inst.id },
        });
        if (centersFound?.length) {
          selectedCenter = centersFound[0];
          break;
        }
      }
      if (!selectedCenter) continue;

      await this.persistContributingCenter(resultId, selectedCenter, userId);
    }
  }

  /** Adds a centre as a contributor, leaving an existing row alone. */
  private async persistContributingCenter(
    resultId: number,
    center: ClarisaCenter,
    userId: number,
  ): Promise<void> {
    const existing =
      await this._resultsCenterRepository.getAllResultsCenterByResultIdAndCenterId(
        resultId,
        center.code,
      );
    if (existing) {
      // RSB-T-4: the section reset deactivates the non-lead centres, and this lookup does not
      // filter on `is_active`. Without this a centre the payload still lists would stay inactive.
      if (!existing.is_active) {
        await this._resultsCenterRepository.update(
          { id: existing.id },
          {
            is_active: true,
            is_primary: false,
            is_leading_result: false,
            last_updated_by: userId,
          },
        );
      }
      return;
    }

    try {
      await this._resultsCenterRepository.save({
        result_id: resultId,
        center_id: center.code,
        is_primary: false,
        is_leading_result: false,
        from_cgspace: false,
        is_active: true,
        created_by: userId,
      });
    } catch (err) {
      this.logger.error(
        `Failed to save contributing center ${center.code} for result ${resultId}`,
        err instanceof Error ? err.stack : JSON.stringify(err),
      );
    }
  }

  /**
   * BCT-T-3 — derives the owning Center of every active, non-lead contributing project as a
   * contributing Center of the result (design §5.2). Called from `saveContributors` (only when
   * `contributing_bilateral_projects` was in the DTO) and from ingest, right after
   * `handleContributingCenters`, so the same rule applies whichever path wrote the projects.
   *
   * Additive only: it never deactivates a `results_center` row and never calls `updateCenter` —
   * that is what keeps it out of the empty-list trap (BCT-NFR-4) that once wiped the lead row.
   * It never throws either (BCT-NFR-1): a lookup or write failure is logged with ids only
   * (BCT-NFR-6) and swallowed, so the caller's save or ingest always completes.
   */
  // @akili-spec notifications/bilateral-contributor-tagging
  public async ensureDerivedContributingCenters(
    resultId: number,
    userId: number,
  ): Promise<void> {
    try {
      const result = await this._resultRepository.findOne({
        where: { id: resultId },
        select: ['id', 'source'],
      });
      if (!result || result.source !== SourceEnum.Bilateral) return;

      // Active, non-lead contributing projects only — the lead project's owner is the reporting
      // Center already and must never be derived as a contributor.
      const projectRows = await this._resultsByProjectsRepository.find({
        where: { result_id: resultId, is_active: true },
      });
      const contributingProjectRows = projectRows.filter((row) => !row.is_lead);
      if (!contributingProjectRows.length) return;

      const projectIds = [
        ...new Set(
          contributingProjectRows
            .map((row) => Number(row.project_id))
            .filter((id) => Number.isFinite(id) && id > 0),
        ),
      ];
      if (!projectIds.length) return;

      // Batched: one `clarisa_projects` query with `In`, one Center index load — never a
      // per-project query loop (BCT-NFR-5).
      const [projects, centers] = await Promise.all([
        this._clarisaProjectsRepository.find({
          where: { id: In(projectIds) },
        }),
        this._clarisaCenters.find(),
      ]);
      const projectById = new Map(projects.map((p) => [Number(p.id), p]));
      const centerIndex = buildCenterIndex(centers);

      const derivedCodes = new Set<string>();
      for (const row of contributingProjectRows) {
        const project = projectById.get(Number(row.project_id));
        if (!project) {
          this.logger.warn(
            `No CLARISA project found for project ${row.project_id} on result ${resultId} — skipping owner derivation`,
          );
          continue;
        }
        const owner = resolveProjectOwnerCenter(project, centerIndex);
        if (!owner) {
          this.logger.warn(
            `Unresolved owner Center for project ${row.project_id} on result ${resultId} — skipping owner derivation`,
          );
          continue;
        }
        derivedCodes.add(owner.code);
      }
      if (!derivedCodes.size) return;

      // The reporting-Center exclusion: a project owned by the lead Center never becomes (or
      // reactivates as) a separate contributing row.
      const leadingRows = await this._resultsCenterRepository.find({
        where: { result_id: resultId, is_leading_result: true },
      });
      const leadingCodes = new Set(leadingRows.map((row) => row.center_id));

      for (const code of derivedCodes) {
        if (leadingCodes.has(code)) continue;

        // `find`, not the single-row `getAllResultsCenterByResultIdAndCenterId` helper: a legacy
        // duplicate (an inactive row alongside an active one, from before this method shipped)
        // must never be reactivated as a second active row for the same code.
        const existingRows = await this._resultsCenterRepository.find({
          where: { result_id: resultId, center_id: code },
        });

        const activeRow = existingRows.find((row) => row.is_active);
        if (activeRow) continue;

        if (existingRows.length) {
          // Reactivate the oldest row deterministically, never touching `is_leading_result` —
          // this is never a lead row — and never a second row for the same code.
          const oldest = existingRows.reduce((a, b) => (a.id < b.id ? a : b));
          await this._resultsCenterRepository.update(
            { id: oldest.id },
            { is_active: true, last_updated_by: userId },
          );
          continue;
        }

        await this._resultsCenterRepository.save({
          result_id: resultId,
          center_id: code,
          is_primary: false,
          is_leading_result: false,
          from_cgspace: false,
          is_active: true,
          created_by: userId,
        });
      }
    } catch (error) {
      this.logger.error(
        `Failed to derive contributing Centers for result ${resultId}`,
        error instanceof Error ? error.stack : JSON.stringify(error),
      );
    }
  }

  /**
   * Persists the lead science program's USD investment into `result_initiative_budget`.
   *
   * The amount rides on `toc_mapping` because that is where the payload names the lead program,
   * and it hangs off the role-1 `results_by_inititiative` row `upsertResultInitiative` has just
   * written — the only initiative row an ingested result has.
   *
   * 🛑 Contributing programs deliberately get NO budget row here. They are persisted as
   * `share_result_request` drafts (see the roleId === 2 branch above), never as
   * `results_by_inititiative` rows, so `result_initiative_budget.result_initiative_id` has
   * nothing to point at until the contributing program accepts. Writing a role-2 row to create
   * that anchor is explicitly forbidden — role 2 means "already accepted", it skips the
   * contributor's consent, and the approval flow deactivates role-2 rows with no backing
   * request. Where that amount should live before acceptance is a product decision.
   */
  private async saveLeadProgramInvestment(
    resultId: number,
    initiativeId: number,
    toc: any,
    resultTypeId: number | undefined,
    userId: number,
    // RSB-T-5 attempt 2: the exact `results_by_inititiative` row to hang the budget off (the
    // INACTIVE role-1 row of an ownerless resubmission). Without it, the historical lookup below.
    resultInitiativeId?: number,
  ) {
    if (!this.isInnovationType(resultTypeId)) return;

    const investment = this.readIncomingInvestment(
      this.normalizeInnovationUseInvestment(toc, resultTypeId),
    );
    // Other innovation types keep the historical no-row behavior when no investment is stated;
    // Innovation Use reaches this point with an explicit TBD pair after normalization.
    if (investment.amount === null && investment.isDetermined === null) return;

    const resultInitiative =
      resultInitiativeId != null
        ? { id: resultInitiativeId }
        : await this._resultByInitiativesRepository.findOne({
            where: { result_id: resultId, initiative_id: initiativeId },
          });
    if (!resultInitiative) return;

    const budgetRepository = this.dataSource.getRepository(
      ResultInitiativeBudget,
    );
    const existing = await budgetRepository.findOne({
      where: { result_initiative_id: resultInitiative.id, is_active: true },
    });

    if (existing) {
      existing.kind_cash = investment.amount;
      existing.is_determined = investment.isDetermined;
      existing.last_updated_by = userId;
      await budgetRepository.save(existing);
      return;
    }

    await budgetRepository.save(
      budgetRepository.create({
        result_initiative_id: resultInitiative.id,
        kind_cash: investment.amount,
        is_determined: investment.isDetermined,
        created_by: userId,
        last_updated_by: userId,
        is_active: true,
      }),
    );
  }

  /**
   * RSB-T-5 attempt 2 / DD-5 (amended): find-or-create ONE role-1 row for the requested primary and
   * leave it INACTIVE. An inactive row is not ownership (queues and review decisions read active
   * role 1), but it is where `PrimaryProgramRequestService.transferPrimary` looks for the SP's row
   * (no `is_active` filter, the same ownership write `accept()` runs) and reactivates it, so the
   * lead-program budget saved ACTIVE on it surfaces when the transfer commits (`RRC-R-17`).
   *
   * Only a ROLE-1 row is ever reused: an existing role-2 row of the same SP (an accepted
   * contributor) is never converted, a separate role-1 row is written next to it. An existing role-1
   * row is returned as it is (it is inactive: a former owner's, or an earlier attempt's).
   */
  private async findOrCreatePendingPrimaryRow(
    resultId: number,
    initiativeId: number,
    userId: number,
  ): Promise<number> {
    const existing = await this._resultByInitiativesRepository.findOne({
      where: {
        result_id: resultId,
        initiative_id: initiativeId,
        initiative_role_id: 1,
      },
    });
    if (existing) return existing.id;

    const saved = await this._resultByInitiativesRepository.save({
      result_id: resultId,
      initiative_id: initiativeId,
      initiative_role_id: 1,
      is_active: false,
      created_by: userId,
      last_updated_by: userId,
    });
    return saved.id;
  }

  private async upsertResultInitiative(
    resultId: number,
    initiativeId: number,
    roleId: number,
    userId: number,
  ) {
    const existing = await this._resultByInitiativesRepository.findOne({
      where: { result_id: resultId, initiative_id: initiativeId },
    });

    if (existing) {
      await this._resultByInitiativesRepository.update(
        { id: existing.id },
        {
          initiative_role_id: roleId,
          is_active: true,
          last_updated_by: userId,
          last_updated_date: new Date(),
        },
      );
      return;
    }

    await this._resultByInitiativesRepository.save({
      result_id: resultId,
      initiative_id: initiativeId,
      initiative_role_id: roleId,
      is_active: true,
      created_by: userId,
      last_updated_by: userId,
    });
  }

  private validEvidenceTypeId(value: unknown): number | undefined {
    const id = Number(value);
    if (!Number.isFinite(id) || id < 1) return undefined;
    const validIds = Object.values(EvidenceTypeEnum) as number[];
    return validIds.includes(id) ? id : undefined;
  }

  /**
   * The duplicate-links refusal `handleEvidence` makes, lifted out so the resubmission preflight
   * can raise the same error (same shape, same message) before any write (`RSB-T-3`).
   */
  private assertNoDuplicateEvidenceLinks(evidence): void {
    if (!Array.isArray(evidence) || !evidence.length) return;

    const evidencesArray = evidence.filter((e) => !!e?.link);
    const testDuplicate = evidencesArray.map((e) => e.link);
    if (new Set(testDuplicate).size !== testDuplicate.length) {
      throw {
        response: {},
        message: 'Duplicate links found in the evidence',
        status: HttpStatus.BAD_REQUEST,
      };
    }
  }

  private async handleEvidence(resultId, evidence, userId) {
    if (!Array.isArray(evidence) || !evidence.length) return;

    const evidencesArray = evidence.filter((e) => !!e?.link);
    this.assertNoDuplicateEvidenceLinks(evidence);

    const long: number = evidencesArray.length > 6 ? 6 : evidencesArray.length;
    for (let index = 0; index < long; index++) {
      const evidence = evidencesArray[index];

      evidence.link = await this._evidencesService.getHandleFromRegularLink(
        evidence.link,
      );

      const newEvidence = new Evidence();
      newEvidence.created_by = userId;
      newEvidence.description = evidence?.description ?? null;
      newEvidence.link = evidence.link;
      newEvidence.result_id = resultId;
      newEvidence.evidence_type_id =
        this.validEvidenceTypeId(evidence?.evidence_type_id) ??
        EvidenceTypeEnum.MAIN;
      newEvidence.is_supplementary = false;
      // @akili-spec bilateral/evidence-privacy-tag (EVP-R-5, EVP-DD-9): payload-truth, absent = null
      newEvidence.is_public = evidence?.is_public ?? null;

      const hasQuery = (evidence.link ?? '').indexOf('?');
      const linkSplit = (evidence.link ?? '')
        .slice(0, hasQuery != -1 ? hasQuery : evidence.link?.length)
        .split('/');
      const handleId = linkSplit.slice(linkSplit.length - 2).join('/');

      const knowledgeProduct =
        await this._resultsKnowledgeProductsRepository.findOne({
          where: { handle: Like(handleId) },
          relations: { result_object: true },
        });

      if (knowledgeProduct) {
        newEvidence.knowledge_product_related =
          knowledgeProduct.result_object.id;
      }

      await this._evidencesRepository.save(newEvidence);
    }
  }

  /**
   * The CLARISA resolution of the payload's `contributing_partners`, shared by `handleInstitutions`
   * and `countResolvablePartners` so the resubmission can ask how many partners resolve BEFORE it
   * resets (RSB-T-4 forward pointer 2). Reads only.
   *
   * P2-4067 — a partner is linked only when it resolves to exactly ONE CLARISA institution:
   *  1. by `institution_id` (always that institution when it exists);
   *  2. otherwise by an EXACT name/acronym match (either value against either column). The old
   *     `LIKE %x%` + first row linked arbitrary institutions (`%CIAT%` matches every "Association…").
   * Every entry that is not linked comes back in `warnings` instead of disappearing: unresolved,
   * ambiguous (several institutions match), or a CGIAR centre — centres are reported only in the
   * centres section, never as partners (product rule, 2026-11-05).
   */
  private async resolvePartnerInstitutions(
    institutions: any[],
    resultTypeId?: number,
  ): Promise<{
    resolvedInstitutionIds: number[];
    investmentByInstitutionId: Map<
      number,
      { amount: number | null; isDetermined: boolean | null }
    >;
    warnings: BilateralPartnerWarning[];
  }> {
    const resolvedInstitutionIds: number[] = [];
    // The amount each resolved institution arrived with. `resolvedInstitutionIds` is a flat id
    // list, so without this the link back to the payload entry — and its `usd_budget` — is lost
    // by the time the budget rows are written below.
    const investmentByInstitutionId = new Map<
      number,
      { amount: number | null; isDetermined: boolean | null }
    >();
    const warnings: BilateralPartnerWarning[] = [];

    for (const [index, input] of (institutions ?? []).entries()) {
      if (!input) continue;
      // Normalize ABC to CIAT
      const name = this.normalizeInstitutionValue(input.name)?.trim() || '';
      const acronym =
        this.normalizeInstitutionValue(input.acronym)?.trim() || '';
      const institutionId = input.institution_id ?? null;
      const sent = {
        institution_id: institutionId,
        name: input.name ?? null,
        acronym: input.acronym ?? null,
      };
      let matched: ClarisaInstitution | null = null;

      if (institutionId) {
        matched = await this._clarisaInstitutionsRepository.findOne({
          where: { id: institutionId },
          relations: { clarisa_center: true },
        });
      }

      if (!matched && (name || acronym)) {
        // Either value against either column: producers send acronyms in `name` and vice versa.
        const exactConds = [];
        for (const value of new Set([name, acronym].filter(Boolean))) {
          exactConds.push({ name: value }, { acronym: value });
        }
        const found = await this._clarisaInstitutionsRepository.find({
          where: exactConds,
          relations: { clarisa_center: true },
        });
        const candidates = [
          ...new Map((found ?? []).map((inst) => [inst.id, inst])).values(),
        ];
        if (candidates.length > 1) {
          warnings.push({
            field: 'contributing_partners',
            index,
            code: 'partner_ambiguous',
            message: `Partner "${name || acronym}" matches ${candidates.length} CLARISA institutions; it was not linked. Send its CLARISA institution_id.`,
            ...sent,
            candidate_institution_ids: candidates.map((inst) => inst.id),
          });
          continue;
        }
        matched = candidates[0] ?? null;
      }

      if (!matched) {
        warnings.push({
          field: 'contributing_partners',
          index,
          code: 'partner_unresolved',
          message:
            institutionId && !(name || acronym)
              ? `CLARISA institution_id ${institutionId} does not exist; the partner was not linked.`
              : `Partner "${name || acronym || institutionId}" does not match any CLARISA institution exactly; it was not linked. Send its CLARISA institution_id.`,
          ...sent,
        });
        continue;
      }

      if (matched.clarisa_center) {
        warnings.push({
          field: 'contributing_partners',
          index,
          code: 'partner_is_cgiar_center',
          message: `"${matched.acronym || matched.name}" is a CGIAR center; centers are reported in contributing_center / lead_center, never as partners. It was not linked as a partner.`,
          ...sent,
          resolved_institution_id: matched.id,
        });
        continue;
      }

      if (!resolvedInstitutionIds.includes(matched.id)) {
        resolvedInstitutionIds.push(matched.id);
        investmentByInstitutionId.set(
          matched.id,
          this.readIncomingInvestment(
            this.normalizeInnovationUseInvestment(input, resultTypeId),
          ),
        );
      }
    }

    return { resolvedInstitutionIds, investmentByInstitutionId, warnings };
  }

  /**
   * RSB-T-5 (T-4 forward pointer 2): how many of the payload's `contributing_partners` RESOLVE in
   * CLARISA, by the very lookup `handleInstitutions` makes. `handleInstitutions` returns early when
   * none does and so never deactivates the stale PARTNER rows; the reset has to, and it can only know
   * that from the RESOLVED partners, not from the raw payload. Reads only.
   */
  private async countResolvablePartners(
    dto: CreateBilateralDto,
  ): Promise<number> {
    const partners = dto?.contributing_partners;
    if (!Array.isArray(partners) || !partners.length) return 0;
    const { resolvedInstitutionIds } = await this.resolvePartnerInstitutions(
      partners,
      dto.result_type_id,
    );
    return resolvedInstitutionIds.length;
  }

  private async handleInstitutions(
    resultId: number,
    institutions: any[],
    userId: number,
    resultTypeId?: number,
    keepRbiIds?: number[],
  ) {
    if (!Array.isArray(institutions) || !institutions.length) return;

    const { resolvedInstitutionIds, investmentByInstitutionId, warnings } =
      await this.resolvePartnerInstitutions(institutions, resultTypeId);
    if (warnings.length) {
      // Codes only: the entries themselves go back to the platform on `outcomes[].warnings`.
      this.logger.warn(
        `handleInstitutions: result ${resultId} — ${warnings.length} partner(s) not linked (${warnings.map((w) => w.code).join(', ')}).`,
      );
    }

    if (!resolvedInstitutionIds.length) {
      this.logger.warn(
        'handleInstitutions: no institutions resolved from provided partners; skipping.',
      );
      return;
    }

    const mappedInstitutions = resolvedInstitutionIds.map((id) => ({
      institutions_id: id,
    }));

    // `KPC-DD-5`: the keep-list is passed only when there is one, so every other call stays as it was.
    const partnerRole = [InstitutionRoleEnum.PARTNER];
    if (keepRbiIds?.length) {
      await this._resultByIntitutionsRepository.updateInstitutions(
        resultId,
        mappedInstitutions,
        userId,
        false,
        partnerRole,
        keepRbiIds,
      );
    } else {
      await this._resultByIntitutionsRepository.updateInstitutions(
        resultId,
        mappedInstitutions,
        userId,
        false,
        partnerRole,
      );
    }

    const toPersist: ResultsByInstitution[] = [];
    const partnerByInstitutionId = new Map<number, ResultsByInstitution>();
    for (const instId of resolvedInstitutionIds) {
      const exists =
        await this._resultByIntitutionsRepository.getResultByInstitutionExists(
          resultId,
          instId,
          InstitutionRoleEnum.PARTNER,
        );
      if (!exists) {
        const newPartner = new ResultsByInstitution();
        newPartner.created_by = userId;
        newPartner.last_updated_by = userId;
        newPartner.result_id = resultId;
        newPartner.institution_roles_id = InstitutionRoleEnum.PARTNER;
        newPartner.institutions_id = instId;
        newPartner.is_active = true;
        toPersist.push(newPartner);
      } else {
        partnerByInstitutionId.set(instId, exists);
      }
    }

    if (toPersist.length) {
      const savedPartners =
        await this._resultByIntitutionsRepository.save(toPersist);
      for (const row of Array.isArray(savedPartners)
        ? savedPartners
        : [savedPartners]) {
        partnerByInstitutionId.set(row.institutions_id, row);
      }
    }

    const isInnovationDevOrUse = this.isInnovationType(resultTypeId);
    if (isInnovationDevOrUse && partnerByInstitutionId.size) {
      for (const [institutionId, partner] of partnerByInstitutionId) {
        const investment = investmentByInstitutionId.get(institutionId);
        if (!investment) continue;
        let budget = await this._resultInstitutionsBudgetRepository.findOne({
          where: { result_institution_id: partner.id, is_active: true },
        });
        budget ??= new ResultInstitutionsBudget();
        budget.created_by ??= userId;
        budget.last_updated_by = userId;
        budget.result_institution_id = partner.id;
        budget.is_active = true;
        budget.kind_cash = investment.amount;
        budget.is_determined = investment.isDetermined;
        await this._resultInstitutionsBudgetRepository.save(budget);
      }
    }
  }

  private async findScope(scope_code?: number, scope_label?: string) {
    const where = scope_code ? { id: scope_code } : { name: scope_label };
    const scope = await this._geoScopeRepository.findOne({ where });
    if (!scope) {
      throw new NotFoundException(
        `No geographic scope found for ${scope_code ? `code ${scope_code}` : `label "${scope_label}"`}`,
      );
    }
    return scope;
  }

  private validateGeoFocus(scope, regions, countries, subnational_areas) {
    const label = scope.name;

    const validators = {
      2: {
        field: regions,
        message: `Regions are required for scope "${label}".`,
      },
      4: {
        field: countries,
        message: `Countries are required for scope "${label}".`,
      },
      5: {
        field: countries?.length && subnational_areas?.length,
        message: `Countries and subnational areas are required for scope "${label}".`,
      },
    };

    const validator = validators[scope.code];
    if (validator && !validator.field)
      throw new BadRequestException(validator.message);
  }

  /** `handleRegions` clears the result regions (no lookup) in these cases. */
  private regionsAreCleared(scope, regions): boolean {
    const hasRegions = Array.isArray(regions) && regions.length > 0;
    return (!hasRegions && scope.id !== 2) || scope.id === 3 || scope.id === 4;
  }

  /**
   * The region lookup of `handleRegions` (identifiers, CLARISA query, 400 / 404), with no write,
   * so the resubmission preflight (`RSB-T-3`) can refuse an unknown region before anything is
   * written. `handleRegions` calls it, so the two cannot drift apart.
   */
  private async lookupRegions(regions) {
    const um49codes = regions
      .map((r) => r.um49code)
      .filter((code) => code !== null && code !== undefined);
    const names = regions
      .map((r) => r.name)
      .filter((name) => name !== null && name !== undefined);

    const whereConditions = [
      ...(um49codes.length ? [{ um49Code: In(um49codes) }] : []),
      ...(names.length ? [{ name: In(names) }] : []),
    ];

    if (whereConditions.length === 0) {
      throw new BadRequestException(
        'At least one region identifier (um49code or name) must be provided.',
      );
    }

    const foundRegions = await this._clarisaRegionsRepository.find({
      where: whereConditions,
    });

    if (!foundRegions.length) {
      throw new NotFoundException(
        `No regions found matching the provided data (codes: ${um49codes.join(', ') || 'N/A'}, names: ${names.join(', ') || 'N/A'}).`,
      );
    }

    return foundRegions;
  }

  private async handleRegions(result: Result, scope, regions) {
    if (this.regionsAreCleared(scope, regions)) {
      await this._resultRegionRepository.updateRegions(result.id, []);
      result.has_regions = false;
      return;
    }

    const foundRegions = await this.lookupRegions(regions);

    const regionIds = foundRegions.map((r) => r.um49Code);

    await this._resultRegionRepository.updateRegions(result.id, regionIds);
    const resultRegionArray: ResultRegion[] = [];
    for (const region of foundRegions) {
      const exist =
        await this._resultRegionRepository.getResultRegionByResultIdAndRegionId(
          result.id,
          region.um49Code,
        );

      if (!exist) {
        const newRegion = new ResultRegion();
        newRegion.region_id = region.um49Code;
        newRegion.result_id = result.id;
        resultRegionArray.push(newRegion);
      }
    }

    if (resultRegionArray.length) {
      await this._resultRegionRepository.save(resultRegionArray);
    }

    result.has_regions = true;
    result.geographic_scope_id = scope.id === 50 ? 50 : scope.id;

    await this._resultRepository.save(result);
  }

  private resolveScopeId(scopeId: number, countries?: any[]) {
    if (scopeId === 50) return 50;
    if (scopeId === 3 && countries) return countries.length > 1 ? 3 : 4;
    return scopeId;
  }

  private async handleCountries(
    result,
    countries,
    subnational_areas,
    scopeId,
    userId,
    options?: { writeSubnationalsForAllCountries?: boolean },
  ) {
    const hasCountries = Array.isArray(countries) && countries.length > 0;

    if (!hasCountries) {
      if (scopeId !== 3) {
        await this._resultCountryRepository.updateCountries(result.id, []);
      }
      result.has_countries = false;
      return;
    }

    const foundCountries = await this.lookupCountries(countries);

    const foundCountryIds = foundCountries.map((c) => c.id);

    await this._resultCountryRepository.updateCountries(
      result.id,
      foundCountryIds,
    );

    const resultCountryArray = await this.handleResultCountryArray(
      result,
      foundCountries,
      options?.writeSubnationalsForAllCountries,
    );
    await this.handleSubnationals(
      resultCountryArray,
      subnational_areas,
      scopeId,
      userId,
      // RSB-T-4: after the section reset the re-sent subnationals are INACTIVE rows; see below.
      options?.writeSubnationalsForAllCountries,
    );

    result.has_countries = true;
  }

  /**
   * The country lookup of `handleCountries` (identifiers, CLARISA query, 400 / 404), with no
   * write, so the resubmission preflight (`RSB-T-3`) can refuse an unknown country before
   * anything is written. `handleCountries` calls it, so the two cannot drift apart.
   */
  private async lookupCountries(countries) {
    const ids = countries
      .map((r) => r.id)
      .filter((id) => id !== null && id !== undefined);
    const names = countries
      .map((r) => r.name)
      .filter((name) => name !== null && name !== undefined);
    const isoAlpha3s = countries
      .map((r) => r.iso_alpha_3)
      .filter((code) => code !== null && code !== undefined);
    const isoAlpha2s = countries
      .map((r) => r.iso_alpha_2)
      .filter((code) => code !== null && code !== undefined);

    const whereConditions = [
      ...(ids.length ? [{ id: In(ids) }] : []),
      ...(names.length ? [{ name: In(names) }] : []),
      ...(isoAlpha3s.length ? [{ iso_alpha_3: In(isoAlpha3s) }] : []),
      ...(isoAlpha2s.length ? [{ iso_alpha_2: In(isoAlpha2s) }] : []),
    ];

    if (whereConditions.length === 0) {
      throw new BadRequestException(
        'At least one country identifier (id, name, iso_alpha_3, or iso_alpha_2) must be provided.',
      );
    }

    const foundCountries = await this._clarisaCountriesRepository.find({
      where: whereConditions,
    });

    if (!foundCountries.length) {
      throw new NotFoundException(
        `No countries found matching any of the provided identifiers: ids=${ids.join(', ') || 'N/A'}, names=${names.join(', ') || 'N/A'}.`,
      );
    }

    return foundCountries;
  }

  /**
   * Returns the country rows the subnationals are written for. By default only the NEW ones (the
   * create path: a new result has no other). With `includeExisting` (`RSB-T-4`, the resubmission)
   * the countries the result already had come back too: `updateCountries` has just reactivated
   * them, so without this an existing country with NEW subnationals would never get them.
   */
  private async handleResultCountryArray(
    result,
    countries,
    includeExisting = false,
  ) {
    const resultCountryArray: ResultCountry[] = [];
    const existingCountryRows: ResultCountry[] = [];

    for (const c of countries) {
      const exist =
        await this._resultCountryRepository.getResultCountrieByIdResultAndCountryId(
          result.id,
          c.id,
        );
      if (!exist) {
        const newCountry = new ResultCountry();
        newCountry.country_id = c.id;
        newCountry.result_id = result.id;
        resultCountryArray.push(newCountry);
      } else if (includeExisting) {
        existingCountryRows.push(exist);
      }
    }

    if (resultCountryArray.length) {
      await this._resultCountryRepository.save(resultCountryArray);
    }

    return includeExisting
      ? [...existingCountryRows, ...resultCountryArray]
      : resultCountryArray;
  }

  private async handleSubnationals(
    resultCountryArray,
    subnational_areas,
    geoScopeId,
    userId,
    sequential = false,
  ) {
    if (geoScopeId !== 5) return;

    const foundSubnationalAreas =
      await this.lookupSubnationalAreas(subnational_areas);

    const foundCountryIds = foundSubnationalAreas.map((c) => c.code);

    await Promise.all(
      resultCountryArray.map(async (rc) => {
        if (sequential) {
          // RSB-T-4: the reset leaves a re-sent subnational INACTIVE. `upsertSubnational` only
          // inserts when it finds no ACTIVE row, and `bulkUpdateSubnational` is what reactivates
          // it (its second query). Run in parallel, the upsert reads before that reactivation and
          // inserts a duplicate. Reactivate first, then upsert (it then finds the row active).
          await this._resultCountrySubnationalRepository.bulkUpdateSubnational(
            rc.result_country_id,
            foundCountryIds,
            userId,
          );
          await this._resultCountrySubnationalRepository.upsertSubnational(
            rc.result_country_id,
            foundCountryIds,
            userId,
          );
          return;
        }
        await Promise.all([
          this._resultCountrySubnationalRepository.bulkUpdateSubnational(
            rc.result_country_id,
            foundCountryIds,
            userId,
          ),
          this._resultCountrySubnationalRepository.upsertSubnational(
            rc.result_country_id,
            foundCountryIds,
            userId,
          ),
        ]);
      }),
    );
  }

  /**
   * The subnational lookup of `handleSubnationals` (identifiers, CLARISA query, 400 / 404), with
   * no write; shared with the resubmission preflight (`RSB-T-3`).
   */
  private async lookupSubnationalAreas(subnational_areas) {
    const ids = subnational_areas
      .map((r) => r.id)
      .filter((id) => id !== null && id !== undefined);
    const names = subnational_areas
      .map((r) => r.name)
      .filter((name) => name !== null && name !== undefined);

    const whereConditions = [
      ...(ids.length ? [{ id: In(ids) }] : []),
      ...(names.length ? [{ name: In(names) }] : []),
    ];

    if (whereConditions.length === 0) {
      throw new BadRequestException(
        'At least one subnational area identifier (id or name) must be provided.',
      );
    }

    const foundSubnationalAreas =
      await this._clarisaSubnationalAreasRepository.find({
        where: whereConditions,
      });

    if (!foundSubnationalAreas.length) {
      throw new NotFoundException(
        `No subnational areas found matching any of the provided identifiers: ids=${ids.join(', ') || 'N/A'}, names=${names.join(', ') || 'N/A'}.`,
      );
    }

    return foundSubnationalAreas;
  }
}
