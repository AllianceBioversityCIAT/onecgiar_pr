import { forwardRef, Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ShareResultRequestService } from './share-result-request.service';
import { ShareResultRequestController } from './share-result-request.controller';
import { ShareResultRequestRepository } from './share-result-request.repository';
import { PrimaryProgramRequestService } from './services/primary-program-request.service';
import { ResultsByProjects } from '../results_by_projects/entities/results_by_projects.entity';
import { ClarisaProjectMapping } from '../../../clarisa/clarisa-projects/entity/clarisa-project-mapping.entity';
import {
  HandlersError,
  ReturnResponse,
} from '../../../shared/handlers/error.utils';
import { ResultRepository } from '../result.repository';
import { ResultByInitiativesRepository } from '../results_by_inititiatives/resultByInitiatives.repository';
import { VersionsService } from '../versions/versions.service';
import { VersionRepository } from '../../versioning/versioning.repository';
import { ResultsTocResultRepository } from '../results-toc-results/repositories/results-toc-results.repository';
import { ResultInitiativeBudgetRepository } from '../result_budget/repositories/result_initiative_budget.repository';
import { ResultsTocResultIndicatorsRepository } from '../results-toc-results/repositories/results-toc-results-indicators.repository';
import { ResultsTocSdgTargetRepository } from '../results-toc-results/repositories/result-toc-sdg-target.repository';
import { ResultsTocImpactAreaTargetRepository } from '../results-toc-results/repositories/result-toc-impact-area.repository';
import { ResultsSdgTargetRepository } from '../results-toc-results/repositories/results-sdg-targets.repository';
import { RoleByUserRepository } from '../../../auth/modules/role-by-user/RoleByUser.repository';
import { ResultsActionAreaOutcomeRepository } from '../results-toc-results/repositories/result-toc-action-area.repository';
import { ResultsTocTargetIndicatorRepository } from '../results-toc-results/repositories/result-toc-result-target-indicator.repository';
import { TemplateRepository } from '../../platform-report/repositories/template.repository';
import { ClarisaInitiativesRepository } from '../../../clarisa/clarisa-initiatives/ClarisaInitiatives.repository';
import { ResultsTocResultsModule } from '../results-toc-results/results-toc-results.module';
import { GlobalParameterRepository } from '../../global-parameter/repositories/global-parameter.repository';
import { EmailNotificationManagementModule } from '../../../shared/microservices/email-notification-management/email-notification-management.module';
import { UserNotificationSettingRepository } from '../../user-notification-settings/user-notification-settings.repository';
import { VersioningModule } from '../../versioning/versioning.module';
import { UserRepository } from '../../../auth/modules/user/repositories/user.repository';
import { NotificationModule } from '../../notification/notification.module';
import { ResultsCenterRepository } from '../results-centers/results-centers.repository';
import { ShareResultRequestSeenRepository } from './repositories/share-result-request-seen.repository';
import { ShareResultRequestSeen } from './entities/share-result-request-seen.entity';
import { NotificationsExportService } from './services/notifications-export.service';
import { ClarisaCenter } from '../../../clarisa/clarisa-centers/entities/clarisa-center.entity';
import { ClarisaInstitution } from '../../../clarisa/clarisa-institutions/entities/clarisa-institution.entity';

@Module({
  controllers: [ShareResultRequestController],
  providers: [
    ShareResultRequestService,
    ShareResultRequestRepository,
    // `PSR-T-2`: request/cancel-round/state/alignment lifecycle for the pending "primary Science
    // Program" request, kept separate from ShareResultRequestService per design.md §2.1. Exported
    // so T-5's creation-path callers (createResultHeader, promoteDraft, updatePrimaryAssignment)
    // can inject it.
    PrimaryProgramRequestService,
    // NEX-T-3: JSON payload of the Notifications "Export to Excel" (kept apart from the inbox service).
    NotificationsExportService,
    HandlersError,
    ResultRepository,
    ResultByInitiativesRepository,
    VersionsService,
    VersionRepository,
    ResultsTocResultRepository,
    ResultInitiativeBudgetRepository,
    ReturnResponse,
    ResultsTocResultIndicatorsRepository,
    ResultsTocSdgTargetRepository,
    ResultsTocImpactAreaTargetRepository,
    ResultsSdgTargetRepository,
    RoleByUserRepository,
    ResultsActionAreaOutcomeRepository,
    ResultsTocTargetIndicatorRepository,
    TemplateRepository,
    ClarisaInitiativesRepository,
    UserNotificationSettingRepository,
    GlobalParameterRepository,
    UserRepository,
    // P2-3188: resolves the result's lead centre, whose users are the recipients.
    ResultsCenterRepository,
    // BRS-T-1: per-user seen facts for the bell (design 5/7).
    ShareResultRequestSeenRepository,
  ],
  exports: [
    ShareResultRequestRepository,
    ShareResultRequestService,
    PrimaryProgramRequestService,
  ],
  imports: [
    // `PSR-T-2` — plain repositories for two entities outside this module's usual graph, NOT
    // their owning modules: `ClarisaProjectsModule` isn't needed (only the mapping table is
    // read), and importing `ResultsByProjectsModule`/`BilateralModule` here would cycle back
    // (`bilateral.module.ts` already imports `ShareResultRequestModule`). Same pattern as
    // `ClarisaProjectsModule`'s own `TypeOrmModule.forFeature([ClarisaCenter])` (BCT-T-2).
    TypeOrmModule.forFeature([
      ResultsByProjects,
      ClarisaProjectMapping,
      ShareResultRequestSeen,
      // NEX-T-3: repositories only (no CLARISA module import, P-5): centers + institution acronyms.
      ClarisaCenter,
      ClarisaInstitution,
    ]),
    EmailNotificationManagementModule,
    ResultsTocResultsModule,
    forwardRef(() => VersioningModule),
    // P2-3188. Genuinely circular: NotificationModule imports this module for one method
    // (`getReceivedResultRequestPopUp`), and this service now needs to emit. Note that the emit
    // path itself is independent — `emitResultNotification` only touches the notification
    // repositories and the socket, never ShareResultRequestService — so the clean fix is to extract
    // it into a leaf module. That refactor is deliberately deferred: P2-3157 and P2-3214 depend on
    // that exact code path and are both in UAT. Tracked separately.
    forwardRef(() => NotificationModule),
  ],
})
export class ShareResultRequestModule {}
