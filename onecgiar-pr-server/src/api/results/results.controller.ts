import {
  Controller,
  Get,
  Post,
  Body,
  Patch,
  Param,
  Query,
  UseInterceptors,
  Version,
  HttpCode,
  HttpStatus,
  ParseIntPipe,
  ValidationPipe,
} from '@nestjs/common';
import { ResultsService } from './results.service';
import { MdsExportDto } from './mds-export/mds-export.dto';
import { MdsExportService } from './mds-export/mds-export.service';
import { CreateResultDto } from './dto/create-result.dto';
import { TokenDto } from '../../shared/globalInterfaces/token.dto';
import { MapLegacy } from './dto/map-legacy.dto';
import { CreateGeneralInformationResultDto } from './dto/create-general-information-result.dto';
import { CreateResultGeoDto } from './dto/create-result-geo-scope.dto';
import { ScienceProgramProgressResponseDto } from './dto/science-program-progress.dto';
import { UserToken } from 'src/shared/decorators/user-token.decorator';
import { ReviewDecisionDto } from './dto/review-decision.dto';
import { ReviewUpdateDto } from './dto/review-update.dto';
import { UpdateTocMetadataDto } from './dto/update-toc-metadata.dto';
import { UpdateResultTitleDto } from './dto/update-result-title.dto';
import { UpdateBilateralGeneralInfoDto } from './dto/update-bilateral-general-info.dto';
import { BasicReportFiltersDto } from './dto/basic-report-filters.dto';
import { ReportingFullMetadataExportService } from './services/reporting-full-metadata-export.service';
import { ResponseInterceptor } from '../../shared/Interceptors/Return-data.interceptor';
import {
  ApiBody,
  ApiBadRequestResponse,
  ApiCreatedResponse,
  ApiOkResponse,
  ApiOperation,
  ApiParam,
  ApiQuery,
  ApiTags,
} from '@nestjs/swagger';
import { LockedWhileInQa } from '../../shared/guards/qa-review-lock.guard';

@Controller()
@ApiTags('Results Module')
@UseInterceptors(ResponseInterceptor)
export class ResultsController {
  constructor(
    private readonly resultsService: ResultsService,
    private readonly reportingFullMetadataExportService: ReportingFullMetadataExportService,
    private readonly mdsExportService: MdsExportService,
  ) {}

  @Post('create/header')
  @ApiOperation({
    summary: 'Create result header',
    description:
      'Registers the base information for a result and links it to the authenticated user.',
  })
  @ApiBody({ type: CreateResultDto })
  @ApiCreatedResponse({ description: 'Result header created successfully.' })
  create(
    @Body() createResultDto: CreateResultDto,
    @UserToken() user: TokenDto,
  ) {
    return this.resultsService.createOwnerResult(createResultDto, user);
  }

  @Version('2')
  @Post('create/header')
  @ApiOperation({
    summary: 'Create result header',
    description:
      'Registers the base information for a result and links it to the authenticated user.',
  })
  @ApiBody({ type: CreateResultDto })
  @ApiCreatedResponse({ description: 'Result header created successfully.' })
  createV2(
    @Body() createResultDto: CreateResultDto,
    @UserToken() user: TokenDto,
  ) {
    return this.resultsService.createOwnerResultV2(createResultDto, user);
  }

  @Get('get/:id')
  @ApiOperation({
    summary: 'Get result by id',
    description: 'Returns full result data for the provided identifier.',
  })
  @ApiParam({ name: 'id', type: Number, required: true })
  @ApiOkResponse({ description: 'Result found.' })
  findResultById(@Param('id', ParseIntPipe) id: number) {
    return this.resultsService.findResultById(id);
  }

  @Get('get/name/:name')
  @ApiOperation({
    summary: 'Find result by name',
    description: 'Searches for results partially matching the provided name.',
  })
  @ApiParam({ name: 'name', type: String, required: true })
  @ApiOkResponse({ description: 'Matching results retrieved.' })
  findAll(@Param('name') resultName: string) {
    return this.resultsService.findAll() + resultName;
  }

  @Get('get/all/data')
  @ApiOperation({
    summary: 'List all results',
    description: 'Returns the complete list of registered results.',
  })
  @ApiOkResponse({ description: 'Result list retrieved.' })
  findAllResults() {
    return this.resultsService.findAll();
  }

  @Get('get/all/simplified')
  @ApiOperation({
    summary: 'List simplified results',
    description:
      'Returns a simplified payload useful for dropdowns and lookups.',
  })
  @ApiOkResponse({ description: 'Simplified results retrieved.' })
  findAllResultsForElasticSearch() {
    return this.resultsService.findAllSimplified();
  }

  @Get('get/all/elastic')
  @ApiOperation({
    summary: 'List results for ElasticSearch ingestion',
    description:
      'Fetches a simplified result set filtered by collection for indexing.',
  })
  @ApiQuery({ name: 'collection', type: String, required: false })
  @ApiOkResponse({
    description: 'Results ready for search indexing retrieved.',
  })
  findAllResultsSimplified(@Query('collection') collection: string) {
    return this.resultsService.findForElasticSearch(collection);
  }

