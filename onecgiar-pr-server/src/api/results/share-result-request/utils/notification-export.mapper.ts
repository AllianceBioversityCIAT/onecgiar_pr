// @akili-spec notifications/notifications-excel-export NEX-T-1
import {
  CenterIndex,
  resolveProjectOwnerCenter,
} from '../../../bilateral/utils/project-owner-center.util';

/**
 * NEX-R-3 — the 24 workbook headers, in order. Single source of truth: the client renders whatever
 * `columns` the endpoint returns (design.md §9).
 */
export const NOTIFICATION_EXPORT_COLUMNS = [
  'notification_id',
  'notification_type',
  'notification_status',
  'sent_date',
  'response_date',
  'sender_type',
  'sender',
  'sender_program_code',
  'sender_program_name',
  'lead_center',
  'sent_by_user',
  'result_code',
  'result_title',
  'funding_source',
  'result_type',
  'result_status',
  'phase',
  'phase_year',
  'receiver_program_code',
  'receiver_program_name',
  'bilateral_projects',
  'bilateral_project_centers',
  'responded_by_user',
  'direction',
] as const;

export type NotificationExportColumn =
  (typeof NOTIFICATION_EXPORT_COLUMNS)[number];

export type NotificationExportDirection = 'received' | 'sent' | 'all';
export type NotificationExportStatus = 'Pending' | 'Accepted' | 'Rejected';
export type NotificationExportSenderType = 'Program' | 'Center';

/**
 * One row of `ShareResultRequestRepository.getExportRows` — the SQL projection (snake_case),
 * one per active request id. Initiative sides carry id + `official_code` + name each.
 */
export interface NotificationExportRequestRow {
  notification_id: number;
  result_id: number;
  /** `share_result_request.request_type` (`contribution` | `primary`). */
  notification_type: string;
  request_status_id: number;
  status_name: string | null;
  requested_date: Date | string | null;
  approved_date: Date | string | null;
  is_map_to_toc: boolean | number | null;
  requester_initiative_id: number | null;
  requester_code: string | null;
  requester_name: string | null;
  approving_initiative_id: number | null;
  approving_code: string | null;
  approving_name: string | null;
  owner_initiative_id: number | null;
  owner_code: string | null;
  owner_name: string | null;
  shared_initiative_id: number | null;
  shared_code: string | null;
  shared_name: string | null;
  sent_by_user: string | null;
  responded_by_user: string | null;
  result_code: number | null;
  result_title: string | null;
  /** `W1/W2` or `W3/Bilaterals` (design P-8, plural). */
  funding_source: string | null;
  result_type: string | null;
  result_status: string | null;
  phase_name: string | null;
  phase_year: number | null;
  /** N-2 single lead Center acronym (one per result), or null. */
  lead_center: string | null;
}

/** One row of `ShareResultRequestRepository.getExportProjects` (P-16: `short_name` is the code). */
export interface NotificationExportProjectRow {
  result_id: number;
  project_id: number | string;
  short_name: string | null;
  organization_code: number | string | null;
  source_center_acronym: string | null;
}

/** What the mapper needs injected (loaded once per export by the service, NEX-T-3). */
export interface NotificationExportMapperContext {
  centerIndex: CenterIndex;
  /** `clarisa_center.code` -> institution acronym (the code alone is not a printable name). */
  centerAcronymByCode: Map<string, string>;
}

/** The exported row, keyed by the 24 headers. Absent values are `null`. */
export interface NotificationExportRow {
  notification_id: number;
  notification_type: string;
  notification_status: NotificationExportStatus | string | null;
  sent_date: Date | null;
  response_date: Date | null;
  sender_type: NotificationExportSenderType;
  sender: string | null;
  sender_program_code: string | null;
  sender_program_name: string | null;
  lead_center: string | null;
  sent_by_user: string | null;
  result_code: number | null;
  result_title: string | null;
  funding_source: string | null;
  result_type: string | null;
  result_status: string | null;
  phase: string | null;
  phase_year: number | null;
  receiver_program_code: string | null;
  receiver_program_name: string | null;
  bilateral_projects: string | null;
  bilateral_project_centers: string | null;
  responded_by_user: string | null;
  direction: NotificationExportDirection;
}

const STATUS_BY_ID: Record<number, NotificationExportStatus> = {
  1: 'Pending',
  2: 'Accepted',
  3: 'Rejected',
};

