import {
  Body,
  Controller,
  Get,
  Post,
  Query,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import {
  ApiOperation,
  ApiQuery,
  ApiBody,
  ApiOkResponse,
  ApiCreatedResponse,
  ApiTags,
} from '@nestjs/swagger';
import { ResultsFrameworkReportingService } from './results-framework-reporting.service';
import { ResultsService } from '../results/results.service';
import { ReportingEntryHubService } from './services/reporting-entry-hub.service';
import { UserToken } from '../../shared/decorators/user-token.decorator';
import { TokenDto } from '../../shared/globalInterfaces/token.dto';
import { ScienceProgramProgressResponseDto } from '../results/dto/science-program-progress.dto';
import { CreateResultsFrameworkResultDto } from './dto/create-results-framework.dto';
import { ReportingEntryHubProjectsDto } from './dto/reporting-entry-hub-projects.dto';
import { ResponseInterceptor } from '../../shared/Interceptors/Return-data.interceptor';
// @akili-spec changes/portfolio-overview-revamp/toc-kpi-progress (TKP-T-2)
import { Roles } from '../../shared/decorators/roles.decorator';
import { ValidRoleGuard } from '../../shared/guards/valid-role.guard';
import { RoleEnum, RoleTypeEnum } from '../../shared/constants/role-type.enum';
import { PortfolioTocCoverageResponseDto } from './dto/portfolio-toc-coverage.dto';
import { PortfolioBilateralProjectsResponseDto } from './dto/portfolio-bilateral-projects.dto';
import { PortfolioBilateralProjectListResponseDto } from './dto/portfolio-bilateral-project-list.dto';
import { PortfolioContributionRequestsResponseDto } from './dto/portfolio-contribution-requests.dto';
import { PortfolioResultDimensionsResponseDto } from './dto/portfolio-result-dimensions.dto';

@Controller()
@UseInterceptors(ResponseInterceptor)
@ApiTags('Results Framework and Reporting')
@UseInterceptors(ResponseInterceptor)
export class ResultsFrameworkReportingController {
  constructor(
    private readonly resultsFrameworkReportingService: ResultsFrameworkReportingService,
    private readonly resultsService: ResultsService,
    private readonly reportingEntryHubService: ReportingEntryHubService,
  ) {}

  @Get('get/science-programs/progress')
  @ApiOperation({
    summary: 'Get science program progress',
    description:
      'Aggregates reported results by science program (portfolio 3) and splits them by the user permissions.',
  })
  @ApiQuery({
    name: 'versionId',
    type: Number,
    required: false,
    description: 'Optional phase/version identifier to filter the results.',
  })
  @ApiOkResponse({
    description: 'Science program progress grouped by initiatives.',
    type: ScienceProgramProgressResponseDto,
  })
  getScienceProgramProgress(
    @UserToken() user: TokenDto,
    @Query('versionId') versionId?: string,
  ) {
    const parsedVersion =
      versionId !== undefined && versionId !== null
        ? Number(versionId)
        : undefined;

    const normalizedVersion =
      typeof parsedVersion === 'number' && Number.isFinite(parsedVersion)
        ? parsedVersion
        : undefined;

    return this.resultsService.getScienceProgramProgress(
      user,
      normalizedVersion,
    );
  }

  @Get('clarisa-global-units')
  @ApiOperation({
    summary: 'List Clarisa global units for a program',
    description:
      'Validates the user membership to the provided initiative and returns the Clarisa global units (level 2) mapped to that program for the active reporting year.',
  })
  @ApiQuery({
    name: 'programId',
    type: String,
    required: true,
    description: 'Initiative official code to query the Clarisa global units.',
  })
  @ApiOkResponse({
    description: 'Clarisa global units retrieved successfully.',
  })
  getClarisaGlobalUnits(
    @UserToken() user: TokenDto,
    @Query('programId') programId: string,
  ) {
    return this.resultsFrameworkReportingService.getGlobalUnitsByProgram(
      user,
      programId,
    );
  }

  @Get('results-scope')
  @ApiOperation({
    summary: "Get each result's scope bucket for a program and phase",
    description:
      "Returns, for one program at one phase (versionId), every result's scope bucket — the same partition and tie-break rule the Overview's clarisa-global-units scopeBuckets uses, but without the W1/W2 source filter (the Results tab lists every source). A result with no ToC link at all is returned as UNTAGGED rather than omitted.",
  })
  @ApiQuery({
    name: 'programId',
    type: String,
    required: true,
    description: 'Initiative official code to resolve the program (e.g. SP01).',
  })
  @ApiQuery({
    name: 'versionId',
    type: Number,
    required: true,
    description:
      'Phase/version identifier to resolve the ToC context for. Non-numeric values return 400.',
  })
  @ApiOkResponse({
    description: 'Results scope retrieved successfully.',
  })
  // @akili-spec changes/results-aow-column-filter (RAC-T-1)
  getResultsScope(
    @Query('programId') programId: string,
    @Query('versionId') versionId?: string,
  ) {
    const parsedVersion =
      versionId !== undefined && versionId !== null
        ? Number(versionId)
        : undefined;

    return this.resultsFrameworkReportingService.getResultsScope(
      programId,
      parsedVersion,
    );
  }

  @Get('toc-results')
  @ApiOperation({
    summary: 'List ToC results by program and area of work',
    description:
      'Retrieves the ToC result identifiers for the provided program and area of work combination. Intermediate outcomes/outputs without a defined work package (wp_id null) are included in every area of work of the science program.',
  })
  @ApiQuery({
    name: 'program',
    type: String,
    required: true,
    description: 'Program identifier (e.g. SP01).',
  })
  @ApiQuery({
    name: 'areaOfWork',
    type: String,
    required: true,
    description: 'Area of work identifier (e.g. AOW01).',
  })
  @ApiQuery({
    name: 'year',
    type: Number,
    required: false,
    description: 'Optional phase year to filter the work packages.',
  })
  @ApiQuery({
    name: 'versionId',
    type: Number,
    required: false,
    description:
      'Optional phase/version identifier. Wins over `year` when both are present; defaults to the active reporting phase when absent.',
  })
  @ApiOkResponse({
    description: 'Work packages retrieved successfully.',
  })
  getTocWorkPackages(
    @Query('program') program: string,
    @Query('areaOfWork') areaOfWork: string,
    @Query('year') year?: string,
    @Query('versionId') versionId?: string,
  ) {
    const parsedVersion =
      versionId !== undefined && versionId !== null
        ? Number(versionId)
        : undefined;

    return this.resultsFrameworkReportingService.getWorkPackagesByProgramAndArea(
      program,
      areaOfWork,
      year,
      parsedVersion,
    );
  }

  // @akili-spec result-framework-reporting/kpi-row-status-counts (KRC-T-1)
  @Get('indicator-result-status-links')
  @ApiOperation({
    summary:
      'List the results linked to each KPI of a program, with their status',
    description:
      'Read-only. For one program and ToC phase, returns every active result linked to an indicator node (same population the indicator drawer lists), with its status id and the anchors of its target rows. Ids and statuses only.',
  })
  @ApiQuery({
    name: 'program',
    type: String,
    required: true,
    description: 'Program identifier (e.g. SP01).',
  })
  @ApiQuery({
    name: 'versionId',
    type: Number,
    required: false,
    description:
      'Optional phase/version identifier. Defaults to the active reporting phase when absent.',
  })
  @ApiOkResponse({
    description: 'Indicator result status links retrieved successfully.',
  })
  getIndicatorResultStatusLinks(
    @Query('program') program: string,
    @Query('versionId') versionId?: string,
  ) {
    const parsedVersion =
      versionId !== undefined && versionId !== null
        ? Number(versionId)
        : undefined;

    return this.resultsFrameworkReportingService.getIndicatorResultStatusLinks(
      program,
      parsedVersion,
    );
  }

  @Get('toc-results/intermediate-outcomes')
  @ApiOperation({
    summary: 'List intermediate ToC outcomes by program',
    description:
      'Retrieves TOC results (OUTPUT/OUTCOME category) with wp_id IS NULL — i.e. not assigned to any Area of Work — for the requested program in the active reporting phase.',
  })
  @ApiQuery({
    name: 'programId',
    type: String,
    required: true,
    description: 'Program identifier (e.g. SP01).',
  })
  @ApiQuery({
    name: 'versionId',
    type: Number,
    required: false,
    description:
      'Optional phase/version identifier. Defaults to the active reporting phase when absent.',
  })
  @ApiOkResponse({
    description: 'Intermediate outcomes retrieved successfully.',
  })
  getIntermediateOutcomes(
    @Query('programId') programId: string,
    @Query('versionId') versionId?: string,
  ) {
    const parsedVersion =
      versionId !== undefined && versionId !== null
        ? Number(versionId)
        : undefined;

    return this.resultsFrameworkReportingService.getIntermediateOutcomes(
      programId,
      parsedVersion,
    );
  }

  @Get('toc-results/program-progress')
  @ApiOperation({
    summary: 'Science Program ToC achievement (P2-3296 AC4)',
    description:
      "Rolls the ToC achievement up to the Science Program: each Area of Work is averaged over its HLOs, and the program is averaged over its Areas of Work. Indicators with no usable target (target absent or zero) are excluded from every average — 'counted' and 'total' report how many made it in, and the percentage is null when nothing was measurable, which the client must render as a dash rather than 0%. Distinct from 'get/science-programs/progress', which counts reported results by status.",
  })
  @ApiQuery({
    name: 'programId',
    type: String,
    required: true,
    description: 'Program identifier (e.g. SP01).',
  })
  @ApiQuery({
    name: 'versionId',
    type: Number,
    required: false,
    description:
      'Optional phase/version identifier. Defaults to the active reporting phase when absent.',
  })
  @ApiOkResponse({
    description: 'Science program ToC progress retrieved successfully.',
  })
  getScienceProgramTocProgress(
    @Query('programId') programId: string,
    @Query('versionId') versionId?: string,
  ) {
    const parsedVersion =
      versionId !== undefined && versionId !== null
        ? Number(versionId)
        : undefined;

    return this.resultsFrameworkReportingService.getScienceProgramTocProgress(
      programId,
      parsedVersion,
    );
  }

  @Get('toc-results/portfolio-coverage')
  @Roles(RoleEnum.ADMIN, RoleTypeEnum.APPLICATION)
  @UseGuards(ValidRoleGuard)
  @ApiOperation({
    summary: 'Portfolio ToC KPI coverage by Program / Accelerator',
    description:
      "Returns, for every active Program and Accelerator of the open portfolio (zero-KPI ones included), how many ToC KPIs it has and how many are covered, split by Output and Outcome nodes. A KPI is a distinct ToC indicator of the requested phase, counted once however many targets or Areas of Work reach it; Output nodes count when they belong to an Area of Work or to no work package, Outcome nodes only when they belong to an Area of Work. A KPI is covered when at least one active pooled result (source 'Result') in Quality Assessed or Submitted status, from the requested version, is mapped to it through an active ToC mapping and an active indicator link not marked not-applicable; the submitting Program does not matter. Restricted to the Admin application role. Items are unordered; the client sorts.",
  })
  @ApiQuery({
    name: 'versionId',
    type: Number,
    required: false,
    description:
      'Optional phase/version identifier. A missing or non-numeric value falls back to the active reporting phase.',
  })
  @ApiOkResponse({
    description: 'Portfolio ToC KPI coverage retrieved successfully.',
    type: PortfolioTocCoverageResponseDto,
  })
  getPortfolioTocCoverage(@Query('versionId') versionId?: string) {
    // Design 4.1: an empty, whitespace-only, non-numeric or non-positive value
    // is treated as absent, so the service falls back to the active phase.
    const parsedVersion =
      typeof versionId === 'string' && versionId.trim() !== ''
        ? Number(versionId)
        : undefined;

    const normalizedVersion =
      typeof parsedVersion === 'number' &&
      Number.isFinite(parsedVersion) &&
      parsedVersion > 0
        ? parsedVersion
        : undefined;

    return this.resultsFrameworkReportingService.getPortfolioTocCoverage(
      normalizedVersion,
    );
  }

  // @akili-spec changes/portfolio-overview-revamp/w3-projects-section (WPS-T-2)
  @Get('portfolio/bilateral-projects')
  @Roles(RoleEnum.ADMIN, RoleTypeEnum.APPLICATION)
  @UseGuards(ValidRoleGuard)
  @ApiOperation({
    summary:
      'Portfolio W3 / bilateral projects by Program / Accelerator and Center',
    description:
      'Counts the active CLARISA projects of a reporting phase that are mapped to at least one Program or Accelerator with an approved mapping (a Confirmed status and an allocation above zero); a project mapped to several is counted once in the totals and once under each of its Programs / Accelerators. For each group it also reports how many of those projects have at least one W3 (bilateral) result of the requested version in any status except Discontinued, and how many are linked to at least one W1/W2 result of that version, any status except Discontinued. Projects with W3 results but no approved mapping are not counted and are reported separately as unmappedWithBilateralResults. Every Program / Accelerator of the open portfolio is listed, zeros included; Centers appear only with mapped projects, and a project with no resolvable Center goes to an Unassigned row (code null). Restricted to the Admin application role. Items are unordered; the client sorts.',
  })
  @ApiQuery({
    name: 'versionId',
    type: Number,
    required: false,
    description:
      'Optional reporting version (phase) identifier; a closed phase is accepted. A missing, non-numeric or non-positive value falls back to the open reporting phase, else the newest one.',
  })
  @ApiOkResponse({
    description: 'Portfolio bilateral projects retrieved successfully.',
    type: PortfolioBilateralProjectsResponseDto,
  })
  getPortfolioBilateralProjects(@Query('versionId') versionId?: string) {
    // Same coercion as portfolio-coverage: empty, non-numeric or non-positive means absent.
    const parsedVersion =
      typeof versionId === 'string' && versionId.trim() !== ''
        ? Number(versionId)
        : undefined;

    const normalizedVersion =
      typeof parsedVersion === 'number' &&
      Number.isFinite(parsedVersion) &&
      parsedVersion > 0
        ? parsedVersion
        : undefined;

    return this.resultsFrameworkReportingService.getPortfolioBilateralProjects(
      normalizedVersion,
    );
  }

  // @akili-spec changes/itsm-2153-portfolio-overview-adjustments/w1w2-contributing-projects-detail (WCP-T-1)
  @Get('portfolio/bilateral-projects/list')
  @Roles(RoleEnum.ADMIN, RoleTypeEnum.APPLICATION)
  @UseGuards(ValidRoleGuard)
  @ApiOperation({
    summary: 'Portfolio W3 / bilateral projects behind the KPIs, as a list',
    description:
      'Lists every mapped project of a reporting phase (the same set the KPI totals of portfolio/bilateral-projects count), ordered by project code. Each item carries its owner Center, its approved Program / Accelerator codes, the two KPI flags and, for the projects contributing to W1/W2, the live W1/W2 results linking them (any status except Discontinued) with title, lead Program / Accelerator and status. Restricted to the Admin application role.',
  })
  @ApiQuery({
    name: 'versionId',
    type: Number,
    required: false,
    description:
      'Optional reporting version (phase) identifier; a closed phase is accepted. A missing, non-numeric or non-positive value falls back to the open reporting phase, else the newest one.',
  })
  @ApiOkResponse({
    description: 'Portfolio bilateral project list retrieved successfully.',
    type: PortfolioBilateralProjectListResponseDto,
  })
  getPortfolioBilateralProjectList(@Query('versionId') versionId?: string) {
    // Same coercion as portfolio/bilateral-projects.
    const parsedVersion =
      typeof versionId === 'string' && versionId.trim() !== ''
        ? Number(versionId)
        : undefined;

    const normalizedVersion =
      typeof parsedVersion === 'number' &&
      Number.isFinite(parsedVersion) &&
      parsedVersion > 0
        ? parsedVersion
        : undefined;

    return this.resultsFrameworkReportingService.getPortfolioBilateralProjectList(
      normalizedVersion,
    );
  }

  // @akili-spec changes/portfolio-overview-feedback-round/contribution-requests-by-pa (CRP-T-2)
  @Get('portfolio/contribution-requests')
  @Roles(RoleEnum.ADMIN, RoleTypeEnum.APPLICATION)
  @UseGuards(ValidRoleGuard)
  @ApiOperation({
    summary: 'Portfolio contribution requests by Program / Accelerator',
    description:
      'Counts the live contribution requests (pending, accepted, declined; never drafts) on active results of a reporting phase. Each request is counted once in totals; under every Program / Accelerator of the open portfolio it is counted as sent (requester) and as received (approving side), zeros included. A request whose Program / Accelerator is outside the open portfolio still counts in totals and in the pending list. The pending list carries only requests still waiting for an answer (request id, result code and title, requesting and approving codes, ISO request date); no user data. Restricted to the Admin application role. Items are unordered; the client sorts.',
  })
  @ApiQuery({
    name: 'versionId',
    type: Number,
    required: false,
    description:
      'Optional reporting version (phase) identifier; a closed phase is accepted. A missing, non-numeric or non-positive value falls back to the open reporting phase, else the newest one.',
  })
  @ApiOkResponse({
    description: 'Portfolio contribution requests retrieved successfully.',
    type: PortfolioContributionRequestsResponseDto,
  })
  getPortfolioContributionRequests(@Query('versionId') versionId?: string) {
    // Same coercion as portfolio-coverage: empty, non-numeric or non-positive means absent.
    const parsedVersion =
      typeof versionId === 'string' && versionId.trim() !== ''
        ? Number(versionId)
        : undefined;

    const normalizedVersion =
      typeof parsedVersion === 'number' &&
      Number.isFinite(parsedVersion) &&
      parsedVersion > 0
        ? parsedVersion
        : undefined;

    return this.resultsFrameworkReportingService.getPortfolioContributionRequests(
      normalizedVersion,
    );
  }

  // @akili-spec changes/portfolio-overview-revamp/global-filters (GLF-T-1)
  @Get('portfolio/result-dimensions')
  @Roles(RoleEnum.ADMIN, RoleTypeEnum.APPLICATION)
  @UseGuards(ValidRoleGuard)
  @ApiOperation({
    summary: 'Portfolio result dimensions map (projects and Centers)',
    description:
      'Returns, for one reporting version, the active results paired with each project of an active link and with each Center of an active Center link (lead or contributing), as positional pairs [resultId, projectId] and [resultId, centerCode], each pair once. It also returns the labels of those projects and Centers and the ids of the projects linked to at least one W3 (bilateral) result. W1/W2 and W3 results are included; result types 10 and 11 are excluded, as on the page rows. A Center code with no catalogue row is kept and labelled by its code. It also returns `rejections`: for each active in-scope result at status Rejected, its newest rejection record (comment, deciding Science Program, date). Restricted to the Admin application role.',
  })
  @ApiQuery({
    name: 'versionId',
    type: Number,
    required: false,
    description:
      'Optional reporting version (phase) identifier; a closed phase is accepted. A missing, non-numeric or non-positive value falls back to the open reporting phase, else the newest one.',
  })
  @ApiOkResponse({
    description: 'Portfolio result dimensions retrieved successfully.',
    type: PortfolioResultDimensionsResponseDto,
  })
  getPortfolioResultDimensions(@Query('versionId') versionId?: string) {
    // Same coercion as portfolio/bilateral-projects: empty, non-numeric or non-positive means absent.
    const parsedVersion =
      typeof versionId === 'string' && versionId.trim() !== ''
        ? Number(versionId)
        : undefined;

    const normalizedVersion =
      typeof parsedVersion === 'number' &&
      Number.isFinite(parsedVersion) &&
      parsedVersion > 0
        ? parsedVersion
        : undefined;

    return this.resultsFrameworkReportingService.getPortfolioResultDimensions(
      normalizedVersion,
    );
  }

  @Get('toc-results/2030-outcomes')
  @ApiOperation({
    summary: 'List ToC 2030 outcomes by program',
    description:
      'Retrieves the set of End of Initiative (EOI) ToC outcomes for the requested program in the active reporting year.',
  })
  @ApiQuery({
    name: 'programId',
    type: String,
    required: true,
    description: 'Program identifier (e.g. SP01).',
  })
  @ApiQuery({
    name: 'versionId',
    type: Number,
    required: false,
    description:
      'Optional phase/version identifier. Defaults to the active reporting phase when absent.',
  })
  @ApiOkResponse({
    description: 'ToC 2030 outcomes retrieved successfully.',
  })
  getToc2030Outcomes(
    @Query('programId') programId: string,
    @Query('versionId') versionId?: string,
  ) {
    const parsedVersion =
      versionId !== undefined && versionId !== null
        ? Number(versionId)
        : undefined;

    return this.resultsFrameworkReportingService.getToc2030Outcomes(
      programId,
      parsedVersion,
    );
  }

  @Get('programs/indicator-contribution-summary')
  @ApiOperation({
    summary: 'Get summary of results contributing to ToC indicators',
    description:
      'Aggregates result counts by type and status for the provided program, considering only results linked to ToC indicators in the current active phase.',
  })
  @ApiQuery({
    name: 'program',
    type: String,
    required: true,
    description: 'Program identifier (e.g. SP01).',
  })
  @ApiQuery({
    name: 'versionId',
    type: Number,
    required: false,
    description:
      'Optional phase/version identifier. Defaults to the active reporting phase when absent.',
  })
  @ApiOkResponse({
    description:
      'Indicator contribution summary retrieved for the requested program.',
  })
  getProgramIndicatorContributionSummary(
    @Query('program') program: string,
    @Query('versionId') versionId?: string,
  ) {
    const parsedVersion =
      versionId !== undefined && versionId !== null
        ? Number(versionId)
        : undefined;

    const normalizedVersion =
      typeof parsedVersion === 'number' && Number.isFinite(parsedVersion)
        ? parsedVersion
        : undefined;

    return this.resultsFrameworkReportingService.getProgramIndicatorContributionSummary(
      program,
      normalizedVersion,
    );
  }

  @Post('create')
  @ApiOperation({
    summary: 'Create result header through reporting workflow',
    description:
      'Creates a new result (or knowledge product) and links it to ToC elements when provided.',
  })
  @ApiBody({ type: CreateResultsFrameworkResultDto })
  @ApiCreatedResponse({ description: 'Result created successfully.' })
  createResultFromFramework(
    @Body() payload: CreateResultsFrameworkResultDto,
    @UserToken() user: TokenDto,
  ) {
    return this.resultsFrameworkReportingService.createResultFromFramework(
      payload,
      user,
    );
  }

  @Get('bilateral-projects/by-program')
  @ApiOperation({
    summary: 'List bilateral projects for a science program',
    description:
      'Returns the bilateral projects for the given science program (official code) in the active reporting phase: those linked in its Theory of Change plus those CLARISA approves for the program (union, deduplicated, ToC first), without filtering by ToC result or indicator.',
  })
  @ApiQuery({
    name: 'programId',
    type: String,
    required: true,
    description: 'Science program official code (e.g. SP01).',
  })
  @ApiOkResponse({
    description: 'Bilateral projects retrieved successfully.',
  })
  getBilateralProjectsByProgram(@Query('programId') programId: string) {
    return this.resultsFrameworkReportingService.getBilateralProjectsByScienceProgram(
      programId,
    );
  }

  @Get('reporting-entry-hub/projects')
  @ApiOperation({
    summary: "List the caller's center bilateral projects for a program",
    description:
      "Resolves the caller's Center-level role assignments and returns, per center, the bilateral projects funding the given science program in the active reporting year.",
  })
  @ApiQuery({
    name: 'programId',
    type: String,
    required: true,
    description: 'Science program official code (e.g. SP02).',
  })
  @ApiOkResponse({
    description: 'Reporting entry hub projects retrieved successfully.',
    type: ReportingEntryHubProjectsDto,
  })
  getReportingEntryHubProjects(
    @UserToken() user: TokenDto,
    @Query('programId') programId: string,
  ) {
    return this.reportingEntryHubService.getMyCenterProjects(
      user.id,
      programId,
    );
  }

  @Get('bilateral-projects')
  @ApiOperation({
    summary: 'List bilateral projects for a program and toc result',
    description:
      'Validates the user membership to the provided initiative and returns the bilateral projects mapped to that program for the active reporting year.',
  })
  @ApiQuery({
    name: 'tocResultId',
    type: Number,
    required: true,
    description: 'ToC Result ID to filter the bilateral projects.',
  })
  @ApiOkResponse({
    description: 'Bilateral projects retrieved successfully.',
  })
  getBilateralProjects(@Query('tocResultId') tocResultId: number) {
    return this.resultsFrameworkReportingService.getBilateralProjectsByProgramAndTocResult(
      tocResultId,
    );
  }

  @Get('existing-result-contributors')
  @ApiOperation({
    summary: 'Get contributors and partners for an existing result',
    description:
      'Retrieves the contributors and partners information for a specified result ID, including details about initiatives, institutions, centers, and projects associated with the result.',
  })
  @ApiQuery({
    name: 'resultTocResultId',
    type: Number,
    required: true,
    description: 'The ID of the result to fetch contributors and partners for.',
  })
  @ApiQuery({
    name: 'tocResultIndicatorId',
    type: String,
    required: true,
    description:
      'The ID of the ToC result indicator to fetch contributors and partners for.',
  })
  // @akili-spec changes/indicator-reported-results (IRR-R-3, IRR-R-3.1)
  @ApiQuery({
    name: 'scope',
    enum: ['reviewed', 'all'],
    required: false,
    description:
      'Population scope: "reviewed" (default; Quality Assessed/Approved) or "all" (adds Editing, Submitted, Pending Review). Any other value is treated as "reviewed".',
  })
  // @akili-spec bugfix/reported-results-center-scoping (RRC-R-3, RRC-AC-2)
  @ApiQuery({
    name: 'tocIndicatorTargetId',
    type: Number,
    required: false,
    description:
      'Optional exact combination-group anchor. When supplied, narrows the panel to results linked to this exact toc_indicator_target_id (plus a NULL-safe fallback for historical rows without the anchor, RRC-R-8). Omitting it preserves the coarse related_node_id-only behavior.',
  })
  @ApiOkResponse({
    description: 'Contributors and partners fetched successfully.',
  })
  getExistingResultContributorsAndPartners(
    @UserToken() user: TokenDto,
    @Query('resultTocResultId') resultTocResultId: number,
    @Query('tocResultIndicatorId') tocResultIndicatorId: string,
    // @akili-spec changes/indicator-reported-results
    @Query('scope') scope?: string,
    // @akili-spec bugfix/reported-results-center-scoping (RRC-R-3, RRC-AC-2)
    @Query('tocIndicatorTargetId') tocIndicatorTargetId?: string,
  ) {
    return this.resultsFrameworkReportingService.getExistingResultContributorsToIndicators(
      user,
      resultTocResultId,
      tocResultIndicatorId,
      scope,
      tocIndicatorTargetId,
    );
  }

  @Get('dashboard')
  @ApiOperation({
    summary: 'Get dashboard statistics for a program',
    description:
      'Retrieves key statistics and metrics for the dashboard view of the specified program.',
  })
  @ApiQuery({
    name: 'programId',
    type: String,
    required: true,
    description: 'Program identifier to fetch dashboard statistics for.',
  })
  @ApiOkResponse({
    description: 'Dashboard statistics retrieved successfully.',
  })
  getDashboardStats(@Query('programId') programId: string) {
    return this.resultsFrameworkReportingService.getDashboardStats(programId);
  }
}