  @Get('get/initiatives/:userId')
  @ApiOperation({
    summary: 'Get initiatives by user',
    description:
      'Returns initiatives associated to the provided user identifier.',
  })
  @ApiParam({ name: 'userId', type: Number, required: true })
  @ApiOkResponse({ description: 'Initiatives retrieved.' })
  findInitiativesByUser(@Param('userId') userId: number) {
    return `aja ${userId}`;
  }

  @Get('get/all/roles/:userId')
  @ApiOperation({
    summary: 'List results by user role',
    description:
      'Fetches results associated to the given user, optionally scoped by initiative.',
  })
  @ApiParam({ name: 'userId', type: Number, required: true })
  @ApiQuery({ name: 'initiative', type: String, required: false })
  @ApiOkResponse({
    description: 'Results retrieved for the provided user and filters.',
  })
  findAllResultRoles(
    @Param('userId') userId: number,
    @Query('initiative') init?: string,
  ) {
    return this.resultsService.findAllByRole(userId, init);
  }

  @Get('get/all/roles/filter/:userId')
  @ApiOperation({
    summary: 'Filter results by role with advanced parameters',
    description:
      'Provides paginated, filterable access to results linked to the given user.',
  })
  @ApiParam({ name: 'userId', type: Number, required: true })
  @ApiQuery({ name: 'initiative', type: String, required: false })
  @ApiQuery({
    name: 'phase',
    type: String,
    required: false,
    description: 'Alias of version_id. Comma-separated allowed.',
  })
  @ApiQuery({
    name: 'version_id',
    type: String,
    required: false,
    description: 'Filter by phase/version id. Comma-separated allowed.',
  })
  @ApiQuery({
    name: 'submitter',
    type: String,
    required: false,
    description:
      'Filter by submitter_id (initiative id). Comma-separated allowed.',
  })
  @ApiQuery({
    name: 'submitter_id',
    type: String,
    required: false,
    description: 'Filter by submitter_id. Comma-separated allowed.',
  })
  @ApiQuery({
    name: 'result_type',
    type: String,
    required: false,
    description: 'Alias of result_type_id. Comma-separated allowed.',
  })
  @ApiQuery({
    name: 'result_type_id',
    type: String,
    required: false,
    description: 'Filter by result_type_id. Comma-separated allowed.',
  })
  @ApiQuery({
    name: 'portfolio',
    type: String,
    required: false,
    description: 'Alias of portfolio_id. Comma-separated allowed.',
  })
  @ApiQuery({
    name: 'portfolio_id',
    type: String,
    required: false,
    description: 'Filter by portfolio_id. Comma-separated allowed.',
  })
  @ApiQuery({
    name: 'status_id',
    type: String,
    required: false,
    description: 'Filter by status_id. Comma-separated allowed.',
  })
  @ApiQuery({
    name: 'funding_source',
    type: String,
    required: false,
    description:
      'Filter by funding source. Options: "W1/W2" (pool funding/Science Program) or "W3/Bilaterals" (bilateral projects/CG-Center). Comma-separated allowed.',
    example: 'W1/W2',
  })
  @ApiQuery({
    name: 'page',
    type: Number,
    required: false,
    description: 'Page number (1-based). Returns meta when used.',
  })
  @ApiQuery({
    name: 'limit',
    type: Number,
    required: false,
    description: 'Items per page. Returns meta when used.',
  })
  @ApiQuery({
    name: 'title',
    type: String,
    required: false,
    description: 'Search term to filter results by title.',
  })
  @ApiQuery({
    name: 'filter_created_by_me',
    type: Boolean,
    required: false,
    description:
      'When true, restrict to results where result.created_by matches the authenticated user (combined with filter_submitted_by_me as OR when both are true).',
  })
  @ApiQuery({
    name: 'filter_submitted_by_me',
    type: Boolean,
    required: false,
    description:
      'When true, restrict to results with an active submission row for the authenticated user.',
  })
  // @akili-spec changes/my-work-board
  @ApiQuery({
    name: 'include_completeness',
    type: Boolean,
    required: false,
    description:
      'When true, every item carries a `completeness: { complete, total, missing } | null` field computed for eligible items only (status_id 1 Editing or 8 Draft, non-IPSR-package result types), capped per request. Absent or false leaves the response byte-identical to the default payload (MWB-R-8).',
  })
  findAllResultRolesFiltered(
    @Param('userId') userId: number,
    @Query() query: Record<string, any>,
    @UserToken() authUser: TokenDto,
  ) {
    return this.resultsService.findAllByRoleFiltered(userId, query, authUser);
  }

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

