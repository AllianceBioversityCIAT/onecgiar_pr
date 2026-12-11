import { HttpStatus } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { DataSource } from 'typeorm';
import { getRepositoryToken } from '@nestjs/typeorm';
import { ClarisaCenter } from '../../clarisa/clarisa-centers/entities/clarisa-center.entity';
import { ClarisaProjectsRepository } from '../../clarisa/clarisa-projects/clarisa-projects.repository';
import { ShareResultRequestRepository } from '../results/share-result-request/share-result-request.repository';
import { ResultsFrameworkReportingService } from './results-framework-reporting.service';
import { ClarisaInitiativesRepository } from '../../clarisa/clarisa-initiatives/ClarisaInitiatives.repository';
import { RoleByUserRepository } from '../../auth/modules/role-by-user/RoleByUser.repository';
import { ClarisaGlobalUnitRepository } from '../../clarisa/clarisa-global-unit/clarisa-global-unit.repository';
import { YearRepository } from '../results/years/year.repository';
import { HandlersError } from '../../shared/handlers/error.utils';
import { AoWBilateralRepository } from '../results/results-toc-results/repositories/aow-bilateral.repository';
import { ResultRepository } from '../results/result.repository';
import { ResultsService } from '../results/results.service';
import { ResultsKnowledgeProductsService } from '../results/results-knowledge-products/results-knowledge-products.service';
import { ResultsTocResultRepository } from '../results/results-toc-results/repositories/results-toc-results.repository';
import { ResultsTocResultIndicatorsRepository } from '../results/results-toc-results/repositories/results-toc-results-indicators.repository';
import { ResultTypeEnum } from '../../shared/constants/result-type.enum';
import { ShareResultRequestService } from '../results/share-result-request/share-result-request.service';
import { ResultsByProjectsService } from '../results/results_by_projects/results_by_projects.service';
import { ContributionToIndicatorResultsRepository } from '../contribution-to-indicators/repositories/contribution-to-indicator-result.repository';
import { ResultsTocTargetIndicatorRepository } from '../results/results-toc-results/repositories/result-toc-result-target-indicator.repository';
import { ResultsByInstitutionsService } from '../results/results_by_institutions/results_by_institutions.service';
import { ReportingTocContextService } from './reporting-toc-context/reporting-toc-context.service';
import { CreateResultFromFrameworkHandler } from './application/commands/create-result-from-framework/create-result-from-framework.handler';
import { CreateFrameworkResultEntityService } from './application/commands/create-result-from-framework/create-framework-result-entity.service';
import { LinkFrameworkResultTocService } from './application/commands/create-result-from-framework/link-framework-result-toc.service';
import { FrameworkResultTocIndicatorsService } from './application/commands/create-result-from-framework/framework-result-toc-indicators.service';
import { ApplyFrameworkResultAssociationsService } from './application/commands/create-result-from-framework/apply-framework-result-associations.service';
import { ResultTaggedNotificationService } from '../notification/services/result-tagged-notification.service';
import { ContributorsPartnersService } from './contributors-partners/contributors-partners.service';
import { GetExistingResultContributorsToIndicatorsHandler } from './application/queries/get-existing-result-contributors/get-existing-result-contributors.handler';
import { ExistingResultContributorsLoaderService } from './application/queries/get-existing-result-contributors/existing-result-contributors-loader.service';
import { ContributorsRoleResolverService } from './application/queries/get-existing-result-contributors/contributors-role-resolver.service';
import { TocResultsRepository } from '../../toc/toc-results/toc-results.repository';
import { VersioningService } from '../versioning/versioning.service';
import { PhaseInitiativeReportingAccess } from '../results/admin-panel/entities/phase-initiative-reporting-access.entity';
import { AppModuleIdEnum } from '../../shared/constants/role-type.enum';

const mockClarisaInitiativesRepository = {
  findOne: jest.fn(),
  find: jest.fn(),
};

const mockRoleByUserRepository = {
  findOne: jest.fn(),
  isUserAdmin: jest.fn(),
  find: jest.fn(),
};

const mockClarisaGlobalUnitRepository = {
  findOne: jest.fn(),
  find: jest.fn(),
};

const mockYearRepository = {
  findOne: jest.fn(),
};

const mockHandlersError = {
  returnErrorRes: jest.fn(({ error }) => ({
    response: error?.response ?? { error: true },
    message: error?.message ?? 'INTERNAL',
    status: error?.status ?? 500,
  })),
};

const mockTocResultsRepository = {
  findWorkPackagesByProgram: jest.fn(),
  findByCompositeCode: jest.fn(),
  find2030Outcomes: jest.fn(),
  findIntermediateOutcomes: jest.fn(),
  countProgramLevelOutcomes: jest.fn(),
  findResultById: jest.fn(),
  findIndicatorById: jest.fn(),
  findUnitAcronymsByProgram: jest.fn(),
  getIndicatorContributions: jest.fn(),
  findBilateralProjectById: jest.fn(),
  findBilateralProjectsByProgramOfficialCode: jest.fn(),
  findTargetsWithCentersByIndicatorId: jest.fn(),
  getPortfolioTocCoverage: jest.fn(),
};

const mockTocCatalogRepository = {
  getTocSynergyProgramsByResultIds: jest.fn(),
};

const defaultTocContext = {
  reportingYear: 2025,
  phaseUuid: 'PHASE-1',
};

const mockReportingTocContextService = {
  resolve: jest.fn(),
  resolveByVersionId: jest.fn(),
};

const buildTocContextError = (message: string, status: number) => {
  const error = new Error(message) as Error & {
    status: number;
    response: Record<string, unknown>;
  };
  error.status = status;
  error.response = {};
  return error;
};

const mockResultsService = {
  createOwnerResultV2: jest.fn(),
};

const mockResultsKnowledgeProductsService = {
  create: jest.fn(),
};

const mockResultsTocResultRepository = {
  findOne: jest.fn(),
  find: jest.fn(),
  save: jest.fn(),
  update: jest.fn(),
};

const mockResultsTocResultIndicatorsRepository = {
  findOne: jest.fn(),
  find: jest.fn(),
  save: jest.fn(),
};

const mockResultsIndicatorsTargetsRepository = {
  findOne: jest.fn(),
  save: jest.fn(),
  update: jest.fn(),
};

const mockShareResultRequestService = {
  resultRequest: jest.fn(),
  findUnitAcronymsByProgram: jest.fn(),
};

const mockResultRepository = {
  getIndicatorContributionSummaryByProgram: jest.fn(),
  getActiveResultTypes: jest.fn(),
  getResultById: jest.fn(),
  getPortfolioResultDimensions: jest.fn(),
  findUnitAcronymsByProgram: jest.fn(),
  getUserRolesForResults: jest.fn(),
  query: jest.fn(),
};

const mockResultsByProjectsService = {
  linkBilateralProjectToResult: jest.fn(),
};

const mockContributionToIndicatorResultsRepository = {
  find: jest.fn(),
};

const mockResultTaggedNotificationService = {
  notifyTaggedCenters: jest.fn().mockResolvedValue(undefined),
  notifyTaggedBilateralProjects: jest.fn().mockResolvedValue(undefined),
};
// P2-3604: ApplyFrameworkResultAssociationsService delegates the innovation link to the single
// writer, so the DI graph of this spec needs it too.
const mockContributorsPartnersService = {
  updateContributorsAndPartners: jest.fn().mockResolvedValue(undefined),
};
const mockResultsByInstitutionsService = {
  handleContributingCenters: jest.fn(),
  savePartnersInstitutionsByResultV2: jest.fn(),
};

const mockVersionRepository = {
  findOne: jest.fn(),
};

// @akili-spec bugfix/inc-168459-portfolio-overview-data (POD-T-1)
// In-memory stand-in for the per-phase switch table: `find` honours the
// plain-value `where` it receives, so a wrong version / flag filter changes
// the result instead of being swallowed by a canned mock.
let switchRows: any[] = [];
const mockPhaseAccessRepository = {
  find: jest.fn(({ where }: any) =>
    Promise.resolve(
      switchRows.filter((r) =>
        Object.entries(where ?? {}).every(([k, v]) => r[k] === v),
      ),
    ),
  ),
};

const mockDataSource = {
  query: jest.fn(),
  getRepository: jest.fn(() => mockVersionRepository),
};

const mockClarisaCenterRepository = {
  find: jest.fn(),
};

const mockClarisaProjectsRepository = {
  getPortfolioProjectFacts: jest.fn(),
  getPortfolioProjectNames: jest.fn(),
  getPortfolioProjectW1w2Results: jest.fn(),
  findApprovedProjectsByProgramCode: jest.fn(),
};

// @akili-spec changes/portfolio-overview-feedback-round/contribution-requests-by-pa (CRP-T-2)
const mockShareResultRequestRepository = {
  getPortfolioContributionRequestFacts: jest.fn(),
};

// W12-R-2: default versionId resolution goes through VersioningService.$_findActivePhase
// (AppModuleIdEnum.REPORTING), never YearRepository/`year.active` — see resolveIndicatorSummaryVersionId.
const mockVersioningService = {
  $_findActivePhase: jest.fn(),
};

