import { Test, TestingModule } from '@nestjs/testing';
import {
  BadRequestException,
  ForbiddenException,
  HttpStatus,
} from '@nestjs/common';
import {
  ResultsService,
  resolveDiscontinuationStatus,
} from './results.service';
import { BilateralAccessService } from './bilateral-access/bilateral-access.service';
import { W1_W2_RESULT_SOURCE_FILTER } from '../../shared/constants/w1-w2-result-source-filter.constant';
import { ResultRepository } from './result.repository';
import { ClarisaInitiativesRepository } from '../../clarisa/clarisa-initiatives/ClarisaInitiatives.repository';
import { ResultTypesService } from './result_types/result_types.service';
import {
  HandlersError,
  ReturnResponse,
  ReturnResponseDto,
} from '../../shared/handlers/error.utils';
import { YearRepository } from './years/year.repository';
import { ResultByEvidencesRepository } from './results_by_evidences/result_by_evidences.repository';
import { ResultByIntitutionsRepository } from './results_by_institutions/result_by_intitutions.repository';
import { ResultByInitiativesRepository } from './results_by_inititiatives/resultByInitiatives.repository';
import { ResultByIntitutionsTypeRepository } from './results_by_institution_types/result_by_intitutions_type.repository';
import { ResultLevelRepository } from './result_levels/resultLevel.repository';
import { ResultByLevelRepository } from './result-by-level/result-by-level.repository';
import { ResultLegacyRepository } from './legacy-result/legacy-result.repository';
import { ClarisaInstitutionsRepository } from '../../clarisa/clarisa-institutions/ClariasaInstitutions.repository';
import { ClarisaInstitutionsTypeRepository } from '../../clarisa/clarisa-institutions-type/ClariasaInstitutionsType.repository';
import { ResultRegionsService } from './result-regions/result-regions.service';
import { ResultCountriesService } from './result-countries/result-countries.service';
import { GenderTagRepository } from './gender_tag_levels/genderTag.repository';
import { ResultRegionRepository } from './result-regions/result-regions.repository';
import { ResultCountryRepository } from './result-countries/result-countries.repository';
import { ResultsKnowledgeProductsRepository } from './results-knowledge-products/repositories/results-knowledge-products.repository';
import { ElasticService } from '../../elastic/elastic.service';
import { resultValidationRepository } from './results-validation-module/results-validation-module.repository';
import { ResultsKnowledgeProductAuthorRepository } from './results-knowledge-products/repositories/results-knowledge-product-authors.repository';
import { ResultsKnowledgeProductInstitutionRepository } from './results-knowledge-products/repositories/results-knowledge-product-institution.repository';
import { ResultsKnowledgeProductMetadataRepository } from './results-knowledge-products/repositories/results-knowledge-product-metadata.repository';
import { ResultsKnowledgeProductKeywordRepository } from './results-knowledge-products/repositories/results-knowledge-product-keywords.repository';
import { ResultsKnowledgeProductAltmetricRepository } from './results-knowledge-products/repositories/results-knowledge-product-altmetrics.repository';
import { ResultsKnowledgeProductFairScoreRepository } from './results-knowledge-products/repositories/results-knowledge-product-fair-scores.repository';
import { LogRepository } from '../../connection/dynamodb-logs/dynamodb-logs.repository';
import { VersioningService } from '../versioning/versioning.service';
import { ResultsInvestmentDiscontinuedOptionRepository } from './results-investment-discontinued-options/results-investment-discontinued-options.repository';
import { ResultInnovationMergeSplitRepository } from './result-innovation-merge-split/result-innovation-merge-split.repository';
import { ResultInitiativeBudgetRepository } from './result_budget/repositories/result_initiative_budget.repository';
import { ResultsCenterRepository } from './results-centers/results-centers.repository';
import { InitiativeEntityMapRepository } from '../initiative_entity_map/initiative_entity_map.repository';
import { RoleByUserRepository } from '../../auth/modules/role-by-user/RoleByUser.repository';
import { TokenDto } from '../../shared/globalInterfaces/token.dto';
import { CreateResultDto } from './dto/create-result.dto';
import { ResultTypeEnum } from '../../shared/constants/result-type.enum';
import { ResultLevelEnum } from '../../shared/constants/result-level.enum';
import { returnFormatService } from '../../shared/extendsGlobalDTO/returnServices.dto';
import { Result, SourceEnum } from './entities/result.entity';
import { CreateGeneralInformationResultDto } from './dto/create-general-information-result.dto';
import { GeneralInformationDto } from './dto/general-information.dto';
import { CreateResultGeoDto } from './dto/create-result-geo-scope.dto';
import { v4 } from 'uuid';
import { ScienceProgramProgressResponseDto } from './dto/science-program-progress.dto';
import { ImpactAreasScoresComponentRepository } from './impact_areas_scores_components/repositories/impact_areas_scores_components.repository';
import { ResultsTocResultRepository } from './results-toc-results/repositories/results-toc-results.repository';
import { ResultsInnovationsDevRepository } from './summary/repositories/results-innovations-dev.repository';
import { AoWBilateralRepository } from './results-toc-results/repositories/aow-bilateral.repository';
import { ResultReviewHistoryRepository } from './result-review-history/result-review-history.repository';
import { ResultsByProjectsRepository } from './results_by_projects/results_by_projects.repository';
import { GeographicLocationService } from '../results-framework-reporting/geographic-location/geographic-location.service';
import {
  ReviewDecisionDto,
  ReviewDecisionEnum,
} from './dto/review-decision.dto';
import { ResultStatusData } from '../../shared/constants/result-status.enum';
import { DataSource } from 'typeorm';
import { ResultImpactAreaScoresService } from '../result-impact-area-scores/result-impact-area-scores.service';
import { ResultsByInstitutionsService } from './results_by_institutions/results_by_institutions.service';
import { ContributorsPartnersService } from '../results-framework-reporting/contributors-partners/contributors-partners.service';
import { EvidencesService } from './evidences/evidences.service';
import { SummaryService } from './summary/summary.service';
import { InnovationDevService } from '../results-framework-reporting/innovation_dev/innovation_dev.service';
import { InnovationUseService } from '../results-framework-reporting/innovation-use/innovation-use.service';
import { ReviewUpdateDto } from './dto/review-update.dto';
import { ResultsTocResultsService } from './results-toc-results/results-toc-results.service';
import { ShareResultRequestService } from './share-result-request/share-result-request.service';
import { PrimaryProgramRequestService } from './share-result-request/services/primary-program-request.service';
import { ShareResultRequestRepository } from './share-result-request/share-result-request.repository';
import { RequestTypeEnum } from './share-result-request/entities/share-result-request.entity';
import { ResultDeletionAuditService } from './result-deletion-audit/result-deletion-audit.service';
import { AdUserService } from '../ad_users';