  @Get('check-title-uniqueness')
  @ApiOperation({
    summary: 'Check result title uniqueness',
    description:
      'Validates whether an exact trimmed title is free among active results in the current reporting phase (MySQL). Optional excludeResultId ignores the current result when editing.',
  })
  @ApiQuery({ name: 'title', type: String, required: true })
  @ApiQuery({
    name: 'excludeResultId',
    type: Number,
    required: false,
    description: 'Result id to exclude (e.g. when updating an existing result)',
  })
  @ApiOkResponse({
    description:
      'Uniqueness check completed. response.isUnique is true when no conflicting active result exists.',
  })
  checkTitleUniqueness(
    @Query('title') title: string,
    @Query('excludeResultId') excludeResultId?: string,
  ) {
    const parsedExclude =
      excludeResultId !== undefined && excludeResultId !== null
        ? Number(excludeResultId)
        : undefined;
    const normalizedExclude =
      typeof parsedExclude === 'number' && Number.isFinite(parsedExclude)
        ? parsedExclude
        : undefined;
    return this.resultsService.checkTitleUniqueness(title, normalizedExclude);
  }

  @Get('get/depth-search/:title')
  @ApiOperation({
    summary: 'Perform deep result search',
    description:
      'Similar-results search by title across current results and non-migrated legacy results. ' +
      'Serves the "similar results" list of the result creator (P2-3527, replacing Elastic). ' +
      'Exact title matches come first, then prefix matches; the page is capped (20 by default, 50 max). ' +
      'Responds 404 with "Results Not Found" when nothing matches.',
  })
  @ApiParam({ name: 'title', type: String, required: true })
  @ApiQuery({
    name: 'type',
    type: String,
    required: false,
    description:
      'Legacy indicator type (Innovation, Policy, OICR). Narrows the legacy rows only.',
  })
  @ApiQuery({
    name: 'limit',
    type: Number,
    required: false,
    description: 'Maximum rows to return. Defaults to 20, capped at 50.',
  })
  @ApiOkResponse({ description: 'Deep search results retrieved.' })
  depthSearch(
    @Param('title') title: string,
    @Query('type') type?: string,
    @Query('limit') limit?: string,
  ) {
    const parsedLimit =
      limit !== undefined && limit !== null ? Number(limit) : undefined;
    const normalizedLimit =
      typeof parsedLimit === 'number' && Number.isFinite(parsedLimit)
        ? parsedLimit
        : undefined;

    return this.resultsService.findAllResultsLegacyNew(title, {
      type,
      limit: normalizedLimit,
    });
  }

  @Get('get/institutions/all')
  @ApiOperation({
    summary: 'List all institutions',
    description: 'Returns every institution linked to results.',
  })
  @ApiOkResponse({ description: 'Institutions retrieved.' })
  getInstitutions() {
    return this.resultsService.getAllInstitutions();
  }

  @Get('get/institutions-type/new')
  @ApiOperation({
    summary: 'List new institution types',
    description: 'Retrieves institution types available for new records.',
  })
  @ApiOkResponse({ description: 'Institution types retrieved.' })
  getNewInstitutionsType() {
    return this.resultsService.getAllInstitutionsType(false);
  }

  @Get('get/institutions-type/childless')
  @ApiOperation({
    summary: 'List childless institution types',
    description:
      'Returns institution types that do not have child relationships.',
  })
  @ApiOkResponse({ description: 'Childless institution types retrieved.' })
  getChildlessInstitutionsType() {
    return this.resultsService.getChildlessInstitutionTypes();
  }

  @Get('get/institutions-type/legacy')
  @ApiOperation({
    summary: 'List legacy institution types',
    description: 'Retrieves the institution types flagged as legacy.',
  })
  @ApiOkResponse({ description: 'Legacy institution types retrieved.' })
  getLegacyInstitutionsType() {
    return this.resultsService.getAllInstitutionsType(true);
  }

  @Get('get/institutions-type/all')
  @ApiOperation({
    summary: 'List all institution types',
    description: 'Returns every institution type regardless of category.',
  })
  @ApiOkResponse({ description: 'Institution types retrieved.' })
  getAllInstitutionsType() {
    return this.resultsService.getAllInstitutionsType();
  }

  @Post('map/legacy')
  @ApiOperation({
    summary: 'Map legacy result',
    description: 'Associates a legacy result with the current result model.',
  })
  @ApiBody({ type: MapLegacy })
  @ApiCreatedResponse({ description: 'Legacy result mapped successfully.' })
  mapResultLegacy(@Body() mapLegacy: MapLegacy, @UserToken() user: TokenDto) {
    return this.resultsService.mapResultLegacy(mapLegacy, user);
  }

  @Patch('create/general-information')
  @ApiOperation({
    summary: 'Update general information',
    description:
      'Creates or updates the general information section of a result.',
  })
  @ApiBody({ type: CreateGeneralInformationResultDto })
  @ApiOkResponse({ description: 'General information saved.' })
  createGeneralInformation(
    @Body()
    createGeneralInformationResultDto: CreateGeneralInformationResultDto,
    @UserToken() user: TokenDto,
  ) {
    return this.resultsService.createResultGeneralInformation(
      createGeneralInformationResultDto,
      user,
    );
  }

