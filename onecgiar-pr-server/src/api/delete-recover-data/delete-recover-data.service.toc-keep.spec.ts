import { HttpStatus } from '@nestjs/common';
import { DeleteRecoverDataService } from './delete-recover-data.service';
import { ResultTypeEnum } from '../../shared/constants/result-type.enum';
import { ResultLevelEnum } from '../../shared/constants/result-level.enum';

// @akili-spec changes/qa-toc-aow-kpi-type-change
/**
 * QTA-T-4 / QTA-R-3 (S-3.1, S-3.2) — a same-level type change keeps `results_toc_result`
 * even on a P25 portfolio; a level change still erases it. Built with `Object.create` (no DI).
 */
describe('DeleteRecoverDataService — keep ToC on same-level type change (QTA-R-3)', () => {
  const repo = () => ({
    logicalDelete: jest.fn().mockResolvedValue(undefined),
    fisicalDelete: jest.fn().mockResolvedValue(undefined),
    fisicalContributorsDelete: jest.fn().mockResolvedValue(undefined),
    fisicalDeleteByTypeAndResultId: jest.fn().mockResolvedValue(undefined),
    fisicalDeleteByEvidenceIdAndResultId: jest
      .fn()
      .mockResolvedValue(undefined),
    fisicalDeleteLegacy: jest.fn().mockResolvedValue(undefined),
  });

  // Every `_xxxRepository` field that `deleteResult` / `deleteDataByNewResultType` read.
  const OTHER_REPOS = [
    '_ipsrRepository',
    '_innovationPackagingExpertRepository',
    '_resultIpExpertisesRepository',
    '_resultIpAAOutcomeRepository',
    '_resultIpEoiOutcomeRepository',
    '_resultIpExpertWorkshopOrganizedRepostory',
    '_resultIpImpactAreaRepository',
    '_resultIpSdgTargetRepository',
    '_resultInnovationPackageRepository',
    '_resultIpMeasureRepository',
    '_resultsByIpInnovationUseMeasureRepository',
    '_resultsComplementaryInnovationRepository',
    '_resultsComplementaryInnovationsFunctionRepository',
    '_resultsInnovationPackagesEnablerTypeRepository',
    '_resultsIpActorRepository',
    '_resultsIpInstitutionTypeRepository',
    '_linkedResultRepository',
    '_nonPooledProjectRepository',
    '_resultActorRepository',
    '_resultByInstitutionsByDeliveriesTypeRepository',
    '_resultCountryRepository',
    '_resultAnswerRepository',
    '_resultRegionRepository',
    '_resultsCenterRepository',
    '_resultsImpactAreaIndicatorRepository',
    '_resultsImpactAreaTargetRepository',
    '_resultsInvestmentDiscontinuedOptionRepository',
    '_resultsKnowledgeProductAltmetricRepository',
    '_resultsKnowledgeProductAuthorRepository',
    '_resultsKnowledgeProductKeywordRepository',
    '_resultsKnowledgeProductMetadataRepository',
    '_resultsKnowledgeProductsRepository',
    '_resultsActionAreaOutcomeRepository',
    '_resultsTocImpactAreaTargetRepository',
    '_resultsTocTargetIndicatorRepository',
    '_resultsTocSdgTargetRepository',
    '_resultsSdgTargetRepository',
    '_resultsTocResultIndicatorsRepository',
    '_resultsTocResultRepository',
    '_resultValidationRepository',
    '_evidenceSharepointRepository',
    '_resultByEvidencesRepository',
    '_resultByInitiativesRepository',
    '_resultByIntitutionsTypeRepository',
    '_resultByIntitutionsRepository',
    '_resultsCapacityDevelopmentsRepository',
    '_resultsInnovationsDevRepository',
    '_resultsInnovationsUseMeasuresRepository',
    '_resultsInnovationsUseRepository',
    '_resultsPolicyChangesRepository',
    '_shareResultRequestRepository',
    '_evidencesRepository',
    '_resultsKnowledgeProductFairScoreRepository',
    '_resultsKnowledgeProductInstitutionRepository',
    '_resultInstitutionsBudgetRepository',
    '_nonPooledProjectBudgetRepository',
    '_resultInitiativeBudgetRepository',
    '_resultCountriesSubNationalRepository',
    '_knowledgeProductFairBaselineRepository',
  ];

  let service: any;

  const build = (): any => {
    const svc: any = Object.create(DeleteRecoverDataService.prototype);
    svc._logger = { warn: jest.fn(), log: jest.fn(), error: jest.fn() };
    svc._returnResponse = { format: jest.fn((x: any) => x) };
    for (const f of OTHER_REPOS) svc[f] = repo();
    svc._resultImpactLevelRepository = repo();
    svc._resultImpactPreviousResultRepository = repo();
    // P25 portfolio: this is what makes the buggy and the fixed code diverge.
    svc._versionRepository = {
      findOne: jest
        .fn()
        .mockResolvedValue({ id: 4, obj_portfolio: { acronym: 'P25' } }),
    };
    return svc;
  };

  beforeEach(() => {
    service = build();
  });

  it('S-3.1: same level (Innovation development -> Other output) keeps results_toc_result but erases KPI data', async () => {
    const out = await service.deleteDataByNewResultType(
      10,
      ResultTypeEnum.OTHER_OUTPUT,
      ResultLevelEnum.INITIATIVE_OUTPUT,
      ResultTypeEnum.INNOVATION_DEVELOPMENT,
      ResultLevelEnum.INITIATIVE_OUTPUT,
      4,
    );

    expect(out.statusCode).toBe(HttpStatus.OK);
    expect(
      service._resultsTocResultRepository.fisicalDelete,
    ).not.toHaveBeenCalled();
    expect(
      service._resultsTocResultIndicatorsRepository.fisicalDelete,
    ).toHaveBeenCalledWith(10);
    expect(
      service._resultsTocTargetIndicatorRepository.fisicalDelete,
    ).toHaveBeenCalledWith(10);
  });

  it('S-3.2: level change (output -> outcome) still erases results_toc_result', async () => {
    await service.deleteDataByNewResultType(
      10,
      ResultTypeEnum.OTHER_OUTCOME,
      ResultLevelEnum.INITIATIVE_OUTCOME,
      ResultTypeEnum.OTHER_OUTPUT,
      ResultLevelEnum.INITIATIVE_OUTPUT,
      4,
    );

    expect(
      service._resultsTocResultRepository.fisicalDelete,
    ).toHaveBeenCalledWith(10);
  });
});