describe('ResultsService (unit, pure mocks)', () => {
  let module: TestingModule;
  let resultService: ResultsService;
  let currentResultId: number;

  const mockResultRepository = {
    getLastResultCode: jest.fn().mockResolvedValue(100),
    save: jest.fn().mockImplementation(async (data: any) => ({
      ...data,
      id: data?.id ?? 999,
      result_code: data?.result_code ?? 101,
    })),
    getResultById: jest.fn().mockImplementation(async (id: number) => {
      if (id <= 0) return null;
      return { id: id, result_type_id: 1, status_id: 1 };
    }),
    query: jest.fn().mockResolvedValue([]),
    getPendingReviewCountByProgram: jest.fn().mockResolvedValue([]),
    getResultsByProgramAndCenters: jest.fn().mockResolvedValue([]),
    getCommonFieldsBilateralResultById: jest.fn().mockResolvedValue(null),
    // P2-3368 AC13/AC14 — ids of the linked/bundled results the bilateral detail returns.
    getActiveLinkedResultIdsByOrigin: jest.fn().mockResolvedValue([]),
    getTocMetadataBilateralResult: jest.fn().mockResolvedValue([]),
    getCapacitySharingBilateralResultById: jest.fn().mockResolvedValue([]),
    getKnowledgeProductBilateralResultById: jest.fn().mockResolvedValue([]),
    getInnovationDevBilateralResultById: jest.fn().mockResolvedValue([]),
    getPolicyChangeBilateralResultById: jest.fn().mockResolvedValue([]),
    getInnovationUseBilateralResultById: jest.fn().mockResolvedValue([]),
    getEvidenceBilateralResult: jest.fn().mockResolvedValue([]),
    getContributingInitiativesBilateralResult: jest.fn().mockResolvedValue([]),
    getResultAndLevelTypeById: jest
      .fn()
      .mockImplementation(async (id: number) =>
        id > 0
          ? {
              id,
              title: `Result ${id}`,
              description: `Desc ${id}`,
              result_type_id: 1,
              result_type_name: 'Type',
              result_level_id: 1,
              result_level_name: 'Level',
              status_id: 1,
              geographic_scope_id: 2,
              has_countries: true,
              has_regions: true,
              gender_tag_level_id: 1,
              climate_change_tag_level_id: 1,
              nutrition_tag_level_id: 1,
              environmental_biodiversity_tag_level_id: 1,
              poverty_tag_level_id: 1,
              krs_url: 'https://example.org',
              is_krs: true,
              phase_name: 'Reporting',
              phase_year: 2023,
              is_discontinued: null,
            }
          : null,
      ),
    AllResults: jest.fn().mockResolvedValue([{ id: '1' }]),
    resultsForElasticSearch: jest.fn().mockResolvedValue([{}]),
    getResultByIdElastic: jest.fn(),
    transformResultCode: jest
      .fn()
      .mockResolvedValue({ transformed_code: 'R-2024-001' }),
    AllResultsByRoleUserAndInitiativeFiltered: jest
      .fn()
      .mockResolvedValue({ results: [], total: 0 }),
    AllResultsLegacyNewByTitle: jest.fn().mockResolvedValue([]),
    getResultsForInnovUse: jest.fn().mockResolvedValue([]),
    getResultDataForBasicReport: jest.fn().mockResolvedValue([]),
    findOne: jest.fn().mockImplementation(async (opts: any) => {
      const id = opts?.where?.id;
      if (id === 3) return { id: '3', status_id: 2, result_type_id: 1 };
      if (id === 4)
        return { id: '4', status_id: 1, legacy_id: 123, result_type_id: 1 };
      if (id === 2)
        return {
          id: 2,
          status_id: 1,
          result_type_id: 1,
          geographic_scope_id: 2,
          has_countries: true,
          has_regions: true,
        };
      if (typeof id === 'number' && id > 0)
        return { id, status_id: 1, result_type_id: 1 };
      return null;
    }),
  } as any;

  const mockClarisaInitiativesRepository = {
    findOne: jest
      .fn()
      .mockImplementation(async ({ where: { id } }) =>
        id > 0 ? { id } : null,
      ),
    find: jest.fn().mockResolvedValue([]),
  } as any;

  const mockResultTypesService = {
    findOneResultType: jest.fn().mockImplementation(async (id: number) => ({
      status: 200,
      response: { id },
    })),
  } as any;

  const mockYearRepository = {
    findOne: jest.fn().mockResolvedValue({ active: true, year: 2023 }),
  } as any;

  const mockResultByEvidencesRepository = {
    logicalElimination: jest.fn().mockResolvedValue(undefined),
  } as any;

  const mockResultByIntitutionsRepository = {
    updateInstitutions: jest.fn().mockResolvedValue([]),
    getResultByInstitutionExists: jest.fn().mockResolvedValue(false),
    save: jest.fn().mockImplementation(async (items: any[]) => items || []),
    logicalElimination: jest.fn().mockResolvedValue(undefined),
    getResultByInstitutionActorsFull: jest.fn().mockResolvedValue([]),
    find: jest.fn().mockResolvedValue([]),
  } as any;

  const mockResultByInitiativesRepository = {
    save: jest.fn().mockResolvedValue({ id: 1 }),
    logicalElimination: jest.fn().mockResolvedValue(undefined),
    getResultByInitiativeOwnerFull: jest.fn().mockResolvedValue({ id: 1 }),
    getOwnerInitiativeByResult: jest.fn().mockResolvedValue({ id: 1 }),
    getContributorInitiativeByResult: jest.fn().mockResolvedValue([]),
    getPendingInit: jest.fn().mockResolvedValue([]),
    getDraftInit: jest.fn().mockResolvedValue([]),
    getContributorInitiativeAndPrimaryByResult: jest.fn().mockResolvedValue([]),
    findOne: jest.fn().mockResolvedValue({ initiative_id: 1, id: 1 }),
    updateResultByInitiative: jest.fn().mockResolvedValue([]),
    query: jest
      .fn()
      .mockImplementation(async (query: string, _params: any[]) => {
        // Mock for getDraftInit status query
        if (query?.includes('SELECT status_id FROM result')) {
          return [{ status_id: 1 }]; // Default status_id = 1 (not 5, so request_status_id will be 1)
        }
        // Mock for getDraftInit main query
        if (query?.includes('FROM share_result_request')) {
          return [];
        }
        // Default return for any other query
        return [];
      }),
  } as any;

  const mockResultByIntitutionsTypeRepository = {
    save: jest.fn().mockImplementation(async (items: any[]) => items || []),
    getResultByInstitutionTypeExists: jest.fn().mockResolvedValue(false),
    logicalElimination: jest.fn().mockResolvedValue(undefined),
    getResultByInstitutionTypeActorFull: jest.fn().mockResolvedValue([]),
    updateInstitutionsType: jest
      .fn()
      .mockResolvedValue({ updated: true, removed: [], added: [] }),
  } as any;

  const mockResultLevelRepository = {
    findOne: jest
      .fn()
      .mockImplementation(async ({ where: { id } }) =>
        id > 0 ? { id } : null,
      ),
  } as any;

  const mockResultByLevelRepository = {
    getByTypeAndLevel: jest
      .fn()
      .mockImplementation(async (levelId: number, typeId: number) => ({
        result_level_id: levelId,
        result_type_id: typeId,
      })),
  } as any;

  const mockResultLegacyRepository = {
    update: jest.fn().mockResolvedValue(undefined),
    findAllResultsLegacyNew: jest.fn().mockResolvedValue([]),
  } as any;

  const mockClarisaInstitutionsRepository = {
    getAllInstitutions: jest
      .fn()
      .mockResolvedValue([{ institutions_id: 1, name: 'Inst 1' }]),
    getValidInstitution: jest.fn().mockResolvedValue([]),
  } as any;

  const mockClarisaInstitutionsTypeRepository = {
    getChildlessInstitutionTypes: jest
      .fn()
      .mockResolvedValue([{ institutions_type_id: 10, name: 'Type' }]),
    getInstitutionsType: jest
      .fn()
      .mockResolvedValue([{ institutions_type_id: 10 }]),
    getValidInstitutionType: jest.fn().mockResolvedValue([]),
  } as any;

  const mockResultRegionsService = {
    create: jest.fn().mockResolvedValue({}),
  } as any;

  const mockResultCountriesService = {
    create: jest.fn().mockResolvedValue({}),
  } as any;

  const mockGenderTagRepository = {
    findOne: jest
      .fn()
      .mockImplementation(async ({ where: { id } }) => ({ id })),
  } as any;

  const mockResultRegionRepository = {
    getResultRegionByResultId: jest
      .fn()
      .mockResolvedValue([{ result_region_id: 5 }]),
  } as any;

  const mockResultCountryRepository = {
    getResultCountriesByResultId: jest
      .fn()
      .mockResolvedValue([{ result_country_id: 8 }]),
  } as any;

  const mockResultsKnowledgeProductRepository = {
    findOne: jest.fn().mockResolvedValue(null),
    findOneBy: jest.fn().mockResolvedValue(null),
  } as any;

  const mockElasticService = {
    getBulkElasticOperationResults: jest.fn().mockReturnValue('{}'),
    sendBulkOperationToElastic: jest.fn().mockResolvedValue(undefined),
    findForElasticSearch: jest.fn(),
  } as any;

  const mockResultValidationRepository = {
    inactiveOldInserts: jest.fn().mockResolvedValue(undefined),
  } as any;

  const mockAltmetricRepo = {
    statusElement: jest.fn().mockResolvedValue(undefined),
  } as any;
  const mockAuthorRepo = {
    statusElement: jest.fn().mockResolvedValue(undefined),
  } as any;
  const mockInstitutionRepo = {
    statusElement: jest.fn().mockResolvedValue(undefined),
  } as any;
  const mockKeywordRepo = {
    statusElement: jest.fn().mockResolvedValue(undefined),
  } as any;
  const mockMetadataRepo = {
    statusElement: jest.fn().mockResolvedValue(undefined),
  } as any;
  const mockFairScoreRepo = {
    statusElement: jest.fn().mockResolvedValue(undefined),
  } as any;

  const mockLogRepository = { create: jest.fn(), save: jest.fn() } as any;

  const mockVersioningService = {
    $_findActivePhase: jest.fn().mockResolvedValue({ id: 1 }),
    $_findPhase: jest.fn().mockResolvedValue({ id: 1 }),
  } as any;

  const mockReturnResponse = {
    format: jest.fn().mockImplementation((data: any) => ({
      response: data.response || {},
      message: data.message || 'Internal Server Error',
      statusCode: data.statusCode || HttpStatus.INTERNAL_SERVER_ERROR,
    })),
  } as any;

  /**
   * P2-3292 Step 3. `replaceForResult` rides the discontinuation save, so every general-information
   * test reaches it; `findActiveByResult` is on the read path. Both resolve empty — the assertions
   * that matter about this repository live in its own spec.
   */
  const mockInnovationMergeSplitRepo = {
    replaceForResult: jest.fn().mockResolvedValue(undefined),
    findActiveByResult: jest.fn().mockResolvedValue([]),
  };
  const mockInvestmentDiscontinuedRepo = {
    inactiveData: jest.fn().mockResolvedValue(undefined),
    find: jest.fn().mockResolvedValue([]),
    // BIL-RAU-T-2: manager-aware wrappers `applyInnovationDiscontinuation` calls instead of the
    // inherited `findOne`/`update`/`save` (T-1). Default: no stored row, so the positive-branch
    // tests exercise the `save` (insert) arm unless a test overrides this per-case.
    findOneDiscontinuedOption: jest.fn().mockResolvedValue(null),
    updateDiscontinuedOption: jest.fn().mockResolvedValue({ affected: 1 }),
    saveDiscontinuedOption: jest.fn().mockResolvedValue({
      results_investment_discontinued_option_id: 1,
    }),
  } as any;

  const mockInitiativeEntityMapRepository = {
    find: jest.fn().mockResolvedValue([]),
  } as any;

  const mockRoleByUserRepository = {
    find: jest.fn().mockResolvedValue([]),
    validationRolePermissions: jest.fn().mockResolvedValue(0),
    // P2-3154: the Data Standards review-update is admin-gated on the server. The suite's
    // pre-existing update tests exercise the admin path, so the default is true; the guard
    // test flips it per-case.
    isUserAdmin: jest.fn().mockResolvedValue(true),
  } as any;

  const mockResultInitiativeBudgetRepository = {
    save: jest.fn().mockResolvedValue(undefined),
  } as any;

  const mockResultsCenterRepository = {
    getAllResultsCenterByResultId: jest.fn().mockResolvedValue([]),
  } as any;
  const userTest: TokenDto = {
    email: 'support@prms.pr',
    id: 1,
    first_name: 'support',
    last_name: 'prms',
  };

  const mockImpactAreasScoresComponentRepository = {
    findOne: jest.fn().mockResolvedValue({ id: 123 }),
    find: jest
      .fn()
      .mockResolvedValue([
        { id: 201 },
        { id: 202 },
        { id: 203 },
        { id: 204 },
        { id: 205 },
      ]),
  };

  const mockResultsTocResultRepository = {
    findOne: jest.fn().mockResolvedValue({ id: 123 }),
    getRTRPrimaryV2: jest.fn().mockResolvedValue([]),
  } as any;

  const mockResultsInnovationsDevRepository = {
    findOne: jest.fn().mockResolvedValue({ id: 123 }),
  } as any;

  const mockAoWBilateralRepository = {
    getIndicatorContributions: jest.fn().mockResolvedValue(new Map()),
  } as any;

  const mockResultReviewHistoryRepository = {
    create: jest.fn(),
    save: jest.fn().mockResolvedValue({ id: 1 }),
    createReviewHistory: jest.fn().mockResolvedValue({ id: 1 }),
  } as any;

  const mockResultsByProjectsRepository = {
    findResultsByProjectsByResultId: jest.fn().mockResolvedValue([]),
  } as any;

  const mockGeographicLocationService = {
    getGeoScopeV2: jest.fn().mockResolvedValue({
      status: HttpStatus.OK,
      response: { geo_scope_id: 2 },
    }),
    saveGeoScopeV2: jest.fn().mockResolvedValue({
      status: HttpStatus.OK,
      response: { geo_scope_id: 2 },
    }),
  } as any;

  const mockResultsByInstitutionsService = {
    updatePartnersV2: jest.fn().mockResolvedValue({
      status: HttpStatus.OK,
      response: {},
    }),
    getInstitutionsPartnersByResultIdV2: jest.fn().mockResolvedValue({
      status: HttpStatus.OK,
      response: {
        institutions: [],
      },
    }),
  } as any;

  const mockContributorsPartnersService = {
    updatePartnersV2: jest.fn().mockResolvedValue({
      status: HttpStatus.OK,
      response: {},
    }),
    updateTocMappingV2: jest.fn().mockResolvedValue({
      status: HttpStatus.OK,
      response: {},
    }),
  } as any;

  const mockEvidencesService = {
    create: jest.fn().mockResolvedValue({
      status: HttpStatus.OK,
      response: {},
    }),
    updateEvidencesPartial: jest.fn().mockResolvedValue({
      status: HttpStatus.OK,
      response: {},
    }),
  } as any;

  const mockSummaryService = {
    saveCapacityDevelopents: jest.fn().mockResolvedValue({
      status: HttpStatus.OK,
      response: {},
    }),
    savePolicyChanges: jest.fn().mockResolvedValue({
      status: HttpStatus.OK,
      response: {},
    }),
  } as any;

  const mockInnovationDevService = {
    saveInnovationDev: jest.fn().mockResolvedValue({
      status: HttpStatus.OK,
      response: {},
    }),
  } as any;

  const mockInnovationUseService = {
    saveInnovationUse: jest.fn().mockResolvedValue({
      status: HttpStatus.OK,
      response: {},
    }),
  } as any;

  const mockResultsTocResultsService = {
    getTocByResultV2: jest.fn().mockResolvedValue({
      status: HttpStatus.OK,
      response: {
        result_toc_result: {
          planned_result: true,
          initiative_id: 1,
          result_toc_results: [],
        },
      },
    }),
    sendEmailNotification: jest.fn().mockResolvedValue(undefined),
    updateTocResultPartial: jest.fn().mockResolvedValue({
      status: HttpStatus.OK,
      response: {},
    }),
  } as any;

  // BIL-RTE-T-3 — the bilateral entry points call the access helper, mocked at this seam so
  // ResultsService's wiring (which decision, which endpoint label, which items, reaction to a
  // throw) is what these tests exercise — not BilateralAccessService's own logic (covered by its
  // own spec: T-1's matrix, and T-3 rework's DD-7 + DD-7 Amendment tests).
  const mockBilateralAccessService = {
    assertCenterWrite: jest.fn().mockResolvedValue(undefined),
    assertTocWrite: jest.fn().mockResolvedValue(undefined),
    assertDecision: jest.fn().mockResolvedValue(undefined),
  } as any;

  // BIL-RTE-T-2 — Reviewer FAIL (attempt 2): `updateBilateralGeneralInfo` called this (a write,
  // `ad_users.service.ts` `saveFromADUser`) while building `updates`, ahead of the Center-write
  // check. Mocked so the falsifier-(b) test below can prove it is never reached on a denial.
  const mockAdUserService = {
    resolveOrCreateContact: jest.fn().mockResolvedValue({ id: 777 }),
  } as any;

  const mockShareResultRequestService = {
    resultRequest: jest.fn().mockResolvedValue(undefined),
  } as any;

  // `PSR-T-6` issue 3 — `_updateTocMapping` releases contributor drafts through this at review
  // approval (ingest / legacy results that never went through accept).
  const mockPrimaryProgramRequestService = {
    releaseContributors: jest.fn().mockResolvedValue({ released: 0 }),
  } as any;

  const mockShareResultRequestRepository = {
    find: jest.fn().mockResolvedValue([]),
    update: jest.fn().mockResolvedValue({ affected: 1 }),
    findOne: jest.fn().mockResolvedValue(null),
    save: jest.fn().mockResolvedValue({}),
  } as any;

  const mockDataSource = {
    transaction: jest.fn().mockImplementation(async (callback) => {
      const manager = {
        findOne: jest.fn(),
        update: jest.fn().mockResolvedValue({ affected: 1 }),
        create: jest.fn(),
        save: jest.fn().mockResolvedValue({ id: 1 }),
      };
      return callback(manager);
    }),
  } as any;

  const mockResultDeletionAuditService = {
    recordDeletion: jest.fn().mockResolvedValue(undefined),
  };

  const mockResultImpactAreaScoresService = {
    validateImpactAreaScores: jest
      .fn()
      .mockImplementation(
        async (
          impactAreaIds: number | number[],
          impactAreaScoresToAdd: Array<{ impact_area_score_id: number }>,
        ) => {
          const ids = Array.isArray(impactAreaIds)
            ? impactAreaIds
            : [impactAreaIds];
          for (const id of ids) {
            if (id == null) continue;
            impactAreaScoresToAdd.push({ impact_area_score_id: Number(id) });
          }
        },
      ),
    create: jest.fn().mockResolvedValue([]),
    find: jest.fn().mockResolvedValue([]),
  } as any;

  beforeEach(async () => {
    jest.clearAllMocks();

    module = await Test.createTestingModule({
      providers: [
        ResultsService,
        HandlersError,
        ReturnResponse,
        { provide: ResultRepository, useValue: mockResultRepository },
        {
          provide: ClarisaInitiativesRepository,
          useValue: mockClarisaInitiativesRepository,
        },
        { provide: ResultTypesService, useValue: mockResultTypesService },
        { provide: YearRepository, useValue: mockYearRepository },
        {
          provide: ResultByEvidencesRepository,
          useValue: mockResultByEvidencesRepository,
        },
        {
          provide: ResultByIntitutionsRepository,
          useValue: mockResultByIntitutionsRepository,
        },
        {
          provide: ResultByInitiativesRepository,
          useValue: mockResultByInitiativesRepository,
        },
        {
          provide: ResultByIntitutionsTypeRepository,
          useValue: mockResultByIntitutionsTypeRepository,
        },
        { provide: ResultLevelRepository, useValue: mockResultLevelRepository },
        {
          provide: ResultByLevelRepository,
          useValue: mockResultByLevelRepository,
        },
        {
          provide: ResultLegacyRepository,
          useValue: mockResultLegacyRepository,
        },
        {
          provide: ClarisaInstitutionsRepository,
          useValue: mockClarisaInstitutionsRepository,
        },
        {
          provide: ClarisaInstitutionsTypeRepository,
          useValue: mockClarisaInstitutionsTypeRepository,
        },
        { provide: ResultRegionsService, useValue: mockResultRegionsService },
        {
          provide: ResultCountriesService,
          useValue: mockResultCountriesService,
        },
        { provide: GenderTagRepository, useValue: mockGenderTagRepository },
        {
          provide: ResultRegionRepository,
          useValue: mockResultRegionRepository,
        },
        {
          provide: ResultCountryRepository,
          useValue: mockResultCountryRepository,
        },
        {
          provide: ResultsKnowledgeProductsRepository,
          useValue: mockResultsKnowledgeProductRepository,
        },
        { provide: ElasticService, useValue: mockElasticService },
        {
          provide: resultValidationRepository,
          useValue: mockResultValidationRepository,
        },
        {
          provide: ResultsKnowledgeProductAltmetricRepository,
          useValue: mockAltmetricRepo,
        },
        {
          provide: ResultsKnowledgeProductAuthorRepository,
          useValue: mockAuthorRepo,
        },
        {
          provide: ResultsKnowledgeProductInstitutionRepository,
          useValue: mockInstitutionRepo,
        },
        {
          provide: ResultsKnowledgeProductKeywordRepository,
          useValue: mockKeywordRepo,
        },
        {
          provide: ResultsKnowledgeProductMetadataRepository,
          useValue: mockMetadataRepo,
        },
        {
          provide: ResultsKnowledgeProductFairScoreRepository,
          useValue: mockFairScoreRepo,
        },
        { provide: LogRepository, useValue: mockLogRepository },
        { provide: VersioningService, useValue: mockVersioningService },
        { provide: ReturnResponse, useValue: mockReturnResponse },
        {
          provide: ResultsInvestmentDiscontinuedOptionRepository,
          useValue: mockInvestmentDiscontinuedRepo,
        },
        {
          provide: ResultInnovationMergeSplitRepository,
          useValue: mockInnovationMergeSplitRepo,
        },
        {
          provide: ResultInitiativeBudgetRepository,
          useValue: mockResultInitiativeBudgetRepository,
        },
        {
          provide: ResultsCenterRepository,
          useValue: mockResultsCenterRepository,
        },
        {
          provide: InitiativeEntityMapRepository,
          useValue: mockInitiativeEntityMapRepository,
        },
        { provide: RoleByUserRepository, useValue: mockRoleByUserRepository },
        {
          provide: ImpactAreasScoresComponentRepository,
          useValue: mockImpactAreasScoresComponentRepository,
        },
        {
          provide: ResultsTocResultRepository,
          useValue: mockResultsTocResultRepository,
        },
        {
          provide: ResultsInnovationsDevRepository,
          useValue: mockResultsInnovationsDevRepository,
        },
        {
          provide: AoWBilateralRepository,
          useValue: mockAoWBilateralRepository,
        },
        {
          provide: ResultDeletionAuditService,
          useValue: mockResultDeletionAuditService,
        },
        {
          provide: ResultReviewHistoryRepository,
          useValue: mockResultReviewHistoryRepository,
        },
        {
          provide: ResultsByProjectsRepository,
          useValue: mockResultsByProjectsRepository,
        },
        {
          provide: GeographicLocationService,
          useValue: mockGeographicLocationService,
        },
        {
          provide: ResultsByInstitutionsService,
          useValue: mockResultsByInstitutionsService,
        },
        {
          provide: ContributorsPartnersService,
          useValue: mockContributorsPartnersService,
        },
        {
          provide: EvidencesService,
          useValue: mockEvidencesService,
        },
        {
          provide: SummaryService,
          useValue: mockSummaryService,
        },
        {
          provide: InnovationDevService,
          useValue: mockInnovationDevService,
        },
        {
          provide: InnovationUseService,
          useValue: mockInnovationUseService,
        },
        {
          provide: ResultsTocResultsService,
          useValue: mockResultsTocResultsService,
        },
        {
          provide: DataSource,
          useValue: mockDataSource,
        },
        {
          provide: ResultImpactAreaScoresService,
          useValue: mockResultImpactAreaScoresService,
        },
        {
          provide: ShareResultRequestService,
          useValue: mockShareResultRequestService,
        },
        {
          provide: PrimaryProgramRequestService,
          useValue: mockPrimaryProgramRequestService,
        },
        {
          provide: ShareResultRequestRepository,
          useValue: mockShareResultRequestRepository,
        },
        // Also provide ShareResultRequestRepository with the token name for optional injection
        {
          provide: 'ShareResultRequestRepository',
          useValue: mockShareResultRequestRepository,
        },
        {
          provide: BilateralAccessService,
          useValue: mockBilateralAccessService,
        },
        {
          provide: AdUserService,
          useValue: mockAdUserService,
        },
      ],
    }).compile();

    resultService = module.get(ResultsService);
    mockResultRepository.AllResultsByRoleUserAndInitiativeFiltered.mockResolvedValue(
      { results: [], total: 0 },
    );
    mockClarisaInitiativesRepository.find.mockResolvedValue([]);
    mockRoleByUserRepository.find.mockResolvedValue([]);
  });

  it('should be defined', () => {
    expect(resultService).toBeDefined();
  });

  it('should return all results', async () => {
    const results = await resultService.findAll();
    expect(results.response).toBeDefined();
    if (results.response.length > 0) {
      expect(results.response[0].id).toBeDefined();
    }
  });

  it('should create a new result', async () => {
    const newResult: CreateResultDto = {
      initiative_id: 1,
      result_type_id: ResultTypeEnum.POLICY_CHANGE,
      result_level_id: ResultLevelEnum.INITIATIVE_OUTCOME,
      result_name: `Result test:${v4()}`,
      handler: null,
    };
    const results: returnFormatService = await resultService.createOwnerResult(
      newResult,
      userTest,
    );
    expect(results.response).toBeDefined();
    const data: Result = results.response;
    currentResultId = data.id;
    expect(data.id).toBeDefined();
    expect(data.title).toBeDefined();
    expect(typeof data.title).toBe('string');
    expect(data.result_level_id).toBeDefined();
    expect(data.result_type_id).toBeDefined();
  }, 10000);

  it('should error when creating a new result with invalid title', async () => {
    const newResult: CreateResultDto = {
      initiative_id: 1,
      result_type_id: ResultTypeEnum.POLICY_CHANGE,
      result_level_id: ResultLevelEnum.INITIATIVE_OUTCOME,
      result_name: null,
      handler: null,
    };
    const response: returnFormatService = await resultService.createOwnerResult(
      newResult,
      userTest,
    );
    // returnErrorRes uses 500 when the thrown Error has no status (see HandlersError)
    expect(response.status).toBe(HttpStatus.INTERNAL_SERVER_ERROR);
    expect(response.message).toBe(
      'Missing data: Result name, Initiative or Result type',
    );
  });

  it('should error when creating a new result with result type not allowed', async () => {
    const newResult: CreateResultDto = {
      initiative_id: 1,
      result_type_id: ResultTypeEnum.CAPACITY_CHANGE,
      result_level_id: ResultLevelEnum.INITIATIVE_OUTCOME,
      result_name: `Result test: fail type`,
      handler: null,
    };
    const response: returnFormatService = await resultService.createOwnerResult(
      newResult,
      userTest,
    );
    expect(response.status).toBe(HttpStatus.BAD_REQUEST);
    expect(response.message).toBe('Result type not allowed');
  });

  it('should error when creating a new result with invalid initiative', async () => {
    const newResult: CreateResultDto = {
      initiative_id: -1,
      result_type_id: ResultTypeEnum.POLICY_CHANGE,
      result_level_id: ResultLevelEnum.INITIATIVE_OUTCOME,
      result_name: `Result test: fail initiative`,
      handler: null,
    };
    const response: returnFormatService = await resultService.createOwnerResult(
      newResult,
      userTest,
    );
    expect(response.status).toBe(HttpStatus.NOT_FOUND);
    expect(response.message).toBe('Initiative Not Found');
  });

  it('should error when creating a new result with invalid result level', async () => {
    const newResult: CreateResultDto = {
      initiative_id: 1,
      result_type_id: ResultTypeEnum.POLICY_CHANGE,
      result_level_id: -1,
      result_name: `Result test: fail result level`,
      handler: null,
    };

    mockResultLevelRepository.findOne.mockResolvedValueOnce(null);
    const response: returnFormatService = await resultService.createOwnerResult(
      newResult,
      userTest,
    );
    expect(response.status).toBe(HttpStatus.NOT_FOUND);
    expect(response.message).toBe('Result Level not found');
  });

  it('getScienceProgramProgress includes initiatives without results', async () => {
    const initiativesSeed = [
      {
        id: 50,
        official_code: 'SP01',
        name: 'Breeding for Tomorrow',
        short_name: 'Breeding',
        portfolio_id: 3,
        obj_portfolio: { name: 'Portfolio', acronym: 'P25' },
        obj_cgiar_entity_type: { code: 101, name: 'Science Program' },
      },
      {
        id: 51,
        official_code: 'SP02',
        name: 'Sustainable Farming',
        short_name: 'Sustainable',
        portfolio_id: 3,
        obj_portfolio: { name: 'Portfolio', acronym: 'P25' },
        obj_cgiar_entity_type: { code: 102, name: 'Accelerator' },
      },
    ];
    mockClarisaInitiativesRepository.find.mockResolvedValueOnce(
      initiativesSeed,
    );
    mockRoleByUserRepository.find.mockResolvedValueOnce([
      { initiative_id: 50, role: 5 },
    ]);
    mockResultRepository.AllResultsByRoleUserAndInitiativeFiltered.mockResolvedValueOnce(
      {
        results: [
          {
            submitter_id: 50,
            submitter: 'SP01',
            submitter_name: 'Breeding for Tomorrow',
            submitter_short_name: 'Breeding',
            portfolio_id: 3,
            portfolio_name: 'Portfolio',
            acronym: 'P25',
            role_id: 5,
            version_id: 34,
            phase_name: 'Reporting 2025 - P25',
            phase_year: 2025,
            status_id: 1,
            status_name: 'Editing',
          },
        ],
        total: 1,
      },
    );

    const result = await resultService.getScienceProgramProgress(userTest);

    // W12-R-1: the meter MUST scope to W1/W2 origin (source = 'Result') while
    // keeping the existing phase scoping (versionId) — regression for the
    // bilateral-leak bug (Overview meter counted W3/bilateral results too).
    expect(
      mockResultRepository.AllResultsByRoleUserAndInitiativeFiltered,
    ).toHaveBeenCalledWith(userTest.id, {
      portfolioId: 3,
      versionId: 1,
      fundingSource: ['Result'],
    });

    const payload = result.response as ScienceProgramProgressResponseDto;

    expect(payload.mySciencePrograms).toHaveLength(1);
    expect(payload.otherSciencePrograms).toHaveLength(1);

    const mySp = payload.mySciencePrograms[0];
    expect(mySp.initiativeCode).toBe('SP01');
    expect(mySp.totalResults).toBe(1);
    expect(mySp.progress).toBe(0);
    expect(mySp.entityTypeCode).toBe(101);
    expect(mySp.entityTypeName).toBe('Science Program');
    expect(mySp.versions[0].totalResults).toBe(1);
    expect(mySp.versions[0].statuses[0]).toEqual(
      expect.objectContaining({ statusId: 1, count: 1 }),
    );

    const otherSp = payload.otherSciencePrograms[0];
    expect(otherSp.initiativeCode).toBe('SP02');
    expect(otherSp.totalResults).toBeNull();
    expect(otherSp.progress).toBe(0);
    expect(otherSp.entityTypeCode).toBe(102);
    expect(otherSp.entityTypeName).toBe('Accelerator');
    expect(otherSp.versions).toHaveLength(0);
  });

  // OSF-T-3 (FIND-01 single-homing): `getScienceProgramProgress`'s
  // `r.source` predicate MUST be the exact same exported constant the
  // Overview's scope-bucket query filters on
  // (`W1_W2_RESULT_SOURCE_FILTER`), not a value that merely happens to
  // equal it. A test asserting only `fundingSource: ['Result']` would still
  // pass the day someone re-inlines a literal here and the two W1/W2
  // populations silently diverge again — so this asserts reference
  // identity, not value equality.
  it('single-homes the r.source population predicate with OSF-T-3 (identity, not just value)', async () => {
    mockClarisaInitiativesRepository.find.mockResolvedValueOnce([]);
    mockRoleByUserRepository.find.mockResolvedValueOnce([]);
    mockResultRepository.AllResultsByRoleUserAndInitiativeFiltered.mockResolvedValueOnce(
      { results: [], total: 0 },
    );

    await resultService.getScienceProgramProgress(userTest);

    const [, filtersArg] =
      mockResultRepository.AllResultsByRoleUserAndInitiativeFiltered.mock
        .calls[0];

    expect(filtersArg.fundingSource).toBe(W1_W2_RESULT_SOURCE_FILTER);
    expect(
      Object.is(filtersArg.fundingSource, W1_W2_RESULT_SOURCE_FILTER),
    ).toBe(true);
  });

  it('should error when creating a new result with invalid result type', async () => {
    const newResult: CreateResultDto = {
      initiative_id: 1,
      result_type_id: -1,
      result_level_id: ResultLevelEnum.INITIATIVE_OUTCOME,
      result_name: `Result test: fail result type`,
      handler: null,
    };
    mockResultTypesService.findOneResultType.mockResolvedValueOnce({
      status: 404,
      message: 'Result Type not found',
    });
    const response: returnFormatService = await resultService.createOwnerResult(
      newResult,
      userTest,
    );
    expect(response.status).toBe(HttpStatus.NOT_FOUND);
    expect(response.message).toBe('Result Type not found');
  });

  it('should return all institutions', async () => {
    const results = await resultService.getAllInstitutions();
    expect(results.response).toBeDefined();
    if (results.response.length > 0) {
      expect(results.response[0].institutions_id).toBeDefined();
    }
  });

  it('should return all institutions type without children', async () => {
    const results = await resultService.getChildlessInstitutionTypes();
    expect(results.response).toBeDefined();
    if (results.response.length > 0) {
      expect(results.response[0].institutions_type_id).toBeDefined();
    }
  });

  it('should create a new result general information', async () => {
    const resultId = 2;
    const resultDescription: string = `Change description test 01: ${v4()}`;
    const resultTitle: string = `Policy Change Test: ${v4()}`;
    const newResult: CreateGeneralInformationResultDto = {
      result_id: resultId,
      initiative_id: 1,
      result_type_id: ResultTypeEnum.POLICY_CHANGE,
      result_level_id: ResultLevelEnum.INITIATIVE_OUTCOME,
      result_name: resultTitle,
      result_description: resultDescription,
      gender_tag_id: 3,
      gender_impact_area_id: 201,
      climate_change_tag_id: 3,
      climate_impact_area_id: 202,
      nutrition_tag_level_id: 3,
      nutrition_impact_area_id: 203,
      environmental_biodiversity_tag_level_id: 3,
      environmental_biodiversity_impact_area_id: 204,
      poverty_tag_level_id: 3,
      poverty_impact_area_id: 205,
      institutions: [],
      institutions_type: [],
      krs_url: `https://ciat.org/${v4()}`,
      is_krs: true,
      lead_contact_person: 'John Doe',
      is_discontinued: false,
      discontinued_options: [],
    };
    const results: returnFormatService =
      await resultService.createResultGeneralInformation(newResult, userTest);
    expect(results.response).toBeDefined();
    const updated = results.response.updateResult || results.response;
    expect(updated.id).toBeDefined();
    expect(updated.title).toBe(resultTitle);
    expect(updated.description).toBe(resultDescription);
  }, 20000);

  /**
   * P2-3597. The duplicate-title check has to reject BEFORE the discontinuation block writes.
   * This is a lock on the ORDERING, not on the check, so the repository expectations come first:
   * what must never happen is a write reaching the database on a save that reports an error.
   *
   * Mutation measured on 10 Sep 2026: moving the check back below the discontinuation block turns
   * this test red on the very first expectation (`inactiveData` gets called). The status stops
   * being 409 too — it comes back 500, because the block then runs against repository methods this
   * spec does not mock. That is why the order of the expectations matters: asserting the status
   * first would report a 500 and hide which line actually broke.
   */
  it('P2-3597: a duplicate title rejects the save without writing any part of the discontinuation answer', async () => {
    const duplicatedTitle = 'Innovation use result that already exists';
    const editedResultId = 11496;

    (mockResultRepository.getResultById as jest.Mock).mockResolvedValueOnce({
      id: editedResultId,
      version_id: 1,
      result_type_id: ResultTypeEnum.INNOVATION_USE,
      result_level_id: ResultLevelEnum.INITIATIVE_OUTCOME,
      status_id: 1,
    });

    const findOneImplementation = (
      mockResultRepository.findOne as jest.Mock
    ).getMockImplementation();
    (mockResultRepository.findOne as jest.Mock).mockImplementation(
      async (opts: any) =>
        opts?.where?.title === duplicatedTitle
          ? {
              id: 987654,
              result_code: 9999,
              title: duplicatedTitle,
              version_id: 1,
            }
          : null,
    );

    (mockInvestmentDiscontinuedRepo.inactiveData as jest.Mock).mockClear();
    (mockInnovationMergeSplitRepo.replaceForResult as jest.Mock).mockClear();
    (mockResultRepository.save as jest.Mock).mockClear();

    const newResult: CreateGeneralInformationResultDto = {
      result_id: editedResultId,
      initiative_id: 1,
      result_type_id: ResultTypeEnum.INNOVATION_USE,
      result_level_id: ResultLevelEnum.INITIATIVE_OUTCOME,
      result_name: duplicatedTitle,
      result_description: 'Description that must not be saved either',
      gender_tag_id: 3,
      gender_impact_area_id: 201,
      climate_change_tag_id: 3,
      climate_impact_area_id: 202,
      nutrition_tag_level_id: 3,
      nutrition_impact_area_id: 203,
      environmental_biodiversity_tag_level_id: 3,
      environmental_biodiversity_impact_area_id: 204,
      poverty_tag_level_id: 3,
      poverty_impact_area_id: 205,
      institutions: [],
      institutions_type: [],
      krs_url: null,
      is_krs: false,
      lead_contact_person: 'John Doe',
      is_discontinued: true,
      discontinued_options: [
        { investment_discontinued_option_id: 19, is_active: true } as any,
      ],
    } as CreateGeneralInformationResultDto;

    const results: returnFormatService =
      await resultService.createResultGeneralInformation(newResult, userTest);

    // The lock, asserted first: nothing of the discontinuation answer may reach the database.
    expect(mockInvestmentDiscontinuedRepo.inactiveData).not.toHaveBeenCalled();
    expect(
      mockInnovationMergeSplitRepo.replaceForResult,
    ).not.toHaveBeenCalled();
    expect(mockResultRepository.save).not.toHaveBeenCalled();

    expect(results.status).toBe(HttpStatus.CONFLICT);
    expect(results.message).toBe('A result with this title already exists.');

    (mockResultRepository.findOne as jest.Mock).mockImplementation(
      findOneImplementation,
    );
  });

  /**
   * BIL-RAU-T-2 — first positive tests of the discontinuation branch (P-14: previously only the
   * P2-3597 negative/ordering test existed). These exercise `applyInnovationDiscontinuation`
   * through `createResultGeneralInformation`, asserting the exact repository calls the design's
   * falsifier names: the discontinued branch calls `inactiveData` with the ticked ids and
   * `replaceForResult` with the targets; the active branch calls both with an empty array.
   */
  describe('BIL-RAU-T-2: applyInnovationDiscontinuation / resolveDiscontinuationStatus', () => {
    const buildGeneralInfoDto = (
      overrides: Partial<CreateGeneralInformationResultDto>,
    ): CreateGeneralInformationResultDto =>
      ({
        result_id: overrides.result_id,
        initiative_id: 1,
        result_type_id: overrides.result_type_id,
        result_level_id: ResultLevelEnum.INITIATIVE_OUTCOME,
        result_name: `Annual updating test: ${v4()}`,
        result_description: 'Description',
        gender_tag_id: 3,
        gender_impact_area_id: 201,
        climate_change_tag_id: 3,
        climate_impact_area_id: 202,
        nutrition_tag_level_id: 3,
        nutrition_impact_area_id: 203,
        environmental_biodiversity_tag_level_id: 3,
        environmental_biodiversity_impact_area_id: 204,
        poverty_tag_level_id: 3,
        poverty_impact_area_id: 205,
        institutions: [],
        institutions_type: [],
        krs_url: null,
        is_krs: false,
        lead_contact_person: 'John Doe',
        is_discontinued: overrides.is_discontinued,
        discontinued_options: overrides.discontinued_options ?? [],
        merge_split_targets: overrides.merge_split_targets,
      }) as CreateGeneralInformationResultDto;

    beforeEach(() => {
      (mockInvestmentDiscontinuedRepo.inactiveData as jest.Mock).mockClear();
      (
        mockInvestmentDiscontinuedRepo.findOneDiscontinuedOption as jest.Mock
      ).mockClear();
      (
        mockInvestmentDiscontinuedRepo.updateDiscontinuedOption as jest.Mock
      ).mockClear();
      (
        mockInvestmentDiscontinuedRepo.saveDiscontinuedOption as jest.Mock
      ).mockClear();
      (mockInnovationMergeSplitRepo.replaceForResult as jest.Mock).mockClear();
    });

    it('discontinued branch (No): inactiveData is called with the ticked ids, replaceForResult with the targets, status -> 4', async () => {
      const resultId = 5001;
      (mockResultRepository.getResultById as jest.Mock).mockResolvedValueOnce({
        id: resultId,
        result_type_id: ResultTypeEnum.INNOVATION_DEVELOPMENT, // 7
        status_id: 1,
        version_id: 1,
      });
      // One option already stored (update arm), one new (save/insert arm).
      (
        mockInvestmentDiscontinuedRepo.findOneDiscontinuedOption as jest.Mock
      ).mockImplementationOnce(async (where: any) =>
        where.investment_discontinued_option_id === 21
          ? { results_investment_discontinued_option_id: 777 }
          : null,
      );

      const targets = [{ target_result_id: 999, transition_type: 'merge' }];
      const dto = buildGeneralInfoDto({
        result_id: resultId,
        result_type_id: ResultTypeEnum.INNOVATION_DEVELOPMENT,
        is_discontinued: true,
        discontinued_options: [
          { investment_discontinued_option_id: 21, is_active: true } as any,
          {
            investment_discontinued_option_id: 22,
            is_active: true,
            description: 'Other',
          } as any,
        ],
        merge_split_targets: targets as any,
      });

      const results: returnFormatService =
        await resultService.createResultGeneralInformation(dto, userTest);

      expect(mockInvestmentDiscontinuedRepo.inactiveData).toHaveBeenCalledWith(
        [21, 22],
        resultId,
        userTest.id,
        undefined,
      );
      expect(
        mockInvestmentDiscontinuedRepo.updateDiscontinuedOption,
      ).toHaveBeenCalledWith(
        777,
        expect.objectContaining({ is_active: true }),
        undefined,
      );
      expect(
        mockInvestmentDiscontinuedRepo.saveDiscontinuedOption,
      ).toHaveBeenCalledWith(
        expect.objectContaining({
          result_id: resultId,
          investment_discontinued_option_id: 22,
          description: 'Other',
        }),
        undefined,
      );
      expect(
        mockInnovationMergeSplitRepo.replaceForResult,
      ).toHaveBeenCalledWith(resultId, targets, userTest.id, undefined);

      const updated = results.response.updateResult || results.response;
      expect(updated.status_id).toBe(4);
      expect(
        resolveDiscontinuationStatus(
          ResultTypeEnum.INNOVATION_DEVELOPMENT,
          true,
          1,
        ),
      ).toBe(4);
    });

    it('active branch (Yes): inactiveData([]) and replaceForResult([]), status on a stored-4 result -> 1', async () => {
      const resultId = 5002;
      (mockResultRepository.getResultById as jest.Mock).mockResolvedValueOnce({
        id: resultId,
        result_type_id: ResultTypeEnum.INNOVATION_USE, // 2
        status_id: 4,
        version_id: 1,
      });

      const dto = buildGeneralInfoDto({
        result_id: resultId,
        result_type_id: ResultTypeEnum.INNOVATION_USE,
        is_discontinued: false,
        discontinued_options: [],
      });

      const results: returnFormatService =
        await resultService.createResultGeneralInformation(dto, userTest);

      expect(mockInvestmentDiscontinuedRepo.inactiveData).toHaveBeenCalledWith(
        [],
        resultId,
        userTest.id,
        undefined,
      );
      expect(
        mockInvestmentDiscontinuedRepo.findOneDiscontinuedOption,
      ).not.toHaveBeenCalled();
      expect(
        mockInnovationMergeSplitRepo.replaceForResult,
      ).toHaveBeenCalledWith(resultId, [], userTest.id, undefined);

      const updated = results.response.updateResult || results.response;
      expect(updated.status_id).toBe(1);
      expect(
        resolveDiscontinuationStatus(ResultTypeEnum.INNOVATION_USE, false, 4),
      ).toBe(1);
    });

    // Falsifier table (design.md §5, requirements R-4): notation is (answer, currentStatus) ->
    // expected status, for types 7/2. Type 5 (not an innovation type) never changes.
    it.each([
      [true, 1, 4], // No, Editing -> Discontinued
      [false, 4, 1], // Yes, Discontinued -> Editing
      [false, 6, 6], // Yes, Approved -> unchanged
      [false, 5, 5], // Yes, Pending Review -> unchanged
      [false, 7, 7], // Yes, Rejected -> unchanged
    ])(
      'resolveDiscontinuationStatus(7|2, isDiscontinued=%s, current=%s) -> %s',
      (isDiscontinued, current, expected) => {
        expect(resolveDiscontinuationStatus(7, isDiscontinued, current)).toBe(
          expected,
        );
        expect(resolveDiscontinuationStatus(2, isDiscontinued, current)).toBe(
          expected,
        );
      },
    );

    it('type 5 (not an innovation type): any input leaves the status unchanged', () => {
      expect(resolveDiscontinuationStatus(5, true, 1)).toBe(1);
      expect(resolveDiscontinuationStatus(5, false, 4)).toBe(4);
      expect(resolveDiscontinuationStatus(5, true, 6)).toBe(6);
    });

    // Reviewer advisory (attempt 2): type 5 covered end-to-end through
    // `createResultGeneralInformation`, not only through the pure function — T-6 (d) relies on
    // the same "not an innovation type" guard inside `applyInnovationDiscontinuation`.
    it('type 5 through createResultGeneralInformation: never touches the discontinuation repos, status unchanged', async () => {
      const resultId = 5003;
      (mockResultRepository.getResultById as jest.Mock).mockResolvedValueOnce({
        id: resultId,
        result_type_id: ResultTypeEnum.CAPACITY_SHARING_FOR_DEVELOPMENT, // 5
        status_id: 1,
        version_id: 1,
      });

      const dto = buildGeneralInfoDto({
        result_id: resultId,
        result_type_id: ResultTypeEnum.CAPACITY_SHARING_FOR_DEVELOPMENT,
        is_discontinued: true,
        discontinued_options: [
          { investment_discontinued_option_id: 21, is_active: true } as any,
        ],
      });

      const results: returnFormatService =
        await resultService.createResultGeneralInformation(dto, userTest);

      expect(
        mockInvestmentDiscontinuedRepo.inactiveData,
      ).not.toHaveBeenCalled();
      expect(
        mockInvestmentDiscontinuedRepo.findOneDiscontinuedOption,
      ).not.toHaveBeenCalled();
      expect(
        mockInnovationMergeSplitRepo.replaceForResult,
      ).not.toHaveBeenCalled();

      const updated = results.response.updateResult || results.response;
      expect(updated.status_id).toBe(1);
    });
  });

  it('should delete a result', async () => {
    mockRoleByUserRepository.validationRolePermissions.mockResolvedValueOnce(1);
    const results: returnFormatService = await resultService.deleteResult(
      currentResultId,
      userTest,
    );
    expect(results.response).toBeDefined();
    expect(results.response.id).toBe(currentResultId);
    expect(results.message).toBe('The result has been successfully deleted');
    expect(results.status).toBe(HttpStatus.OK);
  }, 20000);

  it('should error when deleting a result with invalid id', async () => {
    const results: returnFormatService = await resultService.deleteResult(
      -1,
      userTest,
    );
    expect(results.response).toBeDefined();
    expect(results.response.id).toBeUndefined();
    expect(results.message).toBe('The result does not exist');
    expect(results.status).toBe(HttpStatus.NOT_FOUND);
  });

  it('should error when deleting a result with quality assessment', async () => {
    const resultQA: number = 3;
    mockRoleByUserRepository.validationRolePermissions.mockResolvedValueOnce(1);
    const results: returnFormatService = await resultService.deleteResult(
      resultQA,
      userTest,
    );
    expect(results.response).toBeDefined();
    expect(results.response.id).toBe(resultQA.toString());
    expect(results.message).toBe('Is already Quality Assessed');
    expect(results.status).toBe(HttpStatus.INTERNAL_SERVER_ERROR);
  });

  it('should delete a legacy result', async () => {
    const tempCurrentId: number = 4;
    mockRoleByUserRepository.validationRolePermissions.mockResolvedValueOnce(1);
    const results: returnFormatService = await resultService.deleteResult(
      tempCurrentId,
      userTest,
    );
    expect(results.response).toBeDefined();
    expect(results.response.id).toBe(tempCurrentId.toString());
    expect(results.message).toBe('The result has been successfully deleted');
    expect(results.status).toBe(HttpStatus.OK);
  });

  describe('deleteResult permission (P2-3946)', () => {
    const run = async (
      program: number,
      centers: any[] = [],
      centerUser = 0,
    ) => {
      mockRoleByUserRepository.validationRolePermissions.mockResolvedValueOnce(
        program,
      );
      mockResultsCenterRepository.getAllResultsCenterByResultId.mockResolvedValueOnce(
        centers,
      );
      mockRoleByUserRepository.validationCenterPermissions.mockResolvedValueOnce(
        centerUser,
      );
      return resultService.deleteResult(currentResultId, userTest);
    };

    beforeEach(() => {
      mockRoleByUserRepository.validationCenterPermissions = jest.fn();
    });

    // Once-queued values the early-return (allowed by program role) never consumes must not leak.
    afterEach(() => {
      mockResultsCenterRepository.getAllResultsCenterByResultId
        .mockReset()
        .mockResolvedValue([]);
      mockRoleByUserRepository.validationRolePermissions
        .mockReset()
        .mockResolvedValue(0);
    });

    // Admin, Lead, Co-Lead and Coordinator all resolve through the same program-role check.
    it.each(['admin', 'lead', 'co-lead', 'coordinator'])(
      '%s is allowed',
      async () => {
        const r = await run(1);
        expect(r.status).toBe(HttpStatus.OK);
        expect(
          mockRoleByUserRepository.validationRolePermissions,
        ).toHaveBeenLastCalledWith(
          userTest.id,
          currentResultId,
          expect.arrayContaining([1, 3, 4, 5]),
        );
      },
    );

    it('member (no program role, no center role) gets 403', async () => {
      const r = await run(0, [{ code: 'C1', is_leading_result: 1 }], 0);
      expect(r.status).toBe(HttpStatus.FORBIDDEN);
    });

    it('center user of the lead center is allowed', async () => {
      const r = await run(0, [{ code: 'C1', is_leading_result: 1 }], 1);
      expect(r.status).toBe(HttpStatus.OK);
      expect(
        mockRoleByUserRepository.validationCenterPermissions,
      ).toHaveBeenLastCalledWith(userTest.id, 'C1');
    });

    it('center user of another (non-lead) center gets 403', async () => {
      const r = await run(
        0,
        [
          { code: 'C2', is_leading_result: 0 },
          { code: 'C1', is_leading_result: 1 },
        ],
        0,
      );
      expect(r.status).toBe(HttpStatus.FORBIDDEN);
      expect(
        mockRoleByUserRepository.validationCenterPermissions,
      ).toHaveBeenCalledTimes(1);
      expect(
        mockRoleByUserRepository.validationCenterPermissions,
      ).toHaveBeenCalledWith(userTest.id, 'C1');
    });

    it('user with no roles and a result without lead center gets 403', async () => {
      const r = await run(0, [], 0);
      expect(r.status).toBe(HttpStatus.FORBIDDEN);
      expect(
        mockRoleByUserRepository.validationCenterPermissions,
      ).not.toHaveBeenCalled();
    });
  });

  it('should return all results again', async () => {
    const results = await resultService.findAll();
    expect(results.response).toBeDefined();
    expect(results.response[0].id).toBeDefined();
  });

  it('should return a result by id', async () => {
    const resultId = 2;
    const results = await resultService.findResultById(resultId);
    expect(results.response).toBeDefined();
    const resData = <Result>results.response;
    expect(resData.id).toBe(resultId);
  });

  it('should error when send an invalid id', async () => {
    const resultId = -1;
    const results = await resultService.findResultById(resultId);
    expect(results.message).toBe('Results Not Found');
    expect(results.status).toBe(HttpStatus.NOT_FOUND);
  });

  it('should return all results legacy new', async () => {
    const title = 'Assessment of the pote';
    mockResultRepository.AllResultsLegacyNewByTitle = jest
      .fn()
      .mockResolvedValue([{ id: '10' }]);
    const results = await resultService.findAllResultsLegacyNew(title);
    expect(results.response).toBeDefined();
    expect(results.response[0].id).toBeDefined();
    expect(results.message).toBe('Successful response');
    expect(results.status).toBe(HttpStatus.OK);
  });

  it('should error when not found legacy result', async () => {
    const title = 'Error title Test: -1';
    mockResultRepository.AllResultsLegacyNewByTitle = jest
      .fn()
      .mockResolvedValue([]);
    const results = await resultService.findAllResultsLegacyNew(title);
    expect(results.message).toBe('Results Not Found');
    expect(results.status).toBe(HttpStatus.NOT_FOUND);
  });

  it('should return general information', async () => {
    const resultId = 2;
    const results = <ReturnResponseDto<GeneralInformationDto>>(
      await resultService.getGeneralInformation(resultId)
    );
    expect(results.response).toBeDefined();
    expect(results.response.result_id).toBe(resultId);
    expect(results.response.climate_change_tag_id).toBeDefined();
    expect(results.response.is_krs).toBeDefined();
    expect(typeof results.response.krs_url).toBe('string');
    expect(typeof results.response.result_name).toBe('string');
    expect(typeof results.response.result_description).toBe('string');
    expect(results.message).toBe('Successful response');
    expect((results as returnFormatService).status).toBe(HttpStatus.OK);
  });

  it('should error when not found general information', async () => {
    const resultId = -1;
    const results = await resultService.getGeneralInformation(resultId);
    expect(results.message).toBe('Results Not Found');
    expect((results as returnFormatService).status).toBe(HttpStatus.NOT_FOUND);
  });

  it('should save a new geo scope', async () => {
    const saveGeoScope: CreateResultGeoDto = {
      countries: [{ id: 4 }, { id: 8 }],
      has_countries: true,
      regions: [{ id: 5 }, { id: 2 }],
      has_regions: true,
      result_id: 2,
      geo_scope_id: 2,
    };
    const results: returnFormatService = await resultService.saveGeoScope(
      saveGeoScope,
      userTest,
    );
    expect(results.response).toBeDefined();
    expect(results.response.result_id).toBe(saveGeoScope.result_id);
    expect(results.response.geo_scope_id).toBe(saveGeoScope.geo_scope_id);
    expect(results.message).toBe('Successful response');
    expect(results.status).toBe(HttpStatus.OK);
  });

  it('should get a geo scope', async () => {
    const resultId = 2;
    const results: returnFormatService =
      await resultService.getGeoScope(resultId);
    expect(results.response).toBeDefined();
    expect(results.response.regions).toBeDefined();
    if (results.response.regions.length > 0) {
      expect(results.response.regions[0].result_region_id).toBeDefined();
    }
    expect(results.message).toBe('Successful response');
    expect(results.status).toBe(HttpStatus.OK);
  });

  it('should map geo_scope_id to 3 when result.geographic_scope_id is 3 or 4', async () => {
    (mockResultRepository.getResultById as jest.Mock).mockResolvedValueOnce({
      id: 222,
      result_type_id: 1,
      status_id: 1,
      geographic_scope_id: 3,
      has_countries: false,
      has_regions: true,
    });
    let res = (await resultService.getGeoScope(222)) as returnFormatService;
    expect(res.status).toBe(HttpStatus.OK);
    expect(res.response.geo_scope_id).toBe(3);

    (mockResultRepository.getResultById as jest.Mock).mockResolvedValueOnce({
      id: 223,
      result_type_id: 1,
      status_id: 1,
      geographic_scope_id: 4,
      has_countries: true,
      has_regions: true,
    });
    res = (await resultService.getGeoScope(223)) as returnFormatService;
    expect(res.status).toBe(HttpStatus.OK);
    expect(res.response.geo_scope_id).toBe(3);
  });

  it('should map geo_scope_id to 50 when result.geographic_scope_id is 50', async () => {
    (mockResultRepository.getResultById as jest.Mock).mockResolvedValueOnce({
      id: 224,
      result_type_id: 1,
      status_id: 1,
      geographic_scope_id: 50,
      has_countries: true,
      has_regions: false,
    });
    const res = (await resultService.getGeoScope(224)) as returnFormatService;
    expect(res.status).toBe(HttpStatus.OK);
    expect(res.response.geo_scope_id).toBe(50);
  });

  it('should return 404 when geoscope result not found', async () => {
    (mockResultRepository.getResultById as jest.Mock).mockResolvedValueOnce(
      null,
    );
    const res = await resultService.getGeoScope(-99);
    expect(res.status).toBe(HttpStatus.NOT_FOUND);
    expect(res.message).toBe('Results Not Found');
  });

  it('should get basic report data', async () => {
    mockResultRepository.getResultDataForBasicReport = jest
      .fn()
      .mockResolvedValue([{ id: 1 }]);
    const res = await resultService.getResultDataForBasicReport(
      {
        initDate: '2023-01-01',
        endDate: '2023-12-31',
      },
      userTest,
    );
    expect(res.status).toBe(HttpStatus.OK);
    expect(Array.isArray(res.response)).toBe(true);
  });

  it('should transform result code (success)', async () => {
    (
      mockResultRepository.transformResultCode as jest.Mock
    ).mockResolvedValueOnce({
      id: 10,
      code: 1001,
    });
    const res = await resultService.transformResultCode(1001, 1);
    expect(res.statusCode).toBe(HttpStatus.OK);
    expect(res.response).toBeDefined();
  });

  it('should return not found when transforming unknown result code', async () => {
    (
      mockResultRepository.transformResultCode as jest.Mock
    ).mockResolvedValueOnce(null);
    const res = await resultService.transformResultCode(9999, 1);
    expect(res.statusCode).toBe(HttpStatus.NOT_FOUND);
  });

  it('should run versioningResultsById and log', async () => {
    (mockResultRepository.findOne as jest.Mock).mockResolvedValueOnce({
      id: 7,
      result_code: 7007,
    });
    await resultService.versioningResultsById(7, userTest);
  });

  it('should get centers by result id', async () => {
    (
      mockResultsCenterRepository.getAllResultsCenterByResultId as jest.Mock
    ).mockResolvedValueOnce([{ id: 1, center: 'ABC' }]);
    const res = await resultService.getCenters(2);
    expect(res.statusCode).toBe(HttpStatus.OK);
    expect(Array.isArray(res.response)).toBe(true);
  });

  it('should handle error when getting centers', async () => {
    (
      mockResultsCenterRepository.getAllResultsCenterByResultId as jest.Mock
    ).mockRejectedValueOnce(new Error('boom'));
    const res = await resultService.getCenters(2);
    expect(res.statusCode).toBe(HttpStatus.INTERNAL_SERVER_ERROR);
  });

  it('findAllByRoleFiltered returns paginated items and parses filters as arrays', async () => {
    const items = [
      {
        id: 1,
        title: 'Res 1',
        submitter_id: 100,
      },
    ];
    (
      mockResultRepository.AllResultsByRoleUserAndInitiativeFiltered as jest.Mock
    ).mockResolvedValueOnce({ results: items, total: 15 });

    const query: Record<string, any> = {
      initiative: 'I1,I2',
      version_id: '1,2',
      submitter: '10',
      result_type: '3',
      portfolio: '5',
      status_id: '1,2',
      page: '2',
      limit: '10',
    };

    const res = await resultService.findAllByRoleFiltered(7, query);
    expect(res.status).toBe(HttpStatus.OK);
    const payload: any = res.response as any;
    expect(payload.items).toHaveLength(1);
    expect(payload.meta.total).toBe(15);
    expect(payload.meta.page).toBe(2);
    expect(payload.meta.limit).toBe(10);
    expect(payload.meta.totalPages).toBe(Math.ceil(15 / 10));

    const call = (
      mockResultRepository.AllResultsByRoleUserAndInitiativeFiltered as jest.Mock
    ).mock.calls.pop();
    expect(call[0]).toBe(7);
    expect(call[1]).toEqual({
      initiativeCode: ['I1', 'I2'],
      versionId: [1, 2],
      submitterId: [10],
      resultTypeId: [3],
      portfolioId: [5],
      statusId: [1, 2],
    });
    expect(call[3]).toEqual({ limit: 10, offset: 10 });
  });

  it('findAllByRoleFiltered synthesizes initiative_entity_map for P25 when table is empty', async () => {
    const items = [
      {
        id: 1,
        title: 'P25 result',
        submitter_id: 55,
        submitter_name: 'Science Program X',
        acronym: 'P25',
      },
    ];
    (
      mockResultRepository.AllResultsByRoleUserAndInitiativeFiltered as jest.Mock
    ).mockResolvedValueOnce({ results: items, total: 1 });
    (mockInitiativeEntityMapRepository.find as jest.Mock).mockResolvedValueOnce(
      [],
    );

    const res = await resultService.findAllByRoleFiltered(7, {});
    expect(res.status).toBe(HttpStatus.OK);
    const payload: any = res.response as any;
    expect(payload.items[0].initiative_entity_map).toEqual([
      {
        id: null,
        entityId: 55,
        initiativeId: 55,
        entityName: 'Science Program X',
      },
    ]);
  });

  it('findAllByRoleFiltered returns NOT_FOUND when no items', async () => {
    (
      mockResultRepository.AllResultsByRoleUserAndInitiativeFiltered as jest.Mock
    ).mockResolvedValueOnce({ results: [], total: 0 });

    const res = await resultService.findAllByRoleFiltered(1, {});
    expect(res.status).toBe(HttpStatus.NOT_FOUND);
    expect(res.message).toBe('Results Not Found');
  });

  it('getPendingReviewCount returns count successfully', async () => {
    (
      mockResultRepository.getPendingReviewCountByProgram as jest.Mock
    ).mockResolvedValueOnce([
      { level: 'TOTAL', pending_review: 5 },
      { level: 'CENTER', center_id: 'CT01', pending_review: 3 },
      { level: 'CENTER', center_id: 'CT02', pending_review: 2 },
    ]);

    const res = await resultService.getPendingReviewCount('SP01');
    expect(res.status).toBe(HttpStatus.OK);
    const response = res.response as any;
    expect(response.programId).toBe('SP01');
    expect(response.total_pending_review).toBe(5);
    expect(response.by_center).toHaveLength(2);
  });

  it('getPendingReviewCount returns error when programId is empty', async () => {
    const res = await resultService.getPendingReviewCount('');
    expect(res.status).toBe(HttpStatus.BAD_REQUEST);
    expect(res.message).toBe('The programId parameter is required.');
  });

  it('getResultsByProgramAndCenters returns results grouped by project', async () => {
    const mockResults = [
      {
        id: 1,
        project_id: 10,
        project_name: 'Project 1',
        result_code: 1001,
        result_title: 'Result 1',
        indicator_category: 'Category 1',
        status_name: 'Submitted',
        acronym: 'P1',
        toc_title: 'TOC Title 1',
        indicator: 'Indicator 1',
        submission_date: new Date(),
      },
      {
        id: 2,
        project_id: 10,
        project_name: 'Project 1',
        result_code: 1002,
        result_title: 'Result 2',
        indicator_category: 'Category 2',
        status_name: 'Submitted',
        acronym: 'P1',
        toc_title: 'TOC Title 2',
        indicator: 'Indicator 2',
        submission_date: new Date(),
      },
    ];

    (
      mockResultRepository.getResultsByProgramAndCenters as jest.Mock
    ).mockResolvedValueOnce(mockResults);

    const res = await resultService.getResultsByProgramAndCenters('SP01');
    expect((res as returnFormatService).status).toBe(HttpStatus.OK);
    expect(Array.isArray(res.response)).toBe(true);
    if (Array.isArray(res.response)) {
      expect(res.response[0].project_id).toBe(10);
      expect(res.response[0].results).toHaveLength(2);
    }
  });

  it('getResultsByProgramAndCenters returns error when programId is empty', async () => {
    const res = await resultService.getResultsByProgramAndCenters('');
    expect((res as returnFormatService).status).toBe(HttpStatus.BAD_REQUEST);
  });

  // BSR-T-1 falsifier (design.md §4.1, requirements.md BSR-AC-1): the mapper is a closed
  // allowlist (design.md P-1) — a raw row's field survives to the client only if it is
  // named in the mapper's object literal. This test asserts the three new keys
  // (creation_method, external_platform_code, reporter_name) AND every one of the 15
  // pre-existing keys in the same assertion, so dropping any single key from the mapper's
  // object literal turns this test red.
  it('getResultsByProgramAndCenters mapper preserves all 15 pre-existing keys and adds the 3 new source/reporter keys (BSR-AC-1)', async () => {
    const submissionDate = new Date('2026-02-23T00:00:00.000Z');
    const rawRow = {
      id: 501,
      project_id: 20,
      project_name: 'Project 20',
      result_code: 2001,
      result_title: 'Result 2001',
      result_category: 'Category X',
      result_status_id: 5,
      status_name: 'Pending Review',
      acronym: 'P20',
      toc_title: 'TOC Title X',
      indicator: 'Indicator X',
      submission_date: submissionDate,
      lead_center: 'CIMMYT',
      initiative_role_id: 3,
      initiative_role_name: 'Contributor',
      creation_method: 'EXTERNAL',
      external_platform_code: 'STAR',
      reporter_name: 'Ana Pérez',
    };

    (
      mockResultRepository.getResultsByProgramAndCenters as jest.Mock
    ).mockResolvedValueOnce([rawRow]);

    const res = await resultService.getResultsByProgramAndCenters('SP01');
    expect((res as returnFormatService).status).toBe(HttpStatus.OK);
    expect(Array.isArray(res.response)).toBe(true);
    const mapped = (res.response as any[])[0].results[0];

    // The 15 pre-existing keys (verified at source, results.service.ts mapper).
    expect(mapped.id).toBe(501);
    expect(mapped.project_id).toBe(20);
    expect(mapped.project_name).toBe('Project 20');
    expect(mapped.result_code).toBe(2001);
    expect(mapped.result_title).toBe('Result 2001');
    expect(mapped.indicator_category).toBe('Category X');
    expect(mapped.status_id).toBe(5);
    expect(mapped.status_name).toBe('Pending Review');
    expect(mapped.acronym).toBe('P20');
    expect(mapped.toc_title).toBe('TOC Title X');
    expect(mapped.indicator).toBe('Indicator X');
    expect(mapped.submission_date).toBe(submissionDate);
    expect(mapped.lead_center).toBe('CIMMYT');
    expect(mapped.initiative_role_id).toBe(3);
    expect(mapped.initiative_role_name).toBe('Contributor');

    // The 3 new keys (BSR-R-1, BSR-AC-1).
    expect(mapped.creation_method).toBe('EXTERNAL');
    expect(mapped.external_platform_code).toBe('STAR');
    expect(mapped.reporter_name).toBe('Ana Pérez');
  });

  it('getBilateralResultById returns result successfully', async () => {
    const mockResult = {
      id: 100,
      result_type_id: 1,
      source: SourceEnum.Bilateral,
    };

    const mockCommonFields = {
      project_name: 'Test Project',
      center_name: 'Test Center',
      result_code: 1001,
    };

    const mockTocMetadata = [{ planned_result: 1, acronym: 'WP1' }];
    const mockCenters = [{ id: 1, center: 'CT01' }];
    const mockProjects = [{ project_id: 10 }];
    const mockEvidence = [{ link: 'https://example.com' }];
    const mockResultTypeResponse = [{ policy_type_id: 1 }];

    (mockResultRepository.findOne as jest.Mock).mockResolvedValueOnce(
      mockResult,
    );
    (mockResultRepository.getResultById as jest.Mock).mockResolvedValueOnce({
      id: 100,
      result_type_id: 1,
      status_id: 1,
    });
    (
      mockResultByInitiativesRepository.getOwnerInitiativeByResult as jest.Mock
    ).mockResolvedValueOnce({ id: 1 });
    (
      mockResultsTocResultRepository.getRTRPrimaryV2 as jest.Mock
    ).mockResolvedValueOnce([]);
    (
      mockResultRepository.getCommonFieldsBilateralResultById as jest.Mock
    ).mockResolvedValueOnce(mockCommonFields);
    (
      mockResultsTocResultsService.getTocByResultV2 as jest.Mock
    ).mockResolvedValueOnce({
      status: HttpStatus.OK,
      response: {
        result_toc_result: mockTocMetadata,
      },
    });
    (
      mockResultsCenterRepository.getAllResultsCenterByResultId as jest.Mock
    ).mockResolvedValueOnce(mockCenters);
    (
      mockResultsByProjectsRepository.findResultsByProjectsByResultId as jest.Mock
    ).mockResolvedValueOnce(mockProjects);
    (
      mockResultRepository.getEvidenceBilateralResult as jest.Mock
    ).mockResolvedValueOnce(mockEvidence);
    (
      mockResultRepository.getPolicyChangeBilateralResultById as jest.Mock
    ).mockResolvedValueOnce(mockResultTypeResponse);
    (
      mockResultsKnowledgeProductRepository.findOne as jest.Mock
    ).mockResolvedValueOnce(null);
    (mockResultByIntitutionsRepository.find as jest.Mock).mockResolvedValueOnce(
      [],
    );
    (
      mockResultRepository.getContributingInitiativesBilateralResult as jest.Mock
    ).mockResolvedValueOnce([]);
    (
      mockGeographicLocationService.getGeoScopeV2 as jest.Mock
    ).mockResolvedValueOnce({
      status: HttpStatus.OK,
      response: { geo_scope_id: 2 },
    });
    (
      mockResultsByInstitutionsService.getInstitutionsPartnersByResultIdV2 as jest.Mock
    ).mockResolvedValueOnce({
      status: HttpStatus.OK,
      response: {
        institutions: [],
      },
    });
    (
      mockResultByInitiativesRepository.getContributorInitiativeByResult as jest.Mock
    ).mockResolvedValueOnce([]);
    // Mock getPendingInit - the mock is already configured in the mock object definition
    // No need to reconfigure it here since it's already set up with mockImplementation
    // The mock will intercept the call and return [] without executing the real method
    (
      mockResultByInitiativesRepository.getContributorInitiativeAndPrimaryByResult as jest.Mock
    ).mockResolvedValueOnce([]);

    // P2-3368 AC13/AC14 — without these ids the Contributors section cannot rehydrate the
    // linked/bundled answer, and its next autosave would travel with an empty selection.
    (
      mockResultRepository.getActiveLinkedResultIdsByOrigin as jest.Mock
    ).mockResolvedValueOnce([11164, 9600]);

    const res = await resultService.getBilateralResultById(100);
    expect(res).toMatchObject({ status: HttpStatus.OK });
    expect(res.response.commonFields).toBeDefined();
    expect(res.response.tocMetadata).toBeDefined();
    expect(res.response.linkedResults).toEqual([11164, 9600]);
  });

  // @akili-spec bilateral/evidence-privacy-tag (EVP-T-6, EVP-R-7, EVP-R-8, EVP-DD-6)
  it('getBilateralResultById maps evidence to {id, link, is_sharepoint, description, is_public} via the resolver', async () => {
    (mockResultRepository.findOne as jest.Mock).mockResolvedValueOnce({
      id: 300,
      result_type_id: 1,
      source: SourceEnum.Bilateral,
    });
    (
      mockResultByInitiativesRepository.getOwnerInitiativeByResult as jest.Mock
    ).mockResolvedValueOnce({ id: 1 });
    (
      mockResultRepository.getCommonFieldsBilateralResultById as jest.Mock
    ).mockResolvedValueOnce({ result_code: 3001 });
    (
      mockResultsTocResultsService.getTocByResultV2 as jest.Mock
    ).mockResolvedValueOnce({ status: HttpStatus.OK, response: {} });
    (
      mockResultRepository.getEvidenceBilateralResult as jest.Mock
    ).mockResolvedValueOnce([
      {
        id: 1,
        link: 'https://example.com/private',
        is_sharepoint: 0,
        description: 'Signed contract',
        is_public: 0,
        is_public_file: null,
      },
      {
        id: 2,
        link: 'https://sp.example.com/file.pdf',
        is_sharepoint: 1,
        description: 'A file',
        is_public: null,
        is_public_file: 0,
      },
      {
        id: 3,
        link: 'https://example.com/untagged',
        is_sharepoint: 0,
        description: null,
        is_public: null,
        is_public_file: null,
      },
    ]);

    const res = await resultService.getBilateralResultById(300);
    expect(res.response.evidence).toEqual([
      {
        id: 1,
        link: 'https://example.com/private',
        is_sharepoint: 0,
        description: 'Signed contract',
        is_public: false,
      },
      {
        id: 2,
        link: 'https://sp.example.com/file.pdf',
        is_sharepoint: 1,
        description: 'A file',
        is_public: false,
      },
      {
        id: 3,
        link: 'https://example.com/untagged',
        is_sharepoint: 0,
        description: null,
        is_public: null,
      },
    ]);
  });

  // BIL-RAU-T-5 (DD-8) — falsifier: a type-7 fixture with 2 active + 1 inactive reason rows
  // returns exactly the 2 active ones, and merge_split_targets comes from `findActiveByResult`.
  it('getBilateralResultById adds annualUpdating for a type-7 result with only the active reason rows', async () => {
    const mockResult = {
      id: 200,
      result_type_id: ResultTypeEnum.INNOVATION_DEVELOPMENT,
      source: SourceEnum.Bilateral,
    };

    (mockResultRepository.findOne as jest.Mock).mockResolvedValueOnce(
      mockResult,
    );
    (
      mockResultByInitiativesRepository.getOwnerInitiativeByResult as jest.Mock
    ).mockResolvedValueOnce({ id: 1 });
    (
      mockResultRepository.getCommonFieldsBilateralResultById as jest.Mock
    ).mockResolvedValueOnce({ result_code: 2001 });
    (
      mockResultsTocResultsService.getTocByResultV2 as jest.Mock
    ).mockResolvedValueOnce({ status: HttpStatus.OK, response: {} });
    (
      mockResultsCenterRepository.getAllResultsCenterByResultId as jest.Mock
    ).mockResolvedValueOnce([]);
    (
      mockResultsByProjectsRepository.findResultsByProjectsByResultId as jest.Mock
    ).mockResolvedValueOnce([]);
    (mockResultByIntitutionsRepository.find as jest.Mock).mockResolvedValueOnce(
      [],
    );
    (
      mockResultRepository.getContributingInitiativesBilateralResult as jest.Mock
    ).mockResolvedValueOnce([]);
    (
      mockGeographicLocationService.getGeoScopeV2 as jest.Mock
    ).mockResolvedValueOnce({ status: HttpStatus.OK, response: {} });
    (
      mockResultsByInstitutionsService.getInstitutionsPartnersByResultIdV2 as jest.Mock
    ).mockResolvedValueOnce({ status: HttpStatus.OK, response: {} });
    (
      mockResultByInitiativesRepository.getContributorInitiativeByResult as jest.Mock
    ).mockResolvedValueOnce([]);
    (
      mockResultByInitiativesRepository.getContributorInitiativeAndPrimaryByResult as jest.Mock
    ).mockResolvedValueOnce([]);
    (
      mockResultRepository.getActiveLinkedResultIdsByOrigin as jest.Mock
    ).mockResolvedValueOnce([]);

    (mockInvestmentDiscontinuedRepo.find as jest.Mock).mockResolvedValueOnce([
      { investment_discontinued_option_id: 1, description: null },
      { investment_discontinued_option_id: 2, description: 'Other reason' },
    ]);
    (
      mockInnovationMergeSplitRepo.findActiveByResult as jest.Mock
    ).mockResolvedValueOnce([
      { target_result_id: 55, transition_type: 'merge' },
    ]);

    const res = await resultService.getBilateralResultById(200);

    expect(res).toMatchObject({ status: HttpStatus.OK });
    expect(mockInvestmentDiscontinuedRepo.find).toHaveBeenCalledWith({
      where: { result_id: 200, is_active: true },
    });
    expect(res.response.annualUpdating).toEqual({
      discontinued_options: [
        { investment_discontinued_option_id: 1, description: null },
        { investment_discontinued_option_id: 2, description: 'Other reason' },
      ],
      merge_split_targets: [{ target_result_id: 55, transition_type: 'merge' }],
    });
  });

  // BIL-RAU-T-5 (DD-8) — falsifier: a type-5 fixture has no `annualUpdating` key, and neither
  // the reasons query nor the targets query is called.
  it('getBilateralResultById has no annualUpdating key for a non-innovation type, and does not query reasons/targets', async () => {
    const mockResult = {
      id: 201,
      result_type_id: ResultTypeEnum.CAPACITY_SHARING_FOR_DEVELOPMENT,
      source: SourceEnum.Bilateral,
    };

    (mockResultRepository.findOne as jest.Mock).mockResolvedValueOnce(
      mockResult,
    );
    (
      mockResultByInitiativesRepository.getOwnerInitiativeByResult as jest.Mock
    ).mockResolvedValueOnce({ id: 1 });
    (
      mockResultRepository.getCommonFieldsBilateralResultById as jest.Mock
    ).mockResolvedValueOnce({ result_code: 2002 });
    (
      mockResultsTocResultsService.getTocByResultV2 as jest.Mock
    ).mockResolvedValueOnce({ status: HttpStatus.OK, response: {} });
    (
      mockResultsCenterRepository.getAllResultsCenterByResultId as jest.Mock
    ).mockResolvedValueOnce([]);
    (
      mockResultsByProjectsRepository.findResultsByProjectsByResultId as jest.Mock
    ).mockResolvedValueOnce([]);
    (mockResultByIntitutionsRepository.find as jest.Mock).mockResolvedValueOnce(
      [],
    );
    (
      mockResultRepository.getContributingInitiativesBilateralResult as jest.Mock
    ).mockResolvedValueOnce([]);
    (
      mockGeographicLocationService.getGeoScopeV2 as jest.Mock
    ).mockResolvedValueOnce({ status: HttpStatus.OK, response: {} });
    (
      mockResultsByInstitutionsService.getInstitutionsPartnersByResultIdV2 as jest.Mock
    ).mockResolvedValueOnce({ status: HttpStatus.OK, response: {} });
    (
      mockResultByInitiativesRepository.getContributorInitiativeByResult as jest.Mock
    ).mockResolvedValueOnce([]);
    (
      mockResultByInitiativesRepository.getContributorInitiativeAndPrimaryByResult as jest.Mock
    ).mockResolvedValueOnce([]);
    (
      mockResultRepository.getActiveLinkedResultIdsByOrigin as jest.Mock
    ).mockResolvedValueOnce([]);

    const res = await resultService.getBilateralResultById(201);

    expect(res).toMatchObject({ status: HttpStatus.OK });
    expect(res.response).not.toHaveProperty('annualUpdating');
    expect(mockInvestmentDiscontinuedRepo.find).not.toHaveBeenCalled();
    expect(
      mockInnovationMergeSplitRepo.findActiveByResult,
    ).not.toHaveBeenCalled();
  });

  it('getBilateralResultById returns error when result not found', async () => {
    (mockResultRepository.findOne as jest.Mock).mockResolvedValueOnce(null);

    const res = await resultService.getBilateralResultById(999);
    expect((res as returnFormatService).status).toBe(HttpStatus.NOT_FOUND);
    expect((res as returnFormatService).message).toBe(
      'Bilateral result not found',
    );
  });

  // P2-3228 — a result_code can have more than one row in the same phase: a rollover that was
  // re-run leaves the earlier copy deactivated (9073 on prtest: 11545 inactive, 12026 active). The
  // common-fields query requires `r.is_active = 1`, so resolving to the inactive copy answered
  // "Common fields not found" right after a successful phase change from the bilateral module.
  it('getBilateralResultById resolves code + phase to the active row only (P2-3228)', async () => {
    (mockResultRepository.findOne as jest.Mock).mockResolvedValueOnce(null);

    await resultService.getBilateralResultById(11592, 36);

    expect(mockResultRepository.findOne).toHaveBeenCalledWith({
      where: expect.objectContaining({
        result_code: 11592,
        version_id: 36,
        is_active: true,
      }),
    });
  });

  it('getBilateralResultById resolves an internal id to the active row only (P2-3228)', async () => {
    (mockResultRepository.findOne as jest.Mock).mockResolvedValueOnce(null);

    await resultService.getBilateralResultById(12066);

    expect(mockResultRepository.findOne).toHaveBeenCalledWith({
      where: expect.objectContaining({ id: 12066, is_active: true }),
    });
  });

  it('getBilateralResultById returns error when resultId is invalid', async () => {
    const res = await resultService.getBilateralResultById(-1);
    expect((res as returnFormatService).status).toBe(HttpStatus.BAD_REQUEST);
  });

  // BIL-RTE-T-3 falsifier bullet 4 ("A program user approves at status 5 → 6") and issue #3
  // (rework, attempt 2, Reviewer FAIL #2/#3) — asserts the actual DB write, not just the response
  // shape, and that the Decision rule was consulted with the right arguments before it.
  it('reviewBilateralResult approves result successfully (falsifier: status 5 → 6)', async () => {
    const mockResult = {
      id: 100,
      status_id: ResultStatusData.PendingReview.value,
      source: SourceEnum.Bilateral,
    };

    const reviewDecision: ReviewDecisionDto = {
      decision: ReviewDecisionEnum.APPROVE,
    };

    const manager = {
      findOne: jest.fn().mockResolvedValueOnce(mockResult),
      update: jest.fn().mockResolvedValue({ affected: 1 }),
      create: jest.fn().mockReturnValue({ id: 1 }),
      save: jest.fn().mockResolvedValue({ id: 1 }),
    };
    mockDataSource.transaction.mockImplementationOnce(async (callback) =>
      callback(manager),
    );

    // Mock ShareResultRequestRepository.find for approved case
    mockShareResultRequestRepository.find.mockResolvedValueOnce([]);

    const res = await resultService.reviewBilateralResult(
      100,
      reviewDecision,
      userTest,
    );
    expect((res as returnFormatService).status).toBe(HttpStatus.OK);
    expect((res as returnFormatService).message).toContain('approved');
    expect(mockBilateralAccessService.assertDecision).toHaveBeenCalledWith(
      expect.objectContaining({ id: 100 }),
      'review-decision',
      userTest,
    );
    expect(manager.update).toHaveBeenCalledWith(
      Result,
      { id: 100 },
      expect.objectContaining({
        status_id: ResultStatusData.Approved.value, // 6
      }),
    );
  });

  // `PSR-T-6` (design.md §5 item 6, `PSR-R-13`, DD-9) — regression: `_updateTocMapping` read
  // `initSubmitter.initiative_id` unconditionally. A result whose primary Science Program has not
  // yet accepted (or was declined mid-review) has no active role-1 row, so `initSubmitter` is
  // `null` and that read throws, which the outer `try/catch` turns into a 500 instead of the
  // normal "approved" response (falsifier: "Approving a review of an ownerless result throws").
  it('PSR-T-6 null-owner guard: approving a review of an ownerless (on-hold) bilateral result must not fail', async () => {
    const mockResult = {
      id: 100,
      status_id: ResultStatusData.PendingReview.value,
      source: SourceEnum.Bilateral,
    };
    const reviewDecision: ReviewDecisionDto = {
      decision: ReviewDecisionEnum.APPROVE,
    };
    const manager = {
      findOne: jest.fn().mockResolvedValueOnce(mockResult),
      update: jest.fn().mockResolvedValue({ affected: 1 }),
      create: jest.fn().mockReturnValue({ id: 1 }),
      save: jest.fn().mockResolvedValue({ id: 1 }),
    };
    mockDataSource.transaction.mockImplementationOnce(async (callback) =>
      callback(manager),
    );
    // An already-accepted contribution (status 2) exists — `acceptedIds` must be non-empty so
    // the `.filter(id => id !== initSubmitter.initiative_id)` line actually dereferences
    // `initSubmitter`, which is what makes this a real falsifier for the null-owner crash (an
    // empty `acceptedIds` array never invokes its filter predicate at all, and so cannot).
    // There is no role-1 owner yet (on hold).
    mockShareResultRequestRepository.find.mockResolvedValueOnce([
      { shared_inititiative_id: 3, request_status_id: 2 },
      { shared_inititiative_id: 5, request_status_id: 4 },
    ]);
    (
      mockResultByInitiativesRepository.findOne as jest.Mock
    ).mockResolvedValueOnce(null);

    const res = await resultService.reviewBilateralResult(
      100,
      reviewDecision,
      userTest,
    );

    expect((res as returnFormatService).status).toBe(HttpStatus.OK);
    expect((res as returnFormatService).message).toContain('approved');
  });

  // `PSR-T-6` issue 3 (Reviewer, user-approved spec amendment) — design §5 item 6's premise ("no
  // status-4 rows remain after release") does not hold for API-ingest / legacy-in-flight results,
  // so approval must call `releaseContributors` itself (idempotent: it only touches ACTIVE
  // status-4 CONTRIBUTION rows). Split into two cases per the Leader's brief:
  // (a) already-released result → releaseContributors is still called (harmless no-op) and the
  //     OLD legacy conversion path (`ShareResultRequestService.resultRequest`) is never used —
  //     that is the actual `PSR-R-13` "no duplicate" guarantee, not skipping the call outright.
  // (b) ingest/legacy result with an owner and live status-4 drafts → releaseContributors is
  //     called and is what releases them (this is the case attempt-1's unconditional removal
  //     broke: red against that code, see the report).
  it('PSR-T-6 (a): approval of an already-released result never falls back to the legacy resultRequest conversion (PSR-R-13, no duplicate)', async () => {
    const mockResult = {
      id: 100,
      status_id: ResultStatusData.PendingReview.value,
      source: SourceEnum.Bilateral,
    };
    const reviewDecision: ReviewDecisionDto = {
      decision: ReviewDecisionEnum.APPROVE,
    };
    const manager = {
      findOne: jest.fn().mockResolvedValueOnce(mockResult),
      update: jest.fn().mockResolvedValue({ affected: 1 }),
      create: jest.fn().mockReturnValue({ id: 1 }),
      save: jest.fn().mockResolvedValue({ id: 1 }),
    };
    mockDataSource.transaction.mockImplementationOnce(async (callback) =>
      callback(manager),
    );
    // Already released: no more status-4/status-2 rows for this result.
    mockShareResultRequestRepository.find.mockResolvedValueOnce([]);

    await resultService.reviewBilateralResult(100, reviewDecision, userTest);

    expect(
      mockPrimaryProgramRequestService.releaseContributors,
    ).toHaveBeenCalledWith(100);
    expect(mockShareResultRequestService.resultRequest).not.toHaveBeenCalled();
  });

  it('PSR-T-6 (b): approval of an ingest/legacy result with an owner and live drafts releases them via releaseContributors', async () => {
    const mockResult = {
      id: 100,
      status_id: ResultStatusData.PendingReview.value,
      source: SourceEnum.Bilateral,
    };
    const reviewDecision: ReviewDecisionDto = {
      decision: ReviewDecisionEnum.APPROVE,
    };
    const manager = {
      findOne: jest.fn().mockResolvedValueOnce(mockResult),
      update: jest.fn().mockResolvedValue({ affected: 1 }),
      create: jest.fn().mockReturnValue({ id: 1 }),
      save: jest.fn().mockResolvedValue({ id: 1 }),
    };
    mockDataSource.transaction.mockImplementationOnce(async (callback) =>
      callback(manager),
    );
    // Ingest wrote a status-4 draft directly (owner already set); never went through accept.
    mockShareResultRequestRepository.find.mockResolvedValueOnce([
      { shared_inititiative_id: 5, request_status_id: 4 },
    ]);
    // Owner exists (default mockResultByInitiativesRepository.findOne: { initiative_id: 1, id: 1 }).

    await resultService.reviewBilateralResult(100, reviewDecision, userTest);

    expect(
      mockPrimaryProgramRequestService.releaseContributors,
    ).toHaveBeenCalledWith(100);
  });

  // `PSR-T-6` rework attempt 3 (Reviewer) — the approve-branch `shareResultRequests` lookup had
  // no `request_type` filter, so an ACCEPTED (status 2) `primary` row for this same result (the
  // owner's own accepted primary request) would also match. Pin the `where` clause directly.
  it('PSR-T-6: the approve-branch share-request lookup filters on request_type: contribution', async () => {
    const mockResult = {
      id: 100,
      status_id: ResultStatusData.PendingReview.value,
      source: SourceEnum.Bilateral,
    };
    const reviewDecision: ReviewDecisionDto = {
      decision: ReviewDecisionEnum.APPROVE,
    };
    const manager = {
      findOne: jest.fn().mockResolvedValueOnce(mockResult),
      update: jest.fn().mockResolvedValue({ affected: 1 }),
      create: jest.fn().mockReturnValue({ id: 1 }),
      save: jest.fn().mockResolvedValue({ id: 1 }),
    };
    mockDataSource.transaction.mockImplementationOnce(async (callback) =>
      callback(manager),
    );
    mockShareResultRequestRepository.find.mockResolvedValueOnce([]);

    await resultService.reviewBilateralResult(100, reviewDecision, userTest);

    expect(mockShareResultRequestRepository.find).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          request_type: RequestTypeEnum.CONTRIBUTION,
        }),
      }),
    );
  });

  it('reviewBilateralResult rejects result successfully', async () => {
    const mockResult = {
      id: 100,
      status_id: ResultStatusData.PendingReview.value,
      source: SourceEnum.Bilateral,
    };

    const reviewDecision: ReviewDecisionDto = {
      decision: ReviewDecisionEnum.REJECT,
      justification: 'Does not meet quality standards',
    };

    mockDataSource.transaction.mockImplementationOnce(async (callback) => {
      const manager = {
        findOne: jest.fn().mockResolvedValueOnce(mockResult),
        update: jest.fn().mockResolvedValue({ affected: 1 }),
        create: jest.fn().mockReturnValue({ id: 1 }),
        save: jest.fn().mockResolvedValue({ id: 1 }),
      };
      return callback(manager);
    });

    // Mock ShareResultRequestRepository.update for rejected case
    mockShareResultRequestRepository.update.mockResolvedValueOnce({
      affected: 1,
    });

    const res = await resultService.reviewBilateralResult(
      100,
      reviewDecision,
      userTest,
    );
    expect((res as returnFormatService).status).toBe(HttpStatus.OK);
    expect((res as returnFormatService).message).toContain('rejected');
  });

  it('reviewBilateralResult returns error when resultId is invalid', async () => {
    const reviewDecision: ReviewDecisionDto = {
      decision: ReviewDecisionEnum.APPROVE,
    };

    const res = await resultService.reviewBilateralResult(
      -1,
      reviewDecision,
      userTest,
    );
    expect((res as returnFormatService).status).toBe(HttpStatus.BAD_REQUEST);
  });

  // BIL-RTE-T-3: the Decision rule now runs before the justification check (inside the same
  // transaction), so this case needs a loaded, pending-review result and a passing decision —
  // the existing 400 must still fire once membership is established (falsifier bullet 5).
  it('reviewBilateralResult returns error when justification is missing for REJECT', async () => {
    const mockResult = {
      id: 100,
      status_id: ResultStatusData.PendingReview.value,
      source: SourceEnum.Bilateral,
    };
    mockDataSource.transaction.mockImplementationOnce(async (callback) => {
      const manager = {
        findOne: jest.fn().mockResolvedValueOnce(mockResult),
        update: jest.fn(),
        create: jest.fn(),
        save: jest.fn(),
      };
      return callback(manager);
    });

    const reviewDecision: ReviewDecisionDto = {
      decision: ReviewDecisionEnum.REJECT,
    };

    const res = await resultService.reviewBilateralResult(
      100,
      reviewDecision,
      userTest,
    );
    expect((res as returnFormatService).status).toBe(HttpStatus.BAD_REQUEST);
    expect((res as returnFormatService).message).toContain(
      'Justification is required',
    );
  });

  it('reviewBilateralResult returns error when result not found', async () => {
    const reviewDecision: ReviewDecisionDto = {
      decision: ReviewDecisionEnum.APPROVE,
    };

    mockDataSource.transaction.mockImplementationOnce(async (callback) => {
      const manager = {
        findOne: jest.fn().mockResolvedValueOnce(null),
        update: jest.fn(),
        create: jest.fn(),
        save: jest.fn(),
      };
      return callback(manager);
    });

    const res = await resultService.reviewBilateralResult(
      999,
      reviewDecision,
      userTest,
    );
    expect((res as returnFormatService).status).toBe(HttpStatus.BAD_REQUEST);
    expect((res as returnFormatService).message).toContain(
      'Bilateral result not found',
    );
  });

  it('reviewBilateralResult returns error when status is not PENDING_REVIEW', async () => {
    const mockResult = {
      id: 100,
      status_id: ResultStatusData.Submitted.value,
      source: SourceEnum.Bilateral,
    };

    const reviewDecision: ReviewDecisionDto = {
      decision: ReviewDecisionEnum.APPROVE,
    };

    mockDataSource.transaction.mockImplementationOnce(async (callback) => {
      const manager = {
        findOne: jest.fn().mockResolvedValueOnce(mockResult),
        update: jest.fn(),
        create: jest.fn(),
        save: jest.fn(),
      };
      return callback(manager);
    });

    const res = await resultService.reviewBilateralResult(
      100,
      reviewDecision,
      userTest,
    );
    expect((res as returnFormatService).status).toBe(HttpStatus.CONFLICT);
    expect((res as returnFormatService).message).toContain(
      'Cannot review result',
    );
  });

  // BIL-RTE-T-3 — design.md §5.1 (Decision rule), requirements.md R-6/R-6.a.
  it('reviewBilateralResult: a non-member approving → 403, and the status stays 5 (falsifier)', async () => {
    const mockResult = {
      id: 100,
      status_id: ResultStatusData.PendingReview.value,
      source: SourceEnum.Bilateral,
    };
    const manager = {
      findOne: jest.fn().mockResolvedValueOnce(mockResult),
      update: jest.fn(),
      create: jest.fn(),
      save: jest.fn(),
    };
    mockDataSource.transaction.mockImplementationOnce(async (callback) =>
      callback(manager),
    );
    mockBilateralAccessService.assertDecision.mockRejectedValueOnce(
      new ForbiddenException(
        'Result 100 is under Science Program review (rule: decision).',
      ),
    );

    const res = await resultService.reviewBilateralResult(
      100,
      { decision: ReviewDecisionEnum.APPROVE } as ReviewDecisionDto,
      userTest,
    );

    expect((res as returnFormatService).status).toBe(HttpStatus.FORBIDDEN);
    expect(manager.update).not.toHaveBeenCalled();
    // Issue #3 (rework, attempt 2) — the mock must not merely reject unconditionally: assert the
    // exact arguments the Decision rule was consulted with.
    expect(mockBilateralAccessService.assertDecision).toHaveBeenCalledWith(
      expect.objectContaining({
        id: 100,
        status_id: ResultStatusData.PendingReview.value,
      }),
      'review-decision',
      userTest,
    );
  });

  // BIL-RTE-T-3 rework, attempt 2 — DD-7 itself (item initiative match, row ownership) now
  // lives INSIDE `BilateralAccessService.assertTocWrite` (design §12 DD-7/Amendment), covered by
  // `bilateral-access.service.spec.ts`. What belongs here is WIRING: does `ResultsService` call
  // the helper with the right arguments (issue #3 — attempt 1's mocks rejected unconditionally,
  // proving nothing about what was passed) and react correctly to its resolve/throw.
  describe('updateBilateralResultTocMetadata — BIL-RTE-T-3 (design.md §5.1 ToC write, DD-7 wiring)', () => {
    const SP_X = 10;
    const mockResult = {
      id: 100,
      status_id: ResultStatusData.PendingReview.value,
      source: SourceEnum.Bilateral,
    };

    function mockTransactionWith(result: any) {
      mockDataSource.transaction.mockImplementationOnce(async (callback) => {
        const manager = {
          findOne: jest.fn().mockResolvedValueOnce(result),
          update: jest.fn().mockResolvedValue({ affected: 1 }),
          create: jest.fn().mockReturnValue({}),
          save: jest.fn().mockResolvedValue({}),
        };
        return callback(manager);
      });
    }

    it('calls assertTocWrite with the loaded result, the payload initiative, the endpoint, the user and the items — and reacts to a deny by never calling updateTocResultPartial', async () => {
      mockTransactionWith(mockResult);
      mockBilateralAccessService.assertTocWrite.mockRejectedValueOnce(
        new ForbiddenException(
          'Result 100 is under Science Program review (rule: toc).',
        ),
      );
      const items = [{ toc_result_id: 1, initiative_id: SP_X } as any];

      const res = await resultService.updateBilateralResultTocMetadata(
        100,
        {
          tocMetadata: {
            initiative_id: SP_X,
            result_toc_results: items,
          },
          updateExplanation: 'Reviewer correction',
        } as any,
        userTest,
      );

      expect((res as returnFormatService).status).toBe(HttpStatus.FORBIDDEN);
      expect(mockBilateralAccessService.assertTocWrite).toHaveBeenCalledWith(
        expect.objectContaining({
          id: 100,
          status_id: ResultStatusData.PendingReview.value,
        }),
        SP_X,
        'toc-metadata',
        userTest,
        items,
      );
      expect(
        mockResultsTocResultsService.updateTocResultPartial,
      ).not.toHaveBeenCalled();
    });

    it('calls assertTocWrite with the same arguments on the allow path, and proceeds to updateTocResultPartial', async () => {
      mockTransactionWith(mockResult);
      mockBilateralAccessService.assertTocWrite.mockResolvedValueOnce(
        undefined,
      );
      const items = [{ toc_result_id: 1 } as any];

      const res = await resultService.updateBilateralResultTocMetadata(
        100,
        {
          tocMetadata: {
            initiative_id: SP_X,
            result_toc_results: items,
          },
          updateExplanation: 'Reviewer correction',
        } as any,
        userTest,
      );

      expect((res as returnFormatService).status).toBe(HttpStatus.OK);
      expect(mockBilateralAccessService.assertTocWrite).toHaveBeenCalledWith(
        expect.objectContaining({
          id: 100,
          status_id: ResultStatusData.PendingReview.value,
        }),
        SP_X,
        'toc-metadata',
        userTest,
        items,
      );
      expect(
        mockResultsTocResultsService.updateTocResultPartial,
      ).toHaveBeenCalled();
    });

    // Optional, small (rework, attempt 2) — a malformed `result_toc_results` must not reach the
    // DD-7 loop inside the helper and surface as a 500; it is a 400 before any transaction opens.
    it('returns 400 (not 500) when result_toc_results is not an array', async () => {
      const res = await resultService.updateBilateralResultTocMetadata(
        100,
        {
          tocMetadata: {
            initiative_id: SP_X,
            result_toc_results: 'not-an-array' as any,
          },
          updateExplanation: 'Reviewer correction',
        } as any,
        userTest,
      );

      expect((res as returnFormatService).status).toBe(HttpStatus.BAD_REQUEST);
      expect(mockBilateralAccessService.assertTocWrite).not.toHaveBeenCalled();
      expect(mockDataSource.transaction).not.toHaveBeenCalled();
    });
  });

  // BIL-RTE-T-2 — design.md §5.1 (Center write), requirements.md R-2/R-2.a/R-2.b/R-3.a/R-4.a.
  // The OLD status validator inverted the rule: it threw 409 for a non-admin at any status OTHER
  // than Pending Review (5) — the exact opposite of "block Pending Review only" — so a Center
  // user saving at status 1 (Editing) got 409. Verified red against the pre-change code (real
  // jest run, HEAD's results.service.ts swapped in): "Expected: 200, Received: 409" on this exact
  // scenario (falsifier case (a)). `assertCenterWrite` is mocked here (its own admin/status
  // matrix is `bilateral-access.service.spec.ts`'s job) — this suite proves the WIRING: the right
  // endpoint label, the right arguments, and the reaction to allow/deny.
  describe('updateBilateralResultTitle — BIL-RTE-T-2 (design.md §5.1 Center write)', () => {
    const resultId = 501;

    it('falsifier (a): a non-admin at status 1 (Editing) succeeds and writes — R-4.a', async () => {
      (mockResultRepository.findOne as jest.Mock)
        .mockResolvedValueOnce({
          id: resultId,
          version_id: 1,
          status_id: ResultStatusData.Editing.value,
          source: SourceEnum.Bilateral,
        })
        .mockResolvedValueOnce(null);
      const manager = { update: jest.fn().mockResolvedValue({ affected: 1 }) };
      mockDataSource.transaction.mockImplementationOnce(async (callback) =>
        callback(manager),
      );

      const res = await resultService.updateBilateralResultTitle(
        resultId,
        'New Title',
        userTest,
      );

      expect((res as returnFormatService).status).toBe(HttpStatus.OK);
      expect(mockBilateralAccessService.assertCenterWrite).toHaveBeenCalledWith(
        expect.objectContaining({
          id: resultId,
          status_id: ResultStatusData.Editing.value,
        }),
        'title',
        userTest,
      );
      expect(manager.update).toHaveBeenCalledWith(Result, resultId, {
        title: 'New Title',
      });
    });

    it('falsifier (b): a non-admin denial at status 5 returns 403 and never writes', async () => {
      (mockResultRepository.findOne as jest.Mock)
        .mockResolvedValueOnce({
          id: resultId,
          version_id: 1,
          status_id: ResultStatusData.PendingReview.value,
          source: SourceEnum.Bilateral,
        })
        .mockResolvedValueOnce(null);
      mockDataSource.transaction.mockClear();
      mockBilateralAccessService.assertCenterWrite.mockRejectedValueOnce(
        new ForbiddenException(
          `Result ${resultId} is under Science Program review (rule: center).`,
        ),
      );

      const res = await resultService.updateBilateralResultTitle(
        resultId,
        'New Title',
        userTest,
      );

      expect((res as returnFormatService).status).toBe(HttpStatus.FORBIDDEN);
      // The decision now runs before `transaction(` opens at all — a denial must never even
      // start a transaction, not just skip the write inside one.
      expect(mockDataSource.transaction).not.toHaveBeenCalled();
      expect(mockBilateralAccessService.assertCenterWrite).toHaveBeenCalledWith(
        expect.objectContaining({
          id: resultId,
          status_id: ResultStatusData.PendingReview.value,
        }),
        'title',
        userTest,
      );
    });

    it('falsifier (c): an admin at status 5 succeeds — R-3.a', async () => {
      (mockResultRepository.findOne as jest.Mock)
        .mockResolvedValueOnce({
          id: resultId,
          version_id: 1,
          status_id: ResultStatusData.PendingReview.value,
          source: SourceEnum.Bilateral,
        })
        .mockResolvedValueOnce(null);
      const manager = { update: jest.fn().mockResolvedValue({ affected: 1 }) };
      mockDataSource.transaction.mockImplementationOnce(async (callback) =>
        callback(manager),
      );

      const res = await resultService.updateBilateralResultTitle(
        resultId,
        'New Title',
        userTest,
      );

      expect((res as returnFormatService).status).toBe(HttpStatus.OK);
      expect(manager.update).toHaveBeenCalled();
    });

    // Reviewer FAIL (attempt 1) — the deleted validator filtered `source: SourceEnum.Bilateral`;
    // that filter was dropped, so any W1/W2 result (never at status 5) sailed through
    // `assertCenterWrite` for a non-admin. Proves the fix: 400, no helper call, no transaction.
    it('a non-admin on a W1/W2 (SourceEnum.Result) row at status 1 gets 400, with no assertCenterWrite call and no transaction opened', async () => {
      (mockResultRepository.findOne as jest.Mock).mockResolvedValueOnce({
        id: resultId,
        version_id: 1,
        status_id: ResultStatusData.Editing.value,
        source: SourceEnum.Result,
      });
      mockDataSource.transaction.mockClear();
      mockBilateralAccessService.assertCenterWrite.mockClear();

      const res = await resultService.updateBilateralResultTitle(
        resultId,
        'New Title',
        userTest,
      );

      expect((res as returnFormatService).status).toBe(HttpStatus.BAD_REQUEST);
      expect((res as returnFormatService).message).toContain(
        'Bilateral result not found',
      );
      expect(
        mockBilateralAccessService.assertCenterWrite,
      ).not.toHaveBeenCalled();
      expect(mockDataSource.transaction).not.toHaveBeenCalled();
    });
  });

  describe('updateBilateralGeneralInfo — BIL-RTE-T-2 (design.md §5.1 Center write)', () => {
    const resultId = 502;
    const dto = { description: 'Changed description' } as any;

    it('falsifier (a): a non-admin at status 1 (Editing) succeeds and writes — R-4.a (regression)', async () => {
      (mockResultRepository.findOne as jest.Mock).mockResolvedValueOnce({
        id: resultId,
        version_id: 1,
        source: SourceEnum.Bilateral,
        title: 'Existing title',
        status_id: ResultStatusData.Editing.value,
      });
      const manager = { update: jest.fn().mockResolvedValue({ affected: 1 }) };
      mockDataSource.transaction.mockImplementationOnce(async (callback) =>
        callback(manager),
      );

      const res = await resultService.updateBilateralGeneralInfo(
        resultId,
        dto,
        userTest,
      );

      expect((res as returnFormatService).status).toBe(HttpStatus.OK);
      expect(mockBilateralAccessService.assertCenterWrite).toHaveBeenCalledWith(
        expect.objectContaining({
          id: resultId,
          status_id: ResultStatusData.Editing.value,
        }),
        'general-info',
        userTest,
      );
      expect(manager.update).toHaveBeenCalled();
    });

    it('falsifier (b): a non-admin denial at status 5 returns 403 and never writes — R-2.a/R-2.b', async () => {
      (mockResultRepository.findOne as jest.Mock).mockResolvedValueOnce({
        id: resultId,
        version_id: 1,
        source: SourceEnum.Bilateral,
        title: 'Existing title',
        status_id: ResultStatusData.PendingReview.value,
      });
      mockDataSource.transaction.mockClear();
      mockBilateralAccessService.assertCenterWrite.mockRejectedValueOnce(
        new ForbiddenException(
          `Result ${resultId} is under Science Program review (rule: center).`,
        ),
      );

      const res = await resultService.updateBilateralGeneralInfo(
        resultId,
        dto,
        userTest,
      );

      expect((res as returnFormatService).status).toBe(HttpStatus.FORBIDDEN);
      // The decision now runs before `transaction(` opens at all — a denial must never even
      // start a transaction, not just skip the write inside one.
      expect(mockDataSource.transaction).not.toHaveBeenCalled();
      expect(mockBilateralAccessService.assertCenterWrite).toHaveBeenCalledWith(
        expect.objectContaining({
          id: resultId,
          status_id: ResultStatusData.PendingReview.value,
        }),
        'general-info',
        userTest,
      );
    });

    // Reviewer FAIL (attempt 2): `resolveOrCreateContact` (a write — `ad_users.service.ts`
    // `saveFromADUser`) used to run while building `updates`, BEFORE `assertCenterWrite`. Proves
    // the fix: a denial must be reached before that call, not after it.
    it('falsifier (b) with lead_contact_person_data: a denial never calls resolveOrCreateContact and never opens a transaction', async () => {
      (mockResultRepository.findOne as jest.Mock).mockResolvedValueOnce({
        id: resultId,
        version_id: 1,
        source: SourceEnum.Bilateral,
        title: 'Existing title',
        status_id: ResultStatusData.PendingReview.value,
      });
      mockDataSource.transaction.mockClear();
      mockAdUserService.resolveOrCreateContact.mockClear();
      mockBilateralAccessService.assertCenterWrite.mockRejectedValueOnce(
        new ForbiddenException(
          `Result ${resultId} is under Science Program review (rule: center).`,
        ),
      );

      const res = await resultService.updateBilateralGeneralInfo(
        resultId,
        {
          lead_contact_person_data: { mail: 'someone@cgiar.org' },
        } as any,
        userTest,
      );

      expect((res as returnFormatService).status).toBe(HttpStatus.FORBIDDEN);
      expect(mockAdUserService.resolveOrCreateContact).not.toHaveBeenCalled();
      expect(mockDataSource.transaction).not.toHaveBeenCalled();
    });

    it('falsifier (c): an admin at status 5 succeeds, including a DAC-tag field write — R-3.a', async () => {
      (mockResultRepository.findOne as jest.Mock).mockResolvedValueOnce({
        id: resultId,
        version_id: 1,
        source: SourceEnum.Bilateral,
        title: 'Existing title',
        status_id: ResultStatusData.PendingReview.value,
      });
      const manager = { update: jest.fn().mockResolvedValue({ affected: 1 }) };
      mockDataSource.transaction.mockImplementationOnce(async (callback) =>
        callback(manager),
      );

      const res = await resultService.updateBilateralGeneralInfo(
        resultId,
        { gender_tag_level_id: 2 } as any,
        userTest,
      );

      expect((res as returnFormatService).status).toBe(HttpStatus.OK);
      expect(mockBilateralAccessService.assertCenterWrite).toHaveBeenCalledWith(
        expect.objectContaining({ id: resultId }),
        'general-info',
        userTest,
      );
      expect(manager.update).toHaveBeenCalledWith(
        Result,
        resultId,
        expect.objectContaining({ gender_tag_level_id: 2 }),
      );
    });

    // requirements.md R-4.a: "a result at status 1 (and separately at 8)".
    it('falsifier (a), status 8 (Draft): a non-admin succeeds and writes — R-4.a', async () => {
      (mockResultRepository.findOne as jest.Mock).mockResolvedValueOnce({
        id: resultId,
        version_id: 1,
        source: SourceEnum.Bilateral,
        title: 'Existing title',
        status_id: ResultStatusData.Draft.value,
      });
      const manager = { update: jest.fn().mockResolvedValue({ affected: 1 }) };
      mockDataSource.transaction.mockImplementationOnce(async (callback) =>
        callback(manager),
      );

      const res = await resultService.updateBilateralGeneralInfo(
        resultId,
        dto,
        userTest,
      );

      expect((res as returnFormatService).status).toBe(HttpStatus.OK);
      expect(mockBilateralAccessService.assertCenterWrite).toHaveBeenCalledWith(
        expect.objectContaining({
          id: resultId,
          status_id: ResultStatusData.Draft.value,
        }),
        'general-info',
        userTest,
      );
      expect(manager.update).toHaveBeenCalled();
    });

    // Reviewer FAIL (attempt 1) — `source` was already selected but never checked. Proves the
    // fix: a W1/W2 result gets 400 before the helper is even consulted, and no write happens.
    it('a non-admin on a W1/W2 (SourceEnum.Result) row at status 1 gets 400, with no assertCenterWrite call and no transaction opened', async () => {
      (mockResultRepository.findOne as jest.Mock).mockResolvedValueOnce({
        id: resultId,
        version_id: 1,
        source: SourceEnum.Result,
        title: 'Existing title',
        status_id: ResultStatusData.Editing.value,
      });
      mockDataSource.transaction.mockClear();
      mockBilateralAccessService.assertCenterWrite.mockClear();

      const res = await resultService.updateBilateralGeneralInfo(
        resultId,
        dto,
        userTest,
      );

      expect((res as returnFormatService).status).toBe(HttpStatus.BAD_REQUEST);
      expect((res as returnFormatService).message).toContain(
        'Bilateral result not found',
      );
      expect(
        mockBilateralAccessService.assertCenterWrite,
      ).not.toHaveBeenCalled();
      expect(mockDataSource.transaction).not.toHaveBeenCalled();
    });
  });

  describe('updateBilateralGeneralInfo — BIL-RAU-T-6 (discontinuation answer)', () => {
    const resultId = 5010;

    beforeEach(() => {
      (mockInvestmentDiscontinuedRepo.inactiveData as jest.Mock).mockClear();
      (
        mockInvestmentDiscontinuedRepo.findOneDiscontinuedOption as jest.Mock
      ).mockClear();
      (
        mockInvestmentDiscontinuedRepo.updateDiscontinuedOption as jest.Mock
      ).mockClear();
      (
        mockInvestmentDiscontinuedRepo.saveDiscontinuedOption as jest.Mock
      ).mockClear();
      (mockInnovationMergeSplitRepo.replaceForResult as jest.Mock).mockClear();
      mockDataSource.transaction.mockClear();
      mockBilateralAccessService.assertCenterWrite.mockClear();
      mockBilateralAccessService.assertCenterWrite.mockResolvedValue(undefined);
    });

    it('falsifier (a): a title-only payload on a stored-4 result never touches discontinuation and carries no status_id/is_discontinued in updates', async () => {
      (mockResultRepository.findOne as jest.Mock).mockResolvedValueOnce({
        id: resultId,
        version_id: 1,
        source: SourceEnum.Bilateral,
        title: 'Existing title',
        status_id: ResultStatusData.Discontinued.value, // 4
        result_type_id: ResultTypeEnum.INNOVATION_DEVELOPMENT, // 7
      });
      const manager = { update: jest.fn().mockResolvedValue({ affected: 1 }) };
      mockDataSource.transaction.mockImplementationOnce(async (callback) =>
        callback(manager),
      );

      const res = await resultService.updateBilateralGeneralInfo(
        resultId,
        { title: 'A brand new title' } as any,
        userTest,
      );

      expect((res as returnFormatService).status).toBe(HttpStatus.OK);
      expect(
        mockInvestmentDiscontinuedRepo.inactiveData,
      ).not.toHaveBeenCalled();
      expect(
        mockInnovationMergeSplitRepo.replaceForResult,
      ).not.toHaveBeenCalled();
      expect(manager.update).toHaveBeenCalledWith(
        Result,
        resultId,
        expect.not.objectContaining({
          status_id: expect.anything(),
          is_discontinued: expect.anything(),
        }),
      );
      const updatesArg = (manager.update as jest.Mock).mock.calls[0][2];
      expect(updatesArg).not.toHaveProperty('status_id');
      expect(updatesArg).not.toHaveProperty('is_discontinued');
    });

    it('falsifier (b): { is_discontinued: true, discontinued_options: [1 ticked] } only is accepted (200, not 400), status becomes 4, and the helper runs with the transaction manager', async () => {
      (mockResultRepository.findOne as jest.Mock).mockResolvedValueOnce({
        id: resultId,
        version_id: 1,
        source: SourceEnum.Bilateral,
        title: 'Existing title',
        status_id: ResultStatusData.Editing.value, // 1
        result_type_id: ResultTypeEnum.INNOVATION_DEVELOPMENT, // 7
      });
      const manager = { update: jest.fn().mockResolvedValue({ affected: 1 }) };
      mockDataSource.transaction.mockImplementationOnce(async (callback) =>
        callback(manager),
      );

      const res = await resultService.updateBilateralGeneralInfo(
        resultId,
        {
          is_discontinued: true,
          discontinued_options: [
            { investment_discontinued_option_id: 21, is_active: true },
          ],
        } as any,
        userTest,
      );

      expect((res as returnFormatService).status).toBe(HttpStatus.OK);
      expect((res as returnFormatService).message).not.toContain(
        'Nothing was saved',
      );
      expect(manager.update).toHaveBeenCalledWith(
        Result,
        resultId,
        expect.objectContaining({
          is_discontinued: true,
          status_id: ResultStatusData.Discontinued.value, // 4
        }),
      );
      expect(mockInvestmentDiscontinuedRepo.inactiveData).toHaveBeenCalledWith(
        [21],
        resultId,
        userTest.id,
        manager,
      );
      expect(
        mockInnovationMergeSplitRepo.replaceForResult,
      ).toHaveBeenCalledWith(resultId, [], userTest.id, manager);
      const response = (res as returnFormatService).response;
      expect(response.status_id).toBe(ResultStatusData.Discontinued.value);
      expect(response.is_discontinued).toBe(true);
    });

    it('falsifier (c): { is_discontinued: false } on a result stored at status 6 leaves status_id at 6', async () => {
      (mockResultRepository.findOne as jest.Mock).mockResolvedValueOnce({
        id: resultId,
        version_id: 1,
        source: SourceEnum.Bilateral,
        title: 'Existing title',
        status_id: ResultStatusData.Approved.value, // 6
        result_type_id: ResultTypeEnum.INNOVATION_USE, // 2
      });
      const manager = { update: jest.fn().mockResolvedValue({ affected: 1 }) };
      mockDataSource.transaction.mockImplementationOnce(async (callback) =>
        callback(manager),
      );

      const res = await resultService.updateBilateralGeneralInfo(
        resultId,
        { is_discontinued: false } as any,
        userTest,
      );

      expect((res as returnFormatService).status).toBe(HttpStatus.OK);
      expect(manager.update).toHaveBeenCalledWith(
        Result,
        resultId,
        expect.objectContaining({
          is_discontinued: false,
          status_id: ResultStatusData.Approved.value, // unchanged: 6
        }),
      );
    });

    it('falsifier (d): a type-5 result with is_discontinued: true never calls the helper and leaves status untouched', async () => {
      (mockResultRepository.findOne as jest.Mock).mockResolvedValueOnce({
        id: resultId,
        version_id: 1,
        source: SourceEnum.Bilateral,
        title: 'Existing title',
        status_id: ResultStatusData.Editing.value, // 1
        result_type_id: ResultTypeEnum.CAPACITY_SHARING_FOR_DEVELOPMENT, // 5
      });

      const res = await resultService.updateBilateralGeneralInfo(
        resultId,
        { is_discontinued: true } as any,
        userTest,
      );

      expect((res as returnFormatService).status).toBe(HttpStatus.OK);
      expect((res as returnFormatService).message).toBe('No changes to apply.');
      expect(mockDataSource.transaction).not.toHaveBeenCalled();
      expect(
        mockInvestmentDiscontinuedRepo.inactiveData,
      ).not.toHaveBeenCalled();
      expect(
        mockInnovationMergeSplitRepo.replaceForResult,
      ).not.toHaveBeenCalled();
    });

    it('falsifier (e): a non-admin denial at status 5 returns 403 and never writes the answer', async () => {
      (mockResultRepository.findOne as jest.Mock).mockResolvedValueOnce({
        id: resultId,
        version_id: 1,
        source: SourceEnum.Bilateral,
        title: 'Existing title',
        status_id: ResultStatusData.PendingReview.value, // 5
        result_type_id: ResultTypeEnum.INNOVATION_DEVELOPMENT, // 7
      });
      mockBilateralAccessService.assertCenterWrite.mockRejectedValueOnce(
        new ForbiddenException(
          `Result ${resultId} is under Science Program review (rule: center).`,
        ),
      );

      const res = await resultService.updateBilateralGeneralInfo(
        resultId,
        {
          is_discontinued: true,
          discontinued_options: [
            { investment_discontinued_option_id: 21, is_active: true },
          ],
        } as any,
        userTest,
      );

      expect((res as returnFormatService).status).toBe(HttpStatus.FORBIDDEN);
      expect(mockDataSource.transaction).not.toHaveBeenCalled();
      expect(
        mockInvestmentDiscontinuedRepo.inactiveData,
      ).not.toHaveBeenCalled();
    });

    it('falsifier (f): the helper throwing inside the transaction rejects the transaction, and the response is an error, not a 200', async () => {
      (mockResultRepository.findOne as jest.Mock).mockResolvedValueOnce({
        id: resultId,
        version_id: 1,
        source: SourceEnum.Bilateral,
        title: 'Existing title',
        status_id: ResultStatusData.Editing.value, // 1
        result_type_id: ResultTypeEnum.INNOVATION_DEVELOPMENT, // 7
      });
      const manager = { update: jest.fn().mockResolvedValue({ affected: 1 }) };
      mockDataSource.transaction.mockImplementationOnce(async (callback) =>
        callback(manager),
      );
      (
        mockInvestmentDiscontinuedRepo.inactiveData as jest.Mock
      ).mockRejectedValueOnce(new Error('boom'));
      const warnSpy = jest.spyOn((resultService as any)._logger, 'warn');

      const res = await resultService.updateBilateralGeneralInfo(
        resultId,
        {
          is_discontinued: true,
          discontinued_options: [
            { investment_discontinued_option_id: 21, is_active: true },
          ],
        } as any,
        userTest,
      );

      // The mocked manager.update() "succeeding" before the throw is not evidence of a partial
      // commit — TypeORM's real transaction rolls both statements back together because they
      // share the same `manager`. What this test proves at this seam: the helper's failure
      // propagates out of the transaction callback as a rejection, so the overall call reports
      // an error rather than "General info updated successfully."
      expect((res as returnFormatService).status).not.toBe(HttpStatus.OK);
      expect((res as returnFormatService).message).not.toContain(
        'General info updated successfully',
      );
      expect(manager.update).toHaveBeenCalledWith(
        Result,
        resultId,
        expect.objectContaining({ is_discontinued: true }),
      );
      // Direct rejection check on the transaction's own returned promise — by the time `res`
      // resolves, the service has already caught it (that's how `res` got its error status), but
      // the promise itself settled as a rejection, which is the atomicity guarantee this test is
      // about: both writes lived inside a callback that failed as a whole.
      await expect(
        mockDataSource.transaction.mock.results[0].value,
      ).rejects.toThrow('boom');
      // design.md §9 Observability: warn, no payload bodies or reasons in the message.
      expect(warnSpy).toHaveBeenCalledTimes(1);
      const warnMessage = warnSpy.mock.calls[0][0] as string;
      expect(warnMessage).toContain(`result ${resultId}`);
      expect(warnMessage).not.toMatch(
        /discontinued_options|investment_discontinued_option_id/,
      );
    });

    it('falsifier (g): is_discontinued true with discontinued_options missing returns 400 "Please provide a reason.", no repo write, no transaction', async () => {
      (mockResultRepository.findOne as jest.Mock).mockResolvedValueOnce({
        id: resultId,
        version_id: 1,
        source: SourceEnum.Bilateral,
        title: 'Existing title',
        status_id: ResultStatusData.Editing.value, // 1
        result_type_id: ResultTypeEnum.INNOVATION_DEVELOPMENT, // 7
      });

      const res = await resultService.updateBilateralGeneralInfo(
        resultId,
        { is_discontinued: true } as any,
        userTest,
      );

      expect((res as returnFormatService).status).toBe(HttpStatus.BAD_REQUEST);
      expect((res as returnFormatService).message).toBe(
        'Please provide a reason.',
      );
      expect(mockDataSource.transaction).not.toHaveBeenCalled();
      expect(
        mockInvestmentDiscontinuedRepo.inactiveData,
      ).not.toHaveBeenCalled();
    });

    it('falsifier (g): is_discontinued true with discontinued_options: [] returns the same 400, no repo write, no transaction', async () => {
      (mockResultRepository.findOne as jest.Mock).mockResolvedValueOnce({
        id: resultId,
        version_id: 1,
        source: SourceEnum.Bilateral,
        title: 'Existing title',
        status_id: ResultStatusData.Editing.value, // 1
        result_type_id: ResultTypeEnum.INNOVATION_USE, // 2
      });

      const res = await resultService.updateBilateralGeneralInfo(
        resultId,
        { is_discontinued: true, discontinued_options: [] } as any,
        userTest,
      );

      expect((res as returnFormatService).status).toBe(HttpStatus.BAD_REQUEST);
      expect((res as returnFormatService).message).toBe(
        'Please provide a reason.',
      );
      expect(mockDataSource.transaction).not.toHaveBeenCalled();
      expect(
        mockInvestmentDiscontinuedRepo.inactiveData,
      ).not.toHaveBeenCalled();
    });

    it('falsifier (g): is_discontinued false with no reasons is still accepted (200)', async () => {
      (mockResultRepository.findOne as jest.Mock).mockResolvedValueOnce({
        id: resultId,
        version_id: 1,
        source: SourceEnum.Bilateral,
        title: 'Existing title',
        status_id: ResultStatusData.Approved.value, // 6
        result_type_id: ResultTypeEnum.INNOVATION_DEVELOPMENT, // 7
      });
      const manager = { update: jest.fn().mockResolvedValue({ affected: 1 }) };
      mockDataSource.transaction.mockImplementationOnce(async (callback) =>
        callback(manager),
      );

      const res = await resultService.updateBilateralGeneralInfo(
        resultId,
        { is_discontinued: false } as any,
        userTest,
      );

      expect((res as returnFormatService).status).toBe(HttpStatus.OK);
      expect(manager.update).toHaveBeenCalledWith(
        Result,
        resultId,
        expect.objectContaining({ is_discontinued: false }),
      );
    });
  });

  // BIL-RTE-T-2 forward pointer — Minimum Data Standard fields (`result.description`) are
  // Center-reported data, the same column `general-info` writes, so this endpoint gets the same
  // decision (labelled 'data-standard', matching the route `review-update/data-standard/:id`).
  // The platform-admin gate a few lines above (P2-3154 BR1) already guarantees `user` is an
  // admin here, so this call is belt-and-suspenders — its purpose is retiring the last remaining
  // caller of the old status-inverted validator.
  describe('updateBilateralResultReview — BIL-RTE-T-2 data-standard wiring', () => {
    it('calls assertCenterWrite with the loaded result and the data-standard label', async () => {
      const mockResult = {
        id: 100,
        status_id: ResultStatusData.PendingReview.value,
        source: SourceEnum.Bilateral,
        is_active: true,
        result_type_id: ResultTypeEnum.POLICY_CHANGE,
      };
      const mockCommonFields = {
        id: 100,
        status_id: ResultStatusData.PendingReview.value,
        source: SourceEnum.Bilateral,
        result_description: 'Original description',
        result_type_id: ResultTypeEnum.POLICY_CHANGE,
      };
      mockDataSource.transaction.mockImplementationOnce(async (callback) => {
        const manager = {
          findOne: jest.fn().mockResolvedValueOnce(mockResult),
          update: jest.fn(),
          create: jest.fn(),
          save: jest.fn().mockResolvedValueOnce({ id: 1 }),
        };
        return callback(manager);
      });
      (
        mockResultRepository.getCommonFieldsBilateralResultById as jest.Mock
      ).mockResolvedValueOnce(mockCommonFields);
      (
        mockContributorsPartnersService.updatePartnersV2 as jest.Mock
      ).mockResolvedValueOnce({ status: HttpStatus.OK, response: {} });

      const res = await resultService.updateBilateralResultReview(
        100,
        {
          commonFields: {
            id: 100,
            result_type_id: ResultTypeEnum.POLICY_CHANGE,
          },
          contributingCenters: [{ code: '1' }] as any,
          updateExplanation: 'Updated centers',
        } as ReviewUpdateDto,
        userTest,
      );

      expect((res as returnFormatService).status).toBe(HttpStatus.OK);
      expect(mockBilateralAccessService.assertCenterWrite).toHaveBeenCalledWith(
        expect.objectContaining({
          id: 100,
          status_id: ResultStatusData.PendingReview.value,
        }),
        'data-standard',
        userTest,
      );
    });

    it('returns 400 "Bilateral result not found" when the result cannot be loaded, without opening a transaction', async () => {
      (
        mockResultRepository.getCommonFieldsBilateralResultById as jest.Mock
      ).mockResolvedValueOnce(null);
      mockDataSource.transaction.mockClear();

      const res = await resultService.updateBilateralResultReview(
        999,
        { commonFields: { id: 999 } } as ReviewUpdateDto,
        userTest,
      );

      expect((res as returnFormatService).status).toBe(HttpStatus.BAD_REQUEST);
      expect((res as returnFormatService).message).toContain(
        'Bilateral result not found',
      );
      expect(mockDataSource.transaction).not.toHaveBeenCalled();
    });

    // Reviewer FAIL (attempt 1) — `getCommonFieldsBilateralResultById`'s SQL filters only
    // `r.id = ? AND r.is_active = 1`, not `source`. Proves the widened check: a W1/W2 row (this
    // endpoint is only reachable by an admin, per the gate above, but the source gap is real
    // regardless of who calls it) gets 400, no helper call, no transaction.
    it('a W1/W2 (SourceEnum.Result) row gets 400, with no assertCenterWrite call and no transaction opened', async () => {
      (
        mockResultRepository.getCommonFieldsBilateralResultById as jest.Mock
      ).mockResolvedValueOnce({
        id: 101,
        status_id: ResultStatusData.Editing.value,
        source: SourceEnum.Result,
        result_type_id: ResultTypeEnum.POLICY_CHANGE,
      });
      mockDataSource.transaction.mockClear();
      mockBilateralAccessService.assertCenterWrite.mockClear();

      const res = await resultService.updateBilateralResultReview(
        101,
        { commonFields: { id: 101 } } as ReviewUpdateDto,
        userTest,
      );

      expect((res as returnFormatService).status).toBe(HttpStatus.BAD_REQUEST);
      expect((res as returnFormatService).message).toContain(
        'Bilateral result not found',
      );
      expect(
        mockBilateralAccessService.assertCenterWrite,
      ).not.toHaveBeenCalled();
      expect(mockDataSource.transaction).not.toHaveBeenCalled();
    });
  });

  // BIL-RTE-T-2 — design.md §5.1: "consult the helper only when the result is bilateral" (v1
  // geography entry, falsifier case (d)). `saveGeoScope` itself is the shared W1/W2 method and is
  // deliberately not touched (design §5.1: "never in the shared method").
  describe('assertGeographyCenterWrite — BIL-RTE-T-2 (design.md §5.1, case (d))', () => {
    it('case (d): a non-bilateral result never consults the helper', async () => {
      (mockResultRepository.findOne as jest.Mock).mockResolvedValueOnce({
        id: 700,
        source: SourceEnum.Result,
        status_id: ResultStatusData.PendingReview.value,
      });

      await resultService.assertGeographyCenterWrite(700, userTest);

      expect(
        mockBilateralAccessService.assertCenterWrite,
      ).not.toHaveBeenCalled();
    });

    it('a not-found result never consults the helper', async () => {
      (mockResultRepository.findOne as jest.Mock).mockResolvedValueOnce(null);

      await resultService.assertGeographyCenterWrite(701, userTest);

      expect(
        mockBilateralAccessService.assertCenterWrite,
      ).not.toHaveBeenCalled();
    });

    it('a bilateral result consults the helper with the geography label', async () => {
      (mockResultRepository.findOne as jest.Mock).mockResolvedValueOnce({
        id: 702,
        source: SourceEnum.Bilateral,
        status_id: ResultStatusData.PendingReview.value,
      });

      await resultService.assertGeographyCenterWrite(702, userTest);

      expect(mockBilateralAccessService.assertCenterWrite).toHaveBeenCalledWith(
        expect.objectContaining({
          id: 702,
          status_id: ResultStatusData.PendingReview.value,
        }),
        'geography',
        userTest,
      );
    });

    it('propagates a denial from the helper', async () => {
      (mockResultRepository.findOne as jest.Mock).mockResolvedValueOnce({
        id: 703,
        source: SourceEnum.Bilateral,
        status_id: ResultStatusData.PendingReview.value,
      });
      mockBilateralAccessService.assertCenterWrite.mockRejectedValueOnce(
        new ForbiddenException(
          'Result 703 is under Science Program review (rule: center).',
        ),
      );

      await expect(
        resultService.assertGeographyCenterWrite(703, userTest),
      ).rejects.toThrow(ForbiddenException);
    });
  });

  describe('getAllInstitutions', () => {
    it('should return all institutions successfully', async () => {
      const mockInstitutions = [
        { institutions_id: 1, name: 'Institution 1' },
        { institutions_id: 2, name: 'Institution 2' },
      ];
      (
        mockClarisaInstitutionsRepository.getAllInstitutions as jest.Mock
      ).mockResolvedValueOnce(mockInstitutions);

      const res = await resultService.getAllInstitutions();
      expect((res as returnFormatService).status).toBe(HttpStatus.OK);
      expect((res as returnFormatService).response).toEqual(mockInstitutions);
    });

    it('should return error when no institutions found', async () => {
      (
        mockClarisaInstitutionsRepository.getAllInstitutions as jest.Mock
      ).mockResolvedValueOnce([]);

      const res = await resultService.getAllInstitutions();
      expect((res as returnFormatService).status).toBe(HttpStatus.NOT_FOUND);
    });
  });

  describe('getChildlessInstitutionTypes', () => {
    it('should return childless institution types successfully', async () => {
      const mockTypes = [
        { institutions_type_id: 1, name: 'Type 1' },
        { institutions_type_id: 2, name: 'Type 2' },
      ];
      (
        mockClarisaInstitutionsTypeRepository.getChildlessInstitutionTypes as jest.Mock
      ).mockResolvedValueOnce(mockTypes);

      const res = await resultService.getChildlessInstitutionTypes();
      expect((res as returnFormatService).status).toBe(HttpStatus.OK);
      expect((res as returnFormatService).response).toEqual(mockTypes);
    });
  });

  describe('getAllInstitutionsType', () => {
    it('should return all institution types successfully', async () => {
      const mockTypes = [
        { institutions_type_id: 1, name: 'Type 1' },
        { institutions_type_id: 2, name: 'Type 2' },
      ];
      (
        mockClarisaInstitutionsTypeRepository.getInstitutionsType as jest.Mock
      ).mockResolvedValueOnce(mockTypes);

      const res = await resultService.getAllInstitutionsType();
      expect((res as returnFormatService).status).toBe(HttpStatus.OK);
      expect((res as returnFormatService).response).toEqual(mockTypes);
    });

    it('should return error when no institution types found', async () => {
      (
        mockClarisaInstitutionsTypeRepository.getInstitutionsType as jest.Mock
      ).mockResolvedValueOnce([]);

      const res = await resultService.getAllInstitutionsType();
      expect((res as returnFormatService).status).toBe(HttpStatus.NOT_FOUND);
    });

    it('should call with legacy parameter', async () => {
      const mockTypes = [{ institutions_type_id: 1, name: 'Type 1' }];
      (
        mockClarisaInstitutionsTypeRepository.getInstitutionsType as jest.Mock
      ).mockResolvedValueOnce(mockTypes);

      const res = await resultService.getAllInstitutionsType(true);
      expect((res as returnFormatService).status).toBe(HttpStatus.OK);
      expect(
        mockClarisaInstitutionsTypeRepository.getInstitutionsType,
      ).toHaveBeenCalledWith(true);
    });
  });

  describe('findForElasticSearch', () => {
    it('should call elastic service with correct parameters', async () => {
      const documentName = 'results';
      const id = '123';
      (
        mockElasticService.findForElasticSearch as jest.Mock
      ).mockResolvedValueOnce({ hits: [] });

      await resultService.findForElasticSearch(documentName, id);
      expect(mockElasticService.findForElasticSearch).toHaveBeenCalledWith(
        documentName,
        id,
      );
    });

    it('should call elastic service without id', async () => {
      const documentName = 'results';
      (
        mockElasticService.findForElasticSearch as jest.Mock
      ).mockResolvedValueOnce({ hits: [] });

      await resultService.findForElasticSearch(documentName);
      expect(mockElasticService.findForElasticSearch).toHaveBeenCalledWith(
        documentName,
        undefined,
      );
    });
  });

  describe('findAllSimplified', () => {
    it('should return simplified results successfully', async () => {
      const mockResults = [{ id: 1, title: 'Result 1' }];
      (mockResultRepository.resultsForElasticSearch as jest.Mock) = jest
        .fn()
        .mockResolvedValueOnce(mockResults);

      const res = await resultService.findAllSimplified();
      expect((res as returnFormatService).status).toBe(HttpStatus.OK);
      expect((res as returnFormatService).response).toEqual(mockResults);
    });

    it('should call with id and allowDeleted parameters', async () => {
      const mockResults = [{ id: 1, title: 'Result 1' }];
      (mockResultRepository.resultsForElasticSearch as jest.Mock) = jest
        .fn()
        .mockResolvedValueOnce(mockResults);

      await resultService.findAllSimplified('123', true);
      expect(mockResultRepository.resultsForElasticSearch).toHaveBeenCalledWith(
        '123',
        true,
      );
    });
  });

  describe('getGeoScope', () => {
    it('should return geo scope successfully', async () => {
      const mockResult = {
        id: 100,
        geographic_scope_id: 1,
        has_countries: true,
        has_regions: true,
      };
      const mockRegions = [{ region_id: 1 }];
      const mockCountries = [{ country_id: 1 }];

      (mockResultRepository.getResultById as jest.Mock).mockReset();
      (mockResultRepository.getResultById as jest.Mock).mockResolvedValueOnce(
        mockResult,
      );
      (
        mockResultRegionRepository.getResultRegionByResultId as jest.Mock
      ).mockResolvedValueOnce(mockRegions);
      (
        mockResultCountryRepository.getResultCountriesByResultId as jest.Mock
      ).mockResolvedValueOnce(mockCountries);
      (
        mockResultsKnowledgeProductRepository.findOneBy as jest.Mock
      ).mockResolvedValueOnce(null);

      const res = await resultService.getGeoScope(100);
      expect((res as returnFormatService).status).toBe(HttpStatus.OK);
      expect((res as returnFormatService).response.geo_scope_id).toBe(1);
      expect((res as returnFormatService).response.regions).toEqual(
        mockRegions,
      );
      expect((res as returnFormatService).response.countries).toEqual(
        mockCountries,
      );
    });

    it('should return error when result not found', async () => {
      (mockResultRepository.getResultById as jest.Mock).mockReset();
      (mockResultRepository.getResultById as jest.Mock).mockResolvedValueOnce(
        null,
      );

      const res = await resultService.getGeoScope(100);
      expect((res as returnFormatService).status).toBe(HttpStatus.NOT_FOUND);
      expect((res as returnFormatService).message).toBe('Results Not Found');
    });

    it('should handle geographic_scope_id 3 and 4 as scope 3', async () => {
      const mockResult = {
        id: 100,
        geographic_scope_id: 3,
        has_countries: true,
        has_regions: true,
      };
      (mockResultRepository.getResultById as jest.Mock).mockReset();
      (mockResultRepository.getResultById as jest.Mock).mockResolvedValueOnce(
        mockResult,
      );
      (
        mockResultRegionRepository.getResultRegionByResultId as jest.Mock
      ).mockResolvedValueOnce([]);
      (
        mockResultCountryRepository.getResultCountriesByResultId as jest.Mock
      ).mockResolvedValueOnce([]);
      (
        mockResultsKnowledgeProductRepository.findOneBy as jest.Mock
      ).mockResolvedValueOnce(null);

      const res = await resultService.getGeoScope(100);
      expect((res as returnFormatService).response.geo_scope_id).toBe(3);
    });

    it('should handle geographic_scope_id 50', async () => {
      const mockResult = {
        id: 100,
        geographic_scope_id: 50,
        has_countries: true,
        has_regions: true,
      };
      (mockResultRepository.getResultById as jest.Mock).mockReset();
      (mockResultRepository.getResultById as jest.Mock).mockResolvedValueOnce(
        mockResult,
      );
      (
        mockResultRegionRepository.getResultRegionByResultId as jest.Mock
      ).mockResolvedValueOnce([]);
      (
        mockResultCountryRepository.getResultCountriesByResultId as jest.Mock
      ).mockResolvedValueOnce([]);
      (
        mockResultsKnowledgeProductRepository.findOneBy as jest.Mock
      ).mockResolvedValueOnce(null);

      const res = await resultService.getGeoScope(100);
      expect((res as returnFormatService).response.geo_scope_id).toBe(50);
    });
  });

  describe('getCenters', () => {
    it('should return centers successfully', async () => {
      const mockCenters = [
        { id: 1, code: 'CT01', name: 'Center 1', acronym: 'C1' },
        { id: 2, code: 'CT02', name: 'Center 2', acronym: 'C2' },
      ];
      (
        mockResultsCenterRepository.getAllResultsCenterByResultId as jest.Mock
      ).mockResolvedValueOnce(mockCenters);

      const res = await resultService.getCenters(100);
      expect(res.statusCode).toBe(HttpStatus.OK);
      expect(res.response).toEqual(mockCenters);
      expect(res.message).toBe('Successful response');
    });
  });

  describe('getPendingReviewCount', () => {
    it('should return pending review count successfully', async () => {
      const mockCount = [
        {
          center_id: 1,
          center_name: 'Center 1',
          pending_count: 5,
        },
      ];
      (
        mockResultRepository.getPendingReviewCountByProgram as jest.Mock
      ).mockResolvedValueOnce(mockCount);

      const res = await resultService.getPendingReviewCount('CRP1');
      expect((res as returnFormatService).status).toBe(HttpStatus.OK);
      expect((res as returnFormatService).response).toBeDefined();
    });

    it('should return error when programId is empty', async () => {
      const res = await resultService.getPendingReviewCount('');
      expect((res as returnFormatService).status).toBe(HttpStatus.BAD_REQUEST);
      expect((res as returnFormatService).message).toContain('required');
    });

    it('should handle invalid result format', async () => {
      (
        mockResultRepository.getPendingReviewCountByProgram as jest.Mock
      ).mockResolvedValueOnce(null);

      const res = await resultService.getPendingReviewCount('CRP1');
      expect((res as returnFormatService).status).toBe(HttpStatus.OK);
      expect((res as returnFormatService).response.total_pending_review).toBe(
        0,
      );
    });

    it('should normalize programId to uppercase', async () => {
      const mockCount = [];
      (
        mockResultRepository.getPendingReviewCountByProgram as jest.Mock
      ).mockResolvedValueOnce(mockCount);

      await resultService.getPendingReviewCount('crp1');
      expect(
        mockResultRepository.getPendingReviewCountByProgram,
      ).toHaveBeenCalledWith('CRP1');
    });
  });

  describe('updateBilateralResultReview - additional edge cases', () => {
    const mockResult = {
      id: 100,
      status_id: ResultStatusData.PendingReview.value,
      source: SourceEnum.Bilateral,
      is_active: true,
      result_type_id: ResultTypeEnum.POLICY_CHANGE,
    };

    const mockCommonFields = {
      id: 100,
      source: SourceEnum.Bilateral,
      result_description: 'Original description',
      result_type_id: ResultTypeEnum.POLICY_CHANGE,
    };

    /**
     * P2-3154 BR1 — the MDS lock is now enforced on the server, not only hidden in the UI.
     * A reviewer who is not a platform admin gets a 403 before anything is read or written;
     * the ToC-metadata endpoint stays open to SP Leaders (AC2) and is not touched by this gate.
     */
    it('refuses a non-admin reviewer with 403 before touching anything (P2-3154 BR1)', async () => {
      mockRoleByUserRepository.isUserAdmin.mockResolvedValueOnce(false);
      (
        mockResultRepository.getCommonFieldsBilateralResultById as jest.Mock
      ).mockClear();
      mockDataSource.transaction.mockClear();

      const res = await resultService.updateBilateralResultReview(
        100,
        { commonFields: { id: 100 } } as ReviewUpdateDto,
        userTest,
      );

      expect((res as returnFormatService).status).toBe(HttpStatus.FORBIDDEN);
      expect(
        mockResultRepository.getCommonFieldsBilateralResultById,
      ).not.toHaveBeenCalled();
      expect(mockDataSource.transaction).not.toHaveBeenCalled();
    });

    it('should successfully update contributingCenters', async () => {
      const reviewUpdateDto: ReviewUpdateDto = {
        commonFields: {
          id: 100,
          result_type_id: ResultTypeEnum.POLICY_CHANGE,
        },
        contributingCenters: [{ code: '1' }] as any,
        updateExplanation: 'Updated centers',
      };

      mockDataSource.transaction.mockImplementationOnce(async (callback) => {
        const manager = {
          findOne: jest.fn().mockResolvedValueOnce(mockResult),
          update: jest.fn(),
          create: jest.fn(),
          save: jest.fn().mockResolvedValueOnce({ id: 1 }),
        };
        return callback(manager);
      });

      (
        mockResultRepository.getCommonFieldsBilateralResultById as jest.Mock
      ).mockResolvedValueOnce(mockCommonFields);
      (
        mockContributorsPartnersService.updatePartnersV2 as jest.Mock
      ).mockResolvedValueOnce({
        status: HttpStatus.OK,
        response: {},
      });

      const res = await resultService.updateBilateralResultReview(
        100,
        reviewUpdateDto,
        userTest,
      );
      expect((res as returnFormatService).status).toBe(HttpStatus.OK);
      expect(
        mockContributorsPartnersService.updatePartnersV2,
      ).toHaveBeenCalled();
      // Night sweep 2026-09-23, D-2: the drawer omits centres it could not resolve; the reviewer path
      // asks the writer to leave them untouched. Control negative: without the option this fails.
      const call = (
        mockContributorsPartnersService.updatePartnersV2 as jest.Mock
      ).mock.calls.at(-1);
      expect(call[3]).toEqual({ preserveCentersWhenAbsent: true });
    });

    /**
     * 🛑 THE REVIEWER MUST NOT WIPE THE REPORTER'S ANSWER. `is_attending_for_organization` used to be
     * hardcoded to false in the Capacity Sharing branch, so every "Save changes" a reviewer pressed
     * erased an answer the reporter had given — and the completion check requires it, so the section
     * stopped being green with nothing on screen to explain why.
     */
    describe('Capacity Sharing review must preserve what the reporter answered', () => {
      const capdevReview = {
        commonFields: {
          id: 100,
          result_type_id: ResultTypeEnum.CAPACITY_SHARING_FOR_DEVELOPMENT,
        },
        resultTypeResponse: { female_using: 4, male_using: 6 },
      } as unknown as ReviewUpdateDto;

      const withStoredAttending = (stored: boolean | null) => {
        const repo = {
          findOne: jest
            .fn()
            .mockResolvedValue(
              stored === null
                ? null
                : { is_attending_for_organization: stored },
            ),
          save: jest.fn(),
          create: jest.fn(),
        };
        (resultService as any)._dataSource = {
          ...mockDataSource,
          getRepository: jest.fn().mockReturnValue(repo),
        };
        return repo;
      };

      beforeEach(() => {
        (mockSummaryService.saveCapacityDevelopents as jest.Mock).mockClear();
      });

      it('keeps a stored "Yes" instead of overwriting it with false', async () => {
        withStoredAttending(true);

        await (resultService as any)._handleResultTypeUpdate(
          ResultTypeEnum.CAPACITY_SHARING_FOR_DEVELOPMENT,
          100,
          capdevReview,
          userTest,
        );

        const [dto] = (mockSummaryService.saveCapacityDevelopents as jest.Mock)
          .mock.calls[0];
        expect(dto.is_attending_for_organization).toBe(true);
      });

      it('does not blank the organizations: institutions never reaches the DTO', async () => {
        withStoredAttending(true);

        await (resultService as any)._handleResultTypeUpdate(
          ResultTypeEnum.CAPACITY_SHARING_FOR_DEVELOPMENT,
          100,
          capdevReview,
          userTest,
        );

        const [dto] = (mockSummaryService.saveCapacityDevelopents as jest.Mock)
          .mock.calls[0];
        // Sending nothing states the intent: the reviewer does not touch them. (Night sweep
        // 2026-09-23, R-1: an empty array would NOT be harmless — the writer's `else` clears all.)
        expect(dto.institutions).toBeUndefined();
      });

      it('asks the writer to preserve the absent organizations (R-1, night sweep 2026-09-23)', async () => {
        withStoredAttending(true);

        await (resultService as any)._handleResultTypeUpdate(
          ResultTypeEnum.CAPACITY_SHARING_FOR_DEVELOPMENT,
          100,
          capdevReview,
          userTest,
        );

        const [, , , options] = (
          mockSummaryService.saveCapacityDevelopents as jest.Mock
        ).mock.calls[0];
        expect(options).toEqual({ preserveInstitutionsWhenAbsent: true });
      });

      it("lets the reviewer's own answer win when the payload carries one", async () => {
        withStoredAttending(true);

        await (resultService as any)._handleResultTypeUpdate(
          ResultTypeEnum.CAPACITY_SHARING_FOR_DEVELOPMENT,
          100,
          {
            ...capdevReview,
            resultTypeResponse: {
              female_using: 4,
              is_attending_for_organization: false,
            },
          } as unknown as ReviewUpdateDto,
          userTest,
        );

        const [dto] = (mockSummaryService.saveCapacityDevelopents as jest.Mock)
          .mock.calls[0];
        expect(dto.is_attending_for_organization).toBe(false);
      });

      it('falls back to false when nothing is stored yet', async () => {
        withStoredAttending(null);

        await (resultService as any)._handleResultTypeUpdate(
          ResultTypeEnum.CAPACITY_SHARING_FOR_DEVELOPMENT,
          100,
          capdevReview,
          userTest,
        );

        const [dto] = (mockSummaryService.saveCapacityDevelopents as jest.Mock)
          .mock.calls[0];
        expect(dto.is_attending_for_organization).toBe(false);
      });
    });

    it('should successfully update evidence', async () => {
      const reviewUpdateDto: ReviewUpdateDto = {
        commonFields: {
          id: 100,
          result_type_id: ResultTypeEnum.POLICY_CHANGE,
        },
        evidence: [
          {
            id: '12',
            link: 'https://example.com',
            is_sharepoint: 0,
          },
        ],
        updateExplanation: 'Updated evidence',
      };

      mockDataSource.transaction.mockImplementationOnce(async (callback) => {
        const manager = {
          findOne: jest.fn().mockResolvedValueOnce(mockResult),
          update: jest.fn(),
          create: jest.fn(),
          save: jest.fn().mockResolvedValueOnce({ id: 1 }),
        };
        return callback(manager);
      });

      (
        mockResultRepository.getCommonFieldsBilateralResultById as jest.Mock
      ).mockResolvedValueOnce(mockCommonFields);
      (
        mockEvidencesService.updateEvidencesPartial as jest.Mock
      ).mockResolvedValueOnce({
        status: HttpStatus.OK,
        response: {},
      });

      const res = await resultService.updateBilateralResultReview(
        100,
        reviewUpdateDto,
        userTest,
      );

      expect((res as returnFormatService).status).toBe(HttpStatus.OK);
      expect(mockEvidencesService.updateEvidencesPartial).toHaveBeenCalled();
      expect(mockEvidencesService.create).not.toHaveBeenCalled();
    });

    it('should successfully update contributingInitiatives', async () => {
      const reviewUpdateDto: ReviewUpdateDto = {
        commonFields: {
          id: 100,
          result_type_id: ResultTypeEnum.POLICY_CHANGE,
        },
        contributingInitiatives: {
          accepted_contributing_initiatives: [{ id: 2 }],
          pending_contributing_initiatives: [],
        },
        updateExplanation: 'Updated initiatives',
      };

      mockDataSource.transaction.mockImplementationOnce(async (callback) => {
        const manager = {
          findOne: jest.fn().mockResolvedValueOnce(mockResult),
          update: jest.fn(),
          create: jest.fn(),
          save: jest.fn().mockResolvedValueOnce({ id: 1 }),
        };
        return callback(manager);
      });

      (
        mockResultRepository.getCommonFieldsBilateralResultById as jest.Mock
      ).mockResolvedValueOnce(mockCommonFields);

      // Mock ShareResultRequestRepository methods needed for _updateContributingInitiatives
      // Since pending_contributing_initiatives is empty, it will call update to deactivate all with request_status_id = 4
      mockShareResultRequestRepository.find.mockResolvedValueOnce([]);
      mockShareResultRequestRepository.update.mockResolvedValueOnce({
        affected: 0,
      });
      // Mock findOne for owner initiative (called in _updateContributingInitiatives)
      (
        mockResultByInitiativesRepository.findOne as jest.Mock
      ).mockResolvedValueOnce({ initiative_id: 1, is_active: true }); // Owner initiative

      const res = await resultService.updateBilateralResultReview(
        100,
        reviewUpdateDto,
        userTest,
      );
      expect((res as returnFormatService).status).toBe(HttpStatus.OK);
      // _updateContributingInitiatives doesn't call updateResultByInitiative
      // It only manages share_result_request entries with request_status_id = 4
      // When pending_contributing_initiatives is empty, it calls update to deactivate all with request_status_id = 4
      // So we verify that _updateContributingInitiatives was called by checking share_result_request operations
      expect(mockShareResultRequestRepository.update).toHaveBeenCalled();
      expect(mockResultByInitiativesRepository.findOne).toHaveBeenCalled();
    });

    it('should not cancel pending share requests when pending_contributing_initiatives is omitted', async () => {
      const reviewUpdateDto: ReviewUpdateDto = {
        commonFields: {
          id: 100,
          result_type_id: ResultTypeEnum.POLICY_CHANGE,
        },
        contributingInitiatives: {
          accepted_contributing_initiatives: [{ id: 2 }],
        } as ReviewUpdateDto['contributingInitiatives'],
        updateExplanation: 'Updated accepted initiatives only',
      };

      mockDataSource.transaction.mockImplementationOnce(async (callback) => {
        const manager = {
          findOne: jest.fn().mockResolvedValueOnce(mockResult),
          update: jest.fn(),
          create: jest.fn(),
          save: jest.fn().mockResolvedValueOnce({ id: 1 }),
        };
        return callback(manager);
      });

      (
        mockResultRepository.getCommonFieldsBilateralResultById as jest.Mock
      ).mockResolvedValueOnce(mockCommonFields);

      mockShareResultRequestRepository.update.mockClear();
      (
        mockResultByInitiativesRepository.findOne as jest.Mock
      ).mockResolvedValueOnce({ initiative_id: 1, is_active: true });

      const res = await resultService.updateBilateralResultReview(
        100,
        reviewUpdateDto,
        userTest,
      );

      expect((res as returnFormatService).status).toBe(HttpStatus.OK);
      expect(mockShareResultRequestRepository.update).not.toHaveBeenCalled();
    });
  });

  describe('findResultById', () => {
    it('should return result by id successfully', async () => {
      const mockResult = {
        id: 100,
        title: 'Test Result',
        result_type_id: 1,
        geographic_scope_id: 50,
        has_countries: true,
        has_regions: true,
      };
      (mockResultRepository.getResultById as jest.Mock).mockReset();
      (mockResultRepository.getResultById as jest.Mock).mockResolvedValueOnce(
        mockResult,
      );

      const res = await resultService.findResultById(100);
      expect((res as returnFormatService).status).toBe(HttpStatus.OK);
      expect((res as returnFormatService).response).toEqual(mockResult);
    });

    it('should return error when result not found', async () => {
      (mockResultRepository.getResultById as jest.Mock).mockReset();
      (mockResultRepository.getResultById as jest.Mock).mockResolvedValueOnce(
        null,
      );

      const res = await resultService.findResultById(999);
      expect((res as returnFormatService).status).toBe(HttpStatus.NOT_FOUND);
      expect((res as returnFormatService).message).toBe('Results Not Found');
    });
  });

  describe('transformResultCode', () => {
    it('should transform result code successfully', async () => {
      const mockTransformed = { transformed_code: 'R-2024-001' };
      (mockVersioningService.$_findPhase as jest.Mock).mockResolvedValueOnce(
        null,
      );
      (
        mockResultRepository.transformResultCode as jest.Mock
      ).mockResolvedValueOnce(mockTransformed);

      const res = await resultService.transformResultCode(1001);
      expect(res.statusCode).toBe(HttpStatus.OK);
      expect(res.response).toEqual(mockTransformed);
    });

    it('should transform result code with phase_id', async () => {
      const mockTransformed = { transformed_code: 'R-2024-001' };
      const mockPhase = { id: 5 };
      (mockVersioningService.$_findPhase as jest.Mock).mockResolvedValueOnce(
        mockPhase,
      );
      (
        mockResultRepository.transformResultCode as jest.Mock
      ).mockResolvedValueOnce(mockTransformed);

      const res = await resultService.transformResultCode(1001, 5);
      expect(res.statusCode).toBe(HttpStatus.OK);
      expect(mockResultRepository.transformResultCode).toHaveBeenCalledWith(
        1001,
        5,
      );
    });

    it('should return error when result not found', async () => {
      (mockVersioningService.$_findPhase as jest.Mock).mockResolvedValueOnce(
        null,
      );
      (
        mockResultRepository.transformResultCode as jest.Mock
      ).mockResolvedValueOnce(null);

      const res = await resultService.transformResultCode(999);
      expect(res.statusCode).toBe(HttpStatus.NOT_FOUND);
    });
  });

  describe('getAllResultsForInnovUse', () => {
    it('should return all results for innovation use successfully', async () => {
      const mockResults = [
        { id: 1, result_type_id: ResultTypeEnum.INNOVATION_USE },
        { id: 2, result_type_id: ResultTypeEnum.INNOVATION_USE },
      ];
      (
        mockResultRepository.getResultsForInnovUse as jest.Mock
      ).mockResolvedValueOnce(mockResults);

      const res = await resultService.getAllResultsForInnovUse();
      expect((res as returnFormatService).status).toBe(200);
      expect((res as returnFormatService).response).toEqual(mockResults);
    });
  });

  describe('versioningResultsById', () => {
    it('should version result successfully', async () => {
      const mockResult = {
        id: 100,
        result_code: 1001,
        version_id: 1,
      };
      (mockResultRepository.findOne as jest.Mock).mockResolvedValueOnce(
        mockResult,
      );

      await resultService.versioningResultsById(100, userTest);
      expect(mockResultRepository.findOne).toHaveBeenCalledWith({
        where: { id: 100 },
      });
    });
  });

  describe('findAllResultsLegacyNew', () => {
    it('should return legacy results successfully', async () => {
      const mockResults = [
        { id: 1, title: 'Legacy Result 1' },
        { id: 2, title: 'Legacy Result 2' },
      ];
      (mockResultRepository.AllResultsLegacyNewByTitle as jest.Mock) = jest
        .fn()
        .mockResolvedValueOnce(mockResults);

      const res = await resultService.findAllResultsLegacyNew('test');
      expect((res as returnFormatService).status).toBe(HttpStatus.OK);
      expect((res as returnFormatService).response).toEqual(mockResults);
    });

    it('should return error when no results found', async () => {
      (mockResultRepository.AllResultsLegacyNewByTitle as jest.Mock) = jest
        .fn()
        .mockResolvedValueOnce([]);

      const res = await resultService.findAllResultsLegacyNew('nonexistent');
      expect((res as returnFormatService).status).toBe(HttpStatus.NOT_FOUND);
    });
  });

  describe('saveGeoScope', () => {
    it('should save geo scope successfully', async () => {
      const createResultGeo: CreateResultGeoDto = {
        result_id: 100,
        geo_scope_id: 1,
        has_countries: true,
        has_regions: true,
        regions: [{ id: 1 }, { id: 2 }],
        countries: [{ id: 3 }, { id: 4 }],
      };
      (mockResultRegionsService.create as jest.Mock).mockResolvedValueOnce({});
      (mockResultCountriesService.create as jest.Mock).mockResolvedValueOnce(
        {},
      );
      (mockResultRepository.resultsForElasticSearch as jest.Mock) = jest
        .fn()
        .mockResolvedValueOnce([{ id: 100 }]);
      (
        mockElasticService.getBulkElasticOperationResults as jest.Mock
      ).mockReturnValueOnce('{}');
      (
        mockElasticService.sendBulkOperationToElastic as jest.Mock
      ).mockResolvedValueOnce(undefined);

      const res = await resultService.saveGeoScope(createResultGeo, userTest);
      expect((res as returnFormatService).status).toBe(HttpStatus.OK);
      expect(mockResultRegionsService.create).toHaveBeenCalled();
      expect(mockResultCountriesService.create).toHaveBeenCalled();
    });
  });

  describe('getResultDataForBasicReport', () => {
    it('should return result data for basic report successfully', async () => {
      const body = {
        initDate: '2024-01-01',
        endDate: '2024-12-31',
      };
      const mockData = [
        { id: 1, title: 'Result 1', created_date: '2024-06-01' },
        { id: 2, title: 'Result 2', created_date: '2024-07-01' },
      ];
      (
        mockResultRepository.getResultDataForBasicReport as jest.Mock
      ).mockResolvedValueOnce(mockData);

      const res = await resultService.getResultDataForBasicReport(
        body,
        userTest,
      );
      expect((res as returnFormatService).status).toBe(HttpStatus.OK);
      expect((res as returnFormatService).response).toEqual(mockData);
    });

    // @akili-spec changes/complete-metadata-export/program-full-export (PFE-R-4 / PFE-S-4.1, PFE-S-4.2)
    describe('resultIds filter (real normalizer)', () => {
      const repoFn = () =>
        mockResultRepository.getResultDataForBasicReport as jest.Mock;

      beforeEach(() => {
        repoFn().mockClear();
        repoFn().mockResolvedValue([]);
      });

      it('passes a valid list through to the repository filters', async () => {
        await resultService.getResultDataForBasicReport(
          { resultIds: [1, 2] },
          userTest,
        );
        expect(repoFn()).toHaveBeenCalledTimes(1);
        expect(repoFn().mock.calls[0][0].resultIds).toEqual([1, 2]);
      });

      it.each([
        ['a string entry', ['x']],
        ['a decimal', [1.5]],
        ['zero', [0]],
        ['a negative id', [-3]],
        ['a numeric string', ['5']],
        ['a null entry', [null]],
        ['a mix with one bad entry', [1, 2, 0]],
      ])('rejects %s with BadRequestException', async (_label, ids) => {
        await expect(
          resultService.getResultDataForBasicReport(
            { resultIds: ids as any },
            userTest,
          ),
        ).rejects.toBeInstanceOf(BadRequestException);
        expect(repoFn()).not.toHaveBeenCalled();
      });

      it('rejects a non-array resultIds with BadRequestException', async () => {
        await expect(
          resultService.getResultDataForBasicReport(
            { resultIds: 'abc' as any },
            userTest,
          ),
        ).rejects.toBeInstanceOf(BadRequestException);
        expect(repoFn()).not.toHaveBeenCalled();
      });

      it('accepts exactly 5,000 ids and rejects 5,001', async () => {
        const ids = (n: number) => Array.from({ length: n }, (_, i) => i + 1);
        await resultService.getResultDataForBasicReport(
          { resultIds: ids(5000) },
          userTest,
        );
        expect(repoFn().mock.calls[0][0].resultIds).toHaveLength(5000);

        repoFn().mockClear();
        await expect(
          resultService.getResultDataForBasicReport(
            { resultIds: ids(5001) },
            userTest,
          ),
        ).rejects.toBeInstanceOf(BadRequestException);
        expect(repoFn()).not.toHaveBeenCalled();
      });

      it.each([
        ['an empty list', { resultIds: [] }],
        ['an absent field', {}],
        ['a null field', { resultIds: null }],
      ])('treats %s as no restriction (undefined)', async (_label, body) => {
        await resultService.getResultDataForBasicReport(body as any, userTest);
        expect(repoFn()).toHaveBeenCalledTimes(1);
        expect(repoFn().mock.calls[0][0].resultIds).toBeUndefined();
      });
    });
  });

  describe('createOwnerResult - additional edge cases', () => {
    it('stores a trimmed description on the result when the create carries one', async () => {
      (mockResultRepository.save as jest.Mock).mockClear();
      const newResult: CreateResultDto = {
        initiative_id: 1,
        result_type_id: ResultTypeEnum.POLICY_CHANGE,
        result_level_id: ResultLevelEnum.INITIATIVE_OUTCOME,
        result_name: 'Test Result',
        handler: null,
        description: '  Drafted from the Progress Tracker evidence.  ',
      };

      await resultService.createOwnerResult(newResult, userTest);

      const saved = (mockResultRepository.save as jest.Mock).mock.calls[0][0];
      expect(saved.description).toBe(
        'Drafted from the Progress Tracker evidence.',
      );
    });

    it('leaves description unset when the create carries none or only whitespace', async () => {
      (mockResultRepository.save as jest.Mock).mockClear();
      const newResult: CreateResultDto = {
        initiative_id: 1,
        result_type_id: ResultTypeEnum.POLICY_CHANGE,
        result_level_id: ResultLevelEnum.INITIATIVE_OUTCOME,
        result_name: 'Test Result',
        handler: null,
        description: '   ',
      };

      await resultService.createOwnerResult(newResult, userTest);

      const saved = (mockResultRepository.save as jest.Mock).mock.calls[0][0];
      expect(saved).not.toHaveProperty('description');
    });

    it('should return error when result type is 3', async () => {
      const newResult: CreateResultDto = {
        initiative_id: 1,
        result_type_id: 3,
        result_level_id: ResultLevelEnum.INITIATIVE_OUTCOME,
        result_name: 'Test Result',
        handler: null,
      };

      const res = await resultService.createOwnerResult(newResult, userTest);
      expect((res as returnFormatService).status).toBe(HttpStatus.BAD_REQUEST);
      expect((res as returnFormatService).message).toContain('not allowed');
    });

    it('should return error when initiative not found', async () => {
      const newResult: CreateResultDto = {
        initiative_id: 999,
        result_type_id: ResultTypeEnum.POLICY_CHANGE,
        result_level_id: ResultLevelEnum.INITIATIVE_OUTCOME,
        result_name: 'Test Result',
        handler: null,
      };
      (
        mockClarisaInitiativesRepository.findOne as jest.Mock
      ).mockImplementationOnce(async ({ where: { id } }) => {
        if (id === 999) return null;
        return id > 0 ? { id } : null;
      });

      const res = await resultService.createOwnerResult(newResult, userTest);
      expect((res as returnFormatService).status).toBe(HttpStatus.NOT_FOUND);
      expect((res as returnFormatService).message).toContain('Initiative');
    });

    it('should return error when result level not found', async () => {
      const newResult: CreateResultDto = {
        initiative_id: 1,
        result_type_id: ResultTypeEnum.POLICY_CHANGE,
        result_level_id: 999,
        result_name: 'Test Result',
        handler: null,
      };
      (
        mockClarisaInitiativesRepository.find as jest.Mock
      ).mockResolvedValueOnce([{ id: 1 }]);
      (mockResultLevelRepository.findOne as jest.Mock).mockResolvedValueOnce(
        null,
      );

      const res = await resultService.createOwnerResult(newResult, userTest);
      expect((res as returnFormatService).status).toBe(HttpStatus.NOT_FOUND);
      expect((res as returnFormatService).message).toContain('Level');
    });

    it('should return error when type and level are not compatible', async () => {
      const newResult: CreateResultDto = {
        initiative_id: 1,
        result_type_id: ResultTypeEnum.POLICY_CHANGE,
        result_level_id: ResultLevelEnum.INITIATIVE_OUTCOME,
        result_name: 'Test Result',
        handler: null,
      };
      (
        mockClarisaInitiativesRepository.find as jest.Mock
      ).mockResolvedValueOnce([{ id: 1 }]);
      (mockResultLevelRepository.findOne as jest.Mock).mockResolvedValueOnce({
        id: 1,
      });
      (
        mockResultTypesService.findOneResultType as jest.Mock
      ).mockResolvedValueOnce({
        status: HttpStatus.OK,
        response: { id: 1 },
      });
      (
        mockResultByLevelRepository.getByTypeAndLevel as jest.Mock
      ).mockResolvedValueOnce(null);

      const res = await resultService.createOwnerResult(newResult, userTest);
      expect((res as returnFormatService).status).toBe(HttpStatus.BAD_REQUEST);
      expect((res as returnFormatService).message).toContain('compatible');
    });
  });

  describe('checkTitleUniqueness', () => {
    it('returns isUnique true for empty title', async () => {
      (mockResultRepository.findOne as jest.Mock).mockClear();
      const res = await resultService.checkTitleUniqueness('   ');
      expect((res as returnFormatService).status).toBe(HttpStatus.OK);
      expect((res as returnFormatService).response).toEqual({
        isUnique: true,
        existing: null,
      });
      expect(mockResultRepository.findOne).not.toHaveBeenCalled();
    });

    it('returns isUnique true when no active result matches', async () => {
      (mockResultRepository.findOne as jest.Mock).mockResolvedValueOnce(null);
      const res = await resultService.checkTitleUniqueness('Brand new title');
      expect((res as returnFormatService).status).toBe(HttpStatus.OK);
      expect((res as returnFormatService).response.isUnique).toBe(true);
      expect((res as returnFormatService).response.existing).toBeNull();
    });

    it('returns isUnique false with existing when title conflicts', async () => {
      (mockResultRepository.findOne as jest.Mock).mockResolvedValueOnce({
        id: 11115,
        result_code: 999,
        title: 'Existing Title',
        version_id: 1,
      });
      const res = await resultService.checkTitleUniqueness('Existing Title');
      expect((res as returnFormatService).status).toBe(HttpStatus.OK);
      expect((res as returnFormatService).response).toEqual({
        isUnique: false,
        existing: {
          id: 11115,
          result_code: 999,
          title: 'Existing Title',
          version_id: 1,
        },
      });
    });

    it('returns isUnique true when conflict is the excluded result', async () => {
      (mockResultRepository.findOne as jest.Mock).mockResolvedValueOnce({
        id: 50,
        result_code: 10,
        title: 'Same Title',
        version_id: 1,
      });
      const res = await resultService.checkTitleUniqueness('Same Title', 50);
      expect((res as returnFormatService).status).toBe(HttpStatus.OK);
      expect((res as returnFormatService).response.isUnique).toBe(true);
    });

    it('returns error when active phase is missing', async () => {
      (
        mockVersioningService.$_findActivePhase as jest.Mock
      ).mockResolvedValueOnce(null);
      const res = await resultService.checkTitleUniqueness('Any');
      expect((res as returnFormatService).status).toBeGreaterThanOrEqual(400);
    });
  });
});