  @Get('get/general-information/result/:id')
  @ApiOperation({
    summary: 'Get general information by result',
    description:
      'Returns the general information section for the specified result id.',
  })
  @ApiParam({ name: 'id', type: Number, required: true })
  @ApiOkResponse({ description: 'General information retrieved.' })
  getGeneralInformationByResult(@Param('id') id: number) {
    return this.resultsService.getGeneralInformation(id);
  }

  @Patch('delete/:id')
  @ApiOperation({
    summary: 'Soft delete result',
    description:
      'Marks a result as deleted while keeping the historical record.',
  })
  @ApiParam({ name: 'id', type: Number, required: true })
  @ApiQuery({
    name: 'justification',
    required: false,
    description:
      'Optional justification for the deletion (e.g. operational note).',
  })
  @ApiOkResponse({ description: 'Result flagged as deleted.' })
  update(
    @Param('id') id: number,
    @UserToken() user: TokenDto,
    @Query('justification') justification?: string,
  ) {
    return this.resultsService.deleteResult(id, user, justification);
  }

  @LockedWhileInQa({ param: 'resiltId' })
  @Patch('update/geographic/:resiltId')
  @ApiOperation({
    summary: 'Save geographic scope',
    description:
      'Creates or updates the geographic scope configuration for the selected result.',
  })
  @ApiParam({ name: 'resiltId', type: Number, required: true })
  @ApiBody({ type: CreateResultGeoDto })
  @ApiOkResponse({ description: 'Geographic scope saved.' })
  async saveGeographic(
    @Body() createResultGeoDto: CreateResultGeoDto,
    @Param('resiltId') resiltId: number,
    @UserToken() user: TokenDto,
  ) {
    createResultGeoDto.result_id = resiltId;
    // design §5.1 — Center-write guard, kept out of the shared `saveGeoScope` (also used by
    // W1/W2). Consults the helper only when the result is bilateral (falsifier case (d)).
    await this.resultsService.assertGeographyCenterWrite(resiltId, user);
    return this.resultsService.saveGeoScope(createResultGeoDto, user);
  }

  @Get('get/geographic/:resiltId')
  @ApiOperation({
    summary: 'Get geographic scope',
    description:
      'Retrieves the geographic scope configuration for the provided result.',
  })
  @ApiParam({ name: 'resiltId', type: Number, required: true })
  @ApiOkResponse({ description: 'Geographic scope retrieved.' })
  getGeographic(@Param('resiltId') resiltId: number) {
    return this.resultsService.getGeoScope(resiltId);
  }

  @Get('get/transform/:resultCode')
  @UseInterceptors(ResponseInterceptor)
  @ApiOperation({
    summary: 'Transform result by code',
    description:
      'Transforms a legacy result code into the current representation using the provided phase.',
  })
  @ApiParam({ name: 'resultCode', type: Number, required: true })
  @ApiQuery({
    name: 'phase',
    type: String,
    required: true,
    description: 'Phase identifier used for the transformation.',
  })
  @ApiOkResponse({ description: 'Result transformed.' })
  transformResultCode(
    @Param('resultCode') resultCode: number,
    @Query('phase') phase: string,
  ) {
    return this.resultsService.transformResultCode(resultCode, +phase);
  }

  @Post('get/reporting/list')
  @ApiOperation({
    summary: 'Get basic reporting data for Excel report',
    description: `Returns the dataset used to generate the basic Excel report. All filters are optional; when omitted, results are not restricted by that criterion.
    **Filters:**
    - **initDate / endDate**: Filter by result creation date (YYYY-MM-DD). If both are sent, initDate must be ≤ endDate.
    - **phases**: Filter by reporting phase (version.id).
    - **searchText**: Full-text search in result title and result_code.
    - **inits**: Filter by initiatives (id and/or official_code).
    - **indicatorCategories**: Filter by result type / indicator category (result_type.id).
    - **status**: Filter by result status (result_status_id).
    - **clarisaPortfolios**: Filter by portfolio (version.portfolio_id).
    - **fundingSource**: W1/W2 → \`Result\`, W3/Bilateral → \`API\` (result.source).
    - **leadCenters**: Filter by lead center (results_center with is_leading_result = 1).
    - **filterCreatedByMe**: When true, only results created by the authenticated user.
    - **filterSubmittedByMe**: When true, only results submitted by the authenticated user (submission table). If both flags are true, rows matching either condition are included (OR).

    Response: \`{ response: <array of report rows>, message, status }\`.`,
  })
  @ApiBody({
    type: BasicReportFiltersDto,
    description:
      'Filter set for the report. Send an empty object {} to retrieve all results (subject to active and result_type_id exclusions).',
    examples: {
      dateRangeOnly: {
        summary: 'Date range only',
        value: { initDate: '2024-01-01', endDate: '2024-12-31' },
      },
      fullFilters: {
        summary: 'With multiple filters',
        value: {
          initDate: '2024-01-01',
          endDate: '2024-12-31',
          phases: [{ id: 34 }],
          searchText: 'breeding',
          inits: [{ id: 50 }, { official_code: 'SP03' }],
          indicatorCategories: [{ id: 7 }],
          status: [{ status_id: 1 }],
          clarisaPortfolios: [{ id: 3 }],
          fundingSource: [{ name: 'W1/W2' }],
          leadCenters: [{ code: 'CENTER-02' }],
          filterCreatedByMe: true,
          filterSubmittedByMe: true,
        },
      },
    },
  })
  @ApiOkResponse({
    description:
      'Reporting data retrieved. Response body contains `response` (array of report rows), `message`, and `status`.',
  })
  @ApiBadRequestResponse({
    description:
      'Validation error (e.g. invalid date format or initDate > endDate).',
  })
  getResultDataForBasicReport(
    @Body() body: BasicReportFiltersDto,
    @UserToken() authUser: TokenDto,
  ) {
    return this.resultsService.getResultDataForBasicReport(body, authUser);
  }