function toDate(value: Date | string | null | undefined): Date | null {
  if (value == null) return null;
  const date = value instanceof Date ? value : new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

function sameId(a: number | null, b: number | null): boolean {
  return a != null && b != null && Number(a) === Number(b);
}

function emptyToNull(value: string | null | undefined): string | null {
  return value == null || value === '' ? null : value;
}

/**
 * Receiver = the `approving_initiative` side (NEX-DD-4). `[advisory-grade]` defensive fallback,
 * not evidence-backed (no Reporting 2026 row has a NULL approving side): the old inbox side
 * (design P-11) — shared when `!is_map_to_toc`, else owner.
 */
function resolveReceiver(row: NotificationExportRequestRow): {
  id: number | null;
  code: string | null;
  name: string | null;
} {
  if (row.approving_initiative_id != null) {
    return {
      id: row.approving_initiative_id,
      code: row.approving_code,
      name: row.approving_name,
    };
  }
  return row.is_map_to_toc
    ? {
        id: row.owner_initiative_id,
        code: row.owner_code,
        name: row.owner_name,
      }
    : {
        id: row.shared_initiative_id,
        code: row.shared_code,
        name: row.shared_name,
      };
}

/**
 * Linked projects (NEX-R-4): `short_name` per project (P-16, never `external_code`), owner Center
 * acronym per project in the same slot, both `; `-joined. An unresolvable owner keeps an empty
 * slot so positions stay aligned. De-duplicated by project id, ordered by project id.
 */
function mapProjects(
  projects: NotificationExportProjectRow[],
  context: NotificationExportMapperContext,
): { codes: string | null; centers: string | null } {
  const seen = new Set<number>();
  const unique = projects.filter((project) => {
    const id = Number(project.project_id);
    if (seen.has(id)) return false;
    seen.add(id);
    return true;
  });
  unique.sort((a, b) => Number(a.project_id) - Number(b.project_id));

  const codes = unique.map((project) => project.short_name ?? '');
  const centers = unique.map((project) => {
    const owner = resolveProjectOwnerCenter(
      {
        organizationCode:
          project.organization_code == null
            ? null
            : Number(project.organization_code),
        sourceCenterAcronym: project.source_center_acronym,
      },
      context.centerIndex,
    );
    return owner ? (context.centerAcronymByCode.get(owner.code) ?? '') : '';
  });

  return {
    codes: emptyToNull(codes.join('; ')),
    centers: emptyToNull(centers.join('; ')),
  };
}

/**
 * Pure mapper (NEX-R-2 "Sender and receiver", NEX-R-3, NEX-R-4, NEX-DD-4 rev 3). No I/O.
 * `projects` are the projects linked to `row.result_id`; `direction` is decided by the service.
 */
export function mapNotificationExportRow(
  row: NotificationExportRequestRow,
  projects: NotificationExportProjectRow[],
  direction: NotificationExportDirection,
  context: NotificationExportMapperContext,
): NotificationExportRow {
  const receiver = resolveReceiver(row);
  const senderIsCenter =
    row.requester_initiative_id == null ||
    sameId(row.requester_initiative_id, receiver.id);

  const status =
    STATUS_BY_ID[Number(row.request_status_id)] ?? row.status_name ?? null;
  const isPending = status === 'Pending';
  const { codes, centers } = mapProjects(projects ?? [], context);

  return {
    notification_id: row.notification_id,
    notification_type: row.notification_type,
    notification_status: status,
    sent_date: toDate(row.requested_date),
    response_date: isPending ? null : toDate(row.approved_date),
    sender_type: senderIsCenter ? 'Center' : 'Program',
    sender: senderIsCenter ? row.lead_center : row.requester_code,
    sender_program_code: senderIsCenter ? null : row.requester_code,
    sender_program_name: senderIsCenter ? null : row.requester_name,
    lead_center: row.lead_center,
    sent_by_user: row.sent_by_user,
    result_code: row.result_code,
    result_title: row.result_title,
    funding_source: row.funding_source,
    result_type: row.result_type,
    result_status: row.result_status,
    phase: row.phase_name,
    phase_year: row.phase_year,
    receiver_program_code: receiver.code,
    receiver_program_name: receiver.name,
    bilateral_projects: codes,
    bilateral_project_centers: centers,
    responded_by_user: isPending ? null : row.responded_by_user,
    direction,
  };
}
