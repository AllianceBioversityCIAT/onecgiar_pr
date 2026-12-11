import { Test, TestingModule } from '@nestjs/testing';
import { DataSource } from 'typeorm';
import { ClarisaProjectsRepository } from './clarisa-projects.repository';
import { HandlersError } from '../../shared/handlers/error.utils';

// ITSM-1842: flat `[acronym, code, ...]` in W3_CENTER_ACRONYM_TO_CLARISA_CENTER_CODE order.
const OWNER_ALIAS_PARAMS = [
  'CIAT',
  'CENTER-03',
  'BIOVERSITY',
  'CENTER-02',
  'ICARDA',
  'CENTER-07',
  'AfricaRice',
  'CENTER-01',
  'CIMMYT',
  'CENTER-05',
  'CIP',
  'CENTER-06',
  'IFPRI',
  'CENTER-10',
  'IITA',
  'CENTER-11',
  'WorldFish',
  'CENTER-15',
  'SO',
  'CENTER-17',
];

describe('ClarisaProjectsRepository', () => {
  let repository: ClarisaProjectsRepository;

  const mockDataSource = {
    createEntityManager: jest.fn().mockReturnValue({}),
    query: jest.fn(),
  };

  const mockHandlersError = {
    returnErrorRepository: jest.fn(),
  };

  beforeEach(async () => {
    mockDataSource.query.mockReset();
    mockHandlersError.returnErrorRepository.mockReset();
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        ClarisaProjectsRepository,
        {
          provide: DataSource,
          useValue: mockDataSource,
        },
        {
          provide: HandlersError,
          useValue: mockHandlersError,
        },
      ],
    }).compile();

    repository = module.get<ClarisaProjectsRepository>(
      ClarisaProjectsRepository,
    );
  });

  it('should be defined', () => {
    expect(repository).toBeDefined();
  });

  describe('findApprovedProjectsByProgramCode', () => {
    it('binds [programCode, approvedStatuses, phaseYear] and keeps the approval filters', async () => {
      mockDataSource.query.mockResolvedValue([{ project_id: 10 }]);

      const result = await repository.findApprovedProjectsByProgramCode(
        'SP09',
        2026,
      );

      const [sql, params] = mockDataSource.query.mock.calls[0];
      const squashed = sql.replace(/\s+/g, ' ');
      expect(result).toEqual([{ project_id: 10 }]);
      expect(params).toEqual([
        ...OWNER_ALIAS_PARAMS,
        'SP09',
        ['Confirmed'],
        2026,
      ]);
      expect(squashed).toContain('cp.organization_code IS NULL AND (');
      expect(squashed).toContain(
        'ci.id = COALESCE(cp.organization_code, cc_alias.institutionId)',
      );
      expect(squashed).toContain('LEFT JOIN clarisa_center cc_alias ON');
      expect(squashed).toContain('cpm.allocation > 0');
      expect(squashed).toContain('cp.phase = ?');
      expect(squashed).toContain('BINARY TRIM(cpm.status) IN (?)');
      expect(squashed).toContain('cp.is_active IS NULL OR cp.is_active <> 0');
      expect(squashed).not.toContain('SP09');
    });

    it('routes failures through returnErrorRepository', async () => {
      const boom = new Error('db down');
      const mapped = { status: 500 };
      mockDataSource.query.mockRejectedValue(boom);
      mockHandlersError.returnErrorRepository.mockReturnValue(mapped);

      await expect(
        repository.findApprovedProjectsByProgramCode('SP09', 2026),
      ).rejects.toBe(mapped);
    });
  });

  describe('getPortfolioProjectFacts', () => {
    const squash = (sql: string) => sql.replace(/\s+/g, ' ').trim();

    const run = async (rows: any[] = []) => {
      mockDataSource.query.mockResolvedValue(rows);
      const result = await repository.getPortfolioProjectFacts(2026, 7);
      const [sql, params] = mockDataSource.query.mock.calls[0];
      return { result, sql: squash(sql), params };
    };

    it('binds [approvedStatuses, API, version, Discontinued, Result, version, Discontinued, roles, requestStatuses, API, version, Discontinued, year] in order', async () => {
      const { params } = await run();
      expect(params).toEqual([
        ['Confirmed'],
        'API',
        7,
        4,
        'Result',
        7,
        4,
        [1, 2],
        [1, 2, 4],
        'API',
        7,
        4,
        2026,
      ]);
    });

    it('names P/As from role 1/2 links and Pending/Accepted/Draft requests, active only', async () => {
      const { sql } = await run();
      expect(sql).toContain('rbi.initiative_role_id IN (?)');
      expect(sql).toContain('srr.request_status_id IN (?)');
      expect(sql).toContain('rbi.is_active = 1');
      expect(sql).toContain('srr.is_active = 1');
      expect(sql).toContain('GROUP_CONCAT(DISTINCT TRIM(ci.official_code))');
      expect(sql).toContain('ci.id = named.initiative_id');
    });

    it('compares mapping status case-sensitively on the trimmed value', async () => {
      const { sql } = await run();
      expect(sql).toContain('BINARY TRIM(cpm.status) IN (?)');
    });

    it('keeps only positive allocations and non-blank codes', async () => {
      const { sql } = await run();
      expect(sql).toContain('cpm.allocation > 0');
      expect(sql).not.toContain('allocation >= 0');
      expect(sql).toContain("TRIM(cpm.program_code) <> ''");
      expect(sql).toContain('GROUP_CONCAT(DISTINCT TRIM(cpm.program_code))');
    });

    it('treats a NULL project is_active as active', async () => {
      const { sql } = await run();
      expect(sql).toContain('(cp.is_active IS NULL OR cp.is_active <> 0)');
      expect(sql).toContain('cp.phase = ?');
    });

    it('counts a NULL result status as W3 and excludes Discontinued', async () => {
      const { sql } = await run();
      expect(sql).toContain('(r.status_id IS NULL OR r.status_id <> ?)');
    });

    it('requires active links and results in both probes', async () => {
      const { sql } = await run();
      expect(sql.match(/rbp\.is_active = 1/g)).toHaveLength(3);
      // 3 result probes + srr.is_active (substring match)
      expect(sql.match(/r\.is_active = 1/g)).toHaveLength(4);
    });

    it('excludes Discontinued from the W1/W2 probe', async () => {
      const { sql } = await run();
      const w1w2End = sql.indexOf('AS has_w1w2');
      const w1w2 = sql.slice(sql.lastIndexOf('EXISTS', w1w2End), w1w2End);
      expect(w1w2.length).toBeGreaterThan(0);
      expect(w1w2).toContain('(r.status_id IS NULL OR r.status_id <> ?)');
      // has_bilateral + has_w1w2 + named_program_codes W3 filters, two mentions each
      expect(sql.match(/r.status_id/g)).toHaveLength(6);
    });

    it('uses no string interpolation', async () => {
      const { sql } = await run();
      expect(sql).not.toContain('${');
      expect(sql.match(/\?/g)).toHaveLength(13);
    });

    it('maps rows: splits and trims codes, drops blanks, coerces flags', async () => {
      const { result } = await run([
        {
          id: '12',
          organization_code: '5',
          source_center_acronym: 'CIAT',
          approved_program_codes: ' SP01, ,SP04',
          named_program_codes: 'SP09, ,SP01 ',
          has_bilateral: '1',
          has_w1w2: 0,
        },
        {
          id: 13,
          organization_code: null,
          source_center_acronym: null,
          approved_program_codes: null,
          named_program_codes: null,
          has_bilateral: 0,
          has_w1w2: '1',
        },
      ]);
      expect(result[0]).toEqual({
        id: 12,
        organizationCode: 5,
        sourceCenterAcronym: 'CIAT',
        approvedProgramCodes: ['SP01', 'SP04'],
        namedProgramCodes: ['SP09', 'SP01'],
        hasBilateral: true,
        hasW1w2: false,
      });
      expect(result[1]).toEqual({
        id: 13,
        organizationCode: null,
        sourceCenterAcronym: null,
        approvedProgramCodes: [],
        namedProgramCodes: [],
        hasBilateral: false,
        hasW1w2: true,
      });
    });

    it('routes failures through returnErrorRepository without SQL text', async () => {
      const boom = new Error('db down');
      const mapped = { status: 500 };
      mockDataSource.query.mockRejectedValue(boom);
      mockHandlersError.returnErrorRepository.mockReturnValue(mapped);
      await expect(repository.getPortfolioProjectFacts(2026, 7)).rejects.toBe(
        mapped,
      );
      expect(mockHandlersError.returnErrorRepository).toHaveBeenCalledWith({
        error: boom,
        className: ClarisaProjectsRepository.name,
        debug: true,
      });
    });
  });

  describe('getPortfolioProjectNames', () => {
    it('does not query for an empty id list', async () => {
      await expect(repository.getPortfolioProjectNames([])).resolves.toEqual(
        [],
      );
      expect(mockDataSource.query).not.toHaveBeenCalled();
    });

    it('binds the id list and maps id, short_name, full_name', async () => {
      mockDataSource.query.mockResolvedValue([
        { id: '12', short_name: 'A1', full_name: 'Project A1' },
        { id: 13, short_name: null, full_name: null },
      ]);
      const result = await repository.getPortfolioProjectNames([12, 13]);
      const [sql, params] = mockDataSource.query.mock.calls[0];
      expect(sql.replace(/\s+/g, ' ')).toContain('cp.id IN (?)');
      expect(params).toEqual([[12, 13]]);
      expect(result).toEqual([
        { id: 12, shortName: 'A1', fullName: 'Project A1' },
        { id: 13, shortName: null, fullName: null },
      ]);
    });

    it('routes failures through returnErrorRepository', async () => {
      const mapped = { status: 500 };
      mockDataSource.query.mockRejectedValue(new Error('db down'));
      mockHandlersError.returnErrorRepository.mockReturnValue(mapped);
      await expect(repository.getPortfolioProjectNames([1])).rejects.toBe(
        mapped,
      );
    });
  });

  describe('getPortfolioProjectW1w2Results', () => {
    const squash = (sql: string) => sql.replace(/\s+/g, ' ').trim();

    it('does not query for an empty id list', async () => {
      await expect(
        repository.getPortfolioProjectW1w2Results([], 7),
      ).resolves.toEqual([]);
      expect(mockDataSource.query).not.toHaveBeenCalled();
    });

    it('reads distinct live W1/W2 links with a MIN lead sub-select and LEFT JOIN status', async () => {
      mockDataSource.query.mockResolvedValue([]);
      await repository.getPortfolioProjectW1w2Results([5, 6], 7);
      const [rawSql, params] = mockDataSource.query.mock.calls[0];
      const sql = squash(rawSql);
      expect(sql).toContain('SELECT DISTINCT');
      expect(sql).toContain('MIN(ci.official_code)');
      expect(sql).toContain('rbi.initiative_role_id = 1');
      expect(sql).toContain('rbi.is_active = 1');
      expect(sql).toContain(
        'LEFT JOIN result_status rs ON rs.result_status_id = r.status_id',
      );
      expect(sql).toContain('rbp.is_active = 1');
      expect(sql).toContain('r.is_active = 1');
      expect(sql).toContain('(r.status_id IS NULL OR r.status_id <> ?)');
      expect(sql).toContain('rbp.project_id IN (?)');
      expect(sql).not.toContain('${');
      expect(sql.match(/\?/g)).toHaveLength(4);
      expect(params).toEqual([[5, 6], 'Result', 7, 4]);
    });

    it('maps rows and keeps null lead and status', async () => {
      mockDataSource.query.mockResolvedValue([
        {
          project_id: '5',
          result_code: '101',
          title: 'T1',
          lead_program_code: 'SP01',
          status_name: 'Submitted',
        },
        {
          project_id: 5,
          result_code: 102,
          title: null,
          lead_program_code: null,
          status_name: null,
        },
      ]);
      const result = await repository.getPortfolioProjectW1w2Results([5], 7);
      expect(result).toEqual([
        {
          projectId: 5,
          resultCode: 101,
          title: 'T1',
          leadProgramCode: 'SP01',
          statusName: 'Submitted',
        },
        {
          projectId: 5,
          resultCode: 102,
          title: null,
          leadProgramCode: null,
          statusName: null,
        },
      ]);
    });

    it('routes failures through returnErrorRepository', async () => {
      const mapped = { status: 500 };
      mockDataSource.query.mockRejectedValue(new Error('db down'));
      mockHandlersError.returnErrorRepository.mockReturnValue(mapped);
      await expect(
        repository.getPortfolioProjectW1w2Results([1], 7),
      ).rejects.toBe(mapped);
    });
  });
});