  @Post('get/reporting/full-metadata-export/jobs')
  @HttpCode(HttpStatus.ACCEPTED)
  @ApiOperation({
    summary:
      'Queue asynchronous full-metadata Excel export (uses same filters as get/reporting/list)',
    description:
      'Builds one workbook with sheets grouped by result type. Each row is produced from the DB function configured via RESULT_FULL_METADATA_DB_FUNCTION (default resultFullDataByResultCode). When REPORTING_METADATA_EXPORT_QUEUE and RABBITMQ_URL are set, work is published to that queue and consumed by this API (hybrid RMQ); otherwise processing runs inline with setImmediate on this instance. Email is sent via the notifications microservice (EMAIL_QUEUE). When done, the user receives a time-limited S3 download link. Job status remains in-memory on the instance that registered the job (see GET jobs/:jobId).',
  })
  @ApiBody({ type: BasicReportFiltersDto })
  @ApiOkResponse({
    description: 'Job queued; use GET .../jobs/:jobId for status.',
  })
  queueReportingFullMetadataExport(
    @Body() body: BasicReportFiltersDto,
    @UserToken() user: TokenDto,
  ) {
    const { jobId } = this.reportingFullMetadataExportService.enqueueExport(
      body,
      user,
    );
    return {
      response: { jobId },
      message: 'Export queued',
      status: HttpStatus.ACCEPTED,
    };
  }

  @Get('get/reporting/full-metadata-export/jobs/:jobId')
  @ApiOperation({
    summary: 'Get status of a reporting full-metadata export job',
  })
  @ApiParam({ name: 'jobId', type: String })
  getReportingFullMetadataExportJob(
    @Param('jobId') jobId: string,
    @UserToken() user: TokenDto,
  ) {
    const job = this.reportingFullMetadataExportService.getJob(jobId, user.id);
    if (!job) {
      return {
        response: null,
        message: 'Job not found',
        status: HttpStatus.NOT_FOUND,
      };
    }
    return {
      response: job,
      message: 'Successful response',
      status: HttpStatus.OK,
    };
  }

  @Post('create/version/:resultId')
  @ApiOperation({
    summary: 'Create result version',
    description:
      'Triggers result versioning for the provided result identifier and user.',
  })
  @ApiParam({ name: 'resultId', type: Number, required: true })
  @ApiCreatedResponse({ description: 'Versioning process started.' })
  createVersion(
    @Param('resultId') resultId: number,
    @UserToken() user: TokenDto,
  ) {
    this.resultsService.versioningResultsById(resultId, user);
    return 'ok';
  }

  @Get('get/centers/:resultId')
  @ApiOperation({
    summary: 'Get centers by result',
    description:
      'Retrieves centers associated with the provided result identifier.',
  })
  @ApiParam({ name: 'resultId', type: Number, required: true })
  @ApiOkResponse({ description: 'Centers retrieved.' })
  getCentersByResultId(@Param('resultId') resultId: number) {
    return this.resultsService.getCenters(resultId);
  }

  @Version('2')
  @Patch('create/general-information')
  @ApiOperation({
    summary: 'Update general information',
    description:
      'Creates or updates the general information section of a result.',
  })
  @ApiBody({ type: CreateGeneralInformationResultDto })
  @ApiOkResponse({ description: 'General information saved.' })
  createGeneralInformationV2(
    @Body()
    createGeneralInformationResultDto: CreateGeneralInformationResultDto,
    @UserToken() user: TokenDto,
  ) {
    return this.resultsService.createResultGeneralInformation(
      createGeneralInformationResultDto,
      user,
    );
  }

  @Version('2')
  @Get('get/general-information/result/:id')
  @ApiOperation({
    summary: 'Get general information by result',
    description:
      'Returns the general information section for the specified result id.',
  })
  @ApiParam({ name: 'id', type: Number, required: true })
  @ApiOkResponse({ description: 'General information retrieved.' })
  getGeneralInformationByResultV2(@Param('id') id: number) {
    return this.resultsService.getGeneralInformation(id);
  }