describe('ResultsFrameworkReportingService', () => {
  let service: ResultsFrameworkReportingService;

  beforeEach(async () => {
    jest.clearAllMocks();
    switchRows = [];

    mockTocResultsRepository.getIndicatorContributions.mockResolvedValue(
      new Map(),
    );
    mockTocCatalogRepository.getTocSynergyProgramsByResultIds.mockResolvedValue(
      [],
    );
    mockReportingTocContextService.resolve.mockImplementation(
      (yearOverride?: number) =>
        Promise.resolve({
          ...defaultTocContext,
          reportingYear: yearOverride ?? defaultTocContext.reportingYear,
        }),
    );

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        ResultsFrameworkReportingService,
        {
          provide: DataSource,
          useValue: mockDataSource,
        },
        {
          provide: ClarisaInitiativesRepository,
          useValue: mockClarisaInitiativesRepository,
        },
        { provide: RoleByUserRepository, useValue: mockRoleByUserRepository },
        {
          provide: getRepositoryToken(ClarisaCenter),
          useValue: mockClarisaCenterRepository,
        },
        {
          provide: getRepositoryToken(PhaseInitiativeReportingAccess),
          useValue: mockPhaseAccessRepository,
        },
        {
          provide: ClarisaProjectsRepository,
          useValue: mockClarisaProjectsRepository,
        },
        {
          provide: ShareResultRequestRepository,
          useValue: mockShareResultRequestRepository,
        },
        {
          provide: ClarisaGlobalUnitRepository,
          useValue: mockClarisaGlobalUnitRepository,
        },
        { provide: YearRepository, useValue: mockYearRepository },
        { provide: HandlersError, useValue: mockHandlersError },
        {
          provide: ReportingTocContextService,
          useValue: mockReportingTocContextService,
        },
        {
          provide: AoWBilateralRepository,
          useValue: mockTocResultsRepository,
        },
        {
          provide: TocResultsRepository,
          useValue: mockTocCatalogRepository,
        },
        {
          provide: ResultRepository,
          useValue: mockResultRepository,
        },
        {
          provide: VersioningService,
          useValue: mockVersioningService,
        },
        { provide: ResultsService, useValue: mockResultsService },
        {
          provide: ResultsKnowledgeProductsService,
          useValue: mockResultsKnowledgeProductsService,
        },
        {
          provide: ResultsTocResultRepository,
          useValue: mockResultsTocResultRepository,
        },
        {
          provide: ResultsTocResultIndicatorsRepository,
          useValue: mockResultsTocResultIndicatorsRepository,
        },
        {
          provide: ResultsTocTargetIndicatorRepository,
          useValue: mockResultsIndicatorsTargetsRepository,
        },
        {
          provide: ShareResultRequestService,
          useValue: mockShareResultRequestService,
        },
        {
          provide: ResultsByProjectsService,
          useValue: mockResultsByProjectsService,
        },
        {
          provide: ContributionToIndicatorResultsRepository,
          useValue: mockContributionToIndicatorResultsRepository,
        },
        {
          provide: ContributorsPartnersService,
          useValue: mockContributorsPartnersService,
        },
        {
          provide: ResultTaggedNotificationService,
          useValue: mockResultTaggedNotificationService,
        },
        {
          provide: ResultsByInstitutionsService,
          useValue: mockResultsByInstitutionsService,
        },
        CreateResultFromFrameworkHandler,
        CreateFrameworkResultEntityService,
        LinkFrameworkResultTocService,
        FrameworkResultTocIndicatorsService,
        ApplyFrameworkResultAssociationsService,
        GetExistingResultContributorsToIndicatorsHandler,
        ExistingResultContributorsLoaderService,
        ContributorsRoleResolverService,
      ],
    }).compile();

    service = module.get<ResultsFrameworkReportingService>(
      ResultsFrameworkReportingService,
    );
  });

  const user = {
    id: 10,
    email: 'user@example.com',
    first_name: 'User',
    last_name: 'Example',
  } as any;

  describe('getGlobalUnitsByProgram', () => {
    beforeEach(() => {
      mockDataSource.query.mockResolvedValue([]);
      mockTocResultsRepository.countProgramLevelOutcomes.mockResolvedValue({
        intermediateCount: 0,
        eoi2030Count: 0,
      });
    });

    it('should return formatted units when all checks pass', async () => {
      mockClarisaInitiativesRepository.findOne.mockResolvedValue({
        id: 5,
        official_code: 'PR-001',
        name: 'Program 1',
        short_name: 'P1',
        portfolio_id: 3,
      });
      mockTocResultsRepository.findWorkPackagesByProgram.mockResolvedValue([
        {
          id: 101,
          code: 'PR-001-A',
          name: 'Child A',
          composeCode: 'PR-001-A',
          year: 2025,
        },
      ]);
      mockTocResultsRepository.getIndicatorContributions.mockResolvedValue(
        new Map([
          [
            1,
            {
              target_value_sum: 10,
              actual_achieved_value_sum: 5,
              progress_percentage: '50%',
              work_package_acronym: 'PR-001-A',
            },
          ],
          [
            2,
            {
              target_value_sum: 0,
              actual_achieved_value_sum: 2,
              progress_percentage: '200%',
              work_package_acronym: 'PR-001-A',
            },
          ],
        ]),
      );

      const result = await service.getGlobalUnitsByProgram(user, 'PR-001');

      expect(mockClarisaInitiativesRepository.findOne).toHaveBeenCalledWith({
        where: { official_code: 'PR-001', active: true },
        select: ['id', 'official_code', 'name', 'short_name', 'portfolio_id'],
      });
      expect(
        mockTocResultsRepository.findWorkPackagesByProgram,
      ).toHaveBeenCalledWith('PR-001', defaultTocContext);
      expect(
        mockTocResultsRepository.getIndicatorContributions,
      ).toHaveBeenCalledWith('PR-001', defaultTocContext);

      expect(result).toMatchObject({
        status: 200,
        response: {
          initiative: {
            id: 5,
            officialCode: 'PR-001',
            name: 'Program 1',
            shortName: 'P1',
          },
          parentUnit: {
            id: 5,
            code: 'PR-001',
            level: 1,
            year: 2025,
          },
          units: [
            expect.objectContaining({
              id: 101,
              code: 'PR-001-A',
              level: 2,
              progress: 125,
              progressDetails: {
                targetValueSum: 10,
                actualAchievedValueSum: 7,
              },
            }),
          ],
          metadata: {
            activeYear: 2025,
            phaseUuid: 'PHASE-1',
            portfolio: 3,
          },
          globalProgress: {
            targetValueSum: 10,
            actualAchievedValueSum: 7,
            progressPercentage: 125,
          },
        },
      });
    });

    it('should allow admins when no membership but user is admin', async () => {
      mockClarisaInitiativesRepository.findOne.mockResolvedValue({
        id: 5,
        official_code: 'PR-002',
        short_name: 'P2',
        portfolio_id: 3,
      });
      mockTocResultsRepository.findWorkPackagesByProgram.mockResolvedValue([
        {
          id: 201,
          code: 'PR-002-A',
          name: 'Child A',
          composeCode: 'PR-002-A',
          year: 2025,
        },
      ]);
      mockTocResultsRepository.getIndicatorContributions.mockResolvedValue(
        new Map(),
      );

      const result = await service.getGlobalUnitsByProgram(user, 'PR-002');

      expect(result.status).toBe(200);
    });

    it('should return only work packages available in the ToC catalogue', async () => {
      mockClarisaInitiativesRepository.findOne.mockResolvedValue({
        id: 7,
        official_code: 'PR-010',
        name: 'Program 10',
        short_name: 'P10',
        portfolio_id: 3,
      });
      mockTocResultsRepository.findWorkPackagesByProgram.mockResolvedValue([
        {
          id: 301,
          code: 'PR-010-A',
          name: 'Child A',
          composeCode: 'PR-010-A',
          year: 2025,
        },
      ]);
      mockTocResultsRepository.getIndicatorContributions.mockResolvedValue(
        new Map(),
      );

      const result = await service.getGlobalUnitsByProgram(user, 'PR-010');

      expect(result.status).toBe(200);
      const respAny: any = result.response;
      expect(respAny.units).toHaveLength(1);
      expect(respAny.units[0]).toMatchObject({ code: 'PR-010-A' });
    });

    it('should return handler error when programId missing', async () => {
      const result = await service.getGlobalUnitsByProgram(user, '');
      expect(result.status).toBe(400);
      expect(mockHandlersError.returnErrorRes).toHaveBeenCalled();
    });

    it('should map repository errors through handlers error', async () => {
      const thrown = { status: 500, message: 'unexpected' };
      mockClarisaInitiativesRepository.findOne.mockRejectedValueOnce(thrown);

      const result = await service.getGlobalUnitsByProgram(user, 'PR-003');
      expect(result.status).toBe(500);
      expect(mockHandlersError.returnErrorRes).toHaveBeenCalledWith({
        error: thrown,
        debug: true,
      });
    });

    // OSF-T-3: scope bucket query and additive `scopeBuckets` payload
    // (OSF-DD-1/2/2b/2c/2d/3). These fixtures prove the JS assembly logic —
    // grouping, the deterministic multi-AoW tie-break, the residual
    // arithmetic, the clamp/log — never that the SQL itself selects the
    // right rows from a real database. A wrong JOIN would still pass every
    // one of these; the SQL is reported as unverified pending a real-DB run.
    describe('OSF-T-3: scope buckets (OSF-DD-2/2b/2c/2d/3)', () => {
      const scopeTocContext = {
        reportingYear: 2025,
        phaseUuid: 'PHASE-SCOPE',
        versionId: 36,
      };

      const setupProgram = (workPackages: any[]) => {
        mockClarisaInitiativesRepository.findOne.mockResolvedValue({
          id: 42,
          official_code: 'SP01',
          name: 'Science Program One',
          short_name: 'SP01',
          portfolio_id: 3,
        });
        mockReportingTocContextService.resolve.mockResolvedValueOnce(
          scopeTocContext,
        );
        mockTocResultsRepository.findWorkPackagesByProgram.mockResolvedValue(
          workPackages,
        );
        mockTocResultsRepository.getIndicatorContributions.mockResolvedValue(
          new Map(),
        );
        mockTocResultsRepository.countProgramLevelOutcomes.mockResolvedValue({
          intermediateCount: 0,
          eoi2030Count: 0,
        });
      };

      /** Routes `dataSource.query` calls to a fixture by their distinctive SQL text. */
      const mockQueriesByKind = (fixtures: {
        resultsCount?: any[];
        scope?: any[];
        total?: any[];
      }) => {
        mockDataSource.query.mockImplementation(
          (query: string, _params: unknown[]) => {
            if (query.includes('results_by_inititiative')) {
              return Promise.resolve(fixtures.total ?? []);
            }
            if (query.includes('result_scope')) {
              return Promise.resolve(fixtures.scope ?? []);
            }
            if (query.includes('result_indicators_targets')) {
              return Promise.resolve(fixtures.resultsCount ?? []);
            }
            return Promise.resolve([]);
          },
        );
      };

      it('OSF-AC-3 keystone: bucket totals sum exactly to the program total, per status and overall', async () => {
        setupProgram([
          {
            id: 1,
            code: 'AOW01',
            name: 'Area One',
            composeCode: 'AOW01',
            year: 2025,
          },
        ]);

        // Program total (independent of any ToC link): 3 results at status 1.
        // Named buckets only account for 2 of them (one AoW, one
        // Intermediate) — the third has no ToC link at all and must land in
        // UNTAGGED via the residual, never a direct count (OSF-DD-3).
        // RAC-DD-2 — reshaped from grouped `{ bucket_key, status_id,
        // result_count }` rows to per-result rows (`queryResultScopeRows`
        // now returns one row per result); totals below are unchanged.
        mockQueriesByKind({
          total: [{ status_id: 1, result_count: 3 }],
          scope: [
            {
              result_id: 101,
              status_id: 1,
              aow_acronym: 'AOW01',
              has_intermediate: 0,
              has_eoi: 0,
              aow_codes: 'AOW01',
            },
            {
              result_id: 102,
              status_id: 1,
              aow_acronym: null,
              has_intermediate: 1,
              has_eoi: 0,
              aow_codes: null,
            },
          ],
        });

        const result = await service.getGlobalUnitsByProgram(user, 'SP01');
        expect(result.status).toBe(200);
        const buckets = (result.response as any).scopeBuckets as Array<{
          key: string;
          kind: string;
          byStatus: Record<number, number>;
          total: number;
        }>;

        const byKey = new Map(buckets.map((b) => [b.key, b]));
        expect(byKey.get('AOW01')).toMatchObject({ kind: 'aow', total: 1 });
        expect(byKey.get('INTERMEDIATE')).toMatchObject({
          kind: 'outcome',
          total: 1,
        });
        expect(byKey.get('EOI_2030')).toMatchObject({
          kind: 'outcome',
          total: 0,
        });
        expect(byKey.get('UNTAGGED')).toMatchObject({
          kind: 'untagged',
          total: 1,
        });

        // Per-status reconciliation (OSF-AC-3).
        const sumAtStatus1 = buckets.reduce(
          (sum, b) => sum + (b.byStatus[1] ?? 0),
          0,
        );
        expect(sumAtStatus1).toBe(3);

        // Overall reconciliation.
        const grandTotal = buckets.reduce((sum, b) => sum + b.total, 0);
        expect(grandTotal).toBe(3);
      });

      it('single-homes the r.source population predicate across the scope-bucket and program-total queries (FIND-01)', async () => {
        setupProgram([
          {
            id: 1,
            code: 'AOW01',
            name: 'Area One',
            composeCode: 'AOW01',
            year: 2025,
          },
        ]);
        mockQueriesByKind({});

        await service.getGlobalUnitsByProgram(user, 'SP01');

        const scopeCall = mockDataSource.query.mock.calls.find(([q]) =>
          q.includes('result_scope'),
        );
        const totalCall = mockDataSource.query.mock.calls.find(([q]) =>
          q.includes('results_by_inititiative'),
        );

        expect(scopeCall).toBeDefined();
        expect(totalCall).toBeDefined();
        // Both queries filter on the same exported constant — the exact
        // regression a bilateral ('API') result not entering the buckets
        // protects against. `r.source IN (...)` is present in both texts and
        // both parameter lists carry only the constant's own values.
        expect(scopeCall![0]).toContain('r.source IN');
        expect(totalCall![0]).toContain('r.source IN');
        expect(scopeCall![1]).toEqual(expect.arrayContaining(['Result']));
        expect(totalCall![1]).toEqual(expect.arrayContaining(['Result']));
      });

      it('OSF-AC-12: resultsCount.editing/submitted keep their names and values while gaining byStatus', async () => {
        setupProgram([
          {
            id: 1,
            code: 'AOW01',
            name: 'Area One',
            composeCode: 'AOW01',
            year: 2025,
          },
        ]);
        mockQueriesByKind({
          resultsCount: [
            { work_package_acronym: 'AOW01', status_id: 1, result_count: 4 },
            { work_package_acronym: 'AOW01', status_id: 2, result_count: 2 },
            { work_package_acronym: 'AOW01', status_id: 3, result_count: 7 },
          ],
        });

        const result = await service.getGlobalUnitsByProgram(user, 'SP01');
        const unit = (result.response as any).units[0];

        expect(unit.resultsCount.editing).toBe(4);
        expect(unit.resultsCount.submitted).toBe(7);
        expect(unit.resultsCount.byStatus).toMatchObject({
          1: 4,
          2: 2,
          3: 7,
        });
      });

      it('clamps a negative UNTAGGED residual to 0 and logs a warning naming the bucket and status', async () => {
        setupProgram([
          {
            id: 1,
            code: 'AOW01',
            name: 'Area One',
            composeCode: 'AOW01',
            year: 2025,
          },
        ]);
        const warnSpy = jest
          .spyOn((service as any)._logger, 'warn')
          .mockImplementation(() => undefined);

        // Program total under-counts relative to the named buckets — the
        // two populations have drifted apart (a defect signal per OSF-DD-3).
        // RAC-DD-2 — five per-result rows (one row = one result) reproduce
        // the old grouped fixture's `result_count: 5`.
        mockQueriesByKind({
          total: [{ status_id: 1, result_count: 1 }],
          scope: [201, 202, 203, 204, 205].map((resultId) => ({
            result_id: resultId,
            status_id: 1,
            aow_acronym: 'AOW01',
            has_intermediate: 0,
            has_eoi: 0,
            aow_codes: 'AOW01',
          })),
        });

        const result = await service.getGlobalUnitsByProgram(user, 'SP01');
        const buckets = (result.response as any).scopeBuckets as Array<{
          key: string;
          byStatus: Record<number, number>;
        }>;
        const untagged = buckets.find((b) => b.key === 'UNTAGGED')!;

        expect(untagged.byStatus[1]).toBe(0);
        expect(warnSpy).toHaveBeenCalledWith(
          expect.stringContaining('bucket=UNTAGGED status=1'),
        );

        warnSpy.mockRestore();
      });
    });
  });

  // @akili-spec changes/results-aow-column-filter (RAC-T-1)
  describe('getResultsScope', () => {
    const resultsScopeTocContext = {
      reportingYear: 2025,
      phaseUuid: 'PHASE-SCOPE',
      versionId: 36,
    };

    beforeEach(() => {
      mockClarisaInitiativesRepository.findOne.mockResolvedValue({
        id: 42,
        official_code: 'SP01',
        name: 'Science Program One',
      });
      mockReportingTocContextService.resolveByVersionId.mockResolvedValue(
        resultsScopeTocContext,
      );
    });

    /** Routes `dataSource.query` calls to a fixture by their distinctive SQL text. */
    const mockQueriesByKind = (fixtures: {
      scope?: any[];
      population?: any[];
    }) => {
      mockDataSource.query.mockImplementation((query: string) => {
        if (query.includes('results_by_inititiative')) {
          return Promise.resolve(fixtures.population ?? []);
        }
        if (query.includes('result_scope')) {
          return Promise.resolve(fixtures.scope ?? []);
        }
        return Promise.resolve([]);
      });
    };

    it('RAC-R-1 scenario: #9006 (AOW02+AOW01 links) → AOW01 tie-break with both codes, #8871 (Intermediate node) → INTERMEDIATE, #8702 (no ToC link) → UNTAGGED', async () => {
      mockQueriesByKind({
        scope: [
          {
            result_id: 9006,
            status_id: 1,
            aow_acronym: 'AOW01',
            has_intermediate: 0,
            has_eoi: 0,
            aow_codes: 'AOW01,AOW02',
          },
          {
            result_id: 8871,
            status_id: 1,
            aow_acronym: null,
            has_intermediate: 1,
            has_eoi: 0,
            aow_codes: null,
          },
        ],
        // #8702 is a member of the program (in the population query) but
        // never produced a `result_scope` row — no ToC link at all
        // (RAC-R-1.1).
        population: [
          { result_id: 9006, status_id: 1 },
          { result_id: 8871, status_id: 1 },
          { result_id: 8702, status_id: 1 },
        ],
      });

      const result = await service.getResultsScope('SP01', 36);

      expect(result.status).toBe(200);
      expect((result.response as any).programId).toBe('SP01');
      expect((result.response as any).versionId).toBe(36);

      const buckets = (result.response as any).buckets as Array<{
        result_id: number;
        key: string;
        kind: string;
        codes: string[];
      }>;
      const byId = new Map(buckets.map((b) => [b.result_id, b]));

      expect(byId.get(9006)).toEqual({
        result_id: 9006,
        key: 'AOW01',
        kind: 'aow',
        codes: ['AOW01', 'AOW02'],
      });
      expect(byId.get(8871)).toEqual({
        result_id: 8871,
        key: 'INTERMEDIATE',
        kind: 'outcome',
        codes: [],
      });
      expect(byId.get(8702)).toEqual({
        result_id: 8702,
        key: 'UNTAGGED',
        kind: 'untagged',
        codes: [],
      });
    });

    it('collapses a result with two active memberships (owner + contributor) into exactly one bucket, and the population query selects DISTINCT', async () => {
      mockQueriesByKind({
        // Two `results_by_inititiative` rows for the same result (e.g. one
        // owner row and one contributor row) — the join must not surface it
        // twice (RAC-R-1: one bucket per result, RAC-DD-6).
        population: [
          { result_id: 9006, status_id: 1 },
          { result_id: 9006, status_id: 1 },
        ],
      });

      const result = await service.getResultsScope('SP01', 36);

      const populationCall = mockDataSource.query.mock.calls.find(([q]) =>
        q.includes('results_by_inititiative'),
      );
      expect(populationCall![0]).toContain('DISTINCT');

      const buckets = (result.response as any).buckets as Array<{
        result_id: number;
      }>;
      expect(buckets.filter((b) => b.result_id === 9006)).toHaveLength(1);
    });

    it('passes no source filter for the scope-row query (Results tab lists every source, RAC A-3) while getGlobalUnitsByProgram still passes W1/W2', async () => {
      mockTocResultsRepository.findWorkPackagesByProgram.mockResolvedValue([
        {
          id: 1,
          code: 'AOW01',
          name: 'Area One',
          composeCode: 'AOW01',
          year: 2025,
        },
      ]);
      mockTocResultsRepository.getIndicatorContributions.mockResolvedValue(
        new Map(),
      );
      mockTocResultsRepository.countProgramLevelOutcomes.mockResolvedValue({
        intermediateCount: 0,
        eoi2030Count: 0,
      });
      mockReportingTocContextService.resolve.mockResolvedValue(
        resultsScopeTocContext,
      );
      mockQueriesByKind({});

      await service.getResultsScope('SP01', 36);
      const resultsScopeCall = mockDataSource.query.mock.calls.find(([q]) =>
        q.includes('result_scope'),
      );

      mockDataSource.query.mockClear();
      await service.getGlobalUnitsByProgram(user, 'SP01');
      const bucketsCall = mockDataSource.query.mock.calls.find(([q]) =>
        q.includes('result_scope'),
      );

      expect(resultsScopeCall![0]).not.toContain('r.source IN');
      expect(resultsScopeCall![1]).not.toContain('Result');
      expect(bucketsCall![0]).toContain('r.source IN');
      expect(bucketsCall![1]).toEqual(expect.arrayContaining(['Result']));
    });

    it('returns 400 when versionId is non-numeric (versionId=abc)', async () => {
      const result = await service.getResultsScope('SP01', NaN);
      expect(result.status).toBe(400);
    });

    it('returns 404 when the program is unknown', async () => {
      mockClarisaInitiativesRepository.findOne.mockResolvedValueOnce(null);
      const result = await service.getResultsScope('NOPE', 36);
      expect(result.status).toBe(404);
    });
  });

  describe('getDashboardStats', () => {
    beforeEach(() => {
      mockYearRepository.findOne.mockResolvedValue({ year: 2025 });
    });

    it('should aggregate dashboard stats by status, level, and type', async () => {
      mockClarisaInitiativesRepository.findOne.mockResolvedValue({
        id: 7,
        official_code: 'SP01',
        name: 'Sample Program',
      });

      mockResultRepository.query.mockResolvedValue([
        {
          status_id: 1,
          result_level_id: 4,
          result_type_id: ResultTypeEnum.KNOWLEDGE_PRODUCT,
          total_results: 4,
        },
        {
          status_id: 1,
          result_level_id: 3,
          result_type_id: ResultTypeEnum.POLICY_CHANGE,
          total_results: 1,
        },
        {
          status_id: 3,
          result_level_id: 4,
          result_type_id: ResultTypeEnum.INNOVATION_DEVELOPMENT,
          total_results: 2,
        },
        {
          status_id: 2,
          result_level_id: 4,
          result_type_id: ResultTypeEnum.CAPACITY_SHARING_FOR_DEVELOPMENT,
          total_results: 3,
        },
        {
          status_id: 2,
          result_level_id: 3,
          result_type_id: ResultTypeEnum.INNOVATION_USE,
          total_results: 5,
        },
        {
          status_id: 2,
          result_level_id: 4,
          result_type_id: 999,
          total_results: 10,
        },
      ]);

      const result = await service.getDashboardStats('sp01');

      expect(mockClarisaInitiativesRepository.findOne).toHaveBeenCalledWith({
        where: { official_code: 'SP01', active: true },
        select: ['id', 'official_code', 'name'],
      });
      expect(mockYearRepository.findOne).toHaveBeenCalledWith({
        where: { active: true },
        select: ['year'],
      });
      expect(mockResultRepository.query).toHaveBeenCalledWith(
        expect.any(String),
        [7, 2025],
      );

      expect(result).toEqual({
        response: {
          editing: {
            total: 5,
            label: 'Editing results',
            data: {
              outputs: {
                knowledgeProduct: 4,
                innovationDevelopment: 0,
                capacitySharingForDevelopment: 0,
                otherOutput: 0,
              },
              outcomes: {
                policyChange: 1,
                innovationUse: 0,
                otherOutcome: 0,
                innovationUseIpsr: 0,
              },
            },
          },
          submitted: {
            total: 2,
            label: 'Submitted results',
            data: {
              outputs: {
                knowledgeProduct: 0,
                innovationDevelopment: 2,
                capacitySharingForDevelopment: 0,
                otherOutput: 0,
              },
              outcomes: {
                policyChange: 0,
                innovationUse: 0,
                otherOutcome: 0,
                innovationUseIpsr: 0,
              },
            },
          },
          qualityAssessed: {
            total: 8,
            label: 'Quality assessed results',
            data: {
              outputs: {
                knowledgeProduct: 0,
                innovationDevelopment: 0,
                capacitySharingForDevelopment: 3,
                otherOutput: 0,
              },
              outcomes: {
                policyChange: 0,
                innovationUse: 5,
                otherOutcome: 0,
                innovationUseIpsr: 0,
              },
            },
          },
        },
        message: 'Dashboard stats retrieved successfully.',
        status: 200,
      });
    });

    it('should return bad request error when programId is missing', async () => {
      const result = await service.getDashboardStats('   ');

      expect(result.status).toBe(400);
      expect(result.message).toBe(
        'The program identifier is required in the query params.',
      );
    });

    it('should return not found error when program does not exist', async () => {
      mockClarisaInitiativesRepository.findOne.mockResolvedValueOnce(null);

      const result = await service.getDashboardStats('SP-404');

      expect(result.status).toBe(404);
      expect(result.message).toBe(
        'No initiative was found with the provided program identifier.',
      );
    });
  });

  describe('getWorkPackagesByProgramAndArea', () => {
    beforeEach(() => {
      mockTocResultsRepository.findByCompositeCode.mockReset();
      mockTocResultsRepository.findTargetsWithCentersByIndicatorId.mockReset();
      mockTocResultsRepository.findTargetsWithCentersByIndicatorId.mockResolvedValue(
        [],
      );
      mockTocCatalogRepository.getTocSynergyProgramsByResultIds.mockReset();
      mockTocCatalogRepository.getTocSynergyProgramsByResultIds.mockResolvedValue(
        [],
      );
    });

    /**
     * P2-3336 rule 1. A ToC node with no work package is returned under EVERY Area of Work on
     * purpose, and it keeps travelling in the payload — the legacy `entity-aow` screen renders it
     * in its own labelled section, and its own endpoint serves the Intermediate Outcomes card.
     * What it must NOT do is weigh on the Area of Work's percentage: the same node was averaged
     * once inside every AoW of the programme, dragging them all toward a common figure.
     *
     * Rule 2 ("IOs inside an AoW but not unique to it") was withdrawn by the PO on 2026-09-09.
     */
    describe('a programme-level Intermediate Outcome does not weigh on the AoW (P2-3336)', () => {
      const nodeWith = (over: Record<string, unknown> = {}) => ({
        toc_result_id: 1,
        category: 'OUTCOME',
        result_title: 'Node',
        related_node_id: 'N1',
        indicators: [],
        ...over,
      });

      const ownOutcome = nodeWith({
        toc_result_id: 11,
        is_aow: true,
        result_title: 'Outcome of this AoW',
        progress: {
          progress_value: 100,
          indicators_counted: 1,
          indicators_total: 1,
        },
      });

      const crossCutOutcome = nodeWith({
        toc_result_id: 7483,
        is_aow: false,
        result_title: 'International and national organizations adopt...',
        progress: {
          progress_value: 0,
          indicators_counted: 1,
          indicators_total: 1,
        },
      });

      const runFor = async (nodes: unknown[]) => {
        mockReportingTocContextService.resolve.mockResolvedValueOnce({
          reportingYear: 2026,
          phaseUuid: 'PHASE-1',
        });
        mockTocResultsRepository.findByCompositeCode.mockResolvedValueOnce(
          nodes,
        );
        return (await service.getWorkPackagesByProgramAndArea(
          'SP13',
          'AOW05',
        )) as any;
      };

      it('leaves the cross-cutting node OUT of the roll-up', async () => {
        const withCrossCut = await runFor([ownOutcome, crossCutOutcome]);
        const withoutIt = await runFor([ownOutcome]);

        // Averaging the shared 0% alongside the AoW's own 100% halved the figure.
        expect(withCrossCut.response.progress).toEqual(
          withoutIt.response.progress,
        );
        expect(withCrossCut.response.progress.progress_value).toBe(100);
      });

      it('still RETURNS it in the payload - the legacy AoW screen renders it', async () => {
        const result = await runFor([ownOutcome, crossCutOutcome]);

        expect(
          result.response.tocResultsOutcomes.map((n: any) => n.toc_result_id),
        ).toEqual([11, 7483]);
        // `metadata` describes the payload, not the Area of Work.
        expect(result.response.metadata.outcomes).toBe(2);
      });

      it('does NOT filter outputs - the rule speaks about Intermediate Outcomes only', async () => {
        const crossCutOutput = nodeWith({
          toc_result_id: 20,
          category: 'OUTPUT',
          is_aow: false,
          progress: {
            progress_value: 0,
            indicators_counted: 1,
            indicators_total: 1,
          },
        });
        const withOutput = await runFor([ownOutcome, crossCutOutput]);
        const outcomeOnly = await runFor([ownOutcome]);

        expect(withOutput.response.progress.progress_value).not.toBe(
          outcomeOnly.response.progress.progress_value,
        );
      });

      it('treats a MISSING is_aow as belonging to the AoW (unchanged convention)', async () => {
        const unflagged = nodeWith({
          toc_result_id: 30,
          progress: {
            progress_value: 0,
            indicators_counted: 1,
            indicators_total: 1,
          },
        });
        const result = await runFor([ownOutcome, unflagged]);

        // 100 and 0 averaged - the node counted, exactly as before the flag existed.
        expect(result.response.progress.progress_value).toBe(50);
      });
    });

    it('should attach contributing_synergy_program_initiative_ids (P2-3114)', async () => {
      const tocContext = { reportingYear: 2024, phaseUuid: 'PHASE-1' };
      mockReportingTocContextService.resolve.mockResolvedValueOnce(tocContext);
      mockTocResultsRepository.findByCompositeCode.mockResolvedValueOnce([
        {
          toc_result_id: 42,
          category: 'OUTPUT',
          result_title: 'Result with SP',
          related_node_id: 'NODE-SP',
          indicators: [],
        },
      ]);
      mockTocCatalogRepository.getTocSynergyProgramsByResultIds.mockResolvedValueOnce(
        [
          { toc_result_id: 42, initiative_id: 101 },
          { toc_result_id: 42, initiative_id: 102 },
        ],
      );

      const result: any = await service.getWorkPackagesByProgramAndArea(
        'SP01',
        'AOW01',
        '2024',
      );

      expect(
        mockTocCatalogRepository.getTocSynergyProgramsByResultIds,
      ).toHaveBeenCalledWith([42], 'PHASE-1');
      expect(
        result.response.tocResultsOutputs[0]
          .contributing_synergy_program_initiative_ids,
      ).toEqual([101, 102]);
    });

    it('should keep center_acronym from disaggregated indicator rows', async () => {
      const tocContext = { reportingYear: 2024, phaseUuid: 'PHASE-1' };
      mockReportingTocContextService.resolve.mockResolvedValueOnce(tocContext);
      mockTocResultsRepository.findByCompositeCode.mockResolvedValueOnce([
        {
          toc_result_id: 10,
          category: 'OUTPUT',
          result_title: 'Result with centers',
          related_node_id: 'NODE-1',
          indicators: [
            {
              indicator_id: 100,
              indicator_description: 'Number of farmers trained',
              center_id: 1,
              center_acronym: 'CIP',
            },
            {
              indicator_id: 100,
              indicator_description: 'Number of farmers trained',
              center_id: 2,
              center_acronym: 'IRRI',
            },
          ],
        },
      ]);
      mockTocResultsRepository.findTargetsWithCentersByIndicatorId.mockResolvedValue(
        [
          {
            toc_indicator_target_id: 1,
            year: 2025,
            target_value: 10,
            number_target: '10',
            centers: [
              {
                center_id: 1,
                center_acronym: 'CIP',
                center_name: 'International Potato Center',
              },
              {
                center_id: 2,
                center_acronym: 'IRRI',
                center_name: 'International Rice Research Institute',
              },
            ],
          },
        ],
      );

      const result: any = await service.getWorkPackagesByProgramAndArea(
        'SP01',
        'AOW01',
        '2024',
      );

      expect(result.response.tocResultsOutputs[0].indicators).toEqual([
        expect.objectContaining({
          indicator_id: 100,
          center_id: 1,
          center_acronym: 'CIP',
        }),
        expect.objectContaining({
          indicator_id: 100,
          center_id: 2,
          center_acronym: 'IRRI',
        }),
      ]);
      expect(
        result.response.tocResultsOutputs[0].indicators[0].center_acronyms,
      ).toBeUndefined();
    });

    it('should return work packages when repository returns data', async () => {
      const tocContext = { reportingYear: 2024, phaseUuid: 'PHASE-1' };
      mockReportingTocContextService.resolve.mockResolvedValueOnce(tocContext);
      mockTocResultsRepository.findByCompositeCode.mockResolvedValueOnce([
        {
          id: 1,
          category: 'OUTPUT',
          result_title: 'Result 1',
          related_node_id: 'NODE-1',
          indicators: [
            {
              id: 100,
              indicator_description: 'Indicator 1',
              toc_result_indicator_id: 'TRI-1',
              related_node_id: 'NODE-1-IND',
              unit_meassurament: 'km',
              type_value: null,
              type_name: null,
              location: null,
              target_value_sum: 5,
            },
          ],
        },
      ]);

      const result: any = await service.getWorkPackagesByProgramAndArea(
        'SP01',
        'AOW01',
        '2024',
      );

      expect(mockReportingTocContextService.resolve).toHaveBeenCalledWith(2024);
      expect(mockTocResultsRepository.findByCompositeCode).toHaveBeenCalledWith(
        'SP01',
        'SP01-AOW01',
        tocContext,
      );
      expect(result).toMatchObject({
        status: 200,
        response: {
          compositeCode: 'SP01-AOW01',
          year: 2024,
          tocResultsOutcomes: [],
          tocResultsOutputs: [
            {
              id: 1,
              category: 'OUTPUT',
              result_title: 'Result 1',
              related_node_id: 'NODE-1',
            },
          ],
          metadata: {
            total: 1,
            outcomes: 0,
            outputs: 1,
          },
        },
      });
    });

    it('should handle optional year when not provided', async () => {
      mockTocResultsRepository.findByCompositeCode.mockResolvedValueOnce([
        {
          id: 2,
          category: 'OUTPUT',
          result_title: 'Result 2',
          related_node_id: null,
          indicators: [],
        },
      ]);

      const result: any = await service.getWorkPackagesByProgramAndArea(
        'sp02',
        'aow03',
      );

      expect(mockReportingTocContextService.resolve).toHaveBeenCalledWith(
        undefined,
      );
      expect(mockTocResultsRepository.findByCompositeCode).toHaveBeenCalledWith(
        'SP02',
        'SP02-AOW03',
        defaultTocContext,
      );
      expect(result.response.year).toBe(2025);
    });

    it('should return handler error when parameters are missing', async () => {
      const result: any = await service.getWorkPackagesByProgramAndArea('', '');
      expect(result.status).toBe(400);
      expect(mockHandlersError.returnErrorRes).toHaveBeenCalled();
      expect(mockReportingTocContextService.resolve).not.toHaveBeenCalled();
    });

    it('should return handler error when repository yields empty result', async () => {
      mockTocResultsRepository.findByCompositeCode.mockResolvedValueOnce([]);

      const result: any = await service.getWorkPackagesByProgramAndArea(
        'SP03',
        'AOW05',
      );

      expect(result.status).toBe(404);
      expect(mockHandlersError.returnErrorRes).toHaveBeenCalled();
    });

    it('should return handler error when active year is not configured', async () => {
      mockReportingTocContextService.resolve.mockRejectedValueOnce(
        buildTocContextError('No active reporting year was found.', 404),
      );

      const result: any = await service.getWorkPackagesByProgramAndArea(
        'SP03',
        'AOW06',
      );

      expect(result.status).toBe(404);
      expect(mockHandlersError.returnErrorRes).toHaveBeenCalledWith({
        error: expect.objectContaining({
          status: 404,
          message: 'No active reporting year was found.',
        }),
        debug: true,
      });
      expect(
        mockTocResultsRepository.findByCompositeCode,
      ).not.toHaveBeenCalled();
    });

    it('should return handler error when active year is invalid', async () => {
      mockReportingTocContextService.resolve.mockRejectedValueOnce(
        buildTocContextError(
          'The active reporting year configured is invalid.',
          500,
        ),
      );

      const result: any = await service.getWorkPackagesByProgramAndArea(
        'SP03',
        'AOW07',
      );

      expect(result.status).toBe(500);
      expect(mockHandlersError.returnErrorRes).toHaveBeenCalledWith({
        error: expect.objectContaining({
          status: 500,
          message: 'The active reporting year configured is invalid.',
        }),
        debug: true,
      });
      expect(
        mockTocResultsRepository.findByCompositeCode,
      ).not.toHaveBeenCalled();
    });

    it('should enrich indicator targets using the resolved reporting year', async () => {
      const tocContext = { reportingYear: 2026, phaseUuid: 'PHASE-1' };
      mockReportingTocContextService.resolve.mockResolvedValueOnce(tocContext);
      mockTocResultsRepository.findByCompositeCode.mockResolvedValueOnce([
        {
          id: 1,
          category: 'OUTPUT',
          result_title: 'Result 1',
          related_node_id: 'NODE-1',
          indicators: [
            {
              indicator_id: 55,
              indicator_description: 'Indicator 1',
              target_date: 2026,
              target_value: 95,
            },
          ],
        },
      ]);
      mockTocResultsRepository.findTargetsWithCentersByIndicatorId.mockResolvedValueOnce(
        [
          {
            toc_indicator_target_id: 10,
            year: 2026,
            target_value: 95,
            number_target: '1',
            centers: [
              {
                center_id: 1,
                center_acronym: 'ABC',
                center_name: 'Alliance of Bioversity and CIAT - Headquarter',
              },
            ],
          },
          {
            toc_indicator_target_id: 11,
            year: 2026,
            target_value: 79,
            number_target: '1',
            centers: [
              {
                center_id: 3,
                center_acronym: 'CIP',
                center_name: 'International Potato Center',
              },
            ],
          },
        ],
      );

      const result: any = await service.getWorkPackagesByProgramAndArea(
        'SP01',
        'AOW01',
        '2026',
      );

      expect(
        mockTocResultsRepository.findTargetsWithCentersByIndicatorId,
      ).toHaveBeenCalledWith(55, 2026);
      expect(
        result.response.tocResultsOutputs[0].indicators[0].targets_by_center,
      ).toEqual({
        centers: [
          {
            center_id: 1,
            center_acronym: 'ABC',
            center_name: 'Alliance of Bioversity and CIAT - Headquarter',
            targets: [
              {
                toc_indicator_target_id: 10,
                year: 2026,
                target_value: 95,
                number_target: '1',
              },
            ],
          },
          {
            center_id: 3,
            center_acronym: 'CIP',
            center_name: 'International Potato Center',
            targets: [
              {
                toc_indicator_target_id: 11,
                year: 2026,
                target_value: 79,
                number_target: '1',
              },
            ],
          },
        ],
      });
      expect(
        result.response.tocResultsOutputs[0].indicators[0].center_acronym,
      ).toBe('ABC');
      expect(result.response.tocResultsOutputs[0].indicators[0].center_id).toBe(
        1,
      );
    });

    it('should preserve SQL center_acronym when multiple centers share the same target value', async () => {
      const tocContext = { reportingYear: 2026, phaseUuid: 'PHASE-1' };
      mockReportingTocContextService.resolve.mockResolvedValueOnce(tocContext);
      mockTocResultsRepository.findByCompositeCode.mockResolvedValueOnce([
        {
          toc_result_id: 10,
          category: 'OUTCOME',
          result_title: 'Outcome with same targets',
          related_node_id: 'NODE-OUT',
          indicators: [
            {
              indicator_id: 100,
              indicator_description: 'Shared KPI',
              target_date: 2026,
              target_value: 2,
              center_id: 1,
              center_acronym: 'ABC',
            },
            {
              indicator_id: 100,
              indicator_description: 'Shared KPI',
              target_date: 2026,
              target_value: 2,
              center_id: 3,
              center_acronym: 'CIP',
            },
          ],
        },
      ]);
      mockTocResultsRepository.findTargetsWithCentersByIndicatorId.mockResolvedValue(
        [
          {
            toc_indicator_target_id: 10,
            year: 2026,
            target_value: 2,
            number_target: '1',
            centers: [
              {
                center_id: 1,
                center_acronym: 'ABC',
                center_name: 'Alliance of Bioversity and CIAT - Headquarter',
              },
            ],
          },
          {
            toc_indicator_target_id: 11,
            year: 2026,
            target_value: 2,
            number_target: '1',
            centers: [
              {
                center_id: 3,
                center_acronym: 'CIP',
                center_name: 'International Potato Center',
              },
            ],
          },
        ],
      );

      const result: any = await service.getWorkPackagesByProgramAndArea(
        'SP01',
        'AOW01',
        '2026',
      );

      expect(result.response.tocResultsOutcomes[0].indicators).toEqual([
        expect.objectContaining({
          indicator_id: 100,
          center_id: 1,
          center_acronym: 'ABC',
        }),
        expect.objectContaining({
          indicator_id: 100,
          center_id: 3,
          center_acronym: 'CIP',
        }),
      ]);
    });
  });

  /**
   * P2-3296 AC4's endpoint had NO spec at all, which is how the double-count survived: a ToC node
   * with no work package is returned under EVERY Area of Work, so the Science Program average was
   * counting the same node once per AoW. That is also what pulled every AoW toward one figure.
   */
  describe('getScienceProgramTocProgress (P2-3336)', () => {
    beforeEach(() => {
      mockTocResultsRepository.findWorkPackagesByProgram.mockReset();
      mockTocResultsRepository.findByCompositeCode.mockReset();
    });

    const outcome = (
      id: number,
      isAow: boolean | undefined,
      progressValue: number,
    ) => ({
      toc_result_id: id,
      category: 'OUTCOME',
      result_title: `Node ${id}`,
      related_node_id: `N${id}`,
      indicators: [],
      ...(isAow === undefined ? {} : { is_aow: isAow }),
      progress: {
        progress_value: progressValue,
        indicators_counted: 1,
        indicators_total: 1,
      },
    });

    /** The same programme-level node the SQL repeats under every Area of Work. */
    const CROSS_CUT = () => outcome(7483, false, 0);

    const runWithAreas = async (perArea: unknown[][]) => {
      mockReportingTocContextService.resolve.mockResolvedValueOnce({
        reportingYear: 2026,
        phaseUuid: 'PHASE-1',
      });
      mockTocResultsRepository.findWorkPackagesByProgram.mockResolvedValueOnce(
        perArea.map((_, i) => ({
          code: `AOW0${i + 1}`,
          name: `Area ${i + 1}`,
          composeCode: `SP13-AOW0${i + 1}`,
        })),
      );
      for (const nodes of perArea) {
        mockTocResultsRepository.findByCompositeCode.mockResolvedValueOnce(
          nodes,
        );
      }
      return (await service.getScienceProgramTocProgress('SP13')) as any;
    };

    it('does not let one programme-level node weigh once per Area of Work', async () => {
      const withCrossCut = await runWithAreas([
        [outcome(11, true, 100), CROSS_CUT()],
        [outcome(21, true, 50), CROSS_CUT()],
      ]);
      const withoutIt = await runWithAreas([
        [outcome(11, true, 100)],
        [outcome(21, true, 50)],
      ]);

      expect(withCrossCut.response.progress).toEqual(
        withoutIt.response.progress,
      );
      // 100 and 50 -> 75. With the shared 0 counted twice it read 37.5.
      expect(withCrossCut.response.progress.progress_value).toBe(75);
    });

    it('keeps each Area of Work on its own figure instead of a common one', async () => {
      const result = await runWithAreas([
        [outcome(11, true, 100), CROSS_CUT()],
        [outcome(21, true, 0), CROSS_CUT()],
      ]);

      const byCode = Object.fromEntries(
        result.response.areas.map((a: any) => [
          a.code,
          a.progress.progress_value,
        ]),
      );
      expect(byCode).toEqual({ AOW01: 100, AOW02: 0 });
    });

    it('still counts an Area of Work own outcome with a missing is_aow', async () => {
      const result = await runWithAreas([
        [outcome(11, true, 100), outcome(12, undefined, 0)],
      ]);

      expect(result.response.areas[0].progress.progress_value).toBe(50);
    });
  });

  describe('getPortfolioBilateralProjects (WPS-T-2)', () => {
    const seed = () => [
      { official_code: 'SP01', short_name: 'One', name: 'Program One' },
      { official_code: 'SP02', short_name: 'Two', name: 'Program Two' },
      { official_code: 'SP04', short_name: 'Four', name: 'Program Four' },
    ];
    const centers = () => [
      {
        code: 'CENTER-03',
        institutionId: 103,
        clarisa_institution: {
          acronym: 'CIAT',
          name: 'Alliance Bioversity-CIAT',
        },
      },
      {
        code: 'CENTER-16',
        institutionId: 221,
        clarisa_institution: {
          acronym: 'SMO',
          name: 'CGIAR System Organization',
        },
      },
      {
        code: 'CENTER-17',
        institutionId: 10961,
        clarisa_institution: { acronym: 'SO', name: 'System Office' },
      },
    ];
    const fact = (o: any) => ({
      id: 0,
      organizationCode: null,
      sourceCenterAcronym: null,
      approvedProgramCodes: [],
      namedProgramCodes: [],
      hasBilateral: false,
      hasW1w2: false,
      ...o,
    });
    const falsifierRows = () => [
      fact({
        id: 1,
        organizationCode: 103,
        approvedProgramCodes: ['SP01'],
        namedProgramCodes: ['SP01'],
        hasBilateral: true,
        hasW1w2: true,
      }),
      fact({
        id: 4,
        sourceCenterAcronym: 'CIAT',
        approvedProgramCodes: ['SP01', 'SP04'],
      }),
      fact({
        id: 9,
        sourceCenterAcronym: 'XYZ',
        approvedProgramCodes: ['SP02'],
      }),
      fact({
        id: 10,
        organizationCode: 10961,
        approvedProgramCodes: ['SP01'],
      }),
      fact({ id: 2, hasBilateral: true }),
    ];
    const openVersion = {
      id: '42',
      phase_name: 'Reporting 2026',
      phase_year: 2026,
      status: true,
    };

    beforeEach(() => {
      mockVersionRepository.findOne.mockReset();
      mockVersionRepository.findOne.mockResolvedValue(openVersion);
      mockClarisaInitiativesRepository.find.mockReset();
      mockClarisaInitiativesRepository.find.mockResolvedValue(seed());
      mockClarisaCenterRepository.find.mockReset();
      mockClarisaCenterRepository.find.mockResolvedValue(centers());
      mockClarisaProjectsRepository.getPortfolioProjectFacts.mockReset();
      mockClarisaProjectsRepository.getPortfolioProjectFacts.mockResolvedValue(
        falsifierRows(),
      );
    });

    const byCode = (list: any[], code: string | null) =>
      list.find((i) => i.code === code);

    it('aggregates totals, by P/A, by Center and the unmapped count (S-1.1..S-6.1)', async () => {
      const result = (await service.getPortfolioBilateralProjects()) as any;

      expect(result.status).toBe(HttpStatus.OK);
      expect(result.response.versionId).toBe(42);
      expect(result.response.phaseYear).toBe(2026);
      expect(result.response.phaseName).toBe('Reporting 2026');
      expect(result.response.totals).toEqual({
        mapped: 4,
        withBilateralResults: 1,
        w1w2Contributors: 1,
      });
      const { byProgram, byCenter } = result.response;
      expect(byCode(byProgram, 'SP01')).toMatchObject({
        shortName: 'One',
        name: 'Program One',
        mapped: 3,
        withBilateralResults: 1,
        w1w2Contributors: 1,
      });
      expect(byCode(byProgram, 'SP04').mapped).toBe(1);
      expect(byCode(byProgram, 'SP02').mapped).toBe(1);
      expect(byProgram).toHaveLength(3);

      expect(byCode(byCenter, 'CENTER-03')).toMatchObject({
        acronym: 'CIAT',
        name: 'Alliance Bioversity-CIAT',
        mapped: 2,
        withBilateralResults: 1,
        w1w2Contributors: 1,
      });
      expect(byCode(byCenter, 'CENTER-17').mapped).toBe(1);
      expect(byCode(byCenter, null)).toMatchObject({
        acronym: null,
        name: null,
        mapped: 1,
      });
      expect(byCode(byCenter, 'CENTER-16')).toBeUndefined();
      expect(byCenter.reduce((n: number, c: any) => n + c.mapped, 0)).toBe(4);
      expect(result.response.unmappedWithBilateralResults).toBe(1);
    });

    // changes/portfolio-graphs-clarity PGC-T-1 (Scenarios 4.1-4.6, 5.1). Under the
    // old rule (per-P/A count from approved mapping) this fixture gives
    // SP01 0, SP02 1, SP05 1, SP09 1; under the new rule SP01 3, SP02 0, SP05 0, SP09 1.
    describe('per-P/A withBilateralResults follows the named P/As (PGC-R-4)', () => {
      const pgcSeed = () => [
        { official_code: 'SP01', short_name: 'One', name: 'Program One' },
        { official_code: 'SP02', short_name: 'Two', name: 'Program Two' },
        { official_code: 'SP05', short_name: 'Five', name: 'Program Five' },
        { official_code: 'SP09', short_name: 'Nine', name: 'Program Nine' },
      ];
      const pgcRows = () => [
        // 4.1 + 4.2 + 4.3: mapped to SP05, results name SP01 (primary) + SP09 (draft)
        fact({
          id: 1,
          organizationCode: 103,
          approvedProgramCodes: ['SP05'],
          namedProgramCodes: ['SP01', 'SP09'],
          hasBilateral: true,
        }),
        // 4.2 BUT: declined SP02 request is not returned by the repository
        fact({
          id: 2,
          approvedProgramCodes: ['SP02'],
          namedProgramCodes: ['SP01'],
          hasBilateral: true,
        }),
        // 4.5: unmapped project naming SP01
        fact({
          id: 3,
          approvedProgramCodes: [],
          namedProgramCodes: ['SP01'],
          hasBilateral: true,
        }),
        // 4.6: SP01 named by three results (and case/space variants)
        fact({
          id: 4,
          approvedProgramCodes: ['SP01'],
          namedProgramCodes: ['SP01', 'SP01', ' sp01 '],
          hasBilateral: true,
        }),
        // 4.4: only W1/W2 results
        fact({
          id: 5,
          approvedProgramCodes: ['SP09'],
          namedProgramCodes: [],
          hasW1w2: true,
        }),
      ];

      it('counts per P/A by named codes and leaves every other figure as before', async () => {
        mockClarisaInitiativesRepository.find.mockResolvedValue(pgcSeed());
        mockClarisaProjectsRepository.getPortfolioProjectFacts.mockResolvedValue(
          pgcRows(),
        );
        const { response } =
          (await service.getPortfolioBilateralProjects()) as any;
        const { byProgram, byCenter, totals } = response;

        // new per-P/A withBilateralResults (4.1, 4.2, 4.3, 4.6)
        expect(
          byProgram.map((p: any) => [p.code, p.withBilateralResults]),
        ).toEqual([
          ['SP01', 3],
          ['SP02', 0],
          ['SP05', 0],
          ['SP09', 1],
        ]);
        // unchanged per-P/A mapped / w1w2Contributors (4.3 still mapped, 5.1)
        expect(
          byProgram.map((p: any) => [p.code, p.mapped, p.w1w2Contributors]),
        ).toEqual([
          ['SP01', 1, 0],
          ['SP02', 1, 0],
          ['SP05', 1, 0],
          ['SP09', 1, 1],
        ]);
        // 5.1 values the old loop gives on this fixture
        expect(totals).toEqual({
          mapped: 4,
          withBilateralResults: 3,
          w1w2Contributors: 1,
        });
        expect(byCode(byCenter, 'CENTER-03')).toMatchObject({
          mapped: 1,
          withBilateralResults: 1,
          w1w2Contributors: 0,
        });
        expect(byCode(byCenter, null)).toMatchObject({
          mapped: 3,
          withBilateralResults: 2,
          w1w2Contributors: 1,
        });
        expect(response.unmappedWithBilateralResults).toBe(1);
      });

      it('tolerates a fact row without namedProgramCodes (counts 0)', async () => {
        mockClarisaInitiativesRepository.find.mockResolvedValue(pgcSeed());
        const row: any = fact({
          id: 6,
          approvedProgramCodes: ['SP01'],
          hasBilateral: true,
        });
        delete row.namedProgramCodes;
        mockClarisaProjectsRepository.getPortfolioProjectFacts.mockResolvedValue(
          [row],
        );
        const { response } =
          (await service.getPortfolioBilateralProjects()) as any;
        expect(byCode(response.byProgram, 'SP01')).toMatchObject({
          mapped: 1,
          withBilateralResults: 0,
        });
        expect(response.totals.withBilateralResults).toBe(1);
      });
    });

    it('keeps a seed P/A with zero mapped projects (S-5.1)', async () => {
      mockClarisaProjectsRepository.getPortfolioProjectFacts.mockResolvedValue(
        [],
      );
      const result = (await service.getPortfolioBilateralProjects()) as any;

      expect(result.status).toBe(HttpStatus.OK);
      expect(result.response.byProgram).toHaveLength(3);
      expect(byCode(result.response.byProgram, 'SP02')).toMatchObject({
        mapped: 0,
        withBilateralResults: 0,
        w1w2Contributors: 0,
      });
      expect(result.response.byCenter).toEqual([]);
      expect(result.response.unmappedWithBilateralResults).toBe(0);
    });

    it('drops codes outside the seed and counts a repeated code once', async () => {
      mockClarisaProjectsRepository.getPortfolioProjectFacts.mockResolvedValue([
        fact({ id: 1, approvedProgramCodes: [' sp01 ', 'SP01', 'XX99'] }),
      ]);
      const result = (await service.getPortfolioBilateralProjects()) as any;

      expect(byCode(result.response.byProgram, 'SP01').mapped).toBe(1);
      expect(byCode(result.response.byProgram, 'XX99')).toBeUndefined();
      expect(result.response.totals.mapped).toBe(1);
    });

    it('carries null institution fields for an alias Center with no Center row', async () => {
      mockClarisaCenterRepository.find.mockResolvedValue([]);
      mockClarisaProjectsRepository.getPortfolioProjectFacts.mockResolvedValue([
        fact({
          id: 1,
          sourceCenterAcronym: 'CIAT',
          approvedProgramCodes: ['SP01'],
        }),
      ]);
      const result = (await service.getPortfolioBilateralProjects()) as any;

      expect(byCode(result.response.byCenter, 'CENTER-03')).toMatchObject({
        acronym: null,
        name: null,
        mapped: 1,
      });
    });

    it('loads the Centers with their institution relation', async () => {
      await service.getPortfolioBilateralProjects();
      expect(mockClarisaCenterRepository.find).toHaveBeenCalledWith({
        relations: { clarisa_institution: true },
      });
    });

    describe('version resolution (WPS-DD-3)', () => {
      it('calls the repository with the phase year and the numeric version id, never undefined', async () => {
        await service.getPortfolioBilateralProjects();
        expect(
          mockClarisaProjectsRepository.getPortfolioProjectFacts,
        ).toHaveBeenCalledWith(2026, 42);
      });

      it('by id: active + Reporting module, with no status filter (closed phase accepted)', async () => {
        mockVersionRepository.findOne.mockResolvedValue({
          ...openVersion,
          id: '7',
          phase_year: 2025,
          status: false,
        });
        const result = (await service.getPortfolioBilateralProjects(7)) as any;

        expect(result.status).toBe(HttpStatus.OK);
        expect(result.response.versionId).toBe(7);
        const where = mockVersionRepository.findOne.mock.calls[0][0].where;
        expect(where).toEqual({
          id: 7,
          is_active: true,
          app_module_id: AppModuleIdEnum.REPORTING,
        });
        expect(where).not.toHaveProperty('status');
        expect(
          mockClarisaProjectsRepository.getPortfolioProjectFacts,
        ).toHaveBeenCalledWith(2025, 7);
      });

      it('an id that is not an active Reporting version (e.g. IPSR) is a 404', async () => {
        mockVersionRepository.findOne.mockResolvedValue(null);
        const result = (await service.getPortfolioBilateralProjects(99)) as any;

        expect(result.status).toBe(HttpStatus.NOT_FOUND);
        expect(
          mockClarisaProjectsRepository.getPortfolioProjectFacts,
        ).not.toHaveBeenCalled();
      });

      it('no id: uses the open Reporting version', async () => {
        await service.getPortfolioBilateralProjects();
        expect(mockVersionRepository.findOne).toHaveBeenCalledTimes(1);
        expect(mockVersionRepository.findOne.mock.calls[0][0].where).toEqual({
          status: true,
          is_active: true,
          app_module_id: AppModuleIdEnum.REPORTING,
        });
      });

      it('no id and no open phase: falls back to the newest active Reporting version', async () => {
        mockVersionRepository.findOne
          .mockResolvedValueOnce(null)
          .mockResolvedValueOnce({
            ...openVersion,
            id: '30',
            phase_year: 2025,
            status: false,
          });
        const result = (await service.getPortfolioBilateralProjects()) as any;

        expect(result.status).toBe(HttpStatus.OK);
        expect(result.response.versionId).toBe(30);
        const fallback = mockVersionRepository.findOne.mock.calls[1][0];
        expect(fallback.where).toEqual({
          is_active: true,
          app_module_id: AppModuleIdEnum.REPORTING,
        });
        expect(fallback.order).toEqual({ phase_year: 'DESC', id: 'DESC' });
      });

      it('no Reporting version at all is a 404', async () => {
        mockVersionRepository.findOne.mockResolvedValue(null);
        const result = (await service.getPortfolioBilateralProjects()) as any;
        expect(result.status).toBe(HttpStatus.NOT_FOUND);
      });

      it('a non-positive resolved id is a 404', async () => {
        mockVersionRepository.findOne.mockResolvedValue({
          ...openVersion,
          id: null,
        });
        const result = (await service.getPortfolioBilateralProjects()) as any;
        expect(result.status).toBe(HttpStatus.NOT_FOUND);
      });
    });

    it('turns a repository failure into a generic 500 without SQL', async () => {
      mockClarisaProjectsRepository.getPortfolioProjectFacts.mockRejectedValue(
        Object.assign(new Error('select * from clarisa_projects boom'), {
          code: 'ER_X',
        }),
      );
      const result = (await service.getPortfolioBilateralProjects()) as any;

      expect(result.status).toBe(HttpStatus.INTERNAL_SERVER_ERROR);
      expect(JSON.stringify(result)).not.toContain('clarisa_projects');
    });
  });

  // @akili-spec changes/itsm-2153-portfolio-overview-adjustments/w1w2-contributing-projects-detail (WCP-T-1)
  describe('getPortfolioBilateralProjectList (WCP-T-1)', () => {
    const fact = (o: any) => ({
      id: 0,
      organizationCode: null,
      sourceCenterAcronym: null,
      approvedProgramCodes: [],
      namedProgramCodes: [],
      hasBilateral: false,
      hasW1w2: false,
      ...o,
    });
    // 5 rows: 3 mapped (1, 4, 9) and 2 unmapped (2 has flags, 11 is whitespace-only).
    const rows = () => [
      fact({
        id: 9,
        sourceCenterAcronym: 'XYZ',
        approvedProgramCodes: ['SP02'],
      }),
      fact({
        id: 1,
        organizationCode: 103,
        approvedProgramCodes: ['sp04', ' SP01 '],
        hasBilateral: true,
        hasW1w2: true,
      }),
      fact({
        id: 4,
        sourceCenterAcronym: 'CIAT',
        approvedProgramCodes: ['SP01'],
        hasW1w2: true,
      }),
      fact({
        id: 2,
        approvedProgramCodes: [],
        hasBilateral: true,
        hasW1w2: true,
      }),
      fact({ id: 11, approvedProgramCodes: ['  '], hasW1w2: true }),
    ];
    const names = () => [
      { id: 9, shortName: 'B-9', fullName: 'Nine' },
      { id: 1, shortName: 'B-1', fullName: 'One' },
      { id: 4, shortName: 'B-4', fullName: null },
    ];
    const results = () => [
      {
        projectId: 1,
        resultCode: 101,
        title: 'R101',
        leadProgramCode: 'SP01',
        statusName: 'Submitted',
      },
      {
        projectId: 1,
        resultCode: 101,
        title: 'R101',
        leadProgramCode: 'SP01',
        statusName: 'Submitted',
      },
      {
        projectId: 1,
        resultCode: 102,
        title: 'R102',
        leadProgramCode: null,
        statusName: null,
      },
    ];
    const openVersion = {
      id: '42',
      phase_name: 'Reporting 2026',
      phase_year: 2026,
      status: true,
    };
    const repo = () => mockClarisaProjectsRepository as any;

    beforeEach(() => {
      mockVersionRepository.findOne.mockReset();
      mockVersionRepository.findOne.mockResolvedValue(openVersion);
      mockClarisaInitiativesRepository.find.mockReset();
      mockClarisaInitiativesRepository.find.mockResolvedValue([]);
      mockClarisaCenterRepository.find.mockReset();
      mockClarisaCenterRepository.find.mockResolvedValue([
        {
          code: 'CENTER-03',
          institutionId: 103,
          clarisa_institution: {
            acronym: 'CIAT',
            name: 'Alliance Bioversity-CIAT',
          },
        },
      ]);
      repo().getPortfolioProjectFacts.mockReset();
      repo().getPortfolioProjectFacts.mockResolvedValue(rows());
      repo().getPortfolioProjectNames.mockReset();
      repo().getPortfolioProjectNames.mockResolvedValue(names());
      repo().getPortfolioProjectW1w2Results.mockReset();
      repo().getPortfolioProjectW1w2Results.mockResolvedValue(results());
    });

    it('lists exactly the KPI sets: same N as totals (mapped, W3, W1/W2) on one fixture', async () => {
      const totals = ((await service.getPortfolioBilateralProjects()) as any)
        .response.totals;
      const list = (await service.getPortfolioBilateralProjectList()) as any;
      const projects = list.response.projects;

      expect(list.status).toBe(HttpStatus.OK);
      expect(totals).toEqual({
        mapped: 3,
        withBilateralResults: 1,
        w1w2Contributors: 2,
      });
      expect(projects).toHaveLength(totals.mapped);
      expect(projects.filter((p: any) => p.hasBilateral)).toHaveLength(
        totals.withBilateralResults,
      );
      expect(projects.filter((p: any) => p.hasW1w2)).toHaveLength(
        totals.w1w2Contributors,
      );
    });

    it('a whitespace-only mapping code is unmapped: absent from totals and list', async () => {
      const totals = ((await service.getPortfolioBilateralProjects()) as any)
        .response.totals;
      const ids = (
        (await service.getPortfolioBilateralProjectList()) as any
      ).response.projects.map((p: any) => p.id);
      expect(ids).not.toContain(11);
      expect(ids).not.toContain(2);
      expect(totals.mapped).toBe(3);
    });

    it('orders by project code and builds each item from names, owner Center and sorted codes', async () => {
      const response = (
        (await service.getPortfolioBilateralProjectList()) as any
      ).response;
      expect(response.versionId).toBe(42);
      expect(response.phaseYear).toBe(2026);
      expect(response.projects.map((p: any) => p.code)).toEqual([
        'B-1',
        'B-4',
        'B-9',
      ]);
      expect(response.projects[0]).toMatchObject({
        id: 1,
        name: 'One',
        programCodes: ['SP01', 'SP04'],
        ownerCenter: { code: 'CENTER-03', acronym: 'CIAT' },
        hasBilateral: true,
        hasW1w2: true,
      });
      expect(response.projects[1].ownerCenter).toEqual({
        code: 'CENTER-03',
        acronym: 'CIAT',
      });
      expect(response.projects[1].name).toBeNull();
      expect(response.projects[2].ownerCenter).toBeNull();
    });

    it('reads names for the mapped ids and results only for mapped hasW1w2 ids at the resolved version', async () => {
      await service.getPortfolioBilateralProjectList();
      expect(
        [...repo().getPortfolioProjectNames.mock.calls[0][0]].sort(),
      ).toEqual([1, 4, 9]);
      expect(
        [...repo().getPortfolioProjectW1w2Results.mock.calls[0][0]].sort(),
      ).toEqual([1, 4]);
      expect(repo().getPortfolioProjectW1w2Results.mock.calls[0][1]).toBe(42);
    });

    it('collapses duplicate (project, result) rows and keeps a null lead and status', async () => {
      const first = ((await service.getPortfolioBilateralProjectList()) as any)
        .response.projects[0];
      expect(first.w1w2Results).toHaveLength(2);
      expect(first.w1w2Results).toEqual([
        {
          resultCode: 101,
          title: 'R101',
          leadProgramCode: 'SP01',
          statusName: 'Submitted',
        },
        {
          resultCode: 102,
          title: 'R102',
          leadProgramCode: null,
          statusName: null,
        },
      ]);
    });

    it('a hasW1w2 project with no result rows stays listed with an empty results list', async () => {
      const projects = (
        (await service.getPortfolioBilateralProjectList()) as any
      ).response.projects;
      const four = projects.find((p: any) => p.id === 4);
      expect(four.hasW1w2).toBe(true);
      expect(four.w1w2Results).toEqual([]);
      expect(projects.find((p: any) => p.id === 9).w1w2Results).toEqual([]);
    });

    it('404 passes through when no Reporting version resolves', async () => {
      mockVersionRepository.findOne.mockResolvedValue(null);
      const result = (await service.getPortfolioBilateralProjectList(
        99,
      )) as any;
      expect(result.status).toBe(HttpStatus.NOT_FOUND);
      expect(repo().getPortfolioProjectFacts).not.toHaveBeenCalled();
    });

    it('turns a repository failure into a generic 500 without SQL', async () => {
      repo().getPortfolioProjectNames.mockRejectedValue(
        Object.assign(new Error('select * from clarisa_projects boom'), {
          code: 'ER_X',
        }),
      );
      const result = (await service.getPortfolioBilateralProjectList()) as any;
      expect(result.status).toBe(HttpStatus.INTERNAL_SERVER_ERROR);
      expect(JSON.stringify(result)).not.toContain('clarisa_projects');
    });
  });

  describe('getPortfolioContributionRequests (CRP-T-2)', () => {
    const openVersion = {
      id: '42',
      phase_name: 'Reporting 2026',
      phase_year: 2026,
      status: true,
    };
    // Seed P/As carry ids; SP99 / id 99 is outside the open portfolio.
    const seed = () => [
      { id: 1, official_code: 'SP01', short_name: 'One' },
      { id: 5, official_code: 'SP05', short_name: 'Five' },
      { id: 9, official_code: 'SP09', short_name: 'Nine' },
    ];
    const fact = (o: any) => ({
      requestId: 0,
      resultId: 0,
      resultCode: 0,
      resultTitle: 't',
      requesterInitiativeId: null,
      requesterCode: null,
      approvingInitiativeId: null,
      approvingCode: null,
      statusId: 1,
      requestedDate: null,
      ...o,
    });
    const facts = () => [
      fact({
        requestId: 1,
        resultCode: 101,
        resultTitle: 'Result A',
        requesterInitiativeId: 1,
        requesterCode: 'SP01',
        approvingInitiativeId: 5,
        approvingCode: 'SP05',
        statusId: 1,
        requestedDate: new Date('2026-03-01T10:00:00.000Z'),
      }),
      fact({
        requestId: 2,
        resultCode: 102,
        requesterInitiativeId: 5,
        requesterCode: 'SP05',
        approvingInitiativeId: 1,
        approvingCode: 'SP01',
        statusId: 2,
      }),
      fact({
        requestId: 3,
        resultCode: 103,
        requesterInitiativeId: 1,
        requesterCode: 'SP01',
        approvingInitiativeId: 5,
        approvingCode: 'SP05',
        statusId: 3,
      }),
      fact({
        requestId: 4,
        resultCode: 104,
        resultTitle: 'Result D',
        requesterInitiativeId: 1,
        requesterCode: 'SP01',
        approvingInitiativeId: 99,
        approvingCode: 'X99',
        statusId: 1,
        requestedDate: '2026-04-02 08:30:00',
      }),
    ];
    const byCode = (list: any[], code: string) =>
      list.find((i) => i.code === code);

    beforeEach(() => {
      mockVersionRepository.findOne.mockReset();
      mockVersionRepository.findOne.mockResolvedValue(openVersion);
      mockClarisaInitiativesRepository.find.mockReset();
      mockClarisaInitiativesRepository.find.mockResolvedValue(seed());
      mockShareResultRequestRepository.getPortfolioContributionRequestFacts.mockReset();
      mockShareResultRequestRepository.getPortfolioContributionRequestFacts.mockResolvedValue(
        facts(),
      );
    });

    it('aggregates sent / received per seed P/A and zero-fills SP09 (R-1)', async () => {
      const result = (await service.getPortfolioContributionRequests()) as any;

      expect(result.status).toBe(HttpStatus.OK);
      expect(result.response.versionId).toBe(42);
      expect(result.response.phaseYear).toBe(2026);
      const { byProgram } = result.response;
      expect(byProgram).toHaveLength(3);
      const sp01 = byCode(byProgram, 'SP01');
      expect(sp01).toMatchObject({ initiativeId: 1, shortName: 'One' });
      expect(sp01.sent).toEqual({ pending: 2, accepted: 0, declined: 1 });
      expect(sp01.received).toEqual({ pending: 0, accepted: 1, declined: 0 });
      const sp05 = byCode(byProgram, 'SP05');
      expect(sp05.received).toEqual({ pending: 1, accepted: 0, declined: 1 });
      expect(sp05.sent).toEqual({ pending: 0, accepted: 1, declined: 0 });
      const zero = { pending: 0, accepted: 0, declined: 0 };
      expect(byCode(byProgram, 'SP09')).toMatchObject({
        sent: zero,
        received: zero,
      });
    });

    it('counts each request once in totals, incl. the non-seed one (not sent + received)', async () => {
      const result = (await service.getPortfolioContributionRequests()) as any;
      expect(result.response.totals).toEqual({
        pending: 2,
        accepted: 1,
        declined: 1,
      });
    });

    it('lists only the status-1 requests in pending, with ISO dates, no e-mails', async () => {
      const result = (await service.getPortfolioContributionRequests()) as any;
      const { pending } = result.response;

      expect(pending).toHaveLength(2);
      const a = pending.find((p: any) => p.requestId === 1);
      expect(a).toEqual({
        requestId: 1,
        resultCode: 101,
        title: 'Result A',
        requesterCode: 'SP01',
        approvingCode: 'SP05',
        requestedDate: '2026-03-01T10:00:00.000Z',
      });
      const d = pending.find((p: any) => p.requestId === 4);
      expect(d).toMatchObject({
        title: 'Result D',
        requesterCode: 'SP01',
        approvingCode: 'X99',
      });
      expect(d.requestedDate).toBe(
        new Date('2026-04-02 08:30:00').toISOString(),
      );
      expect(pending.map((p: any) => p.requestId).sort()).toEqual([1, 4]);
    });

    it('returns requestedDate null when the fact has none or an invalid one', async () => {
      mockShareResultRequestRepository.getPortfolioContributionRequestFacts.mockResolvedValue(
        [
          fact({ requestId: 7, statusId: 1, requestedDate: null }),
          fact({ requestId: 8, statusId: 1, requestedDate: 'not-a-date' }),
        ],
      );
      const result = (await service.getPortfolioContributionRequests()) as any;
      expect(result.status).toBe(HttpStatus.OK);
      expect(result.response.pending.map((p: any) => p.requestedDate)).toEqual([
        null,
        null,
      ]);
    });

    it('passes the numeric version id to the repository', async () => {
      await service.getPortfolioContributionRequests();
      expect(
        mockShareResultRequestRepository.getPortfolioContributionRequestFacts,
      ).toHaveBeenCalledWith(42);
    });

    it('seeds P/As from portfolio 3, active, entity types 22/23/24', async () => {
      await service.getPortfolioContributionRequests();
      const where =
        mockClarisaInitiativesRepository.find.mock.calls[0][0].where;
      expect(where).toMatchObject({ portfolio_id: 3, active: true });
      expect(where.cgiar_entity_type_id.value).toEqual([22, 23, 24]);
    });

    it('no Reporting version at all is a 404 and the repository is not called', async () => {
      mockVersionRepository.findOne.mockResolvedValue(null);
      const result = (await service.getPortfolioContributionRequests()) as any;
      expect(result.status).toBe(HttpStatus.NOT_FOUND);
      expect(
        mockShareResultRequestRepository.getPortfolioContributionRequestFacts,
      ).not.toHaveBeenCalled();
    });

    it('a non-positive resolved id is a 404', async () => {
      mockVersionRepository.findOne.mockResolvedValue({
        ...openVersion,
        id: null,
      });
      const result = (await service.getPortfolioContributionRequests()) as any;
      expect(result.status).toBe(HttpStatus.NOT_FOUND);
    });

    it('turns a repository failure into a generic 500 without SQL', async () => {
      mockShareResultRequestRepository.getPortfolioContributionRequestFacts.mockRejectedValue(
        Object.assign(new Error('select * from share_result_request boom'), {
          code: 'ER_X',
        }),
      );
      const result = (await service.getPortfolioContributionRequests()) as any;
      expect(result.status).toBe(HttpStatus.INTERNAL_SERVER_ERROR);
      expect(JSON.stringify(result)).not.toContain('share_result_request');
    });
  });

  describe('getPortfolioResultDimensions (GLF-T-1)', () => {
    const openVersion = {
      id: '42',
      phase_name: 'Reporting 2026',
      phase_year: 2026,
      status: true,
    };
    const rows = () => ({
      projectLinks: [
        { result_id: '1', project_id: '5' },
        { result_id: '2', project_id: '5' },
        { result_id: '2', project_id: '6' },
      ],
      centerLinks: [
        { result_id: '1', center_id: 'CENTER-03' },
        { result_id: '2', center_id: 'CENTER-99' },
      ],
      projects: [
        {
          id: '5',
          short_name: 'P5',
          full_name: 'Project 5',
          is_w3: '1',
          organization_code: '103',
          source_center_acronym: null,
        },
        {
          id: '6',
          short_name: 'P6',
          full_name: 'Project 6',
          is_w3: '0',
          organization_code: null,
          source_center_acronym: 'CIMMYT',
        },
      ],
      centers: [{ code: 'CENTER-03', acronym: 'CIAT', name: 'Alliance' }],
      rejections: [
        {
          result_id: '1',
          comment: '  Evidence link broken  ',
          initiative_code: 'SP03',
          initiative_name: 'Program 3',
          rejected_at: '2026-11-10',
        },
        {
          result_id: '2',
          comment: '   ',
          initiative_code: null,
          initiative_name: null,
          rejected_at: '2026-11-11',
        },
        {
          result_id: '3',
          comment: null,
          initiative_code: 'SP01',
          initiative_name: 'Program 1',
          rejected_at: '2026-11-12',
        },
      ],
    });

    beforeEach(() => {
      mockVersionRepository.findOne.mockReset();
      mockVersionRepository.findOne.mockResolvedValue(openVersion);
      mockResultRepository.getPortfolioResultDimensions.mockReset();
      mockResultRepository.getPortfolioResultDimensions.mockResolvedValue(
        rows(),
      );
      mockClarisaCenterRepository.find.mockReset();
      mockClarisaCenterRepository.find.mockResolvedValue([
        {
          code: 'CENTER-03',
          institutionId: 103,
          clarisa_institution: { acronym: 'CIAT', name: 'Alliance' },
        },
      ]);
    });

    it('shapes positional pairs, labels and the W3 project ids (S-11.1, S-11.2)', async () => {
      const result = (await service.getPortfolioResultDimensions()) as any;

      expect(result.status).toBe(HttpStatus.OK);
      expect(
        mockResultRepository.getPortfolioResultDimensions,
      ).toHaveBeenCalledWith(42);
      expect(result.response).toEqual({
        versionId: 42,
        phaseName: 'Reporting 2026',
        projectLinks: [
          [1, 5],
          [2, 5],
          [2, 6],
        ],
        centerLinks: [
          [1, 'CENTER-03'],
          [2, 'CENTER-99'],
        ],
        projects: [
          {
            id: 5,
            shortName: 'P5',
            fullName: 'Project 5',
            ownerCenterCode: 'CENTER-03',
          },
          {
            id: 6,
            shortName: 'P6',
            fullName: 'Project 6',
            ownerCenterCode: 'CENTER-05',
          },
        ],
        centers: [
          { code: 'CENTER-03', acronym: 'CIAT', name: 'Alliance' },
          { code: 'CENTER-99', acronym: 'CENTER-99', name: 'CENTER-99' },
          { code: 'CENTER-05', acronym: 'CENTER-05', name: 'CENTER-05' },
        ],
        w3ProjectIds: [5],
        rejections: [
          {
            resultId: 1,
            comment: 'Evidence link broken',
            programCode: 'SP03',
            programName: 'Program 3',
            rejectedAt: '2026-11-10',
          },
          {
            resultId: 2,
            comment: null,
            programCode: null,
            programName: null,
            rejectedAt: '2026-11-11',
          },
          {
            resultId: 3,
            comment: null,
            programCode: 'SP01',
            programName: 'Program 1',
            rejectedAt: '2026-11-12',
          },
        ],
      });
    });

    it('owner Center: organization_code wins; alias fallback labelled by code; unknown is null (BOC-T-1 F1-F3)', async () => {
      mockResultRepository.getPortfolioResultDimensions.mockResolvedValue({
        ...rows(),
        projects: [
          ...rows().projects,
          {
            id: '7',
            short_name: 'P7',
            full_name: 'Project 7',
            is_w3: '0',
            organization_code: null,
            source_center_acronym: null,
          },
        ],
      });
      const result = (await service.getPortfolioResultDimensions()) as any;

      expect(
        result.response.projects.map((p: any) => [p.id, p.ownerCenterCode]),
      ).toEqual([
        [5, 'CENTER-03'],
        [6, 'CENTER-05'],
        [7, null],
      ]);
      expect(result.response.centers).toContainEqual({
        code: 'CENTER-05',
        acronym: 'CENTER-05',
        name: 'CENTER-05',
      });
    });

    it('owner Center: no duplicate in centers; an owner-only code takes the institution labels (BOC-T-1 F4)', async () => {
      mockClarisaCenterRepository.find.mockResolvedValue([
        {
          code: 'CENTER-03',
          institutionId: 103,
          clarisa_institution: { acronym: 'CIAT', name: 'Alliance' },
        },
        {
          code: 'CENTER-08',
          institutionId: 108,
          clarisa_institution: { acronym: 'ILRI', name: 'Livestock' },
        },
      ]);
      mockResultRepository.getPortfolioResultDimensions.mockResolvedValue({
        ...rows(),
        projects: [
          {
            id: '5',
            short_name: 'P5',
            full_name: 'Project 5',
            is_w3: '1',
            organization_code: '103',
            source_center_acronym: null,
          },
          {
            id: '8',
            short_name: 'P8',
            full_name: 'Project 8',
            is_w3: '0',
            organization_code: '108',
            source_center_acronym: null,
          },
        ],
      });
      const result = (await service.getPortfolioResultDimensions()) as any;

      expect(
        result.response.centers.filter((c: any) => c.code === 'CENTER-03'),
      ).toHaveLength(1);
      expect(result.response.centers).toContainEqual({
        code: 'CENTER-08',
        acronym: 'ILRI',
        name: 'Livestock',
      });
    });

    it('does not load the Center index when the version is not found (BOC-T-1 F5)', async () => {
      mockVersionRepository.findOne.mockResolvedValue(null);
      const result = (await service.getPortfolioResultDimensions(99)) as any;

      expect(result.status).toBe(HttpStatus.NOT_FOUND);
      expect(mockClarisaCenterRepository.find).not.toHaveBeenCalled();
    });

    it('returns rejections: [] when the query returns none (PRE-R-8)', async () => {
      mockResultRepository.getPortfolioResultDimensions.mockResolvedValue({
        ...rows(),
        rejections: [],
      });
      const result = (await service.getPortfolioResultDimensions()) as any;
      expect(result.response.rejections).toEqual([]);

      mockResultRepository.getPortfolioResultDimensions.mockResolvedValue({
        ...rows(),
        rejections: undefined,
      });
      const again = (await service.getPortfolioResultDimensions()) as any;
      expect(again.response.rejections).toEqual([]);
    });

    it('keeps a Center code missing from the catalogue, labelled by its code', async () => {
      const result = (await service.getPortfolioResultDimensions()) as any;

      expect(result.response.centers).toContainEqual({
        code: 'CENTER-99',
        acronym: 'CENTER-99',
        name: 'CENTER-99',
      });
      expect(
        result.response.centerLinks.some((p: any[]) => p[1] === 'CENTER-99'),
      ).toBe(true);
    });

    it('resolves a given versionId through the Reporting version lookup', async () => {
      await service.getPortfolioResultDimensions(7);

      expect(mockVersionRepository.findOne.mock.calls[0][0].where).toEqual({
        id: 7,
        is_active: true,
        app_module_id: AppModuleIdEnum.REPORTING,
      });
    });

    it('an id that is not an active Reporting version is a 404', async () => {
      mockVersionRepository.findOne.mockResolvedValue(null);
      const result = (await service.getPortfolioResultDimensions(99)) as any;

      expect(result.status).toBe(HttpStatus.NOT_FOUND);
      expect(
        mockResultRepository.getPortfolioResultDimensions,
      ).not.toHaveBeenCalled();
    });

    it('turns a database failure into a generic 500 with no SQL in the body or the log', async () => {
      const errorSpy = jest
        .spyOn((service as any)._logger, 'error')
        .mockImplementation(() => undefined);
      mockResultRepository.getPortfolioResultDimensions.mockRejectedValue(
        Object.assign(new Error('select * from results_center boom'), {
          code: 'ER_X',
        }),
      );

      const result = (await service.getPortfolioResultDimensions()) as any;

      expect(result.status).toBe(HttpStatus.INTERNAL_SERVER_ERROR);
      expect(JSON.stringify(result)).not.toContain('results_center');
      expect(errorSpy).toHaveBeenCalledTimes(1);
      const logged = errorSpy.mock.calls.map((c) => String(c[0])).join(' ');
      expect(logged).not.toContain('results_center');
      expect(logged).not.toContain('select');
      expect(logged).toContain('ER_X');
      errorSpy.mockRestore();
    });
  });

  describe('Portfolio P/A seed honours the per-phase switch (POD-T-1)', () => {
    const SWITCHED_OFF = 41;
    const seed = () => [
      { id: 1, official_code: 'SP01', short_name: 'One', name: 'Program One' },
      {
        id: '41',
        official_code: 'SGP-02',
        short_name: 'SGP02',
        name: 'Science Program Two',
      },
    ];
    const offRow = (version_id: number, reporting_enabled = false) => ({
      version_id,
      initiative_id: SWITCHED_OFF,
      reporting_enabled,
    });
    const codesOf = (list: any[]) => list.map((i) => i.code);
    const phaseV = {
      id: '42',
      phase_name: 'R',
      phase_year: 2026,
      status: true,
    };
    const projectFact = (id: number, approvedProgramCodes: string[]) => ({
      id,
      organizationCode: null,
      sourceCenterAcronym: null,
      approvedProgramCodes,
      hasBilateral: true,
      hasW1w2: false,
    });
    const tocRow = (official_code: string, total: number, covered: number) => ({
      official_code,
      category: 'OUTPUT',
      total,
      covered,
      noTarget: 0,
    });

    beforeEach(() => {
      mockVersionRepository.findOne.mockReset();
      mockVersionRepository.findOne.mockResolvedValue(phaseV);
      mockClarisaInitiativesRepository.find.mockReset();
      mockClarisaInitiativesRepository.find.mockResolvedValue(seed());
      mockClarisaCenterRepository.find.mockReset();
      mockClarisaCenterRepository.find.mockResolvedValue([]);
      // SGP-02 carries non-zero facts in every block.
      mockClarisaProjectsRepository.getPortfolioProjectFacts.mockReset();
      mockClarisaProjectsRepository.getPortfolioProjectFacts.mockResolvedValue([
        projectFact(1, ['SP01', 'SGP-02']),
        projectFact(2, ['SGP-02']),
      ]);
      mockShareResultRequestRepository.getPortfolioContributionRequestFacts.mockReset();
      mockShareResultRequestRepository.getPortfolioContributionRequestFacts.mockResolvedValue(
        [
          {
            requestId: 1,
            resultId: 1,
            resultCode: 101,
            resultTitle: 't',
            requesterInitiativeId: 1,
            requesterCode: 'SP01',
            approvingInitiativeId: 41,
            approvingCode: 'SGP-02',
            statusId: 1,
            requestedDate: null,
          },
        ],
      );
      mockReportingTocContextService.resolve.mockReset();
      mockReportingTocContextService.resolveByVersionId.mockReset();
      mockReportingTocContextService.resolve.mockResolvedValue({
        reportingYear: 2026,
        phaseUuid: 'P',
        versionId: 42,
        phaseName: 'R',
      });
      mockTocResultsRepository.getPortfolioTocCoverage.mockReset();
      mockTocResultsRepository.getPortfolioTocCoverage.mockResolvedValue([
        tocRow('SP01', 3, 1),
        tocRow('SGP-02', 5, 5),
      ]);
    });

    const run = {
      projects: async () =>
        ((await service.getPortfolioBilateralProjects()) as any).response,
      requests: async () =>
        ((await service.getPortfolioContributionRequests()) as any).response,
      toc: async () =>
        ((await service.getPortfolioTocCoverage()) as any).response,
    };

    it('reads only off-rows of the resolved version (call arguments)', async () => {
      switchRows = [offRow(42)];
      await run.projects();
      await run.requests();
      await run.toc();
      expect(mockPhaseAccessRepository.find).toHaveBeenCalledTimes(3);
      for (const call of mockPhaseAccessRepository.find.mock.calls) {
        expect(call[0].where).toEqual({
          version_id: 42,
          reporting_enabled: false,
        });
      }
    });

    describe('switched off for the phase (2.1, 2.2)', () => {
      beforeEach(() => {
        switchRows = [offRow(42)];
      });

      it('projects: SGP-02 leaves byProgram, totals still count its projects', async () => {
        const r = await run.projects();
        expect(codesOf(r.byProgram)).toEqual(['SP01']);
        expect(r.totals.mapped).toBe(2);
      });

      it('requests: SGP-02 leaves byProgram, totals still count the request', async () => {
        const r = await run.requests();
        expect(codesOf(r.byProgram)).toEqual(['SP01']);
        expect(r.totals.pending).toBe(1);
        expect(r.byProgram[0].sent.pending).toBe(1);
      });

      it('ToC: SGP-02 leaves programs and the portfolio sum', async () => {
        const r = await run.toc();
        expect(codesOf(r.programs)).toEqual(['SP01']);
        expect(r.portfolio.total).toBe(3);
        expect(r.portfolio.covered).toBe(1);
      });
    });

    describe('still listed (2.3)', () => {
      const expectAllListed = async () => {
        expect(codesOf((await run.projects()).byProgram)).toEqual([
          'SP01',
          'SGP-02',
        ]);
        expect(codesOf((await run.requests()).byProgram)).toEqual([
          'SP01',
          'SGP-02',
        ]);
        const toc = await run.toc();
        expect(codesOf(toc.programs)).toEqual(['SP01', 'SGP-02']);
        expect(toc.portfolio.total).toBe(8);
      };

      it('no switch row at all (absent = enabled)', async () => {
        switchRows = [];
        await expectAllListed();
      });

      it('an explicit enabled row', async () => {
        switchRows = [offRow(42, true)];
        await expectAllListed();
      });

      it('an off-row that belongs to another version', async () => {
        switchRows = [offRow(41)];
        await expectAllListed();
      });
    });
  });

  describe('getPortfolioTocCoverage (TKP-T-2)', () => {
    const seedInitiatives = () => [
      {
        official_code: 'SP01',
        short_name: 'Program One',
        name: 'Science Program One',
      },
      {
        official_code: 'SP02',
        short_name: 'Program Two',
        name: 'Science Program Two',
      },
      {
        official_code: 'A3',
        short_name: 'Accel Three',
        name: 'Accelerator Three',
      },
    ];
    const row = (
      official_code: string,
      category: string,
      total: number,
      covered: number,
      noTarget = 0,
    ) => ({ official_code, category, total, covered, noTarget });
    const falsifierRows = () => [
      row('SP01', 'OUTPUT', 3, 1),
      row('SP01', 'OUTCOME', 1, 0),
      row('SP02', 'OUTPUT', 2, 2),
      row('XX99', 'OUTPUT', 5, 5),
    ];
    const activeContext = {
      reportingYear: 2026,
      phaseUuid: 'PHASE-ACTIVE',
      versionId: 42,
      phaseName: 'Reporting 2026',
    };

    beforeEach(() => {
      mockClarisaInitiativesRepository.find.mockReset();
      mockTocResultsRepository.getPortfolioTocCoverage.mockReset();
      mockReportingTocContextService.resolve.mockReset();
      mockReportingTocContextService.resolveByVersionId.mockReset();
      mockReportingTocContextService.resolve.mockResolvedValue(activeContext);
      mockClarisaInitiativesRepository.find.mockResolvedValue(
        seedInitiatives(),
      );
      mockTocResultsRepository.getPortfolioTocCoverage.mockResolvedValue(
        falsifierRows(),
      );
    });

    const programOf = (result: any, code: string) =>
      result.response.programs.find((p: any) => p.code === code);

    it('merges the P/A seed with the repository rows (S-3.1, S-2.1)', async () => {
      const result = (await service.getPortfolioTocCoverage()) as any;

      expect(result.status).toBe(HttpStatus.OK);
      expect(programOf(result, 'SP01')).toEqual({
        code: 'SP01',
        shortName: 'Program One',
        name: 'Science Program One',
        total: 4,
        covered: 1,
        noTarget: 0,
        outputs: { total: 3, covered: 1, noTarget: 0 },
        outcomes: { total: 1, covered: 0, noTarget: 0 },
      });
      expect(programOf(result, 'SP02')).toMatchObject({
        total: 2,
        covered: 2,
        noTarget: 0,
        outputs: { total: 2, covered: 2, noTarget: 0 },
        outcomes: { total: 0, covered: 0, noTarget: 0 },
      });
      // S-3.1: a zero-KPI P/A is present with 0 / 0.
      expect(programOf(result, 'A3')).toMatchObject({
        total: 0,
        covered: 0,
        noTarget: 0,
        outputs: { total: 0, covered: 0, noTarget: 0 },
        outcomes: { total: 0, covered: 0, noTarget: 0 },
      });
      // A code outside the seed is dropped and does not feed the portfolio.
      expect(programOf(result, 'XX99')).toBeUndefined();
      expect(result.response.programs).toHaveLength(3);
      expect(result.response.portfolio).toEqual({
        total: 6,
        covered: 3,
        noTarget: 0,
      });
    });

    // TND-T-1 (toc-kpi-no-target-disclosure): noTarget rides next to total / covered.
    it('rolls noTarget up per category, per program and into the portfolio (TND-S-1.4)', async () => {
      mockTocResultsRepository.getPortfolioTocCoverage.mockResolvedValue([
        row('SP01', 'OUTPUT', 3, 1, 2),
        row('SP01', 'OUTCOME', 1, 0, 4),
        row('SP02', 'OUTPUT', 2, 2, 1),
        row('XX99', 'OUTPUT', 5, 5, 9),
      ]);

      const result = (await service.getPortfolioTocCoverage()) as any;

      expect(programOf(result, 'SP01')).toEqual({
        code: 'SP01',
        shortName: 'Program One',
        name: 'Science Program One',
        total: 4,
        covered: 1,
        noTarget: 6,
        outputs: { total: 3, covered: 1, noTarget: 2 },
        outcomes: { total: 1, covered: 0, noTarget: 4 },
      });
      expect(programOf(result, 'SP02')).toMatchObject({
        total: 2,
        covered: 2,
        noTarget: 1,
        outputs: { total: 2, covered: 2, noTarget: 1 },
        outcomes: { total: 0, covered: 0, noTarget: 0 },
      });
      // A seeded program with no rows is 0 everywhere; XX99 (outside the seed) is dropped.
      expect(programOf(result, 'A3')).toMatchObject({
        noTarget: 0,
        outputs: { noTarget: 0 },
        outcomes: { noTarget: 0 },
      });
      expect(programOf(result, 'XX99')).toBeUndefined();
      // portfolio.noTarget = 6 + 1 + 0; total / covered are unchanged by it (TND-S-1.3).
      expect(result.response.portfolio).toEqual({
        total: 6,
        covered: 3,
        noTarget: 7,
      });
      for (const p of result.response.programs) {
        expect(p.noTarget).toBe(p.outputs.noTarget + p.outcomes.noTarget);
      }
    });

    it('keeps covered <= total for every program and category (S-2.1)', async () => {
      const result = (await service.getPortfolioTocCoverage()) as any;

      for (const p of result.response.programs) {
        expect(p.covered).toBeLessThanOrEqual(p.total);
        expect(p.outputs.covered).toBeLessThanOrEqual(p.outputs.total);
        expect(p.outcomes.covered).toBeLessThanOrEqual(p.outcomes.total);
      }
    });

    it('matches codes after trim + upper case on both sides', async () => {
      mockClarisaInitiativesRepository.find.mockResolvedValue([
        { official_code: ' sp01 ', short_name: 'One', name: 'Program One' },
      ]);
      mockTocResultsRepository.getPortfolioTocCoverage.mockResolvedValue([
        row('sp01  ', 'OUTPUT', 3, 1),
        row(' SP01', 'OUTCOME', 1, 1),
      ]);

      const result = (await service.getPortfolioTocCoverage()) as any;

      expect(result.response.programs).toHaveLength(1);
      expect(result.response.programs[0]).toMatchObject({
        total: 4,
        covered: 2,
        noTarget: 0,
        outputs: { total: 3, covered: 1, noTarget: 0 },
        outcomes: { total: 1, covered: 1, noTarget: 0 },
      });
    });

    it('reads the seed as active portfolio-3 entities of types 22, 23 and 24', async () => {
      await service.getPortfolioTocCoverage();

      const arg = mockClarisaInitiativesRepository.find.mock.calls[0][0];
      expect(arg.where.portfolio_id).toBe(3);
      expect(arg.where.active).toBe(true);
      expect(JSON.stringify(arg.where.cgiar_entity_type_id)).toContain(
        '[22,23,24]',
      );
    });

    it('falls back to the active version and gives the repository its numeric id', async () => {
      const result = (await service.getPortfolioTocCoverage()) as any;

      expect(mockReportingTocContextService.resolve).toHaveBeenCalledTimes(1);
      expect(
        mockReportingTocContextService.resolveByVersionId,
      ).not.toHaveBeenCalled();
      expect(
        mockTocResultsRepository.getPortfolioTocCoverage,
      ).toHaveBeenCalledWith(
        expect.objectContaining({
          versionId: 42,
          phaseUuid: 'PHASE-ACTIVE',
          reportingYear: 2026,
        }),
      );
      expect(result.response).toMatchObject({
        versionId: 42,
        phaseName: 'Reporting 2026',
        reportingYear: 2026,
      });
    });

    it('resolves an explicit versionId directly from its version row', async () => {
      mockReportingTocContextService.resolveByVersionId.mockResolvedValue({
        reportingYear: 2025,
        phaseUuid: 'PHASE-OLD',
        versionId: 7,
        phaseName: null,
      });

      const result = (await service.getPortfolioTocCoverage(7)) as any;

      expect(
        mockReportingTocContextService.resolveByVersionId,
      ).toHaveBeenCalledWith(7);
      expect(mockReportingTocContextService.resolve).not.toHaveBeenCalled();
      expect(
        mockTocResultsRepository.getPortfolioTocCoverage,
      ).toHaveBeenCalledWith(expect.objectContaining({ versionId: 7 }));
      expect(result.response.versionId).toBe(7);
      expect(result.response.phaseName).toBeNull();
    });

    it('coerces the string ids the MySQL driver returns for BIGINT columns (active fallback)', async () => {
      // version.id is BIGINT; the driver (bigNumberStrings) hands it back as '42'.
      mockReportingTocContextService.resolve.mockResolvedValue({
        reportingYear: 2026,
        phaseUuid: 'PHASE-ACTIVE',
        versionId: '42',
        phaseName: 'Reporting 2026',
      } as any);

      const result = (await service.getPortfolioTocCoverage()) as any;

      expect(result.status).toBe(HttpStatus.OK);
      expect(
        mockTocResultsRepository.getPortfolioTocCoverage,
      ).toHaveBeenCalledWith(expect.objectContaining({ versionId: 42 }));
      expect(result.response.versionId).toBe(42);
      expect(typeof result.response.versionId).toBe('number');
    });

    it('coerces the string ids the MySQL driver returns for an explicit versionId', async () => {
      mockReportingTocContextService.resolveByVersionId.mockResolvedValue({
        reportingYear: '2025',
        phaseUuid: 'PHASE-OLD',
        versionId: '7',
        phaseName: null,
      } as any);

      const result = (await service.getPortfolioTocCoverage(7)) as any;

      expect(result.status).toBe(HttpStatus.OK);
      expect(
        mockTocResultsRepository.getPortfolioTocCoverage,
      ).toHaveBeenCalledWith(
        expect.objectContaining({ versionId: 7, reportingYear: 2025 }),
      );
      expect(result.response.versionId).toBe(7);
      expect(result.response.reportingYear).toBe(2025);
      expect(typeof result.response.reportingYear).toBe('number');
    });

    it.each([
      ['missing', undefined],
      ['null', null],
      ['zero', 0],
      ['a zero string', '0'],
      ['a non-numeric string', 'abc'],
    ])(
      'never calls the repository when the resolved version id is %s',
      async (_label, versionId) => {
        mockReportingTocContextService.resolve.mockResolvedValue({
          reportingYear: 2026,
          phaseUuid: 'PHASE-ACTIVE',
          versionId,
        } as any);

        const result = (await service.getPortfolioTocCoverage()) as any;

        expect(
          mockTocResultsRepository.getPortfolioTocCoverage,
        ).not.toHaveBeenCalled();
        expect(result.status).toBe(HttpStatus.NOT_FOUND);
      },
    );

    it('relays a 4xx raised by the ToC context resolution', async () => {
      mockReportingTocContextService.resolveByVersionId.mockRejectedValue(
        buildTocContextError(
          'No version was found for versionId 999.',
          HttpStatus.NOT_FOUND,
        ),
      );

      const result = (await service.getPortfolioTocCoverage(999)) as any;

      expect(result.status).toBe(HttpStatus.NOT_FOUND);
      expect(result.message).toBe('No version was found for versionId 999.');
      expect(
        mockTocResultsRepository.getPortfolioTocCoverage,
      ).not.toHaveBeenCalled();
    });

    it('returns a generic 500 without SQL when the repository rejects with its wrapped error', async () => {
      // Shape thrown by HandlersError.returnErrorRepository: a plain object whose
      // message quotes the driver error, which can carry SQL fragments.
      mockTocResultsRepository.getPortfolioTocCoverage.mockRejectedValue({
        response: { error: true },
        message:
          '[AoWBilateralRepository] => error: QueryFailedError: ER_PARSE_ERROR near SELECT tr.official_code FROM toc_results tr',
        status: HttpStatus.INTERNAL_SERVER_ERROR,
      });

      const result = (await service.getPortfolioTocCoverage()) as any;

      expect(result.status).toBe(HttpStatus.INTERNAL_SERVER_ERROR);
      const body = JSON.stringify(result);
      expect(body).not.toContain('SELECT');
      expect(body).not.toContain('toc_results');
      expect(body).not.toContain('QueryFailedError');
    });

    it('returns a generic 500 without SQL when an unexpected Error escapes', async () => {
      mockClarisaInitiativesRepository.find.mockRejectedValue(
        new Error('Query failed: SELECT * FROM toc_results WHERE secret = 1'),
      );

      const result = (await service.getPortfolioTocCoverage()) as any;

      expect(result.status).toBe(HttpStatus.INTERNAL_SERVER_ERROR);
      const body = JSON.stringify(result);
      expect(body).not.toContain('SELECT');
      expect(body).not.toContain('toc_results');
    });
  });

  describe('getToc2030Outcomes', () => {
    beforeEach(() => {
      mockTocResultsRepository.find2030Outcomes.mockReset();
      mockTocCatalogRepository.getTocSynergyProgramsByResultIds.mockReset();
      mockTocCatalogRepository.getTocSynergyProgramsByResultIds.mockResolvedValue(
        [],
      );
    });

    it('should attach contributing_synergy_program_initiative_ids (P2-3114)', async () => {
      const tocContext = { reportingYear: 2030, phaseUuid: 'PHASE-1' };
      mockReportingTocContextService.resolve.mockResolvedValueOnce(tocContext);
      mockTocResultsRepository.find2030Outcomes.mockResolvedValueOnce([
        {
          toc_result_id: 7,
          category: 'EOI',
          result_title: 'EOI with SP',
          related_node_id: 'NODE-EOI-7',
          indicators: [],
        },
      ]);
      mockTocCatalogRepository.getTocSynergyProgramsByResultIds.mockResolvedValueOnce(
        [{ toc_result_id: 7, initiative_id: 55 }],
      );

      const result: any = await service.getToc2030Outcomes('sp01');

      expect(
        mockTocCatalogRepository.getTocSynergyProgramsByResultIds,
      ).toHaveBeenCalledWith([7], 'PHASE-1');
      expect(
        result.response.tocResults[0]
          .contributing_synergy_program_initiative_ids,
      ).toEqual([55]);
    });

    it('should return ToC 2030 outcomes when repository returns data', async () => {
      const tocContext = { reportingYear: 2030, phaseUuid: 'PHASE-1' };
      mockReportingTocContextService.resolve.mockResolvedValueOnce(tocContext);
      mockTocResultsRepository.find2030Outcomes.mockResolvedValueOnce([
        {
          toc_result_id: 1,
          category: 'EOI',
          result_title: 'Outcome 1',
          related_node_id: 'NODE-EOI-1',
          indicators: [],
        },
      ]);

      const result: any = await service.getToc2030Outcomes('sp01');

      expect(mockReportingTocContextService.resolve).toHaveBeenCalled();
      expect(mockTocResultsRepository.find2030Outcomes).toHaveBeenCalledWith(
        'SP01',
        tocContext,
      );
      expect(result.status).toBe(200);
      expect(result.response).toMatchObject({
        program: 'SP01',
        year: 2030,
        metadata: { total: 1, phaseUuid: 'PHASE-1' },
      });
    });

    it('should return handler error when program identifier is missing', async () => {
      const result: any = await service.getToc2030Outcomes('');

      expect(result.status).toBe(400);
      expect(mockHandlersError.returnErrorRes).toHaveBeenCalled();
      expect(mockTocResultsRepository.find2030Outcomes).not.toHaveBeenCalled();
    });

    it('should return handler error when active year is not configured', async () => {
      mockReportingTocContextService.resolve.mockRejectedValueOnce(
        buildTocContextError('No active reporting year was found.', 404),
      );

      const result: any = await service.getToc2030Outcomes('SP02');

      expect(result.status).toBe(404);
      expect(mockHandlersError.returnErrorRes).toHaveBeenCalledWith({
        error: expect.objectContaining({
          status: 404,
          message: 'No active reporting year was found.',
        }),
        debug: true,
      });
      expect(mockTocResultsRepository.find2030Outcomes).not.toHaveBeenCalled();
    });

    it('should return handler error when active year value is invalid', async () => {
      mockReportingTocContextService.resolve.mockRejectedValueOnce(
        buildTocContextError(
          'The active reporting year configured is invalid.',
          500,
        ),
      );

      const result: any = await service.getToc2030Outcomes('sp03');

      expect(result.status).toBe(500);
      expect(mockHandlersError.returnErrorRes).toHaveBeenCalledWith({
        error: expect.objectContaining({
          status: 500,
          message: 'The active reporting year configured is invalid.',
        }),
        debug: true,
      });
      expect(mockTocResultsRepository.find2030Outcomes).not.toHaveBeenCalled();
    });

    it('should return handler error when no outcomes are found', async () => {
      const tocContext = { reportingYear: 2031, phaseUuid: 'PHASE-1' };
      mockReportingTocContextService.resolve.mockResolvedValueOnce(tocContext);
      mockTocResultsRepository.find2030Outcomes.mockResolvedValueOnce([]);

      const result: any = await service.getToc2030Outcomes('sp04');

      expect(result.status).toBe(404);
      expect(mockHandlersError.returnErrorRes).toHaveBeenCalled();
      expect(mockTocResultsRepository.find2030Outcomes).toHaveBeenCalledWith(
        'SP04',
        tocContext,
      );
    });
  });

  describe('OPF-R-6: versionId override on the ToC family (toc-results, 2030-outcomes, intermediate-outcomes)', () => {
    beforeEach(() => {
      mockReportingTocContextService.resolveByVersionId.mockReset();
      mockTocResultsRepository.findByCompositeCode.mockReset();
      mockTocResultsRepository.find2030Outcomes.mockReset();
      mockTocResultsRepository.findIntermediateOutcomes.mockReset();
      mockTocCatalogRepository.getTocSynergyProgramsByResultIds.mockReset();
      mockTocCatalogRepository.getTocSynergyProgramsByResultIds.mockResolvedValue(
        [],
      );
    });

    describe('getWorkPackagesByProgramAndArea', () => {
      it('resolves the ToC context from the version row when versionId is given, ignoring the legacy year param', async () => {
        mockReportingTocContextService.resolveByVersionId.mockResolvedValueOnce(
          {
            reportingYear: 2025,
            phaseUuid: 'PHASE-34-UUID',
            versionId: 34,
            phaseName: 'Reporting 2025',
          },
        );
        mockTocResultsRepository.findByCompositeCode.mockResolvedValueOnce([
          {
            toc_result_id: 1,
            category: 'OUTPUT',
            result_title: 'Result 1',
            related_node_id: 'NODE-1',
            indicators: [],
          },
        ]);

        const result: any = await service.getWorkPackagesByProgramAndArea(
          'SP01',
          'AOW01',
          '2099', // legacy year — must be ignored once versionId wins
          34,
        );

        expect(
          mockReportingTocContextService.resolveByVersionId,
        ).toHaveBeenCalledWith(34);
        expect(mockReportingTocContextService.resolve).not.toHaveBeenCalled();
        expect(result.response.year).toBe(2025);
        expect(result.response.metadata.phaseUuid).toBe('PHASE-34-UUID');
      });

      it('falls back to resolve(year) when versionId is absent (OPF-R-3 regression guard)', async () => {
        mockReportingTocContextService.resolve.mockResolvedValueOnce({
          reportingYear: 2024,
          phaseUuid: 'PHASE-1',
        });
        mockTocResultsRepository.findByCompositeCode.mockResolvedValueOnce([
          {
            toc_result_id: 1,
            category: 'OUTPUT',
            result_title: 'Result 1',
            related_node_id: 'NODE-1',
            indicators: [],
          },
        ]);

        await service.getWorkPackagesByProgramAndArea('SP01', 'AOW01', '2024');

        expect(mockReportingTocContextService.resolve).toHaveBeenCalledWith(
          2024,
        );
        expect(
          mockReportingTocContextService.resolveByVersionId,
        ).not.toHaveBeenCalled();
      });

      it('rejects a non-numeric versionId with a 4xx instead of silently falling back', async () => {
        const result: any = await service.getWorkPackagesByProgramAndArea(
          'SP01',
          'AOW01',
          undefined,
          NaN,
        );

        expect(result.status).toBe(HttpStatus.BAD_REQUEST);
        expect(
          mockReportingTocContextService.resolveByVersionId,
        ).not.toHaveBeenCalled();
        expect(mockReportingTocContextService.resolve).not.toHaveBeenCalled();
      });

      it('surfaces an unknown versionId as a 4xx (not an empty 200)', async () => {
        mockReportingTocContextService.resolveByVersionId.mockRejectedValueOnce(
          buildTocContextError('No version was found for versionId 9999.', 404),
        );

        const result: any = await service.getWorkPackagesByProgramAndArea(
          'SP01',
          'AOW01',
          undefined,
          9999,
        );

        expect(result.status).toBe(404);
        expect(
          mockTocResultsRepository.findByCompositeCode,
        ).not.toHaveBeenCalled();
      });
    });

    describe('getToc2030Outcomes', () => {
      it('resolves the ToC context from the version row when versionId is given', async () => {
        mockReportingTocContextService.resolveByVersionId.mockResolvedValueOnce(
          {
            reportingYear: 2025,
            phaseUuid: 'PHASE-34-UUID',
            versionId: 34,
            phaseName: 'Reporting 2025',
          },
        );
        mockTocResultsRepository.find2030Outcomes.mockResolvedValueOnce([
          { toc_result_id: 1, category: 'EOI', indicators: [] },
        ]);

        const result: any = await service.getToc2030Outcomes('sp01', 34);

        expect(
          mockReportingTocContextService.resolveByVersionId,
        ).toHaveBeenCalledWith(34);
        expect(mockReportingTocContextService.resolve).not.toHaveBeenCalled();
        expect(result.response.year).toBe(2025);
      });

      it('falls back to resolve() when versionId is absent (OPF-R-3 regression guard)', async () => {
        mockReportingTocContextService.resolve.mockResolvedValueOnce({
          reportingYear: 2030,
          phaseUuid: 'PHASE-1',
        });
        mockTocResultsRepository.find2030Outcomes.mockResolvedValueOnce([
          { toc_result_id: 1, category: 'EOI', indicators: [] },
        ]);

        await service.getToc2030Outcomes('sp01');

        expect(mockReportingTocContextService.resolve).toHaveBeenCalled();
        expect(
          mockReportingTocContextService.resolveByVersionId,
        ).not.toHaveBeenCalled();
      });

      it('rejects a non-numeric versionId with a 4xx', async () => {
        const result: any = await service.getToc2030Outcomes('sp01', NaN);

        expect(result.status).toBe(HttpStatus.BAD_REQUEST);
        expect(
          mockTocResultsRepository.find2030Outcomes,
        ).not.toHaveBeenCalled();
      });

      it('surfaces an unknown versionId as a 4xx (not an empty 200)', async () => {
        mockReportingTocContextService.resolveByVersionId.mockRejectedValueOnce(
          buildTocContextError('No version was found for versionId 9999.', 404),
        );

        const result: any = await service.getToc2030Outcomes('sp01', 9999);

        expect(result.status).toBe(404);
        expect(
          mockTocResultsRepository.find2030Outcomes,
        ).not.toHaveBeenCalled();
      });
    });

    describe('getIntermediateOutcomes', () => {
      it('resolves the ToC context from the version row when versionId is given', async () => {
        mockReportingTocContextService.resolveByVersionId.mockResolvedValueOnce(
          {
            reportingYear: 2025,
            phaseUuid: 'PHASE-34-UUID',
            versionId: 34,
            phaseName: 'Reporting 2025',
          },
        );
        mockTocResultsRepository.findIntermediateOutcomes.mockResolvedValueOnce(
          [],
        );

        const result: any = await service.getIntermediateOutcomes('sp01', 34);

        expect(
          mockReportingTocContextService.resolveByVersionId,
        ).toHaveBeenCalledWith(34);
        expect(mockReportingTocContextService.resolve).not.toHaveBeenCalled();
        expect(result.response.year).toBe(2025);
      });

      it('falls back to resolve() when versionId is absent (OPF-R-3 regression guard)', async () => {
        mockReportingTocContextService.resolve.mockResolvedValueOnce({
          reportingYear: 2026,
          phaseUuid: 'PHASE-1',
        });
        mockTocResultsRepository.findIntermediateOutcomes.mockResolvedValueOnce(
          [],
        );

        await service.getIntermediateOutcomes('sp01');

        expect(mockReportingTocContextService.resolve).toHaveBeenCalled();
        expect(
          mockReportingTocContextService.resolveByVersionId,
        ).not.toHaveBeenCalled();
      });

      it('rejects a non-numeric versionId with a 4xx', async () => {
        const result: any = await service.getIntermediateOutcomes('sp01', NaN);

        expect(result.status).toBe(HttpStatus.BAD_REQUEST);
        expect(
          mockTocResultsRepository.findIntermediateOutcomes,
        ).not.toHaveBeenCalled();
      });
    });
  });

  describe('getProgramIndicatorContributionSummary', () => {
    beforeEach(() => {
      // W12-R-2: default resolution goes through VersioningService.$_findActivePhase, not
      // YearRepository — no default stub here on purpose, so a spec that forgets to mock
      // $_findActivePhase fails loudly instead of silently reusing a stale year fixture.
      mockVersioningService.$_findActivePhase.mockReset();
      mockResultRepository.getIndicatorContributionSummaryByProgram.mockReset();
      mockResultRepository.getActiveResultTypes.mockReset();
    });

    it('should aggregate indicator contribution summaries for the program, scoped by the active reporting phase', async () => {
      mockClarisaInitiativesRepository.findOne.mockResolvedValueOnce({
        id: 15,
        official_code: 'SP05',
        name: 'Sample Program',
      });

      mockVersioningService.$_findActivePhase.mockResolvedValueOnce({
        id: 2025,
      } as any);

      mockResultRepository.getActiveResultTypes.mockResolvedValueOnce([
        { id: 1, name: 'Outcome' },
        { id: 2, name: 'Output' },
        { id: 5, name: 'Innovation' },
      ]);

      mockResultRepository.getIndicatorContributionSummaryByProgram.mockResolvedValueOnce(
        [
          {
            result_type_id: 1,
            result_type_name: 'Outcome',
            status_id: 1,
            total_results: '2',
          },
          {
            result_type_id: 1,
            result_type_name: 'Outcome',
            status_id: 2,
            total_results: '1',
          },
          {
            result_type_id: 2,
            result_type_name: 'Output',
            status_id: 3,
            total_results: '4',
          },
        ],
      );

      const result: any =
        await service.getProgramIndicatorContributionSummary('sp05');

      expect(mockVersioningService.$_findActivePhase).toHaveBeenCalledWith(
        AppModuleIdEnum.REPORTING,
      );
      expect(mockYearRepository.findOne).not.toHaveBeenCalled();
      expect(
        mockResultRepository.getIndicatorContributionSummaryByProgram,
      ).toHaveBeenCalledWith(15, 2025);
      expect(mockResultRepository.getActiveResultTypes).toHaveBeenCalled();
      expect(result.status).toBe(200);
      expect(result.response.program).toEqual({
        id: 15,
        officialCode: 'SP05',
        name: 'Sample Program',
      });
      expect(result.response.totalsByType).toEqual([
        {
          resultTypeId: 5,
          resultTypeName: 'Innovation',
          totalResults: 0,
          editing: 0,
          qualityAssessed: 0,
          submitted: 0,
          others: 0,
        },
        {
          resultTypeId: 1,
          resultTypeName: 'Outcome',
          totalResults: 3,
          editing: 2,
          qualityAssessed: 1,
          submitted: 0,
          others: 0,
        },
        {
          resultTypeId: 2,
          resultTypeName: 'Output',
          totalResults: 4,
          editing: 0,
          qualityAssessed: 0,
          submitted: 4,
          others: 0,
        },
      ]);
      expect(result.response.statusTotals).toEqual({
        editing: 2,
        qualityAssessed: 1,
        submitted: 4,
        others: 0,
        total: 7,
      });
    });

    // Reviewer remediation (W12-T-2 rework attempt 2): the repo predicate widened from
    // `status_id IN (1,2,3)` to `!= 4` (proven at the repo layer, red-before/green-after —
    // see result.repository.spec.ts), which means rows with status_id outside {1,2,3} (e.g.
    // 5 Pending Review, 7 Rejected) can now legitimately reach this mapper for the first time.
    // This case observes the CONSEQUENCE of that widening: the mapper's pre-existing `default:`
    // branch (results-framework-reporting.service.ts:~658-661), previously structurally dead
    // for this endpoint, now routes such rows into `others` (design §12 reversion challenge (a)).
    // Green-only by construction: the mapper's switch/default was already there and is UNCHANGED
    // by this fix, so there is no pre-fix/post-fix behavior difference to redden here — the
    // red-before evidence for the underlying predicate change lives in result.repository.spec.ts.
    it('routes a status_id outside {1,2,3} (5, 7) into the others bucket (W12-DD-2 reversion challenge (a))', async () => {
      mockClarisaInitiativesRepository.findOne.mockResolvedValueOnce({
        id: 15,
        official_code: 'SP05',
        name: 'Sample Program',
      });

      mockVersioningService.$_findActivePhase.mockResolvedValueOnce({
        id: 2025,
      } as any);

      mockResultRepository.getActiveResultTypes.mockResolvedValueOnce([
        { id: 1, name: 'Outcome' },
      ]);

      mockResultRepository.getIndicatorContributionSummaryByProgram.mockResolvedValueOnce(
        [
          {
            result_type_id: 1,
            result_type_name: 'Outcome',
            status_id: 1,
            total_results: '1',
          },
          {
            result_type_id: 1,
            result_type_name: 'Outcome',
            status_id: 5,
            total_results: '2',
          },
          {
            result_type_id: 1,
            result_type_name: 'Outcome',
            status_id: 7,
            total_results: '3',
          },
        ],
      );

      const result: any =
        await service.getProgramIndicatorContributionSummary('sp05');

      expect(result.status).toBe(200);
      expect(result.response.totalsByType).toEqual([
        {
          resultTypeId: 1,
          resultTypeName: 'Outcome',
          totalResults: 6,
          editing: 1,
          qualityAssessed: 0,
          submitted: 0,
          others: 5,
        },
      ]);
      expect(result.response.statusTotals).toEqual({
        editing: 1,
        qualityAssessed: 0,
        submitted: 0,
        others: 5,
        total: 6,
      });
    });

    it('should return zeroed totals when no indicator-linked results are found', async () => {
      mockClarisaInitiativesRepository.findOne.mockResolvedValueOnce({
        id: 99,
        official_code: 'SP99',
        name: 'Program 99',
      });

      mockVersioningService.$_findActivePhase.mockResolvedValueOnce({
        id: 2025,
      } as any);

      mockResultRepository.getActiveResultTypes.mockResolvedValueOnce([
        { id: 1, name: 'Outcome' },
        { id: 2, name: 'Output' },
        { id: 5, name: 'Innovation' },
        { id: 6, name: 'Policy' },
        { id: 7, name: 'Scaling' },
      ]);

      mockResultRepository.getIndicatorContributionSummaryByProgram.mockResolvedValueOnce(
        [],
      );

      const result: any =
        await service.getProgramIndicatorContributionSummary('sp99');

      expect(result.status).toBe(200);
      expect(result.response.totalsByType).toEqual([
        {
          resultTypeId: 5,
          resultTypeName: 'Innovation',
          totalResults: 0,
          editing: 0,
          qualityAssessed: 0,
          submitted: 0,
          others: 0,
        },
        {
          resultTypeId: 1,
          resultTypeName: 'Outcome',
          totalResults: 0,
          editing: 0,
          qualityAssessed: 0,
          submitted: 0,
          others: 0,
        },
        {
          resultTypeId: 2,
          resultTypeName: 'Output',
          totalResults: 0,
          editing: 0,
          qualityAssessed: 0,
          submitted: 0,
          others: 0,
        },
        {
          resultTypeId: 6,
          resultTypeName: 'Policy',
          totalResults: 0,
          editing: 0,
          qualityAssessed: 0,
          submitted: 0,
          others: 0,
        },
        {
          resultTypeId: 7,
          resultTypeName: 'Scaling',
          totalResults: 0,
          editing: 0,
          qualityAssessed: 0,
          submitted: 0,
          others: 0,
        },
      ]);
      expect(result.response.statusTotals).toEqual({
        editing: 0,
        qualityAssessed: 0,
        submitted: 0,
        others: 0,
        total: 0,
      });
    });

    it('should return handler error when program identifier is missing', async () => {
      const result: any =
        await service.getProgramIndicatorContributionSummary('   ');

      expect(result.status).toBe(400);
      expect(mockHandlersError.returnErrorRes).toHaveBeenCalled();
      expect(
        mockResultRepository.getIndicatorContributionSummaryByProgram,
      ).not.toHaveBeenCalled();
      expect(mockResultRepository.getActiveResultTypes).not.toHaveBeenCalled();
    });

    it('should return handler error when program does not exist', async () => {
      mockClarisaInitiativesRepository.findOne.mockResolvedValueOnce(null);

      const result: any =
        await service.getProgramIndicatorContributionSummary('SP00');

      expect(result.status).toBe(404);
      expect(mockHandlersError.returnErrorRes).toHaveBeenCalled();
      expect(
        mockResultRepository.getIndicatorContributionSummaryByProgram,
      ).not.toHaveBeenCalled();
      expect(mockResultRepository.getActiveResultTypes).not.toHaveBeenCalled();
    });

    // W12-R-2 / W12-DD-3: default resolution must go through $_findActivePhase, never
    // resolveInitiativeAndYear's `year.active` fallback.
    it('should honor an explicit, finite versionId without consulting the active phase', async () => {
      mockClarisaInitiativesRepository.findOne.mockResolvedValueOnce({
        id: 15,
        official_code: 'SP05',
        name: 'Sample Program',
      });

      mockResultRepository.getActiveResultTypes.mockResolvedValueOnce([]);
      mockResultRepository.getIndicatorContributionSummaryByProgram.mockResolvedValueOnce(
        [],
      );

      const result: any = await service.getProgramIndicatorContributionSummary(
        'sp05',
        12,
      );

      expect(mockVersioningService.$_findActivePhase).not.toHaveBeenCalled();
      expect(mockYearRepository.findOne).not.toHaveBeenCalled();
      expect(
        mockResultRepository.getIndicatorContributionSummaryByProgram,
      ).toHaveBeenCalledWith(15, 12);
      expect(result.status).toBe(200);
    });

    it('should default to the active REPORTING phase when versionId is absent (FAIL input for a year.active fallback)', async () => {
      mockClarisaInitiativesRepository.findOne.mockResolvedValueOnce({
        id: 15,
        official_code: 'SP05',
        name: 'Sample Program',
      });

      mockVersioningService.$_findActivePhase.mockResolvedValueOnce({
        id: 77,
      } as any);
      mockResultRepository.getActiveResultTypes.mockResolvedValueOnce([]);
      mockResultRepository.getIndicatorContributionSummaryByProgram.mockResolvedValueOnce(
        [],
      );

      const result: any =
        await service.getProgramIndicatorContributionSummary('sp05');

      expect(mockVersioningService.$_findActivePhase).toHaveBeenCalledWith(
        AppModuleIdEnum.REPORTING,
      );
      expect(mockYearRepository.findOne).not.toHaveBeenCalled();
      expect(
        mockResultRepository.getIndicatorContributionSummaryByProgram,
      ).toHaveBeenCalledWith(15, 77);
      expect(result.status).toBe(200);
    });

    it('should default to the active REPORTING phase when versionId is non-numeric', async () => {
      mockClarisaInitiativesRepository.findOne.mockResolvedValueOnce({
        id: 15,
        official_code: 'SP05',
        name: 'Sample Program',
      });

      mockVersioningService.$_findActivePhase.mockResolvedValueOnce({
        id: 77,
      } as any);
      mockResultRepository.getActiveResultTypes.mockResolvedValueOnce([]);
      mockResultRepository.getIndicatorContributionSummaryByProgram.mockResolvedValueOnce(
        [],
      );

      const result: any = await service.getProgramIndicatorContributionSummary(
        'sp05',
        Number('not-a-number'),
      );

      expect(mockVersioningService.$_findActivePhase).toHaveBeenCalledWith(
        AppModuleIdEnum.REPORTING,
      );
      expect(
        mockResultRepository.getIndicatorContributionSummaryByProgram,
      ).toHaveBeenCalledWith(15, 77);
      expect(result.status).toBe(200);
    });

    it('should return a handler error when no active reporting phase is found and versionId is absent', async () => {
      mockClarisaInitiativesRepository.findOne.mockResolvedValueOnce({
        id: 15,
        official_code: 'SP05',
        name: 'Sample Program',
      });

      mockVersioningService.$_findActivePhase.mockResolvedValueOnce(null);

      const result: any =
        await service.getProgramIndicatorContributionSummary('sp05');

      expect(result.status).toBe(404);
      expect(mockHandlersError.returnErrorRes).toHaveBeenCalled();
      expect(
        mockResultRepository.getIndicatorContributionSummaryByProgram,
      ).not.toHaveBeenCalled();
    });
  });

  /**
   * W12-R-3 parity: meter total === Σ matrix `totalResults` over ONE shared mixed fixture.
   * `RAW_UNIVERSE` below mixes every excluded class (source='API', role=2, other-version,
   * status 4, type 10/11) plus the classes that must now be INCLUDED (status 5/7, a
   * null/orphan `result_level_id` row). `SHARED_UNIVERSE_PREDICATE` is the ONE filter both
   * sides apply — it stands in for the two repo SQL predicates, which are independently
   * pinned per-class in `result.repository.spec.ts` (this spec does not re-verify SQL; it
   * asserts the two MAPPERS agree given an identical, already-filtered row set).
   *
   * `result_level_id`: this is NOT a proof of agreement — it is a second documented residual
   * gap, in the same honest register as the Discontinued one below, and in the OPPOSITE
   * direction. The meter's base query DOES constrain this column: it `INNER JOIN`s
   * `result_level` on `r.result_level_id` (`result.repository.ts:692`), which silently drops
   * any row whose `result_level_id` is null or an orphan id — an inner join with no match
   * removes the row entirely. The matrix query (`getIndicatorContributionSummaryByProgram`)
   * has no such join and no `result_level_id` predicate at all (W12-DD-2 dropped the old
   * `IN (3,4)` filter without adding a join). So a null/orphan-level row is counted by the
   * MATRIX and NOT by the METER — meter < matrix on that row, the mirror image of the
   * Discontinued case below (meter possibly > matrix). Both mappers in THIS spec trivially
   * "agree" on the null-level survivor only because neither mapper function reads
   * `result_level_id` at all — that is a fact about the mapper layer, not evidence that the
   * underlying SQL populations match. This spec assumes such rows do not occur in practice;
   * if that assumption is wrong, this spec would not catch the divergence.
   *
   * `status_id = 4` (Discontinued): the matrix explicitly excludes it (`status_id != 4`).
   * The meter's own base WHERE has NO status predicate at all — nothing stops a real,
   * `is_active` Discontinued row from reaching it. This spec assumes (does not prove) that
   * such rows don't occur in the "current phase, active, primary-submitter" population in
   * practice; if that assumption is ever wrong, meter/matrix totals would diverge on a
   * Discontinued row and this spec would not catch it (accepted residual gap, parallel to
   * the `result_level_id` note above — flagged, not silently assumed away).
   */
  describe('W12-R-3: meter total === Σ matrix totalResults (parity)', () => {
    const TARGET_VERSION = 42;
    const OTHER_VERSION = 99;

    // One raw candidate universe; `count` rows of that shape. Mixes every excluded class
    // with the classes that must now be included.
    const RAW_UNIVERSE = [
      {
        source: 'Result',
        roleId: 1,
        versionId: TARGET_VERSION,
        statusId: 1,
        resultTypeId: 1,
        resultLevelId: 3,
        count: 10,
      }, // included: Editing
      {
        source: 'Result',
        roleId: 1,
        versionId: TARGET_VERSION,
        statusId: 3,
        resultTypeId: 1,
        resultLevelId: 3,
        count: 1,
      }, // included: Submitted
      {
        source: 'Result',
        roleId: 1,
        versionId: TARGET_VERSION,
        statusId: 5,
        resultTypeId: 1,
        resultLevelId: 4,
        count: 2,
      }, // included: Pending Review (was structurally dead pre-fix)
      {
        source: 'Result',
        roleId: 1,
        versionId: TARGET_VERSION,
        statusId: 7,
        resultTypeId: 2,
        resultLevelId: null,
        count: 1,
      }, // included: Rejected + orphan result_level_id
      {
        source: 'API',
        roleId: 1,
        versionId: TARGET_VERSION,
        statusId: 1,
        resultTypeId: 1,
        resultLevelId: 3,
        count: 13,
      }, // excluded: bilateral origin
      {
        source: 'Result',
        roleId: 2,
        versionId: TARGET_VERSION,
        statusId: 1,
        resultTypeId: 1,
        resultLevelId: 3,
        count: 3,
      }, // excluded: contributor role
      {
        source: 'Result',
        roleId: 1,
        versionId: OTHER_VERSION,
        statusId: 1,
        resultTypeId: 1,
        resultLevelId: 3,
        count: 4,
      }, // excluded: other phase
      {
        source: 'Result',
        roleId: 1,
        versionId: TARGET_VERSION,
        statusId: 4,
        resultTypeId: 1,
        resultLevelId: 3,
        count: 6,
      }, // excluded: Discontinued
      {
        source: 'Result',
        roleId: 1,
        versionId: TARGET_VERSION,
        statusId: 1,
        resultTypeId: 10,
        resultLevelId: 3,
        count: 2,
      }, // excluded: type 10
      {
        source: 'Result',
        roleId: 1,
        versionId: TARGET_VERSION,
        statusId: 2,
        resultTypeId: 11,
        resultLevelId: 3,
        count: 1,
      }, // excluded: type 11
    ];

    const SHARED_UNIVERSE_PREDICATE = (row: (typeof RAW_UNIVERSE)[number]) =>
      row.source === 'Result' &&
      row.roleId === 1 &&
      row.versionId === TARGET_VERSION &&
      row.statusId !== 4 &&
      ![10, 11].includes(row.resultTypeId);

    const survivors = RAW_UNIVERSE.filter(SHARED_UNIVERSE_PREDICATE);
    const EXPECTED_TOTAL = survivors.reduce((sum, r) => sum + r.count, 0); // 14

    function computeMeterTotal(rows: typeof survivors): number {
      const meterRows = rows.flatMap((group) =>
        Array.from({ length: group.count }, () => ({
          submitter_id: 15,
          submitter: 'SP04',
          submitter_name: 'Science Program 04',
          // NOTE: in the real query this `role_id` is `r2.id as role_id` from `role_by_user`
          // (the CALLING USER's role on the initiative, used only for `container.editable` /
          // my-vs-other bucketing) — NOT `rbi.initiative_role_id` (the origin/ownership axis
          // the SHARED_UNIVERSE_PREDICATE's `roleId` field represents, already applied above
          // to build `survivors`). Reused here as a stand-in value only because
          // `buildScienceProgramBuckets` needs some non-GUEST role_id per row; it plays no
          // part in the SP04/type/status counts this spec asserts on.
          role_id: group.roleId,
          version_id: group.versionId,
          phase_name: 'Reporting 2026',
          phase_year: 2026,
          status_id: group.statusId,
          status_name: `Status ${group.statusId}`,
        })),
      );

      const { mySciencePrograms, otherSciencePrograms } = (
        ResultsService.prototype as any
      ).buildScienceProgramBuckets(
        meterRows,
        [{ id: 15, official_code: 'SP04', name: 'Science Program 04' }] as any,
        new Map(),
        new Map(),
      );

      const program = [...mySciencePrograms, ...otherSciencePrograms].find(
        (p: any) => p.initiativeId === 15,
      );
      return (
        program?.versions?.find((v: any) => v.versionId === TARGET_VERSION)
          ?.totalResults ?? 0
      );
    }

    async function computeMatrixTotal(rows: typeof survivors): Promise<number> {
      mockClarisaInitiativesRepository.findOne.mockResolvedValueOnce({
        id: 15,
        official_code: 'SP04',
        name: 'Science Program 04',
      });
      mockVersioningService.$_findActivePhase.mockReset();

      const grouped = new Map<
        string,
        {
          result_type_id: number;
          result_type_name: string;
          status_id: number;
          total_results: number;
        }
      >();
      for (const group of rows) {
        const key = `${group.resultTypeId}:${group.statusId}`;
        const existing = grouped.get(key);
        if (existing) {
          existing.total_results += group.count;
        } else {
          grouped.set(key, {
            result_type_id: group.resultTypeId,
            result_type_name: group.resultTypeId === 1 ? 'Outcome' : 'Output',
            status_id: group.statusId,
            total_results: group.count,
          });
        }
      }

      mockResultRepository.getActiveResultTypes.mockResolvedValueOnce([
        { id: 1, name: 'Outcome' },
        { id: 2, name: 'Output' },
      ]);
      mockResultRepository.getIndicatorContributionSummaryByProgram.mockResolvedValueOnce(
        Array.from(grouped.values()),
      );

      const result: any = await service.getProgramIndicatorContributionSummary(
        'SP04',
        TARGET_VERSION,
      );

      return result.response.totalsByType.reduce(
        (sum: number, t: any) => sum + t.totalResults,
        0,
      );
    }

    it('meter total equals Σ matrix totalResults over the shared, correctly-filtered universe', async () => {
      const meterTotal = computeMeterTotal(survivors);
      const matrixTotal = await computeMatrixTotal(survivors);

      expect(meterTotal).toBe(EXPECTED_TOTAL);
      expect(matrixTotal).toBe(EXPECTED_TOTAL);
      expect(meterTotal).toBe(matrixTotal);
    });

    // FAIL input (named per DoD): re-widening either universe breaks parity. Simulated here
    // by narrowing the MATRIX side back to the pre-fix `status_id IN (1,2,3)` universe (drops
    // the status 5/7 survivors) while the meter keeps the full, correct survivor set —
    // reproducing exactly what re-adding that predicate (or dropping `fundingSource` from the
    // meter's filters, the other named FAIL input) would do to this assertion: red.
    it('is sensitive to a re-widened universe (FAIL input: matrix status_id IN (1,2,3) again)', async () => {
      const meterTotal = computeMeterTotal(survivors);
      const preFixMatrixSurvivors = survivors.filter((r) => r.statusId <= 3);

      const matrixTotal = await computeMatrixTotal(preFixMatrixSurvivors);

      // Concrete values, not just inequality: meter keeps the full, correct survivor set
      // (10 Editing + 1 Submitted + 2 status-5 + 1 status-7 = 14); the narrowed matrix drops
      // the status 5/7 survivors (10 + 1 = 11) — the exact numbers a re-widened-status
      // regression would produce, not an arbitrary mismatch.
      expect(meterTotal).toBe(14);
      expect(matrixTotal).toBe(11);
      expect(meterTotal).not.toBe(matrixTotal);
    });
  });

  describe('createResultFromFramework', () => {
    const baseResult = {
      initiative_id: 15,
      result_type_id: ResultTypeEnum.POLICY_CHANGE,
      result_level_id: 2,
      result_name: 'Test Result',
      handler: 'handler',
    } as any;

    beforeEach(() => {
      mockResultsService.createOwnerResultV2.mockReset();
      mockResultsKnowledgeProductsService.create.mockReset();
      mockResultRepository.getResultById.mockReset();
      mockTocResultsRepository.findResultById.mockReset();
      mockTocResultsRepository.findIndicatorById.mockReset();
      mockResultsTocResultRepository.findOne.mockReset();
      mockResultsTocResultRepository.find.mockReset();
      mockResultsTocResultRepository.save.mockReset();
      mockResultsTocResultRepository.update.mockReset();
      mockResultsTocResultIndicatorsRepository.findOne.mockReset();
      mockResultsTocResultIndicatorsRepository.find.mockReset();
      mockResultsTocResultIndicatorsRepository.save.mockReset();
      mockResultsIndicatorsTargetsRepository.findOne.mockReset();
      mockResultsIndicatorsTargetsRepository.save.mockReset();
      mockResultsIndicatorsTargetsRepository.update.mockReset();
      mockShareResultRequestService.resultRequest.mockReset();
      mockResultsByProjectsService.linkBilateralProjectToResult.mockReset();
      mockResultsByInstitutionsService.savePartnersInstitutionsByResultV2.mockReset();
    });

    it('should create a non-knowledge product result and link ToC data', async () => {
      mockResultsService.createOwnerResultV2.mockResolvedValueOnce({
        status: 201,
        response: { id: 101 },
      });
      mockResultRepository.getResultById.mockResolvedValueOnce({
        id: 101,
        result_level_id: 2,
      });
      mockTocResultsRepository.findResultById.mockResolvedValueOnce({
        id: 555,
        category: 'OUTPUT',
      });
      mockResultsTocResultRepository.findOne.mockResolvedValueOnce(null);
      mockResultsTocResultRepository.save.mockResolvedValueOnce({
        result_toc_result_id: 900,
      });
      mockTocResultsRepository.findIndicatorById.mockResolvedValueOnce({
        id: 777,
        toc_results_id: 555,
        related_node_id: 'IND-1',
      });
      mockResultsTocResultIndicatorsRepository.findOne.mockResolvedValueOnce(
        null,
      );

      const response: any = await service.createResultFromFramework(
        {
          result: baseResult,
          toc_result_id: 555,
          indicators: { indicator_id: 777 },
        },
        user,
      );

      expect(mockResultsService.createOwnerResultV2).toHaveBeenCalledWith(
        baseResult,
        user,
      );
      expect(mockResultsKnowledgeProductsService.create).not.toHaveBeenCalled();
      expect(mockResultsTocResultRepository.save).toHaveBeenCalledWith(
        expect.objectContaining({
          toc_result_id: 555,
          toc_level_id: 1,
        }),
      );
      expect(mockResultsTocResultIndicatorsRepository.save).toHaveBeenCalled();
      expect(
        mockShareResultRequestService.resultRequest,
      ).not.toHaveBeenCalled();
      expect(
        mockResultsByProjectsService.linkBilateralProjectToResult,
      ).not.toHaveBeenCalled();
      expect(response.response.tocResultLinkId).toBe(900);
    });

    it('should persist indicator target information when payload provides it', async () => {
      mockResultsService.createOwnerResultV2.mockResolvedValueOnce({
        status: 201,
        response: { id: 303 },
      });
      mockResultRepository.getResultById.mockResolvedValueOnce({
        id: 303,
        result_level_id: 2,
      });
      mockTocResultsRepository.findResultById.mockResolvedValueOnce({
        id: 444,
        category: 'OUTPUT',
      });
      mockResultsTocResultRepository.findOne.mockResolvedValueOnce(null);
      mockResultsTocResultRepository.save.mockResolvedValueOnce({
        result_toc_result_id: 707,
      });
      mockTocResultsRepository.findIndicatorById.mockResolvedValueOnce({
        id: 81,
        toc_results_id: 444,
        related_node_id: 'REL-81',
      });
      mockResultsTocResultIndicatorsRepository.findOne.mockResolvedValueOnce(
        null,
      );
      mockResultsTocResultIndicatorsRepository.save.mockResolvedValueOnce({
        result_toc_result_indicator_id: 812,
      });
      mockResultsIndicatorsTargetsRepository.findOne.mockResolvedValueOnce(
        null,
      );

      await service.createResultFromFramework(
        {
          result: baseResult,
          toc_result_id: 444,
          indicators: {
            indicator_id: 81,
            number_target: '25',
            target_date: '2025',
            contributing_indicator: 3.5,
          },
          contributing_indicator: 3.5,
        },
        user,
      );

      expect(mockResultsTocResultIndicatorsRepository.save).toHaveBeenCalled();
      expect(mockResultsTocResultRepository.save).toHaveBeenCalledWith(
        expect.objectContaining({
          toc_level_id: 1,
        }),
      );
      expect(mockResultsIndicatorsTargetsRepository.save).toHaveBeenCalledWith(
        expect.objectContaining({
          result_toc_result_indicator_id: 812,
          number_target: 25,
          contributing_indicator: 3.5,
          target_date: 2025,
          created_by: user.id,
          last_updated_by: user.id,
          is_active: true,
        }),
      );
    });

    it('should create a knowledge product result and reuse existing ToC record (single bilateral)', async () => {
      const kpPayload: any = {
        id: 202,
        result_data: baseResult,
      };

      mockResultsKnowledgeProductsService.create.mockResolvedValueOnce({
        status: 201,
        response: kpPayload,
      });
      mockResultRepository.getResultById.mockResolvedValueOnce({
        id: 202,
        result_level_id: 3,
      });
      mockTocResultsRepository.findResultById.mockResolvedValueOnce({
        id: 888,
        category: 'OUTCOME',
      });
      mockResultsTocResultRepository.findOne.mockResolvedValueOnce({
        result_toc_result_id: 333,
      });
      mockTocResultsRepository.findIndicatorById.mockResolvedValueOnce({
        id: 999,
        toc_results_id: 888,
        related_node_id: 'KP-99',
      });
      mockResultsTocResultIndicatorsRepository.findOne.mockResolvedValueOnce(
        null,
      );

      const response: any = await service.createResultFromFramework(
        {
          result: {
            ...baseResult,
            result_type_id: ResultTypeEnum.KNOWLEDGE_PRODUCT,
          },
          knowledge_product: kpPayload,
          toc_result_id: 888,
          indicators: { indicator_id: 999 },
          contributors_result_toc_result: [
            {
              initiative_id: 20,
              planned_result: true,
              result_toc_results: [],
            },
          ],
          bilateral_project: [
            {
              project_id: '260',
              project_name: 'Test Project',
            },
          ],
        },
        user,
      );

      expect(mockResultsKnowledgeProductsService.create).toHaveBeenCalled();
      expect(mockResultsService.createOwnerResultV2).not.toHaveBeenCalled();
      expect(mockResultsTocResultRepository.update).toHaveBeenCalledWith(
        333,
        expect.objectContaining({
          toc_result_id: 888,
          toc_level_id: 2,
          toc_progressive_narrative: null,
          last_updated_by: user.id,
          is_active: true,
          planned_result: true,
        }),
      );
      expect(mockShareResultRequestService.resultRequest).toHaveBeenCalledWith(
        {
          initiativeShareId: [20],
          isToc: false,
          contributors_result_toc_result: [
            {
              initiative_id: 20,
              planned_result: true,
              result_toc_results: [],
            },
          ],
        },
        202,
        user,
      );
      expect(
        mockResultsByProjectsService.linkBilateralProjectToResult,
      ).toHaveBeenCalledWith(202, 260, user.id);
      expect(response.status).toBe(201);
      expect(response.response.knowledgeProduct).toEqual(kpPayload);
    });

    it('should link multiple bilateral projects when bilateral_project array is provided', async () => {
      mockResultsService.createOwnerResultV2.mockResolvedValueOnce({
        status: 201,
        response: { id: 303 },
      });
      mockResultRepository.getResultById.mockResolvedValueOnce({ id: 303 });
      mockTocResultsRepository.findResultById.mockResolvedValueOnce({
        id: 777,
        category: 'EOI',
      });
      mockResultsTocResultRepository.findOne.mockResolvedValueOnce(null);
      mockResultsTocResultRepository.save.mockResolvedValueOnce({
        result_toc_result_id: 444,
      });
      mockTocResultsRepository.findIndicatorById.mockResolvedValueOnce({
        id: 5555,
        toc_results_id: 777,
        related_node_id: 'IND-Multi',
      });
      mockResultsTocResultIndicatorsRepository.findOne.mockResolvedValueOnce(
        null,
      );

      const response: any = await service.createResultFromFramework(
        {
          result: baseResult,
          toc_result_id: 777,
          indicators: { indicator_id: 5555 },
          bilateral_project: [
            { project_id: 9001, project_name: 'Proj A' },
            { project_id: '9002', project_name: 'Proj B' },
            { project_id: 'invalid' }, // ignored
          ],
        } as any,
        user,
      );

      expect(response.status).toBe(201);
      expect(mockResultsTocResultRepository.save).toHaveBeenCalledWith(
        expect.objectContaining({
          toc_level_id: 3,
        }),
      );
      expect(
        mockResultsByProjectsService.linkBilateralProjectToResult,
      ).toHaveBeenCalledTimes(2);
      expect(
        mockResultsByProjectsService.linkBilateralProjectToResult,
      ).toHaveBeenNthCalledWith(1, 303, 9001, user.id);
      expect(
        mockResultsByProjectsService.linkBilateralProjectToResult,
      ).toHaveBeenNthCalledWith(2, 303, 9002, user.id);
    });

    it('should persist contributing centers when payload includes them', async () => {
      mockResultsService.createOwnerResultV2.mockResolvedValueOnce({
        status: 201,
        response: { id: 606 },
      });
      mockResultRepository.getResultById.mockResolvedValueOnce({
        id: 606,
        result_level_id: 2,
      });
      mockTocResultsRepository.findResultById.mockResolvedValueOnce({
        id: 909,
        category: 'OUTPUT',
      });
      mockResultsTocResultRepository.findOne.mockResolvedValueOnce(null);
      mockResultsTocResultRepository.save.mockResolvedValueOnce({
        result_toc_result_id: 1212,
      });
      mockTocResultsRepository.findIndicatorById.mockResolvedValueOnce({
        id: 3030,
        toc_results_id: 909,
        related_node_id: 'NODE-909',
      });
      mockResultsTocResultIndicatorsRepository.findOne.mockResolvedValueOnce(
        null,
      );

      const centers: any = [
        { code: 'CIM', is_leading_result: true },
        { code: 'IITA', is_leading_result: false },
      ];

      await service.createResultFromFramework(
        {
          result: baseResult,
          toc_result_id: 909,
          indicators: { indicator_id: 3030 },
          contributing_center: centers,
        } as any,
        user,
      );

      expect(
        mockResultsByInstitutionsService.savePartnersInstitutionsByResultV2,
      ).toHaveBeenCalledWith(
        {
          result_id: 606,
          contributing_center: centers,
          institutions: undefined,
          mqap_institutions: [],
        },
        user,
      );
    });
  });

  describe('getExistingResultContributorsToIndicators', () => {
    beforeEach(() => {
      mockResultsTocResultRepository.find.mockReset();
      mockResultsTocResultIndicatorsRepository.find.mockReset();
      mockResultRepository.getUserRolesForResults.mockReset();
      mockRoleByUserRepository.find.mockReset();
      mockHandlersError.returnErrorRes.mockClear();
    });

    it('should return contributors when matches are found', async () => {
      mockResultsTocResultRepository.find.mockResolvedValueOnce([
        {
          result_toc_result_id: 11,
          result_id: 101,
          toc_result_id: 5,
          obj_results: {
            title: 'Result Alpha',
            result_code: 'RES-101',
            result_type_id: 2,
            version_id: 30,
            status_id: 2,
            obj_status: { status_name: 'Submitted' },
          },
          obj_results_toc_result_indicators: [
            {
              toc_results_indicator_id: 'IND-55',
              obj_result_indicator_targets: [
                { contributing_indicator: 2.5, is_active: true },
                { contributing_indicator: 1, is_active: true },
              ],
            },
          ],
        },
        {
          result_toc_result_id: 12,
          result_id: 102,
          toc_result_id: 5,
          obj_results: {
            title: 'Result Beta',
            result_code: 'RES-102',
            result_type_id: 3,
            version_id: 31,
            status_id: 1,
            obj_status: { status_name: 'Editing' },
          },
        },
      ]);
      mockResultsTocResultIndicatorsRepository.find.mockResolvedValueOnce([
        { results_toc_results_id: 11 },
      ]);
      mockRoleByUserRepository.find.mockResolvedValueOnce([]);
      mockResultRepository.getUserRolesForResults.mockResolvedValueOnce([
        { result_id: '101', role_id: 4, role_name: 'Lead' },
      ]);

      const result: any =
        await service.getExistingResultContributorsToIndicators(
          user,
          5,
          'IND-55',
        );

      expect(mockResultsTocResultRepository.find).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            toc_result_id: 5,
            is_active: true,
            obj_results: expect.objectContaining({
              is_active: true,
            }),
            obj_results_toc_result_indicators: expect.objectContaining({
              toc_results_indicator_id: 'IND-55',
              is_active: true,
              is_not_aplicable: false,
              obj_result_indicator_targets: expect.objectContaining({
                is_active: true,
              }),
            }),
          }),
        }),
      );
      const statusWhere =
        mockResultsTocResultRepository.find.mock.calls[0][0].where.obj_results
          .status_id;
      expect(statusWhere._type).toBe('in');
      expect([...statusWhere._value].sort((a, b) => a - b)).toEqual([2, 6]);
      expect(
        mockResultsTocResultIndicatorsRepository.find,
      ).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            toc_results_indicator_id: 'IND-55',
            is_active: true,
            is_not_aplicable: false,
          }),
        }),
      );
      expect(mockResultRepository.getUserRolesForResults).toHaveBeenCalledWith(
        user.id,
        [101],
      );
      expect(result.status).toBe(200);
      expect(result.response.contributors).toEqual([
        {
          result_id: 101,
          title: 'Result Alpha',
          result_code: 'RES-101',
          status_name: 'Submitted',
          version_id: 30,
          status_id: 2,
          role_id: 4,
          contributing_indicator: 3.5,
          result_type_id: 2,
          result_type_name: null,
        },
      ]);
      expect(mockHandlersError.returnErrorRes).not.toHaveBeenCalled();
    });

    // @akili-spec bugfix/reported-results-center-scoping (RRC-R-3, RRC-AC-2)
    it('should thread a numeric tocIndicatorTargetId query param through to the loader as a live filter', async () => {
      mockResultsTocResultRepository.find.mockResolvedValueOnce([
        {
          result_toc_result_id: 11,
          result_id: 101,
          toc_result_id: 5,
          obj_results: {
            title: 'Result Alpha',
            result_code: 'RES-101',
            result_type_id: 2,
            version_id: 30,
            status_id: 2,
            obj_status: { status_name: 'Submitted' },
          },
          obj_results_toc_result_indicators: [
            { toc_results_indicator_id: 'IND-55' },
          ],
        },
      ]);
      mockResultsTocResultIndicatorsRepository.find.mockResolvedValueOnce([
        { results_toc_results_id: 11 },
      ]);
      mockRoleByUserRepository.find.mockResolvedValueOnce([]);
      mockResultRepository.getUserRolesForResults.mockResolvedValueOnce([]);

      await service.getExistingResultContributorsToIndicators(
        user,
        5,
        'IND-55',
        undefined,
        '607878',
      );

      const calledWhere =
        mockResultsTocResultRepository.find.mock.calls[0][0].where;
      // NULL-safe two-tier match (RRC-DD-4): an array of two `where` clauses,
      // one pinning the exact anchor, one falling back to a historical NULL row.
      expect(Array.isArray(calledWhere)).toBe(true);
      expect(calledWhere).toHaveLength(2);
      const exactClauseTargets =
        calledWhere[0].obj_results_toc_result_indicators
          .obj_result_indicator_targets.toc_indicator_target_id;
      expect(exactClauseTargets).toBe(607878);
      const fallbackClauseTargets =
        calledWhere[1].obj_results_toc_result_indicators
          .obj_result_indicator_targets.toc_indicator_target_id;
      expect(fallbackClauseTargets).toBeDefined();
    });

    // @akili-spec bugfix/reported-results-center-scoping (RRC-R-8) —
    // a blank `?tocIndicatorTargetId=` reaches the loader as an empty
    // string; it MUST be treated as absent (coarse-only), never as a live
    // `toc_indicator_target_id = 0` filter.
    it('should treat an empty-string tocIndicatorTargetId query param as absent (coarse-only)', async () => {
      mockResultsTocResultRepository.find.mockResolvedValueOnce([
        {
          result_toc_result_id: 11,
          result_id: 101,
          toc_result_id: 5,
          obj_results: {
            title: 'Result Alpha',
            result_code: 'RES-101',
            result_type_id: 2,
            version_id: 30,
            status_id: 2,
            obj_status: { status_name: 'Submitted' },
          },
          obj_results_toc_result_indicators: [
            { toc_results_indicator_id: 'IND-55' },
          ],
        },
      ]);
      mockResultsTocResultIndicatorsRepository.find.mockResolvedValueOnce([
        { results_toc_results_id: 11 },
      ]);
      mockRoleByUserRepository.find.mockResolvedValueOnce([]);
      mockResultRepository.getUserRolesForResults.mockResolvedValueOnce([]);

      await service.getExistingResultContributorsToIndicators(
        user,
        5,
        'IND-55',
        undefined,
        '',
      );

      const calledWhere =
        mockResultsTocResultRepository.find.mock.calls[0][0].where;
      // Absent — a single (non-array) where clause, no toc_indicator_target_id key at all.
      expect(Array.isArray(calledWhere)).toBe(false);
      expect(
        calledWhere.obj_results_toc_result_indicators
          .obj_result_indicator_targets,
      ).not.toHaveProperty('toc_indicator_target_id');
    });

    it('should use general application roles as fallback when no specific role mapping found', async () => {
      mockResultsTocResultRepository.find.mockResolvedValueOnce([
        {
          result_toc_result_id: 31,
          result_id: 501,
          toc_result_id: 7,
          obj_results: {
            title: 'Result Delta',
            result_code: 'RES-501',
            result_type_id: 1,
            version_id: 10,
            status_id: 6,
            obj_status: { status_name: 'Approved' },
          },
        },
      ]);
      mockResultsTocResultIndicatorsRepository.find.mockResolvedValueOnce([
        { results_toc_results_id: 31 },
      ]);
      mockResultRepository.getUserRolesForResults.mockResolvedValueOnce([]);
      mockRoleByUserRepository.find.mockResolvedValueOnce([{ role: 1 }]);

      const result: any =
        await service.getExistingResultContributorsToIndicators(
          user,
          7,
          'IND-12',
        );

      expect(mockResultRepository.getUserRolesForResults).toHaveBeenCalledWith(
        user.id,
        [501],
      );
      expect(mockRoleByUserRepository.find).toHaveBeenCalledWith({
        where: {
          user: user.id,
          active: true,
          initiative_id: expect.any(Object), // IsNull()
          action_area_id: expect.any(Object), // IsNull()
        },
        select: ['role'],
      });
      expect(result.status).toBe(200);
      expect(result.response.contributors).toEqual([
        expect.objectContaining({
          result_id: 501,
          role_id: 1,
          status_id: 6,
          status_name: 'Approved',
          title: 'Result Delta',
          result_code: 'RES-501',
          version_id: 10,
          contributing_indicator: null,
        }),
      ]);
      expect(mockHandlersError.returnErrorRes).not.toHaveBeenCalled();
    });

    it('should return empty contributors when no indicators linked', async () => {
      mockResultsTocResultRepository.find.mockResolvedValueOnce([
        {
          result_toc_result_id: 21,
          result_id: 303,
          toc_result_id: 8,
          obj_results: {
            title: 'Result Gamma',
            result_code: 'RES-303',
            status_id: 2,
          },
        },
      ]);
      mockResultsTocResultIndicatorsRepository.find.mockResolvedValueOnce([]);
      mockRoleByUserRepository.find.mockResolvedValueOnce([]);

      const result: any =
        await service.getExistingResultContributorsToIndicators(
          user,
          8,
          'IND-99',
        );

      expect(result.status).toBe(200);
      expect(result.response.contributors).toEqual([]);
      expect(
        mockResultRepository.getUserRolesForResults,
      ).not.toHaveBeenCalled();
    });

    it('should propagate errors through handlers when invalid id provided', async () => {
      const result = await service.getExistingResultContributorsToIndicators(
        user,
        'abc',
        'IND-3',
      );

      expect(result.status).toBe(400);
      expect(mockHandlersError.returnErrorRes).toHaveBeenCalledWith({
        error: expect.objectContaining({
          status: 400,
        }),
        debug: true,
      });
    });

    it('should handle missing indicator identifier', async () => {
      const result = await service.getExistingResultContributorsToIndicators(
        user,
        9,
        '',
      );

      expect(result.status).toBe(400);
      expect(mockHandlersError.returnErrorRes).toHaveBeenCalled();
    });

    it('should return not found when no contribution exists', async () => {
      mockResultsTocResultRepository.find.mockResolvedValueOnce([]);

      const result = await service.getExistingResultContributorsToIndicators(
        user,
        10,
        'IND-1',
      );

      expect(result.status).toBe(404);
      expect(mockHandlersError.returnErrorRes).toHaveBeenCalledWith({
        error: expect.objectContaining({
          status: 404,
        }),
        debug: true,
      });
    });

    // @akili-spec changes/indicator-reported-results (IRR-R-3, IRR-R-3.1, IRR-AC-3)
    it('should request the explicit all-scope status set (excluding Discontinued/Rejected/Draft) when scope="all"', async () => {
      mockResultsTocResultRepository.find.mockResolvedValueOnce([
        {
          result_toc_result_id: 11,
          result_id: 101,
          toc_result_id: 5,
          obj_results: {
            title: 'Result Alpha',
            result_code: 'RES-101',
            result_type_id: 6,
            version_id: 30,
            status_id: 3,
            obj_status: { status_name: 'Submitted' },
            obj_result_type: { id: 6, name: 'Knowledge product' },
          },
        },
      ]);
      mockResultsTocResultIndicatorsRepository.find.mockResolvedValueOnce([
        { results_toc_results_id: 11 },
      ]);
      mockRoleByUserRepository.find.mockResolvedValueOnce([]);
      mockResultRepository.getUserRolesForResults.mockResolvedValueOnce([]);

      const result: any =
        await service.getExistingResultContributorsToIndicators(
          user,
          5,
          'IND-55',
          'all',
        );

      const statusWhere =
        mockResultsTocResultRepository.find.mock.calls[0][0].where.obj_results
          .status_id;
      expect(statusWhere._type).toBe('in');
      const statusIds = [...statusWhere._value].sort((a, b) => a - b);
      expect(statusIds).toEqual([1, 2, 3, 5, 6]);
      expect(statusIds).not.toContain(4);
      expect(statusIds).not.toContain(7);
      expect(statusIds).not.toContain(8);
      expect(result.status).toBe(200);
      expect(result.response.contributors[0]).toEqual(
        expect.objectContaining({
          result_type_id: 6,
          result_type_name: 'Knowledge product',
        }),
      );
    });

    // @akili-spec changes/indicator-reported-results (IRR-R-3.1, IRR-AC-3) — default endpoint behaviour unchanged
    it('should normalise an unknown scope value ("foo") to the reviewed-scope status set', async () => {
      mockResultsTocResultRepository.find.mockResolvedValueOnce([
        {
          result_toc_result_id: 11,
          result_id: 101,
          toc_result_id: 5,
          obj_results: {
            title: 'Result Alpha',
            result_code: 'RES-101',
            result_type_id: 6,
            version_id: 30,
            status_id: 2,
            obj_status: { status_name: 'Quality assessed' },
          },
        },
      ]);
      mockResultsTocResultIndicatorsRepository.find.mockResolvedValueOnce([
        { results_toc_results_id: 11 },
      ]);
      mockRoleByUserRepository.find.mockResolvedValueOnce([]);
      mockResultRepository.getUserRolesForResults.mockResolvedValueOnce([]);

      const result: any =
        await service.getExistingResultContributorsToIndicators(
          user,
          5,
          'IND-55',
          'foo',
        );

      const statusWhere =
        mockResultsTocResultRepository.find.mock.calls[0][0].where.obj_results
          .status_id;
      expect(statusWhere._type).toBe('in');
      expect([...statusWhere._value].sort((a, b) => a - b)).toEqual([2, 6]);
      expect(result.status).toBe(200);
      // never the numeric id when obj_result_type is absent
      expect(result.response.contributors[0]).toEqual(
        expect.objectContaining({
          result_type_id: 6,
          result_type_name: null,
        }),
      );
    });
  });

  describe('getBilateralProjectsByScienceProgram (P2-3001)', () => {
    // Version/CLARISA mocks keep implementations across describes (clearAllMocks only
    // clears calls); reset so every case here is order-independent.
    beforeEach(() => {
      mockVersionRepository.findOne.mockReset();
      mockClarisaProjectsRepository.findApprovedProjectsByProgramCode.mockReset();
    });

    it('should return deduplicated bilateral projects for a science program', async () => {
      mockClarisaInitiativesRepository.findOne.mockResolvedValueOnce({
        id: 10,
        official_code: 'SP01',
      });
      mockTocResultsRepository.findBilateralProjectsByProgramOfficialCode.mockResolvedValueOnce(
        [
          {
            toc_result_id: 1,
            official_code: 'SP01',
            project_id: 100,
            project_name: 'Project A',
          },
          {
            toc_result_id: 2,
            official_code: 'SP01',
            project_id: 100,
            project_name: 'Project A',
          },
          {
            toc_result_id: 3,
            official_code: 'SP01',
            project_id: 200,
            project_name: 'Project B',
          },
        ],
      );

      const result = await service.getBilateralProjectsByScienceProgram('sp01');

      expect(
        mockTocResultsRepository.findBilateralProjectsByProgramOfficialCode,
      ).toHaveBeenCalledWith('SP01', 'PHASE-1');
      expect(result.response).toHaveLength(2);
      expect(result.response.map((row) => row.project_id)).toEqual([100, 200]);
      expect(result.status).toBe(200);
    });

    it('should return empty array when program has no bilateral projects', async () => {
      mockClarisaInitiativesRepository.findOne.mockResolvedValueOnce({
        id: 10,
        official_code: 'SP02',
      });
      mockTocResultsRepository.findBilateralProjectsByProgramOfficialCode.mockResolvedValueOnce(
        [],
      );
      mockVersionRepository.findOne.mockResolvedValueOnce({
        id: 7,
        phase_year: 2026,
      });
      mockClarisaProjectsRepository.findApprovedProjectsByProgramCode.mockResolvedValueOnce(
        [],
      );

      const result = await service.getBilateralProjectsByScienceProgram('SP02');

      expect(
        mockClarisaProjectsRepository.findApprovedProjectsByProgramCode,
      ).toHaveBeenCalledWith('SP02', 2026);
      expect(result.response).toEqual([]);
      expect(result.status).toBe(200);
    });

    it('should return bad request when programId is missing', async () => {
      const result = await service.getBilateralProjectsByScienceProgram('  ');

      expect(result.status).toBe(400);
    });

    // @akili-spec bugfix/w3-projects-by-program (WPP-T-1)
    describe('CLARISA-approved projects merge (WPP-R-1)', () => {
      const givenProgram = () =>
        mockClarisaInitiativesRepository.findOne.mockResolvedValueOnce({
          id: 10,
          official_code: 'SP09',
        });
      const givenToc = (ids: number[]) =>
        mockTocResultsRepository.findBilateralProjectsByProgramOfficialCode.mockResolvedValueOnce(
          ids.map((project_id) => ({ project_id })),
        );
      const givenClarisa = (ids: number[]) =>
        mockClarisaProjectsRepository.findApprovedProjectsByProgramCode.mockResolvedValueOnce(
          ids.map((project_id) => ({ project_id })),
        );
      const givenYear = () =>
        mockVersionRepository.findOne.mockResolvedValueOnce({
          id: 7,
          phase_year: 2026,
        });

      beforeEach(() => {
        mockClarisaProjectsRepository.findApprovedProjectsByProgramCode.mockReset();
        mockVersionRepository.findOne.mockReset();
      });

      it('S-1.1: ToC empty + CLARISA rows -> CLARISA rows returned', async () => {
        givenProgram();
        givenToc([]);
        givenYear();
        givenClarisa([10, 11]);

        const result =
          await service.getBilateralProjectsByScienceProgram('SP09');

        expect(
          mockClarisaProjectsRepository.findApprovedProjectsByProgramCode,
        ).toHaveBeenCalledWith('SP09', 2026);
        expect(result.response.map((row) => row.project_id)).toEqual([10, 11]);
      });

      it('S-1.2: union, ToC first, deduplicated', async () => {
        givenProgram();
        givenToc([11, 12]);
        givenYear();
        givenClarisa([10, 11]);

        const result =
          await service.getBilateralProjectsByScienceProgram('SP09');

        expect(result.response.map((row) => row.project_id)).toEqual([
          11, 12, 10,
        ]);
      });

      it('S-1.3: ToC rows kept when CLARISA has none', async () => {
        givenProgram();
        givenToc([12]);
        givenYear();
        givenClarisa([]);

        const result =
          await service.getBilateralProjectsByScienceProgram('SP09');

        expect(result.response.map((row) => row.project_id)).toEqual([12]);
      });

      it('WPP-DD-3: unresolved year skips CLARISA and keeps ToC rows', async () => {
        givenProgram();
        givenToc([12]);
        mockVersionRepository.findOne
          .mockResolvedValueOnce(null)
          .mockResolvedValueOnce(null);

        const result =
          await service.getBilateralProjectsByScienceProgram('SP09');

        expect(
          mockClarisaProjectsRepository.findApprovedProjectsByProgramCode,
        ).not.toHaveBeenCalled();
        expect(result.status).toBe(200);
        expect(result.response.map((row) => row.project_id)).toEqual([12]);
      });

      it('S-1.5: unknown program still returns 404', async () => {
        mockClarisaInitiativesRepository.findOne.mockResolvedValueOnce(null);

        const result =
          await service.getBilateralProjectsByScienceProgram('SP99');

        expect(result.status).toBe(404);
      });
    });
  });

  /**
   * P2-3255. `assignIndicatorCenterContext` exists to fill the scalar centre when SQL left it
   * unset, by matching a centre's target on year + value. That was safe while SQL emitted one row
   * per target×centre. It is not safe now: a target shared by N centres arrives as one row with
   * the scalars deliberately null, and the year+value match cannot tell those N apart — it would
   * pick whichever comes first and put back exactly the misreport the ticket removed.
   */
  describe('assignIndicatorCenterContext with shared targets (P2-3255)', () => {
    const sharedIndicator = () => ({
      center_id: null,
      center_acronym: null,
      target_date: '2026',
      target_value: '1',
      centers: [
        { center_id: 2, center_acronym: 'BIOVERSITY' },
        { center_id: 3, center_acronym: 'CIAT' },
      ],
      targets_by_center: {
        centers: [
          {
            center_id: 2,
            center_acronym: 'BIOVERSITY',
            targets: [{ year: '2026', target_value: '1' }],
          },
          {
            center_id: 3,
            center_acronym: 'CIAT',
            targets: [{ year: '2026', target_value: '1' }],
          },
        ],
      },
    });

    it('leaves the scalar centre unset when several centres hold the target', () => {
      const indicator = sharedIndicator();

      (service as any).assignIndicatorCenterContext(indicator, 2026);

      expect(indicator.center_id).toBeNull();
      expect(indicator.center_acronym).toBeNull();
    });

    it('still resolves the centre when only one holds the target', () => {
      const indicator = sharedIndicator();
      indicator.centers = [{ center_id: 3, center_acronym: 'CIAT' }];
      indicator.targets_by_center.centers = [
        {
          center_id: 3,
          center_acronym: 'CIAT',
          targets: [{ year: '2026', target_value: '1' }],
        },
      ];

      (service as any).assignIndicatorCenterContext(indicator, 2026);

      expect(indicator.center_id).toBe(3);
    });
  });

  describe('getIndicatorResultStatusLinks (KRC-T-1)', () => {
    const linksRepo = mockTocResultsRepository as any;

    beforeEach(() => {
      linksRepo.findIndicatorResultStatusLinks = jest.fn();
      mockReportingTocContextService.resolve.mockReset();
      mockReportingTocContextService.resolveByVersionId.mockReset();
    });

    it('passes the versionId-resolved context and the upper-cased program to the repository', async () => {
      mockClarisaInitiativesRepository.findOne.mockResolvedValueOnce({
        id: 3,
        official_code: 'SP03',
        name: 'Program 3',
      });
      const tocContext = { reportingYear: 2026, phaseUuid: 'PHASE-X' };
      mockReportingTocContextService.resolveByVersionId.mockResolvedValueOnce(
        tocContext,
      );
      const links = [
        {
          toc_result_id: 1,
          related_node_id: 'N1',
          result_id: 9,
          status_id: 1,
          anchors: [],
          has_unanchored: true,
        },
      ];
      linksRepo.findIndicatorResultStatusLinks.mockResolvedValueOnce(links);

      const result: any = await service.getIndicatorResultStatusLinks(
        ' sp03 ',
        77,
      );

      expect(
        mockReportingTocContextService.resolveByVersionId,
      ).toHaveBeenCalledWith(77);
      expect(linksRepo.findIndicatorResultStatusLinks).toHaveBeenCalledWith(
        'SP03',
        tocContext,
      );
      expect(result.status).toBe(200);
      expect(result.response).toBe(links);
    });

    it('falls back to the active phase and returns an empty list with 200', async () => {
      const tocContext = { reportingYear: 2026, phaseUuid: 'PHASE-ACTIVE' };
      mockReportingTocContextService.resolve.mockResolvedValueOnce(tocContext);
      linksRepo.findIndicatorResultStatusLinks.mockResolvedValueOnce([]);

      mockClarisaInitiativesRepository.findOne.mockResolvedValueOnce({
        id: 1,
        official_code: 'SP01',
        name: 'Program 1',
      });

      const result: any = await service.getIndicatorResultStatusLinks('SP01');

      expect(mockReportingTocContextService.resolve).toHaveBeenCalled();
      expect(result.status).toBe(200);
      expect(result.response).toEqual([]);
    });

    it('returns a 404 handler error when the initiative is unknown', async () => {
      mockClarisaInitiativesRepository.findOne.mockResolvedValueOnce(null);

      const result: any = await service.getIndicatorResultStatusLinks('ZZ99');

      expect(result.status).toBe(404);
      expect(linksRepo.findIndicatorResultStatusLinks).not.toHaveBeenCalled();
    });

    it('returns a 400 handler error when the program is missing', async () => {
      const result: any = await service.getIndicatorResultStatusLinks('  ');

      expect(result.status).toBe(400);
      expect(linksRepo.findIndicatorResultStatusLinks).not.toHaveBeenCalled();
    });

    it('returns a 400 handler error when versionId is not a number', async () => {
      const result: any = await service.getIndicatorResultStatusLinks(
        'SP01',
        Number.NaN,
      );

      expect(result.status).toBe(400);
      expect(linksRepo.findIndicatorResultStatusLinks).not.toHaveBeenCalled();
    });
  });
});
