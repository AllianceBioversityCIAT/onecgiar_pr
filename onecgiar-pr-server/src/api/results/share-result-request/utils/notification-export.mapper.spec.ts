// @akili-spec notifications/notifications-excel-export NEX-T-1
import { buildCenterIndex } from '../../../bilateral/utils/project-owner-center.util';
import { ClarisaCenter } from '../../../../clarisa/clarisa-centers/entities/clarisa-center.entity';
import {
  NOTIFICATION_EXPORT_COLUMNS,
  NotificationExportMapperContext,
  NotificationExportProjectRow,
  NotificationExportRequestRow,
  mapNotificationExportRow,
} from './notification-export.mapper';

const centers = [
  { code: 'CENTER-IWMI', institutionId: 101 },
  { code: 'CENTER-01', institutionId: 102 },
  { code: 'CENTER-11', institutionId: 103 },
] as unknown as ClarisaCenter[];

const context: NotificationExportMapperContext = {
  centerIndex: buildCenterIndex(centers),
  centerAcronymByCode: new Map([
    ['CENTER-IWMI', 'IWMI'],
    ['CENTER-01', 'AfricaRice'],
    ['CENTER-11', 'IITA'],
  ]),
};

const baseRow = (
  over: Partial<NotificationExportRequestRow> = {},
): NotificationExportRequestRow => ({
  notification_id: 11484,
  result_id: 900,
  notification_type: 'contribution',
  request_status_id: 1,
  status_name: 'Pending',
  requested_date: new Date('2026-10-30T10:00:00Z'),
  approved_date: null,
  is_map_to_toc: 0,
  requester_initiative_id: 8,
  requester_code: 'SP08',
  requester_name: 'Program Eight',
  approving_initiative_id: 12,
  approving_code: 'SP12',
  approving_name: 'Program Twelve',
  owner_initiative_id: 12,
  owner_code: 'SP12',
  owner_name: 'Program Twelve',
  shared_initiative_id: 8,
  shared_code: 'SP08',
  shared_name: 'Program Eight',
  sent_by_user: 'Ana Perez',
  responded_by_user: null,
  result_code: 555,
  result_title: 'A result',
  funding_source: 'W1/W2',
  result_type: 'Policy change',
  result_status: 'Editing',
  phase_name: 'Reporting 2026',
  phase_year: 2026,
  lead_center: 'IITA',
  ...over,
});

const project = (
  over: Partial<NotificationExportProjectRow>,
): NotificationExportProjectRow => ({
  result_id: 900,
  project_id: 1,
  short_name: 'P',
  organization_code: null,
  source_center_acronym: null,
  ...over,
});