  @Version('2')
  @Get('get/innov-use-linked-results')
  @ApiOperation({
    summary: 'Get all results of P25 and innov use - dev results of P22-P24',
    description:
      'Retrieves all results of the P25 portfolio and just innov use and dev results of P22-P24 portfolios.',
  })
  @ApiOkResponse({ description: 'Centers retrieved.' })
  getAllResultsForInnovUse() {
    return this.resultsService.getAllResultsForInnovUse();
  }

  @Version('2')
  @Get('get/qa-innovation-development-results')
  @ApiOperation({
    summary: "Get QA'd Innovation Development results from past phases",
    description:
      "P2-3420 / P2-3421 — single catalogue backing the 'link to a QA'd Innovation Development result' dropdown on both W1/W2 creation surfaces. Portfolio-wide: no Science Program / Accelerator restriction.",
  })
  @ApiOkResponse({ description: 'Linkable Innovation Development results.' })
  getQaInnovationDevelopmentResults() {
    return this.resultsService.getQaInnovationDevelopmentResults();
  }

  @Version('2')
  @Get('get/merge-split-target-innovations/:resultId')
  @ApiOperation({
    summary:
      'Get the innovations a discontinued innovation may have merged into or split into',
    description:
      'P2-3292 Steps 3A / 3B — backs the searchable multi-select shown when a reporter closes an innovation and declares where it continued. Any active, non-discontinued Innovation Development result, one row per innovation, portfolio-wide. The result being discontinued is excluded by code so it cannot point at itself.',
  })
  @ApiParam({
    name: 'resultId',
    description: 'The innovation being discontinued.',
    type: Number,
  })
  @ApiQuery({
    name: 'search',
    required: false,
    description: 'Type-ahead over innovation id and title.',
  })
  @ApiQuery({
    name: 'limit',
    required: false,
    description: 'Maximum rows returned. Defaults to 50.',
    type: Number,
  })
  @ApiOkResponse({ description: 'Eligible merge / split target innovations.' })
  getMergeSplitTargetInnovations(
    @Param('resultId', ParseIntPipe) resultId: number,
    @Query('search') search?: string,
    @Query('limit') limit?: number,
  ) {
    return this.resultsService.getMergeSplitTargetInnovations(
      resultId,
      search,
      limit === undefined ? undefined : Number(limit),
    );
  }

  @Version('2')
  @Get('ai/context')
  @ApiOperation({
    summary: 'Get AI context',
    description: 'Retrieves the AI context for the current user session.',
  })
  @ApiOkResponse({ description: 'AI context retrieved.' })
  getAIContext(@Query('resultId') resultId: number) {
    return this.resultsService.getAIContext(resultId);
  }

  @Get('pending-review')
  @ApiOperation({
    summary: 'Get pending review count by program',
    description:
      'Returns the count of results pending review for a specific program.',
  })
  @ApiQuery({
    name: 'programId',
    type: String,
    required: true,
    description: 'Program identifier (e.g., SP01)',
    example: 'SP01',
  })
  @ApiOkResponse({
    description: 'Pending review count retrieved successfully.',
  })
  async getPendingReviewCount(@Query('programId') programId: string) {
    return this.resultsService.getPendingReviewCount(programId);
  }

  @Get('bilateral-center-overview-totals')
  @ApiOperation({
    summary: 'Get the Total results figures of the center Overview',
    description:
      'SR-164368. Counts, one row per result, for the center Overview Total results card: replicated results the center is on, new (not replicated) W3/Bilateral results the center is on, W1/W2 results that tag any bilateral project of the center, and the distinct total of the three.',
  })
  @ApiQuery({
    name: 'centerId',
    type: String,
    required: true,
    description: 'CLARISA center code or institution acronym',
  })
  @ApiQuery({
    name: 'versionId',
    type: String,
    required: true,
    description: 'Reporting phase (version) ID',
  })
  @ApiOkResponse({
    description: 'Bilateral center overview totals retrieved successfully.',
  })
  async getBilateralCenterOverviewTotals(
    @Query('centerId') centerId: string,
    @Query('versionId') versionId: string,
  ) {
    return this.resultsService.getBilateralCenterOverviewTotals(
      centerId,
      versionId,
    );
  }

