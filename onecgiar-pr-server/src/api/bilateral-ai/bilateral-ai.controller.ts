import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  Query,
  UploadedFiles,
  UseInterceptors,
  ValidationPipe,
} from '@nestjs/common';
import { FileFieldsInterceptor } from '@nestjs/platform-express';
import {
  ApiBadRequestResponse,
  ApiBody,
  ApiOperation,
  ApiQuery,
  ApiTags,
} from '@nestjs/swagger';
import { ResponseInterceptor } from '../../shared/Interceptors/Return-data.interceptor';
import { UserToken } from '../../shared/decorators/user-token.decorator';
import { TokenDto } from '../../shared/globalInterfaces/token.dto';
import { BilateralAiService } from './services/bilateral-ai.service';
import { CreateBilateralAiJobDto } from './dto/create-bilateral-ai-job.dto';
import { DiscardBilateralAiDraftsDto } from './dto/discard-bilateral-ai-drafts.dto';
import { BilateralAiExpectationsMix } from './dto/bilateral-ai-expectations.dto';

@Controller('center/ai')
@ApiTags('Bilateral Center AI')
@UseInterceptors(ResponseInterceptor)
export class BilateralAiController {
  constructor(private readonly bilateralAiService: BilateralAiService) {}

  @Post('jobs')
  @HttpCode(202)
  @ApiOperation({
    summary:
      'Create an AI screening job from files, free text and/or web links (`web_links`, repeated field, 0..6)',
  })
  @ApiBadRequestResponse({
    description:
      'Source cap exceeded, or `{ code: "WEB_LINKS_REFUSED", message, links: [{ url, reason }] }` when a web link is invalid or cannot be read. A user with 5 or more web-link jobs in the last 10 minutes gets 429.',
  })
  @UseInterceptors(
    FileFieldsInterceptor([
      { name: 'documents', maxCount: 6 },
      { name: 'audio', maxCount: 6 },
    ]),
  )
  createJob(
    @Body() dto: CreateBilateralAiJobDto,
    @UploadedFiles()
    files: { documents?: any[]; audio?: any[] },
    @UserToken() user: TokenDto,
  ) {
    return this.bilateralAiService.createJob(
      dto,
      files?.documents ?? [],
      files?.audio ?? [],
      user,
    );
  }

  @Get('files/signed-url')
  @ApiOperation({ summary: 'Generate presigned URL for a bilateral AI file' })
  @ApiQuery({ name: 'key', required: true, type: String })
  getSignedUrl(@Query('key') key: string, @UserToken() user: TokenDto) {
    return this.bilateralAiService.getSignedUrl(key, user);
  }

  // `AIQ-T-4` — declared before `jobs/:jobId` (`design.md` §4.1). The two never actually collide
  // (`jobs` is one path segment, `jobs/:jobId` is two), but this ordering mirrors the
  // `expectations` note below and keeps the literal-before-parameter convention explicit.
  @Get('jobs')
  @ApiOperation({
    summary:
      "Caller's active AI jobs plus jobs finished in the last 24h (max 10), with a lane-usage summary.",
  })
  listJobs(@UserToken() user: TokenDto) {
    return this.bilateralAiService.listJobs(user);
  }

  @Get('jobs/:jobId')
  getJob(@Param('jobId') jobId: string, @UserToken() user: TokenDto) {
    return this.bilateralAiService.getJob(jobId, user.id);
  }

  @Post('jobs/:jobId/retry')
  @HttpCode(202)
  @ApiOperation({
    summary:
      'Retry ("Try again") a FAILED AI job — re-enqueues the same stored sources, same job id.',
  })
  retryJob(@Param('jobId') jobId: string, @UserToken() user: TokenDto) {
    return this.bilateralAiService.retryJob(jobId, user);
  }

  // Declared as its own top-level path under `center/ai/` — NOT `jobs/expectations` — so it can
  // never be shadowed by the `jobs/:jobId` parameter route above (`design.md` §4.1).
  @Get('expectations')
  @ApiOperation({
    summary:
      'Expected processing-time range (P25-P75 minutes) for a source-mix class, from job history.',
  })
  @ApiQuery({
    name: 'mix',
    required: true,
    enum: BilateralAiExpectationsMix,
  })
  getExpectations(@Query('mix') mix: string) {
    return this.bilateralAiService.getExpectations(mix);
  }

  @Get('drafts')
  @ApiQuery({ name: 'centerId', required: true, type: Number })
  listDrafts(
    @Query('centerId', ParseIntPipe) centerId: number,
    @UserToken() user: TokenDto,
  ) {
    return this.bilateralAiService.listDrafts(user.id, centerId);
  }

  @Get('drafts/:draftId')
  getDraft(
    @Param('draftId', ParseIntPipe) draftId: number,
    @UserToken() user: TokenDto,
  ) {
    return this.bilateralAiService.getDraft(draftId, user.id);
  }

  @Patch('drafts/:draftId/evidence/:evidenceId')
  setFormalEvidence(
    @Param('draftId', ParseIntPipe) draftId: number,
    @Param('evidenceId', ParseIntPipe) evidenceId: number,
    @Body() body: { is_formal_evidence: boolean },
    @UserToken() user: TokenDto,
  ) {
    return this.bilateralAiService.setFormalEvidence(
      draftId,
      evidenceId,
      body.is_formal_evidence === true,
      user.id,
    );
  }

  // `ABD-T-1` (`ABD-R-5`). Two path segments, so it never collides with
  // `POST drafts/:draftId/promote` (three) or `DELETE drafts/:draftId` (other verb); declared before
  // the parameterised `drafts/:draftId/*` routes to keep literal-before-parameter explicit.
  // No global `ValidationPipe` exists, so the pipe is bound here — without it the 400 of
  // `ABD-S-5.4` would never happen.
  @Post('drafts/discard')
  @HttpCode(200)
  @ApiOperation({
    summary:
      'Discard several AI drafts at once. Each id follows the single-discard rules and commits independently; partial failure still answers 200 with a `failed` list.',
  })
  @ApiBody({ type: DiscardBilateralAiDraftsDto })
  discardDrafts(
    @Body(
      new ValidationPipe({
        whitelist: true,
        forbidNonWhitelisted: false,
        transform: true,
      }),
    )
    dto: DiscardBilateralAiDraftsDto,
    @UserToken() user: TokenDto,
  ) {
    return this.bilateralAiService.discardDrafts(dto.draftIds, user.id);
  }

  @Post('drafts/:draftId/promote')
  promoteDraft(
    @Param('draftId', ParseIntPipe) draftId: number,
    @UserToken() user: TokenDto,
  ) {
    return this.bilateralAiService.promoteDraft(draftId, user.id);
  }

  @Delete('drafts/:draftId')
  discardDraft(
    @Param('draftId', ParseIntPipe) draftId: number,
    @UserToken() user: TokenDto,
  ) {
    return this.bilateralAiService.discardDraft(draftId, user.id);
  }
}
