// @akili-spec notifications/notifications-excel-export NEX-T-3
import {
  BadRequestException,
  HttpStatus,
  Injectable,
  Logger,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { In, Repository } from 'typeorm';
import { HandlersError } from '../../../../shared/handlers/error.utils';
import { TokenDto } from '../../../../shared/globalInterfaces/token.dto';
import { ClarisaCenter } from '../../../../clarisa/clarisa-centers/entities/clarisa-center.entity';
import { ClarisaInstitution } from '../../../../clarisa/clarisa-institutions/entities/clarisa-institution.entity';
import { buildCenterIndex } from '../../../bilateral/utils/project-owner-center.util';
import {
  NOTIFICATION_EXPORT_ID_CHUNK_SIZE,
  ShareResultRequestRepository,
} from '../share-result-request.repository';
import { ShareResultRequestService } from '../share-result-request.service';
import {
  mapNotificationExportRow,
  NOTIFICATION_EXPORT_COLUMNS,
  NotificationExportProjectRow,
  NotificationExportRequestRow,
} from '../utils/notification-export.mapper';

/** `version_id`: required positive integer, no sign, no leading zero, no decimals (NEX-R-5). */
const VERSION_ID_PATTERN = /^[1-9]\d*$/;

/**
 * NEX-T-3 (NEX-R-2, NEX-R-3, NEX-R-5, NEX-DD-5): orchestrates the "Export to Excel" payload of the
 * Notifications page. Visibility is NOT decided here: the ids come from
 * `ShareResultRequestService.getExportRequestIds` (inbox parity) and no status/type filter is
 * applied downstream of them. Sender/receiver rules live in the pure mapper.
 */
@Injectable()
export class NotificationsExportService {
  private readonly logger = new Logger(NotificationsExportService.name);

  constructor(
    private readonly shareResultRequestService: ShareResultRequestService,
    private readonly shareResultRequestRepository: ShareResultRequestRepository,
    @InjectRepository(ClarisaCenter)
    private readonly centerRepo: Repository<ClarisaCenter>,
    @InjectRepository(ClarisaInstitution)
    private readonly institutionRepo: Repository<ClarisaInstitution>,
    private readonly handlersError: HandlersError,
  ) {}

  /**
   * Returns `{ response: { columns, rows }, message, status }`. A missing or malformed
   * `version_id` throws `BadRequestException` BEFORE the try/catch, so it reaches the client as a
   * real HTTP 400 and never as a 200 envelope (P-14). Any other failure becomes the standard
   * error envelope with no internals.
   */
  async getExport(user: TokenDto, versionId: string | undefined) {
    if (typeof versionId !== 'string' || !VERSION_ID_PATTERN.test(versionId)) {
      throw new BadRequestException('Invalid version_id');
    }
    const parsedVersionId = Number(versionId);
    if (!Number.isSafeInteger(parsedVersionId)) {
      throw new BadRequestException('Invalid version_id');
    }

    const startedAt = Date.now();
    try {
      const directions =
        await this.shareResultRequestService.getExportRequestIds(
          user,
          parsedVersionId,
        );
      const requestIds = [...directions.keys()].sort((a, b) => a - b);

      const requestRows: NotificationExportRequestRow[] = [];
      for (
        let i = 0;
        i < requestIds.length;
        i += NOTIFICATION_EXPORT_ID_CHUNK_SIZE
      ) {
        requestRows.push(
          ...(await this.shareResultRequestRepository.getExportRows(
            requestIds.slice(i, i + NOTIFICATION_EXPORT_ID_CHUNK_SIZE),
          )),
        );
      }

      const resultIds = [...new Set(requestRows.map((row) => row.result_id))];
      const projectRows =
        await this.shareResultRequestRepository.getExportProjects(resultIds);
      const projectsByResult = new Map<
        number,
        NotificationExportProjectRow[]
      >();
      for (const project of projectRows) {
        const key = Number(project.result_id);
        const bucket = projectsByResult.get(key);
        if (bucket) bucket.push(project);
        else projectsByResult.set(key, [project]);
      }

      const context = await this.loadMapperContext();
      const rows = requestRows.map((row) =>
        mapNotificationExportRow(
          row,
          projectsByResult.get(Number(row.result_id)) ?? [],
          directions.get(Number(row.notification_id)) ?? 'received',
          context,
        ),
      );

      // One line per export: ids, count and duration only (`.cursorrules`: no token, no names).
      this.logger.log(
        `Notifications export: user=${user.id} version=${parsedVersionId} rows=${rows.length} durationMs=${Date.now() - startedAt}`,
      );

      return {
        response: { columns: [...NOTIFICATION_EXPORT_COLUMNS], rows },
        message: 'Successful response',
        status: HttpStatus.OK,
      };
    } catch (error) {
      return this.handlersError.returnErrorRes({ error, debug: true });
    }
  }

  /**
   * `clarisa_center` (~15 rows) and its institution acronyms, loaded once per export (never per
   * row): `centerIndex` feeds `resolveProjectOwnerCenter`; `centerAcronymByCode` turns the
   * resolved Center code into a printable acronym (design P-4). Without the map every
   * `bilateral_project_centers` slot would be silently empty.
   */
  private async loadMapperContext() {
    const centers = await this.centerRepo.find();
    const institutionIds = [
      ...new Set(
        centers
          .map((center) => center.institutionId)
          .filter((id) => id != null)
          .map(Number),
      ),
    ];
    const institutions = institutionIds.length
      ? await this.institutionRepo.find({
          select: { id: true, acronym: true },
          where: { id: In(institutionIds) },
        })
      : [];
    const acronymByInstitution = new Map<number, string>();
    for (const institution of institutions) {
      if (institution.acronym) {
        acronymByInstitution.set(Number(institution.id), institution.acronym);
      }
    }

    const centerAcronymByCode = new Map<string, string>();
    for (const center of centers) {
      const acronym = acronymByInstitution.get(Number(center.institutionId));
      if (center.code && acronym) centerAcronymByCode.set(center.code, acronym);
    }
    return { centerIndex: buildCenterIndex(centers), centerAcronymByCode };
  }
}