  @Get('bilateral-center-results')
  @ApiOperation({
    summary: 'Get bilateral results by center and phase',
    description:
      'Returns all results (source API and Result) where the given center participates as lead or contributing center in the specified reporting phase. The response includes `source` and `is_leading_result` so the client can apply frontend filters. Each row also includes `project_id` (the CLARISA id of a bilateral project owned by the center when the result has one, otherwise the lead project; `null` when the result has no linked project) alongside `project_name`, both resolved from the same selection, and `overview_category` (INC-165171). The optional `scope=bilateral` narrows the rows to the W3 / bilateral reporting categories (`replicated_w3`, `new_w3`, `w1w2_tagging`).',
  })
  @ApiQuery({
    name: 'centerId',
    type: String,
    required: true,
    description: 'Numeric CLARISA center ID',
  })
  @ApiQuery({
    name: 'versionId',
    type: String,
    required: true,
    description: 'Reporting phase (version) ID',
  })
  @ApiQuery({
    name: 'includeProjectTagging',
    type: String,
    required: false,
    description:
      'INC-165171. `true` also returns W1/W2 results that tag a bilateral project of the center without the center on the result (center Overview). Every row carries `overview_category`.',
  })
  @ApiQuery({
    name: 'scope',
    type: String,
    required: false,
    description:
      'Only `bilateral` is recognised; any other value is ignored (no scope). `bilateral` implies the project-tagging rows and returns only `overview_category` `replicated_w3`, `new_w3` and `w1w2_tagging` (center Overview). Without it the row set is unchanged.',
  })
  @ApiOkResponse({
    description: 'Bilateral center results retrieved successfully.',
  })
  async getBilateralCenterResults(
    @Query('centerId') centerId: string,
    @Query('versionId') versionId: string,
    @Query('includeProjectTagging') includeProjectTagging?: string,
    @Query('scope') scope?: string,
  ) {
    // @akili-spec bilateral/replicated-innovations-2026-pa/center-overview-w3-scope CWS-R-1
    // Only the exact value `bilateral` scopes the response; any other value is no scope.
    return this.resultsService.getBilateralCenterResults(
      centerId,
      versionId,
      includeProjectTagging === 'true',
      scope === 'bilateral',
    );
  }

  @Post('bilateral-center-results/mds-export')
  @HttpCode(200)
  @ApiOperation({
    summary: 'Export the MDS rows of a bilateral center list',
    description:
      'CME-R-2/CME-R-6. `centerId` is a center **code or acronym**, resolved like the `bilateral-center-results` list (unknown: 404, ambiguous: 400). Allowed for platform admins and for role-9 users of that center (otherwise 403). The server recomputes the list scope for every id in `versionIds` (optional `scope=bilateral`), keeps only the `resultIds` inside it, and returns `{ rows, excludedCount }` with the rows in the order of `resultIds`. `includeProjectTagging` is not accepted.',
  })
  @ApiBody({ type: MdsExportDto })
  @ApiOkResponse({ description: 'MDS rows retrieved successfully.' })
  async exportBilateralCenterMds(
    @UserToken() user: TokenDto,
    @Body(
      new ValidationPipe({
        whitelist: true,
        forbidNonWhitelisted: true,
        transform: true,
      }),
    )
    dto: MdsExportDto,
  ) {
    const response = await this.mdsExportService.exportRows(user, dto);
    return {
      response,
      message: 'MDS export rows retrieved successfully.',
      status: HttpStatus.OK,
    };
  }

  @Get('by-program-and-centers')
  @ApiOperation({
    summary: 'Get results by program and centers',
    description:
      'Returns results grouped by project, filtered by program ID and optionally by center IDs.',
  })
  @ApiQuery({
    name: 'programId',
    type: String,
    required: true,
    description: 'Program identifier (e.g., SP01)',
    example: 'SP01',
  })
  @ApiQuery({
    name: 'centerIds',
    type: String,
    required: false,
    description:
      'Center IDs to filter by. Can be a single ID or comma-separated values.',
    example: 'CT01,CT02,CT03',
  })
  @ApiQuery({
    name: 'versionId',
    type: String,
    required: false,
    description:
      'Phase/version ID to filter results by (e.g., active reporting cycle).',
    example: '36',
  })
  @ApiQuery({
    name: 'statusIds',
    type: String,
    required: false,
    description:
      'Comma-separated status IDs or "all" to filter by specific statuses (defaults to all active statuses except discontinued).',
    example: '1,5,6,7',
  })
  @ApiOkResponse({
    description: 'Results retrieved and grouped by project successfully.',
  })
  async getResultsByProgramAndCenters(
    @Query('programId') programId: string,
    @Query('centerIds') centerIds?: string | string[],
    @Query('versionId') versionId?: string,
    @Query('statusIds') statusIds?: string,
  ) {
    return this.resultsService.getResultsByProgramAndCenters(
      programId,
      centerIds,
      versionId,
      statusIds,
    );
  }

  @Get('bilateral/:resultId')
  @ApiOperation({
    summary: 'Get bilateral result by ID',
    description:
      'Returns complete information of a bilateral result for the provided result identifier.',
  })
  @ApiParam({
    name: 'resultId',
    type: Number,
    required: true,
    description: 'Result identifier',
    example: 123,
  })
  @ApiOkResponse({
    description: 'Bilateral result retrieved successfully.',
  })
  async getBilateralResultById(
    @Param('resultId') resultId: number,
    @Query('versionId') versionId?: number,
  ) {
    return this.resultsService.getBilateralResultById(resultId, versionId);
  }

