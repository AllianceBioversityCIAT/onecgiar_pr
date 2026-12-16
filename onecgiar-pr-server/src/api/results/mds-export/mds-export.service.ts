import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { DataSource } from 'typeorm';
import { RoleByUserRepository } from '../../../auth/modules/role-by-user/RoleByUser.repository';
import { TokenDto } from '../../../shared/globalInterfaces/token.dto';
import { ResultRepository } from '../result.repository';
import { MdsExportDto } from './mds-export.dto';
import { MdsExportRepository } from './mds-export.repository';
import {
  MdsExportResponse,
  MdsExportRow,
  MdsRejectionFields,
  MdsRepositoryRow,
  MdsRole,
} from './mds-export.types';

/** What the list's scope row contributes to an exported row: the role and the rejection record. */
type MdsScopeInfo = MdsRejectionFields & { role: MdsRole };

/**
 * Authorized MDS export of a bilateral center (spec `bilateral/center-mds-export`, CME-T-2).
 * Order: resolve center -> admin or center role (403) -> row scope per version -> intersect with the
 * ids the client sent -> batched read -> rows in the client's id order. Logs counts, center code and
 * duration only (`.cursorrules`).
 */
@Injectable()
export class MdsExportService {
  private readonly logger = new Logger(MdsExportService.name);

  constructor(
    private readonly dataSource: DataSource,
    private readonly resultRepository: ResultRepository,
    private readonly roleByUserRepository: RoleByUserRepository,
    private readonly mdsExportRepository: MdsExportRepository,
  ) {}

  async exportRows(
    user: TokenDto,
    dto: MdsExportDto,
  ): Promise<MdsExportResponse> {
    const startedAt = Date.now();
    const centerCode = await this.resolveCenterCode(dto.centerId);
    await this.assertAllowed(user.id, centerCode);

    const versionIds = [...new Set(dto.versionIds)];
    const requestedIds = [...new Set(dto.resultIds)];
    const scopeById = await this.collectScope(
      centerCode,
      versionIds,
      dto.scope === 'bilateral',
    );

    // Client order, only ids that are in the center's scope for the requested versions.
    const scopedIds = requestedIds.filter((id) => scopeById.has(id));
    const repositoryRows: Map<number, MdsRepositoryRow> = scopedIds.length
      ? await this.mdsExportRepository.getMdsRows(scopedIds)
      : new Map();

    const rows: MdsExportRow[] = [];
    for (const id of scopedIds) {
      const row = repositoryRows.get(id);
      const scope = scopeById.get(id);
      if (row && scope) rows.push({ ...row, ...scope });
    }
    const excludedCount = requestedIds.length - rows.length;

    this.logger.log(
      `MDS export center=${centerCode} versions=${versionIds.join(',')} requested=${requestedIds.length} exported=${rows.length} excluded=${excludedCount} ms=${Date.now() - startedAt}`,
    );
    return { rows, excludedCount };
  }

  /** The list's own rule (`cc.code = ? OR ci.acronym = ?`): 0 matches -> 404, more than 1 -> 400. */
  private async resolveCenterCode(centerId: string): Promise<string> {
    const matches: Array<{ code: string }> = await this.dataSource.query(
      `SELECT cc.code
       FROM clarisa_center cc
       INNER JOIN clarisa_institutions ci ON ci.id = cc.institutionId
       WHERE cc.code = ? OR ci.acronym = ?`,
      [centerId, centerId],
    );
    if (!matches?.length) throw new NotFoundException('Center not found.');
    if (matches.length > 1) {
      throw new BadRequestException(
        'The center identifier matches more than one center.',
      );
    }
    return String(matches[0].code);
  }

  /** Same order as the handoff: platform admin first, then the role-9 center check. */
  private async assertAllowed(
    userId: number,
    centerCode: string,
  ): Promise<void> {
    if (await this.roleByUserRepository.isUserAdmin(userId)) return;
    const hasCenterRole =
      await this.roleByUserRepository.validationCenterPermissions(
        userId,
        centerCode,
      );
    if (hasCenterRole !== 1) {
      throw new ForbiddenException(
        'You are not allowed to export this center.',
      );
    }
  }

  /**
   * Union of the list's rows across every version, with the role the list shows for each and its
   * rejection record (`changes/itsm-1927-rejection-rationale-export` RRX-R-3). The first row seen
   * for an id wins; a scope row that lacks a rejection field yields `null`, never `undefined`.
   */
  private async collectScope(
    centerCode: string,
    versionIds: number[],
    bilateralScope: boolean,
  ): Promise<Map<number, MdsScopeInfo>> {
    const perVersion = await Promise.all(
      versionIds.map((versionId) =>
        this.resultRepository.getResultsByBilateralCenter(
          centerCode,
          versionId,
          false,
          bilateralScope,
        ),
      ),
    );
    const scopeById = new Map<number, MdsScopeInfo>();
    for (const scopeRows of perVersion) {
      for (const scopeRow of scopeRows ?? []) {
        const id = Number(scopeRow.id);
        if (scopeById.has(id)) continue;
        scopeById.set(id, {
          role: this.roleOf(scopeRow),
          rejection_comment: scopeRow.rejection_comment ?? null,
          rejection_initiative_code: scopeRow.rejection_initiative_code ?? null,
          rejection_initiative_name: scopeRow.rejection_initiative_name ?? null,
          rejected_at: scopeRow.rejected_at ?? null,
        });
      }
    }
    return scopeById;
  }

  /**
   * Mirrors the client list (`bilateral-result-filter.ts` `isContributingRow`): a null
   * `is_leading_result` is a Contributor only for `source = 'Result'`; otherwise the role is empty.
   */
  private roleOf(row: {
    is_leading_result?: number | string | null;
    source?: string | null;
  }): MdsRole {
    if (row.is_leading_result === null || row.is_leading_result === undefined) {
      return row.source === 'Result' ? 'Contributor' : null;
    }
    return Number(row.is_leading_result) === 0 ? 'Contributor' : 'Lead';
  }
}