describe('mapNotificationExportRow (NEX-T-1)', () => {
  describe('NEX-R-3 column order', () => {
    it('lists the 24 headers in the spec order', () => {
      // Independent literal copied from requirements.md NEX-R-3.
      expect([...NOTIFICATION_EXPORT_COLUMNS]).toEqual([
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
      ]);
    });

    it('returns exactly those keys', () => {
      const out = mapNotificationExportRow(baseRow(), [], 'received', context);
      expect(Object.keys(out).sort()).toEqual(
        [...NOTIFICATION_EXPORT_COLUMNS].sort(),
      );
    });
  });

  describe('NEX-R-2 sender and receiver', () => {
    it('case 11484: owner SP12, shared SP08, requester SP08, approving SP12, non-ToC -> receiver SP12, sender Program SP08', () => {
      const out = mapNotificationExportRow(baseRow(), [], 'all', context);
      expect(out.receiver_program_code).toBe('SP12');
      expect(out.receiver_program_name).toBe('Program Twelve');
      expect(out.sender_type).toBe('Program');
      expect(out.sender).toBe('SP08');
      expect(out.sender_program_code).toBe('SP08');
      expect(out.sender_program_name).toBe('Program Eight');
    });

    it('owner as requester: receiver is the approving (shared) side, sender the owner program', () => {
      const out = mapNotificationExportRow(
        baseRow({
          requester_initiative_id: 12,
          requester_code: 'SP12',
          requester_name: 'Program Twelve',
          approving_initiative_id: 8,
          approving_code: 'SP08',
          approving_name: 'Program Eight',
        }),
        [],
        'sent',
        context,
      );
      expect(out.receiver_program_code).toBe('SP08');
      expect(out.sender_type).toBe('Program');
      expect(out.sender).toBe('SP12');
    });

    it('primary row (requester NULL, approving SP03, lead Center IITA) -> Center sender with the lead Center', () => {
      const out = mapNotificationExportRow(
        baseRow({
          notification_type: 'primary',
          requester_initiative_id: null,
          requester_code: null,
          requester_name: null,
          approving_initiative_id: 3,
          approving_code: 'SP03',
          approving_name: 'Program Three',
          owner_initiative_id: 3,
          owner_code: 'SP03',
          shared_initiative_id: 3,
          shared_code: 'SP03',
          lead_center: 'IITA',
        }),
        [],
        'received',
        context,
      );
      expect(out.receiver_program_code).toBe('SP03');
      expect(out.sender_type).toBe('Center');
      expect(out.sender).toBe('IITA');
      expect(out.sender_program_code).toBeNull();
      expect(out.sender_program_name).toBeNull();
    });

    it('case 10828: requester NULL, owner SP09, shared SP06, approving SP06 -> Center, not the owner program', () => {
      const out = mapNotificationExportRow(
        baseRow({
          notification_id: 10828,
          requester_initiative_id: null,
          requester_code: null,
          requester_name: null,
          owner_initiative_id: 9,
          owner_code: 'SP09',
          shared_initiative_id: 6,
          shared_code: 'SP06',
          approving_initiative_id: 6,
          approving_code: 'SP06',
          approving_name: 'Program Six',
          lead_center: 'IWMI',
        }),
        [],
        'received',
        context,
      );
      expect(out.receiver_program_code).toBe('SP06');
      expect(out.sender_type).toBe('Center');
      expect(out.sender).toBe('IWMI');
      expect(out.sender_program_code).toBeNull();
    });

    it('requester equal to the receiver -> Center fallback with the lead Center', () => {
      const out = mapNotificationExportRow(
        baseRow({
          requester_initiative_id: 12,
          requester_code: 'SP12',
          requester_name: 'Program Twelve',
          approving_initiative_id: 12,
          lead_center: 'IWMI',
        }),
        [],
        'received',
        context,
      );
      expect(out.sender_type).toBe('Center');
      expect(out.sender).toBe('IWMI');
      expect(out.sender_program_code).toBeNull();
      expect(out.sender_program_name).toBeNull();
    });

    it('[advisory] approving NULL -> receiver is the old P-11 side: shared when not map-to-ToC', () => {
      const out = mapNotificationExportRow(
        baseRow({
          approving_initiative_id: null,
          approving_code: null,
          approving_name: null,
          is_map_to_toc: 0,
        }),
        [],
        'received',
        context,
      );
      expect(out.receiver_program_code).toBe('SP08');
      expect(out.receiver_program_name).toBe('Program Eight');
    });

    it('[advisory] approving NULL and map-to-ToC -> receiver is the owner side', () => {
      const out = mapNotificationExportRow(
        baseRow({
          approving_initiative_id: null,
          approving_code: null,
          approving_name: null,
          is_map_to_toc: 1,
          requester_initiative_id: 8,
        }),
        [],
        'received',
        context,
      );
      expect(out.receiver_program_code).toBe('SP12');
      expect(out.sender_type).toBe('Program');
      expect(out.sender).toBe('SP08');
    });

    it('the receiver stays the approving side whatever is_map_to_toc says', () => {
      const out = mapNotificationExportRow(
        baseRow({ is_map_to_toc: 1 }),
        [],
        'received',
        context,
      );
      expect(out.receiver_program_code).toBe('SP12');
      expect(out.sender).toBe('SP08');
    });

    it('leaves sender null (not blank text) only when the Center fallback has no lead Center', () => {
      const out = mapNotificationExportRow(
        baseRow({ requester_initiative_id: null, lead_center: null }),
        [],
        'received',
        context,
      );
      expect(out.sender_type).toBe('Center');
      expect(out.sender).toBeNull();
    });
  });

  describe('NEX-R-3 value rules', () => {
    it('maps request status ids 1/2/3 to Pending/Accepted/Rejected', () => {
      const status = (id: number) =>
        mapNotificationExportRow(
          baseRow({ request_status_id: id, status_name: 'x' }),
          [],
          'received',
          context,
        ).notification_status;
      expect([status(1), status(2), status(3)]).toEqual([
        'Pending',
        'Accepted',
        'Rejected',
      ]);
    });

    it('keeps response_date and responded_by_user empty while Pending, even if the row carries values', () => {
      const out = mapNotificationExportRow(
        baseRow({
          request_status_id: 1,
          approved_date: new Date('2026-11-01T00:00:00Z'),
          responded_by_user: 'Boss',
        }),
        [],
        'received',
        context,
      );
      expect(out.response_date).toBeNull();
      expect(out.responded_by_user).toBeNull();
    });

    it('fills date-time cells as Date and the responder once Accepted', () => {
      const out = mapNotificationExportRow(
        baseRow({
          request_status_id: 2,
          requested_date: '2026-10-30T10:00:00.000Z',
          approved_date: new Date('2026-11-01T08:30:00Z'),
          responded_by_user: 'Boss',
        }),
        [],
        'received',
        context,
      );
      expect(out.sent_date).toEqual(new Date('2026-10-30T10:00:00.000Z'));
      expect(out.response_date).toEqual(new Date('2026-11-01T08:30:00Z'));
      expect(out.responded_by_user).toBe('Boss');
    });

    it('passes funding source, phase and direction through', () => {
      const out = mapNotificationExportRow(
        baseRow({ funding_source: 'W3/Bilaterals' }),
        [],
        'sent',
        context,
      );
      expect(out.funding_source).toBe('W3/Bilaterals');
      expect(out.phase).toBe('Reporting 2026');
      expect(out.phase_year).toBe(2026);
      expect(out.direction).toBe('sent');
    });
  });

  describe('NEX-R-4 projects and owning Centers', () => {
    it('two projects from two Centers: short_name and acronyms in the same order', () => {
      const out = mapNotificationExportRow(
        baseRow(),
        [
          project({ project_id: 2, short_name: 'B', organization_code: 102 }),
          project({ project_id: 1, short_name: 'A', organization_code: 101 }),
        ],
        'received',
        context,
      );
      expect(out.bilateral_projects).toBe('A; B');
      expect(out.bilateral_project_centers).toBe('IWMI; AfricaRice');
    });

    it('an unresolvable owner keeps its empty slot: [A (IWMI), B (unresolvable), C (AfricaRice)]', () => {
      const out = mapNotificationExportRow(
        baseRow(),
        [
          project({ project_id: 1, short_name: 'A', organization_code: 101 }),
          project({ project_id: 2, short_name: 'B' }),
          project({
            project_id: 3,
            short_name: 'C',
            source_center_acronym: 'AfricaRice',
          }),
        ],
        'received',
        context,
      );
      expect(out.bilateral_projects).toBe('A; B; C');
      expect(out.bilateral_project_centers).toBe('IWMI; ; AfricaRice');
    });

    it('an unresolved last owner keeps the trailing separator (A; -> IWMI; )', () => {
      const out = mapNotificationExportRow(
        baseRow(),
        [
          project({ project_id: 1, short_name: 'A', organization_code: 101 }),
          project({ project_id: 2, short_name: 'B' }),
        ],
        'received',
        context,
      );
      expect(out.bilateral_project_centers).toBe('IWMI; ');
    });

    it('no linked project: both cells empty', () => {
      const out = mapNotificationExportRow(baseRow(), [], 'received', context);
      expect(out.bilateral_projects).toBeNull();
      expect(out.bilateral_project_centers).toBeNull();
    });

    it('lists a project once when the same project id repeats', () => {
      const out = mapNotificationExportRow(
        baseRow(),
        [
          project({ project_id: 1, short_name: 'A', organization_code: 101 }),
          project({ project_id: 1, short_name: 'A', organization_code: 101 }),
        ],
        'received',
        context,
      );
      expect(out.bilateral_projects).toBe('A');
      expect(out.bilateral_project_centers).toBe('IWMI');
    });

    it('case 10173: the project code is short_name, not external_code', () => {
      // The mapper input has no external_code field at all; a row carrying one must not leak in.
      const row = {
        ...project({
          project_id: 10173,
          short_name: 'N-343005-GAIA Phase II',
        }),
        external_code: 'N-343005',
      } as NotificationExportProjectRow;
      const out = mapNotificationExportRow(
        baseRow(),
        [row],
        'received',
        context,
      );
      expect(out.bilateral_projects).toBe('N-343005-GAIA Phase II');
    });
  });
});