  @LockedWhileInQa({ param: 'resultId' })
  @Patch('bilateral/review-update/data-standard/:resultId')
  @ApiOperation({
    summary: 'Update bilateral result from review screen',
    description:
      'Updates ToC fields and Minimum Data Standard fields of a bilateral result in PENDING_REVIEW status. Requires updateExplanation if any field is modified.',
  })
  @ApiParam({
    name: 'resultId',
    type: Number,
    required: true,
    description: 'Result identifier',
    example: 123,
  })
  @ApiBody({ type: ReviewUpdateDto })
  @ApiOkResponse({
    description: 'Result updated successfully.',
  })
  async updateBilateralResultReview(
    @Param('resultId') resultId: number,
    @Body() reviewUpdateDto: ReviewUpdateDto,
    @UserToken() user: TokenDto,
  ) {
    return this.resultsService.updateBilateralResultReview(
      resultId,
      reviewUpdateDto,
      user,
    );
  }

  @LockedWhileInQa({ param: 'resultId' })
  @Patch('bilateral/review-update/toc-metadata/:resultId')
  @ApiOperation({
    summary: 'Update bilateral result ToC metadata from review screen',
    description:
      'Updates ToC metadata (result_toc_result) of a bilateral result in PENDING_REVIEW status. Requires updateExplanation.',
  })
  @ApiParam({
    name: 'resultId',
    type: Number,
    required: true,
    description: 'Result identifier',
    example: 123,
  })
  @ApiBody({ type: UpdateTocMetadataDto })
  @ApiOkResponse({
    description: 'ToC metadata updated successfully.',
  })
  async updateBilateralResultTocMetadata(
    @Param('resultId') resultId: number,
    @Body() updateTocMetadataDto: UpdateTocMetadataDto,
    @UserToken() user: TokenDto,
  ) {
    return this.resultsService.updateBilateralResultTocMetadata(
      resultId,
      updateTocMetadataDto,
      user,
    );
  }

  @Patch('bilateral/:resultId/review-decision')
  @ApiOperation({
    summary: 'Review decision for bilateral result',
    description:
      'Approve or reject a bilateral result that is in PENDING_REVIEW status. Requires justification when rejecting.',
  })
  @ApiParam({
    name: 'resultId',
    type: Number,
    required: true,
    description: 'Result identifier',
    example: 123,
  })
  @ApiBody({ type: ReviewDecisionDto })
  @ApiOkResponse({
    description: 'Review decision processed successfully.',
  })
  async reviewBilateralResult(
    @Param('resultId') resultId: number,
    @Body() reviewDecisionDto: ReviewDecisionDto,
    @UserToken() user: TokenDto,
  ) {
    return this.resultsService.reviewBilateralResult(
      resultId,
      reviewDecisionDto,
      user,
    );
  }

  @Get('bilateral/:resultId/review-history')
  @ApiOperation({
    summary: 'Get the review history of a bilateral result',
    description:
      'Returns the review trail (APPROVE / REJECT / UPDATE entries) for a bilateral result, newest first. The rejection justification is carried in each entry comment.',
  })
  @ApiParam({
    name: 'resultId',
    type: Number,
    required: true,
    description: 'Result identifier',
    example: 123,
  })
  @ApiOkResponse({ description: 'Review history retrieved.' })
  async getBilateralReviewHistory(@Param('resultId') resultId: number) {
    return this.resultsService.getBilateralReviewHistory(resultId);
  }

  @LockedWhileInQa({ param: 'resultId' })
  @Patch('bilateral/:resultId/title')
  @ApiOperation({
    summary: 'Update bilateral result title',
    description:
      'Updates the title of a W3/bilateral result. A platform admin may update it at any status; ' +
      'a non-admin may update it at any status except Pending Review (Science Program review), ' +
      'and gets 403 while the result is under review. The new title must be unique among active results.',
  })
  @ApiParam({
    name: 'resultId',
    type: Number,
    required: true,
    description: 'Result identifier',
    example: 123,
  })
  @ApiBody({ type: UpdateResultTitleDto })
  @ApiOkResponse({
    description: 'Result title updated successfully.',
  })
  async updateBilateralResultTitle(
    @Param('resultId') resultId: number,
    @Body() updateResultTitleDto: UpdateResultTitleDto,
    @UserToken() user: TokenDto,
  ) {
    return this.resultsService.updateBilateralResultTitle(
      resultId,
      updateResultTitleDto.title,
      user,
    );
  }

  @LockedWhileInQa({ param: 'resultId' })
  @Patch('bilateral/general-info/:resultId')
  @ApiOperation({
    summary: 'Update bilateral result general info',
    description:
      'Updates the title and/or description of a W3/bilateral result. Each field is optional. ' +
      'A platform admin may update it at any status; a non-admin may update it at any status ' +
      'except Pending Review (Science Program review), and gets 403 while the result is under review.',
  })
  @ApiParam({ name: 'resultId', type: Number, required: true })
  @ApiBody({ type: UpdateBilateralGeneralInfoDto })
  async updateBilateralGeneralInfo(
    @Param('resultId') resultId: number,
    @Body() dto: UpdateBilateralGeneralInfoDto,
    @UserToken() user: TokenDto,
  ) {
    return this.resultsService.updateBilateralGeneralInfo(resultId, dto, user);
  }
}
