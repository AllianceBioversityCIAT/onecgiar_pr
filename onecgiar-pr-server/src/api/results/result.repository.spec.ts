import { HttpStatus } from '@nestjs/common';
import { DataSource } from 'typeorm';
import {
  QA_LINKABLE_INNOVATION_STATUS_IDS,
  ResultRepository,
} from './result.repository';
import {
  insertLists,
  misalignedColumns,
} from '../../shared/extendsGlobalDTO/replication-insert-lists.spec-helper';

describe('ResultRepository (unit)', () => {
  let repo: ResultRepository;
  let queryMock: jest.Mock;

  const mockDataSource = {
    createEntityManager: jest.fn(() => ({}) as any),
  } as unknown as DataSource;

  const mockHandlersError = {
    returnErrorRepository: jest.fn(
      ({ error, className }: { error: Error; className: string }) => ({
        response: (error as any)?.response
          ? (error as any).response
          : { error: true },
        message: `[${className}] => error: ${error}`,
        status: HttpStatus.INTERNAL_SERVER_ERROR,
      }),
    ),
  } as any;

  beforeEach(() => {
    repo = new ResultRepository(mockDataSource, mockHandlersError);
    queryMock = jest.fn();

    (repo as any).query = queryMock;
  });

  // @akili-spec changes/complete-metadata-export/lead-center (REL-R-1, REL-N-1)
  describe('getResultDataForBasicReport lead_center', () => {
    it('selects lead_center with the P2-3458 rule as a scalar subquery (no extra join)', async () => {
      queryMock.mockResolvedValue([]);

      await repo.getResultDataForBasicReport({ phaseIds: [34] } as any);

      const sql: string = queryMock.mock.calls[0][0];
      expect(sql).toContain('AS lead_center');
      expect(sql).toContain(
        '(rc_lead.is_leading_result = 1 OR rc_lead.is_primary = 1)',
      );
      expect(sql).toContain("NULLIF(TRIM(ci_lead.acronym), '')");
      expect(sql).toMatch(
        /rc_lead\.is_active = 1[\s\S]*?LIMIT 1\s*\) AS lead_center/,
      );
      // scalar subquery only: the lead aliases appear once, as FROM (never as an outer JOIN)
      expect(sql.match(/results_center rc_lead/g)).toHaveLength(1);
      expect(sql).not.toMatch(/JOIN\s+results_center\s+rc_lead/);
    });
  });

  // @akili-spec changes/complete-metadata-export/program-full-export (PFE-R-4 / PFE-S-4.1, PFE-N-2)
  describe('getResultDataForBasicReport resultIds', () => {
    // the outer WHERE is the last one, right before the closing GROUP BY r.id
    const whereOf = (sql: string) =>
      sql.slice(sql.lastIndexOf('WHERE'), sql.lastIndexOf('GROUP BY'));

    it('binds resultIds as parameters and keeps the active rule (never interpolates)', async () => {
      queryMock.mockResolvedValue([]);

      await repo.getResultDataForBasicReport({ resultIds: [7, 9] } as any);

      const [sql, params] = queryMock.mock.calls[0] as [string, unknown[]];
      const where = whereOf(sql);
      // the ids must never appear as literals in the clause text (PFE-N-2)
      expect(where).not.toMatch(/\b7\b/);
      expect(where).not.toMatch(/\b9\b/);
      expect(where).toContain('r.id IN (?, ?)');
      expect(where).toContain('r.is_active');
      expect(params.slice(-2)).toEqual([7, 9]);
    });

    it('binds one placeholder per id and keeps the order of the other binds', async () => {
      queryMock.mockResolvedValue([]);

      await repo.getResultDataForBasicReport({
        phaseIds: [34],
        resultIds: [11, 12, 13],
      } as any);

      const [sql, params] = queryMock.mock.calls[0] as [string, unknown[]];
      expect(whereOf(sql)).toContain('r.id IN (?, ?, ?)');
      expect(params).toEqual(['?', 34, 11, 12, 13]);
    });

    it('does not add an r.id clause when resultIds is absent or empty', async () => {
      queryMock.mockResolvedValue([]);

      await repo.getResultDataForBasicReport({ phaseIds: [34] } as any);
      await repo.getResultDataForBasicReport({
        phaseIds: [34],
        resultIds: [],
      } as any);

      const [withoutSql, withoutParams] = queryMock.mock.calls[0] as [
        string,
        unknown[],
      ];
      const [emptySql, emptyParams] = queryMock.mock.calls[1] as [
        string,
        unknown[],
      ];
      expect(whereOf(withoutSql)).not.toContain('r.id IN');
      expect(emptySql).toBe(withoutSql);
      expect(emptyParams).toEqual(withoutParams);
      expect(withoutParams).toEqual(['?', 34]);
    });
  });

  /** getResultsByBilateralCenter binds: center code/acronym, the W3 alias pairs, the center code
   *  again (results_center), the bilateral-scope flag of tagged_center_project_ids (CPA-R-6, in the
   *  SELECT list so it precedes the WHERE binds), the version, the project-tagging flag and the
   *  bilateral-scope category flag (CWS-R-1) — in that order. */
  const expectCenterResultsParams = (
    params: unknown[],
    centerId: string,
    versionId: number,
    taggingFlag: 0 | 1,
    scopeFlag: 0 | 1 = 0,
  ) => {
    expect(params.slice(0, 2)).toEqual([centerId, centerId]);
    expect(params.slice(-5)).toEqual([
      centerId,
      scopeFlag,
      versionId,
      taggingFlag,
      scopeFlag,
    ]);
    expect(params.join(',')).toContain('CIP,CENTER-06');
  };

  it('builds IN clauses for array filters and paginates', async () => {
    const items = [{ id: 1, title: 'A' }];
    queryMock
      .mockResolvedValueOnce(items)
      .mockResolvedValueOnce([{ total: 1 }]);

    const res = await repo.AllResultsByRoleUserAndInitiativeFiltered(
      7,
      {
        initiativeCode: ['I1', 'I2'],
        versionId: [1, 2],
        submitterId: [10],
        resultTypeId: [3],
        portfolioId: [5],
        statusId: [1, 2],
      },
      [10, 11],
      { limit: 10, offset: 0 },
    );

    expect(res.results).toEqual(items);
    expect(res.total).toBe(1);

    const [sql, params] = queryMock.mock.calls[0];
    expect(sql).toContain('ci.official_code IN (?,?)');
    expect(sql).toContain('r.version_id IN (?,?)');
    expect(sql).toContain('ci.id IN (?)');
    expect(sql).toContain('rt.id IN (?)');
    expect(sql).toContain('ci.portfolio_id IN (?)');
    expect(sql).toContain('r.status_id IN (?,?)');
    expect(sql).toContain('r.is_replicated');
    expect(sql).toContain('LIMIT 10');
    expect(sql).toContain('OFFSET 0');

    expect(params).toEqual([7, 'I1', 'I2', 1, 2, 10, 3, 5, 1, 2]);

    expect(queryMock.mock.calls[0][0]).toContain('MAX(rtr.planned_result)');
    expect(queryMock.mock.calls[0][0]).toContain(
      'AND rtr.initiative_id = rbi.inititiative_id',
    );
    expect(queryMock.mock.calls[0][0]).toContain('END AS planned_result');
    expect(queryMock.mock.calls[0][0]).not.toMatch(/JOIN\s+results_toc_result/);

    const [countSql, countParams] = queryMock.mock.calls[1];
    expect(countSql).toContain('SELECT COUNT(1) as total FROM (');
    expect(countParams).toEqual(params);
  });

  /**
   * Bug: docs/specs/bugfix/portfolio-overview-partial-counts. In prod, historical row volume
   * exceeded the page LIMIT and the query had no ORDER BY, so open-phase (v.status = 1) rows
   * could be silently dropped from the page depending on MySQL's unordered LIMIT selection.
   * REQ-1: `ORDER BY v.status DESC, r.id DESC` must be present, immediately before LIMIT/OFFSET,
   * so open-phase rows always sort ahead and survive the page regardless of historical volume.
   */
  describe('AllResultsByRoleUserAndInitiativeFiltered — deterministic ordering (REQ-1)', () => {
    /**
     * A tiny in-memory stand-in for MySQL's row selection, driven by the actual generated SQL:
     * - If the SQL carries the fix's ORDER BY, rows are sorted (open-phase first, r.id DESC
     *   tiebreak) before LIMIT/OFFSET is applied.
     * - If it does not (pre-fix), rows are returned in raw insertion order before LIMIT/OFFSET
     *   is applied — the same "arbitrary page" symptom the proposal diagnosed in prod.
     */
    const makeOrderingAwareQueryMock = (seededRows: any[]) =>
      jest.fn((sql: string) => {
        if (sql.includes('SELECT COUNT(1) as total FROM (')) {
          return Promise.resolve([{ total: seededRows.length }]);
        }
        let rows = [...seededRows];
        if (/ORDER BY v\.status DESC, r\.id DESC/.test(sql)) {
          rows.sort((a, b) => b.phase_status - a.phase_status || b.id - a.id);
        }
        const limitMatch = sql.match(/LIMIT (\d+)/);
        const offsetMatch = sql.match(/OFFSET (\d+)/);
        const offset = offsetMatch ? parseInt(offsetMatch[1], 10) : 0;
        const limit = limitMatch ? parseInt(limitMatch[1], 10) : rows.length;
        rows = rows.slice(offset, offset + limit);
        return Promise.resolve(rows);
      });

    it('REQ-1-S1: keeps an open-phase row inside the page when historical volume exceeds the LIMIT, even though it is not naturally within an unordered LIMIT window', async () => {
      const LIMIT = 20;
      // 24 closed-phase rows (ids 2..25) inserted first, then ONE open-phase row (id=1 — the
      // smallest, so r.id DESC alone would rank it LAST, not first) inserted LAST. An unordered
      // LIMIT (raw insertion order, sliced to LIMIT) returns only the first 20 closed rows —
      // the open row sits at array index 24 and is provably excluded without ordering.
      const closedRows = Array.from({ length: 24 }, (_, i) => ({
        id: i + 2,
        phase_status: 0,
      }));
      const openRow = { id: 1, phase_status: 1 };
      const seededRows = [...closedRows, openRow];
      expect(seededRows.length).toBeGreaterThan(LIMIT);

      queryMock = makeOrderingAwareQueryMock(seededRows);
      (repo as any).query = queryMock;

      const res = await repo.AllResultsByRoleUserAndInitiativeFiltered(
        1,
        {},
        [10, 11],
        { limit: LIMIT, offset: 0 },
      );

      const [sql] = queryMock.mock.calls[0];
      expect(sql).toContain('ORDER BY v.status DESC, r.id DESC');
      // The ORDER BY must sit between the WHERE clauses and LIMIT/OFFSET.
      expect(sql.indexOf('ORDER BY')).toBeGreaterThan(sql.indexOf('WHERE'));
      expect(sql.indexOf('ORDER BY')).toBeLessThan(sql.indexOf('LIMIT'));

      expect(res.results).toHaveLength(LIMIT);
      expect(res.results.some((r: any) => r.id === openRow.id)).toBe(true);
    });

    it('REQ-1-S2: when total rows are below the LIMIT, the same set of rows is returned unchanged (no regression for other callers)', async () => {
      const seededRows = [
        { id: 5, phase_status: 0 },
        { id: 3, phase_status: 1 },
        { id: 9, phase_status: 0 },
        { id: 1, phase_status: 0 },
        { id: 7, phase_status: 1 },
      ];

      queryMock = makeOrderingAwareQueryMock(seededRows);
      (repo as any).query = queryMock;

      const res = await repo.AllResultsByRoleUserAndInitiativeFiltered(
        1,
        {},
        [10, 11],
        { limit: 20, offset: 0 },
      );

      expect(res.results).toHaveLength(seededRows.length);
      expect(new Set(res.results.map((r: any) => r.id))).toEqual(
        new Set(seededRows.map((r) => r.id)),
      );
    });
  });

  /**
   * P2- global-search-palette: a numeric query like a result code (e.g. "20694") must match, and
   * an exact/prefix hit must rank ahead of a mid-string LIKE hit — otherwise a 5-row LIMIT (the
   * palette's page size) can push the exact result the user typed off the page.
   */
  describe('AllResultsByRoleUserAndInitiativeFiltered — title/code search relevance', () => {
    it('matches on result_code as well as title, not title alone', async () => {
      queryMock
        .mockResolvedValueOnce([{ id: 1 }])
        .mockResolvedValueOnce([{ total: 1 }]);

      await repo.AllResultsByRoleUserAndInitiativeFiltered(
        1,
        { title: '20694' },
        [10, 11],
        { limit: 5, offset: 0 },
      );

      const [sql, params] = queryMock.mock.calls[0];
      expect(sql).toContain(
        '(LOWER(r.title) LIKE LOWER(?) OR r.result_code LIKE ?)',
      );
      expect(params).toEqual(expect.arrayContaining(['%20694%', '%20694%']));
    });

    it('orders an exact code match and a title-prefix match ahead of a mid-string match', async () => {
      queryMock
        .mockResolvedValueOnce([{ id: 1 }])
        .mockResolvedValueOnce([{ total: 1 }]);

      await repo.AllResultsByRoleUserAndInitiativeFiltered(
        1,
        { title: 'maize' },
        [10, 11],
        { limit: 5, offset: 0 },
      );

      const [sql, params] = queryMock.mock.calls[0];
      const normalized = sql.replace(/\s+/g, ' ');
      expect(normalized).toContain(
        'ORDER BY (r.result_code = ?) DESC, (LOWER(r.title) LIKE LOWER(?)) DESC, v.status DESC, r.id DESC',
      );
      expect(normalized.indexOf('ORDER BY')).toBeGreaterThan(
        normalized.indexOf('WHERE'),
      );
      expect(normalized.indexOf('ORDER BY')).toBeLessThan(
        normalized.indexOf('LIMIT'),
      );
      // Two ORDER BY placeholders (exact code, title-prefix) come AFTER the WHERE's two LIKE params.
      expect(params).toEqual([1, '%maize%', '%maize%', 'maize', 'maize%']);
    });

    it('does not touch ordering or params for callers that pass no title (no regression)', async () => {
      queryMock
        .mockResolvedValueOnce([{ id: 1 }])
        .mockResolvedValueOnce([{ total: 1 }]);

      await repo.AllResultsByRoleUserAndInitiativeFiltered(
        1,
        { statusId: [1] },
        [10, 11],
        { limit: 5, offset: 0 },
      );

      const [sql, params] = queryMock.mock.calls[0];
      expect(sql).toContain('ORDER BY v.status DESC, r.id DESC');
      expect(sql).not.toContain('r.result_code = ?');
      expect(params).toEqual([1, 1]);
    });
  });

  it('supports single filter values without pagination', async () => {
    const items = [{ id: 2 }];
    queryMock.mockResolvedValueOnce(items);

    const res = await repo.AllResultsByRoleUserAndInitiativeFiltered(9, {
      initiativeCode: 'ABC',
      versionId: 1,
      submitterId: 22,
      resultTypeId: 4,
      portfolioId: 6,
      statusId: 1,
    });

    expect(res.results).toEqual(items);
    expect(res.total).toBe(1);

    const [sql, params] = queryMock.mock.calls[0];
    expect(sql).toContain('ci.official_code IN (?)');
    expect(params).toEqual([9, 'ABC', 1, 22, 4, 6, 1]);
  });

  it('adds OR clause for my activity (created and submitted)', async () => {
    const items = [{ id: 3 }];
    queryMock
      .mockResolvedValueOnce(items)
      .mockResolvedValueOnce([{ total: 1 }]);

    await repo.AllResultsByRoleUserAndInitiativeFiltered(
      7,
      {
        myActivityUserId: 42,
        filterMyCreated: true,
        filterMySubmitted: true,
      },
      [10, 11],
      { limit: 5, offset: 0 },
    );

    const [sql, params] = queryMock.mock.calls[0];
    expect(sql).toContain('r.created_by = ?');
    expect(sql).toContain('FROM submission s');
    expect(sql).toContain('OR');
    expect(params).toEqual([7, 42, 42]);
  });

  it('throws INTERNAL_SERVER_ERROR on query failure', async () => {
    queryMock.mockRejectedValueOnce(new Error('db error'));

    await expect(
      repo.AllResultsByRoleUserAndInitiativeFiltered(1, {
        initiativeCode: ['X'],
      }),
    ).rejects.toMatchObject({ status: HttpStatus.INTERNAL_SERVER_ERROR });
  });

  it('includes source, result type, and reporting year in the bilateral common-fields query', async () => {
    queryMock.mockResolvedValueOnce([{ id: 8731 }]);

    await repo.getCommonFieldsBilateralResultById(8731);

    const [sql, params] = queryMock.mock.calls[0];
    expect(sql).toContain('r.source');
    expect(sql).toContain('v.phase_year AS reporting_year');
    expect(sql).toContain('LEFT JOIN version v');
    expect(sql).toContain('rt.name AS result_category');
    expect(params).toEqual([8731]);
  });

  // BIL-RAU-T-5 (DD-8) — the Annual updating block needs the raw replication flag and stored
  // answer straight from the row, not a constant, so the client can gate the block (types 7/2)
  // and pre-select "No" on reload.
  it('includes is_replicated and is_discontinued in the bilateral common-fields query', async () => {
    queryMock.mockResolvedValueOnce([
      { id: 8731, is_replicated: 1, is_discontinued: 0 },
    ]);

    const row = await repo.getCommonFieldsBilateralResultById(8731);

    const [sql] = queryMock.mock.calls[0];
    expect(sql).toContain('r.is_replicated');
    expect(sql).toContain('r.is_discontinued');
    expect(row.is_replicated).toBe(1);
    expect(row.is_discontinued).toBe(0);
  });

  // BIL-RTE-T-5 / DD-6 — the drawer's P25-onward rule reads portfolio_start_year, which must
  // come from the result's own version -> clarisa_portfolios, never a constant or a portfolio id.
  it('includes portfolio_start_year in the bilateral common-fields query, joined via the version', async () => {
    queryMock.mockResolvedValueOnce([{ id: 8731, portfolio_start_year: 2025 }]);

    const row = await repo.getCommonFieldsBilateralResultById(8731);

    const [sql] = queryMock.mock.calls[0];
    expect(sql).toContain('portfolio_start_year');
    expect(sql).toContain('clarisa_portfolios');
    expect(sql).toContain('v.portfolio_id');
    expect(row.portfolio_start_year).toBe(2025);
  });

  describe('getPortfolioStartYearByVersionId', () => {
    it('returns the portfolio start year for the version', async () => {
      queryMock.mockResolvedValueOnce([{ portfolio_start_year: 2025 }]);

      const result = await repo.getPortfolioStartYearByVersionId(99);

      const [sql, params] = queryMock.mock.calls[0];
      expect(sql).toContain('clarisa_portfolios');
      expect(sql).toContain('v.portfolio_id');
      expect(params).toEqual([99]);
      expect(result).toBe(2025);
    });

    it('returns null when the version has no portfolio (T-0 check 2, row 4)', async () => {
      queryMock.mockResolvedValueOnce([{ portfolio_start_year: null }]);

      const result = await repo.getPortfolioStartYearByVersionId(4);

      expect(result).toBeNull();
    });

    it('returns null without querying when no versionId is given', async () => {
      const result = await repo.getPortfolioStartYearByVersionId(
        undefined as any,
      );

      expect(result).toBeNull();
      expect(queryMock).not.toHaveBeenCalled();
    });
  });

  it('returns created_by and created_by_name for the bilateral centre dashboard', async () => {
    queryMock.mockResolvedValueOnce([]);

    await repo.getResultsByBilateralCenter('BIO', 36);

    const [sql, params] = queryMock.mock.calls[0];
    expect(sql).toContain('r.created_by');
    expect(sql).toContain('AS created_by_name');
    expect(sql).toContain('FROM users u');
    expectCenterResultsParams(params, 'BIO', 36, 0);
  });

  it('includes AI provenance fields in bilateral center results ordered newest first', async () => {
    queryMock.mockResolvedValueOnce([]);

    await repo.getResultsByBilateralCenter('BIO', 36);

    const [sql, params] = queryMock.mock.calls[0];
    expect(sql).toContain('r.creation_method');
    expect(sql).toContain(
      "CASE WHEN r.creation_method = 'AI' THEN 1 ELSE 0 END AS is_ai_generated",
    );
    expect(sql).toContain('ORDER BY r.created_date DESC, r.id DESC');
    expectCenterResultsParams(params, 'BIO', 36, 0);
  });

  // P2-3152 AC6 — the centre dashboard must list Project name and Description. Neither was
  // selected, so the client had nothing to render. The project is resolved with a correlated
  // subquery on purpose: a LEFT JOIN on results_by_projects would duplicate the result row
  // once per project link and silently inflate the dashboard list.
  it('returns the result description and the project name for the bilateral centre dashboard, without multiplying rows', async () => {
    queryMock.mockResolvedValueOnce([]);

    await repo.getResultsByBilateralCenter('BIO', 36);

    const [sql, params] = queryMock.mock.calls[0];
    expect(sql).toContain('r.description');
    expect(sql).toContain(
      "COALESCE(NULLIF(TRIM(cp.full_name), ''), cp.short_name)",
    );
    expect(sql).toContain(') AS project_name');
    expect(sql).not.toContain('LEFT JOIN results_by_projects');
    // The subquery adds no bound parameter — a stray ? here would shift mysql2's placeholders.
    expectCenterResultsParams(params, 'BIO', 36, 0);
  });

  // P2-3653. The centre list offered "Update result" on a Knowledge Product and left the
  // confirmation modal's Science Program blank, because the row carried neither the result type
  // ID (only its display name) nor the result's primary Science Program. The client rule is
  // shared with the Results Center list, which compares type IDs, so the ID is what has to
  // travel. Same correlated-subquery reasoning as project_name above: a result has several
  // `results_by_inititiative` rows and a JOIN would multiply the dashboard row.
  it('returns the result type id and the primary Science Program for the bilateral centre dashboard, without multiplying rows', async () => {
    queryMock.mockResolvedValueOnce([]);

    await repo.getResultsByBilateralCenter('BIO', 36);

    const [sql, params] = queryMock.mock.calls[0];
    expect(sql).toContain('r.result_type_id');
    expect(sql).toContain('SELECT ci.official_code');
    expect(sql).toContain('rbi.initiative_role_id = 1');
    expect(sql).toContain(') AS submitter');
    expect(sql).not.toContain('LEFT JOIN results_by_inititiative');
    // Neither addition binds a parameter. `?` inside a SQL comment counts for mysql2 too — that
    // is what produced a QueryFailedError on `getIndicatorContributionSummaryByProgram`.
    expect((sql.match(/\?/g) ?? []).length).toBe(params.length);
    expectCenterResultsParams(params, 'BIO', 36, 0);
  });

  // COV-R-16 (bilateral/center-overview-tab): the Overview's "Projects covered" card needs the
  // lead project's CLARISA id, not just its display name, so it can dedupe/group by project.
  // project_id is a second correlated subquery on results_by_projects, deliberately duplicating
  // the project_name shape so both fields always describe the same lead-project row.
  it('returns project_id from the same lead-project subquery shape as project_name, without changing any existing column, param, or ordering', async () => {
    queryMock.mockResolvedValueOnce([]);

    await repo.getResultsByBilateralCenter('BIO', 36);

    const [sql, params] = queryMock.mock.calls[0];
    expect(sql).toContain(') AS project_id');
    // Every previously selected alias/column must still be present, untouched.
    expect(sql).toContain('project_name');
    expect(sql).toContain('r.result_type_id');
    expect(sql).toContain(') AS submitter');
    expect(sql).toContain('r.creation_method');
    expect(sql).toContain('is_ai_generated');
    expect(sql).toContain('rc.is_leading_result');
    expect(sql).toContain('rs.status_name');
    expect(sql).toContain('r.version_id');
    expect(sql).toContain('r.source');
    // Neither subquery binds a parameter — placeholder count must still match params.
    expect((sql.match(/\?/g) ?? []).length).toBe(params.length);
    expectCenterResultsParams(params, 'BIO', 36, 0);
    // Both project_name and project_id resolve the lead project the same way.
    expect(
      (
        sql.match(
          /ORDER BY rbp\.project_id IN \(SELECT id FROM center_projects\) DESC, rbp\.is_lead DESC, rbp\.id DESC/g,
        ) ?? []
      ).length,
    ).toBe(2);
  });

  // BIL-POM-T-1: the Project Overview metrics need to know whether a result is a replicated
  // (duplicated-into-phase) row, so the bilateral centre dashboard must select it alongside the
  // other bare r.* columns. No new join/param — is_replicated already lives on `result`.
  it('returns r.is_replicated for the bilateral centre dashboard', async () => {
    queryMock.mockResolvedValueOnce([]);

    await repo.getResultsByBilateralCenter('BIO', 36);

    const [sql, params] = queryMock.mock.calls[0];
    expect(sql).toContain('r.is_replicated');
    expectCenterResultsParams(params, 'BIO', 36, 0);
  });

  // @akili-spec changes/itsm-1927-rejection-rationale-export RRX-R-3 (S-3.1, S-3.2, S-3.3), DD-1, DD-2.
  // The row carries the newest REJECT/REJECTED history record, only at status 7. The join key is a
  // single history id (never result_id), so a result rejected twice cannot multiply rows; the status
  // guard sits inside the join value so the sub-select is reached only for rejected rows.
  describe('getResultsByBilateralCenter rejection record (RRX-R-3)', () => {
    const getSql = async () => {
      queryMock.mockResolvedValueOnce([]);
      await repo.getResultsByBilateralCenter('BIO', 36);
      return queryMock.mock.calls[0] as [string, unknown[]];
    };

    it('selects the four rejection aliases', async () => {
      const [sql] = await getSql();
      expect(sql).toContain('rrh.comment AS rejection_comment');
      expect(sql).toContain('rci.official_code AS rejection_initiative_code');
      expect(sql).toContain('rci.name AS rejection_initiative_name');
      expect(sql).toContain(
        "DATE_FORMAT(rrh.created_at, '%Y-%m-%d') AS rejected_at",
      );
    });

    it('joins rrh on its own id, with the status-7 guard wrapping the newest-REJECT sub-select (S-3.1)', async () => {
      const [sql] = await getSql();
      expect(sql).toMatch(
        /LEFT JOIN result_review_history rrh\s+ON rrh\.id = CASE\s+WHEN r\.status_id = 7 THEN \(\s*SELECT h2\.id\s+FROM result_review_history h2\s+WHERE h2\.result_id = r\.id\s+AND h2\.action IN \('REJECT', 'REJECTED'\)\s+ORDER BY h2\.created_at DESC, h2\.id DESC\s+LIMIT 1\s*\)\s*END/,
      );
      expect(sql).toContain("IN ('REJECT', 'REJECTED')");
      expect(sql).toContain('ORDER BY h2.created_at DESC, h2.id DESC');
      expect(sql).toContain('LIMIT 1');
    });

    it('never joins the history on result_id, which would multiply rows (S-3.2)', async () => {
      const [sql] = await getSql();
      expect(sql).not.toMatch(/rrh\.result_id/);
    });

    it('joins the SP on the record initiative with a LEFT JOIN so a null initiative keeps the row (S-3.3)', async () => {
      const [sql] = await getSql();
      expect(sql).toMatch(
        /LEFT JOIN clarisa_initiatives rci\s+ON rci\.id = rrh\.initiative_id/,
      );
    });

    it('adds no bind parameter', async () => {
      const [sql, params] = await getSql();
      expect((sql.match(/\?/g) ?? []).length).toBe(params.length);
      expectCenterResultsParams(params, 'BIO', 36, 0);
    });
  });

  // SR-164368: result 8641 has two active results_center rows for the same center, and the plain
  // JOIN listed it twice — every center Overview count went up by one. results_center is now
  // collapsed to one row per result before the join; params and placeholders are unchanged.
  it('joins results_center collapsed to one row per result so a duplicated center row cannot list a result twice', async () => {
    queryMock.mockResolvedValueOnce([]);

    await repo.getResultsByBilateralCenter('BIO', 36);

    const [sql, params] = queryMock.mock.calls[0];
    expect(sql).toContain('MAX(rcx.is_leading_result) AS is_leading_result');
    expect(sql).toContain('GROUP BY rcx.result_id');
    expect(sql).toContain('LEFT JOIN center_rc rc ON rc.result_id = r.id');
    expect(sql).not.toMatch(/INNER JOIN results_center rc\s+ON/);
    expect((sql.match(/\?/g) ?? []).length).toBe(params.length);
    expectCenterResultsParams(params, 'BIO', 36, 0);
  });

  // INC-165171: the center Overview builds every card from this one row set, so each row says
  // which bucket it belongs to, and the W1/W2 rows tagging a center project can be opted in.
  describe('getResultsByBilateralCenter overview categories (INC-165171)', () => {
    it('classifies every row into one overview_category, replicated first', async () => {
      queryMock.mockResolvedValueOnce([]);

      await repo.getResultsByBilateralCenter('CIP', 8);

      const [sql] = queryMock.mock.calls[0];
      expect(sql).toContain('END AS overview_category');
      const order = [
        "'replicated_w3'",
        "'replicated_w1w2'",
        "'new_w3'",
        "'w1w2_tagging'",
        "'w1w2_center_only'",
      ].map((label) => sql.indexOf(label));
      expect(order.every((index) => index > 0)).toBe(true);
      expect([...order].sort((a, b) => a - b)).toEqual(order);
    });

    it('resolves center projects with the ownership rule of the projects list', async () => {
      queryMock.mockResolvedValueOnce([]);

      await repo.getResultsByBilateralCenter('CIP', 8);

      const [sql, params] = queryMock.mock.calls[0];
      expect(sql).toContain('cp.organization_code = c.institutionId');
      expect(sql).toContain('(cp.source_center_acronym = ? AND c.code = ?)');
      expect(sql).not.toContain('CONCAT(cp.source_center_acronym');
      expect((sql.match(/\?/g) ?? []).length).toBe(params.length);
    });

    it('keeps the tagging-only rows out unless asked for', async () => {
      queryMock.mockResolvedValue([]);

      await repo.getResultsByBilateralCenter('CIP', 8);
      await repo.getResultsByBilateralCenter('CIP', 8, true);

      const [sql, offParams] = queryMock.mock.calls[0];
      const [, onParams] = queryMock.mock.calls[1];
      expect(sql).toContain(
        "OR (? = 1 AND r.source = 'Result' AND tg.result_id IS NOT NULL)",
      );
      expectCenterResultsParams(offParams, 'CIP', 8, 0);
      expectCenterResultsParams(onParams, 'CIP', 8, 1);
    });

    // @akili-spec bilateral/replicated-innovations-2026-pa/center-overview-w3-scope CWS-R-1, CWS-AC-1, CWS-AC-2
    describe('bilateral scope (CWS-R-1)', () => {
      const scopePredicate =
        "AND (? = 0 OR r.source = 'API' OR (COALESCE(r.is_replicated, 0) = 0 AND tg.result_id IS NOT NULL))";

      it('binds the category flag and the tagging flag to 1 for a scoped call', async () => {
        queryMock.mockResolvedValueOnce([]);

        await repo.getResultsByBilateralCenter('CIP', 8, false, true);

        const [sql, params] = queryMock.mock.calls[0];
        expect(sql).toContain(scopePredicate);
        expect((sql.match(/\?/g) ?? []).length).toBe(params.length);
        expectCenterResultsParams(params, 'CIP', 8, 1, 1);
      });

      it('binds the category flag to 0 for an unscoped call and keeps the rest of the parameters', async () => {
        queryMock.mockResolvedValueOnce([]);

        await repo.getResultsByBilateralCenter('CIP', 8);

        const [sql, params] = queryMock.mock.calls[0];
        expect(sql).toContain(scopePredicate);
        // The tagging condition itself is untouched.
        expect(sql).toContain(
          "OR (? = 1 AND r.source = 'Result' AND tg.result_id IS NOT NULL)",
        );
        expect((sql.match(/\?/g) ?? []).length).toBe(params.length);
        expectCenterResultsParams(params, 'CIP', 8, 0, 0);
      });

      it('binds tagging 1 and category 0 when only includeProjectTagging is on', async () => {
        queryMock.mockResolvedValueOnce([]);

        await repo.getResultsByBilateralCenter('CIP', 8, true);

        const [, params] = queryMock.mock.calls[0];
        expectCenterResultsParams(params, 'CIP', 8, 1, 0);
      });

      // @akili-spec bilateral/center-overview-pa-contribution CPA-R-6, CPA-AC-6
      it('adds tagged_center_project_ids as a correlated subquery with no extra JOIN and binds the scope flag', async () => {
        queryMock.mockResolvedValueOnce([]);

        await repo.getResultsByBilateralCenter('CIP', 8, false, true);

        const [sql, params] = queryMock.mock.calls[0];
        expect(sql).toContain('SELECT JSON_ARRAYAGG(cpx.id)');
        expect(sql).toContain('END AS tagged_center_project_ids');
        expect(sql).not.toMatch(/JSON_ARRAYAGG\(DISTINCT/i);
        // The outer FROM keeps exactly its joins: no JOIN on results_by_projects was added.
        expect(sql).not.toContain('LEFT JOIN results_by_projects');
        expect(sql).not.toContain('INNER JOIN results_by_projects rbpx');
        expect(sql).toContain('ORDER BY r.created_date DESC, r.id DESC');
        expect((sql.match(/\?/g) ?? []).length).toBe(params.length);
        // Exact param array: tail is [center, scope flag, version, tagging, scope].
        expect(params).toEqual(expect.arrayContaining(['CIP', 'CENTER-06']));
        expect(params.slice(-5)).toEqual(['CIP', 1, 8, 1, 1]);
      });

      it('binds the new flag to 0 for an unscoped call and maps tagged_center_project_ids to null', async () => {
        queryMock.mockResolvedValueOnce([
          { id: 1, overview_category: 'w1w2_tagging' },
          {
            id: 2,
            overview_category: 'new_w3',
            tagged_center_project_ids: null,
          },
        ]);

        const rows = await repo.getResultsByBilateralCenter('CIP', 8);

        const [, params] = queryMock.mock.calls[0];
        expect(params.slice(-5)).toEqual(['CIP', 0, 8, 0, 0]);
        expect(rows.map((r) => r.tagged_center_project_ids)).toEqual([
          null,
          null,
        ]);
      });

      it('maps JSON text, a parsed array, NULL and invalid values of tagged_center_project_ids', async () => {
        queryMock.mockResolvedValueOnce([
          { id: 1, tagged_center_project_ids: '[11,12]' },
          { id: 2, tagged_center_project_ids: [13, '14'] },
          { id: 3, tagged_center_project_ids: null },
          { id: 4, tagged_center_project_ids: 'not json' },
          { id: 5, tagged_center_project_ids: '{"a":1}' },
        ]);

        const rows = await repo.getResultsByBilateralCenter(
          'CIP',
          8,
          false,
          true,
        );

        expect(rows.map((r) => r.tagged_center_project_ids)).toEqual([
          [11, 12],
          [13, 14],
          null,
          null,
          null,
        ]);
        expect(rows.map((r) => r.id)).toEqual([1, 2, 3, 4, 5]);
      });

      it('keeps the predicate after the CASE it mirrors and before the ORDER BY', async () => {
        queryMock.mockResolvedValueOnce([]);

        await repo.getResultsByBilateralCenter('CIP', 8, false, true);

        const [sql] = queryMock.mock.calls[0];
        expect(sql.indexOf('END AS overview_category')).toBeGreaterThan(0);
        expect(sql.indexOf(scopePredicate)).toBeGreaterThan(
          sql.indexOf('END AS overview_category'),
        );
        expect(sql.indexOf(scopePredicate)).toBeLessThan(
          sql.indexOf('ORDER BY r.created_date DESC, r.id DESC'),
        );
      });
    });
  });

  describe('getBilateralCenterOverviewTotals (SR-164368)', () => {
    it('counts distinct results per figure and binds one parameter per placeholder', async () => {
      queryMock.mockResolvedValueOnce([
        {
          replicated_count: '34',
          new_w3_count: '57',
          w1w2_tagging_count: '6',
          total_count: '97',
        },
      ]);

      const totals = await repo.getBilateralCenterOverviewTotals('IITA', 36);

      expect(totals).toEqual({
        replicated_count: 34,
        new_w3_count: 57,
        w1w2_tagging_count: 6,
        total_count: 97,
      });
      const [sql, params] = queryMock.mock.calls[0];
      expect(sql).toContain('SELECT DISTINCT r.id, r.source');
      expect(sql).toContain("source = 'API' AND is_replicated = 0");
      expect(sql).toContain("r.source = 'Result'");
      expect(sql).toContain('cp.organization_code = c.institutionId');
      expect(sql).toContain('UNION');
      expect((sql.match(/\?/g) ?? []).length).toBe(params.length);
      expect(params.slice(0, 3)).toEqual(['IITA', 'IITA', 36]);
      // Alias pairs bound as separate column-to-value comparisons (no CONCAT: collation mix).
      expect(sql).not.toContain('CONCAT(cp.source_center_acronym');
      expect(sql).toContain('(cp.source_center_acronym = ? AND c.code = ?)');
      expect(params.join(',')).toContain('IITA,CENTER-11');
      expect(params[params.length - 1]).toBe(36);
    });

    it('returns zeros when the query yields no row', async () => {
      queryMock.mockResolvedValueOnce([]);

      await expect(
        repo.getBilateralCenterOverviewTotals('IITA', 36),
      ).resolves.toEqual({
        replicated_count: 0,
        new_w3_count: 0,
        w1w2_tagging_count: 0,
        total_count: 0,
      });
    });
  });

  // W12-R-2: matrix must count only W1/W2-origin (source='Result'), primary-submitter
  // (initiative_role_id=1) results in the requested version, with the meter's status/type
  // universe (status != 4, type NOT IN (10, 11)) — not the pre-fix bilateral/contributor/
  // year-scoped/narrower-universe query.
  describe('getIndicatorContributionSummaryByProgram (W12-R-2)', () => {
    it('binds exactly as many parameters as the SQL has ? placeholders (hotfix: a ? inside a SQL comment was consumed by mysql2 as a 3rd placeholder → QueryFailedError 500)', async () => {
      queryMock.mockResolvedValueOnce([]);

      await repo.getIndicatorContributionSummaryByProgram(15, 42);

      const [sql, params] = queryMock.mock.calls[0];
      // mysql2 substitutes positionally and does NOT skip SQL comments — every `?` counts.
      expect((sql.match(/\?/g) ?? []).length).toBe(params.length);
      expect(params).toEqual([15, 42]);
    });

    it('scopes by origin (r.source = Result) to exclude bilateral (source=API) rows', async () => {
      queryMock.mockResolvedValueOnce([]);

      await repo.getIndicatorContributionSummaryByProgram(15, 42);

      const [sql] = queryMock.mock.calls[0];
      expect(sql).toContain("r.source = 'Result'");
    });

    it('scopes by ownership (rbi.initiative_role_id = 1) to exclude contributor-role rows', async () => {
      queryMock.mockResolvedValueOnce([]);

      await repo.getIndicatorContributionSummaryByProgram(15, 42);

      const [sql] = queryMock.mock.calls[0];
      expect(sql).toContain('rbi.initiative_role_id = 1');
    });

    it('scopes by r.version_id (not the year-COALESCE) to exclude other-version rows', async () => {
      queryMock.mockResolvedValueOnce([]);

      await repo.getIndicatorContributionSummaryByProgram(15, 42);

      const [sql, params] = queryMock.mock.calls[0];
      expect(sql).toContain('AND r.version_id = ?');
      expect(sql).not.toContain('reported_year_id');
      expect(sql).not.toContain('COALESCE');
      expect(params).toEqual([15, 42]);
    });

    it('reconciles the status universe to the meter (status != 4, not IN (1,2,3))', async () => {
      queryMock.mockResolvedValueOnce([]);

      await repo.getIndicatorContributionSummaryByProgram(15, 42);

      const [sql] = queryMock.mock.calls[0];
      expect(sql).toContain('r.status_id != 4');
      expect(sql).not.toContain('r.status_id IN (1, 2, 3)');
    });

    it('reconciles the result-type universe to the meter (NOT IN (10, 11))', async () => {
      queryMock.mockResolvedValueOnce([]);

      await repo.getIndicatorContributionSummaryByProgram(15, 42);

      const [sql] = queryMock.mock.calls[0];
      expect(sql).toContain('r.result_type_id NOT IN (10, 11)');
      expect(sql).not.toContain(
        'r.result_type_id IN (1, 2, 4, 5, 6, 7, 8, 10)',
      );
    });

    it('drops the result_level_id filter absent from the meter base query (W12-DD-2)', async () => {
      queryMock.mockResolvedValueOnce([]);

      await repo.getIndicatorContributionSummaryByProgram(15, 42);

      const [sql] = queryMock.mock.calls[0];
      expect(sql).not.toContain('result_level_id');
    });
  });
  /**
   * P2-3420 / P2-3421 — the catalogue behind the "link to a QA'd Innovation Development result"
   * dropdown. These pin the three things the story is explicit about and the one that is still
   * pending business confirmation.
   */
  describe('getQaEdInnovationDevelopmentResults (P2-3420 / P2-3421)', () => {
    it('asks only for Innovation Development results (result_type_id = 7)', async () => {
      queryMock.mockResolvedValueOnce([]);

      await repo.getQaEdInnovationDevelopmentResults(2026);

      const [sql] = queryMock.mock.calls[0];
      expect(sql).toContain('r.result_type_id = 7');
    });

    /**
     * 🛑 THE PHASE RULE, and it is singular. Ángel Jarrín closed the scope on 31-Aug-2026 after
     * Nicoleta confirmed it: "QA-ed in the previous reporting phase". He had written "previous
     * phases" (plural) that same morning and retracted it 39 minutes later, so a `<` here is the
     * WRONG rule, not a looser one — it would offer innovations from 2022-2024 that the business
     * excluded.
     */
    it('asks for the PREVIOUS phase only, exactly the year the caller resolved', async () => {
      queryMock.mockResolvedValueOnce([]);

      await repo.getQaEdInnovationDevelopmentResults(2025);

      const [sql, params] = queryMock.mock.calls[0];
      expect(sql).toContain('v.phase_year = ?');
      expect(sql).not.toContain('v.phase_year < ?');
      expect(params[0]).toBe(2025);
      // 🛑 never a hardcoded year: "the rule should remain generic" (Ángel, 31-Aug-2026).
      expect(sql).not.toContain('Reporting 2025');
      expect(sql).not.toMatch(/phase_year\s*=\s*20\d\d/);
    });

    it('filters by the states listed in QA_LINKABLE_INNOVATION_STATUS_IDS and nothing else', async () => {
      queryMock.mockResolvedValueOnce([]);

      await repo.getQaEdInnovationDevelopmentResults(2026);

      const [sql, params] = queryMock.mock.calls[0];
      expect(sql).toContain('r.status_id IN (');
      // The status list is bound twice: once for the catalogue, once for the de-duplication
      // sub-query that picks the most recent QA'd phase of the same innovation.
      expect(params).toEqual([
        2026,
        ...QA_LINKABLE_INNOVATION_STATUS_IDS,
        2026,
        ...QA_LINKABLE_INNOVATION_STATUS_IDS,
      ]);
      // Both bindings carry the SAME year: the catalogue and its de-duplication look at one phase.
      expect(params[0]).toBe(
        params[1 + QA_LINKABLE_INNOVATION_STATUS_IDS.length],
      );
    });

    it('is portfolio-wide: no Science Program / Accelerator restriction, by design', async () => {
      queryMock.mockResolvedValueOnce([]);

      await repo.getQaEdInnovationDevelopmentResults(2026);

      const [sql] = queryMock.mock.calls[0];
      expect(sql).not.toContain('initiative');
      // The only portfolio reference is the join that reads its acronym for display; nothing filters on it.
      expect(sql).not.toMatch(/WHERE[\s\S]*cp\.id\s*=/);
    });

    /**
     * ⚠️ THE DUPLICATE-INNOVATION GUARD, still needed after narrowing to one phase. A phase year
     * holds ONE VERSION PER PORTFOLIO, so the same `result_code` can appear more than once inside
     * the same year. Without this clause the reporter sees the same innovation twice with an
     * identical, indistinguishable label and cannot tell which to pick.
     */
    it('collapses rows sharing a result_code inside the previous phase to a single one', async () => {
      queryMock.mockResolvedValueOnce([]);

      await repo.getQaEdInnovationDevelopmentResults(2025);

      const [sql] = queryMock.mock.calls[0];
      const normalized = sql.replace(/\s+/g, ' ');

      // Correlated on the innovation identity, not on the row id.
      expect(normalized).toContain('NOT EXISTS');
      expect(normalized).toContain('newer.result_code = r.result_code');
      // Scoped to the SAME phase now — a cross-phase comparison would resurrect the old rule.
      expect(normalized).toContain('newer_v.phase_year = ?');
      expect(normalized).not.toContain('newer_v.phase_year > v.phase_year');
      expect(normalized).not.toContain('newer_v.phase_year < ?');
      // The surviving candidate must itself be an eligible catalogue row.
      expect(normalized).toContain('newer.is_active = TRUE');
      expect(normalized).toContain('newer_v.is_active = TRUE');
      expect(normalized).toContain('newer.result_type_id = 7');
      expect(normalized).toContain('newer.status_id IN (');
    });

    it('breaks a tie deterministically, so one code can never yield two rows', async () => {
      queryMock.mockResolvedValueOnce([]);

      await repo.getQaEdInnovationDevelopmentResults(2025);

      const [sql] = queryMock.mock.calls[0];
      const normalized = sql.replace(/\s+/g, ' ');
      // Inside a single phase the row id is the only tie-breaker left, and it is total.
      expect(normalized).toContain('newer.id > r.id');
    });

    it('returns the id, code, title and status the dropdown needs', async () => {
      const rows = [
        {
          id: 501,
          result_code: 5501,
          title: 'Bean variety',
          status_id: 2,
          phase_year: 2025,
        },
      ];
      queryMock.mockResolvedValueOnce(rows);

      await expect(
        repo.getQaEdInnovationDevelopmentResults(2026),
      ).resolves.toEqual(rows);
    });
  });

  // @akili-spec bilateral/evidence-privacy-tag (EVP-T-6, EVP-R-7, EVP-R-8, EVP-DD-6)
  describe('getEvidenceBilateralResult — description + is_public, one row per evidence', () => {
    const sqlOf = () =>
      (queryMock.mock.calls[0][0] as string).replace(/\s+/g, ' ');

    beforeEach(() => {
      queryMock.mockResolvedValue([]);
    });

    it('selects description, is_public and the active SP is_public_file in ONE query', async () => {
      await repo.getEvidenceBilateralResult(77);

      const sql = sqlOf();
      expect(queryMock).toHaveBeenCalledTimes(1);
      expect(queryMock).toHaveBeenCalledWith(expect.any(String), [77]);
      expect(sql).toContain('e.description');
      expect(sql).toContain('e.is_public');
      expect(sql).toContain('is_public_file');
      expect(sql).toContain('GROUP BY e.id');
      expect(sql).toContain('e.is_active = 1');
    });

    it('LEFT JOINs the active SharePoint row so link evidence is never dropped', async () => {
      await repo.getEvidenceBilateralResult(77);

      const sql = sqlOf();
      expect(sql).toMatch(
        /LEFT JOIN evidence_sharepoint esp ON esp\.evidence_id = e\.id AND esp\.is_active = 1/,
      );
      expect(sql).not.toMatch(/(?<!LEFT )(?<!OUTER )JOIN evidence_sharepoint/);
    });

    it('aggregates is_public_file with MIN, so any private active SP row fails closed', async () => {
      await repo.getEvidenceBilateralResult(77);

      const sql = sqlOf();
      expect(sql).toContain('MIN(esp.is_public_file)');
      expect(sql).not.toContain('MAX(esp.is_public_file)');
    });
  });

  /**
   * Form-defect sweep of 31-Aug-2026, LOTE 5 #3: a reviewer opening a bilateral Capacity Sharing
   * result saw "Length of training" — and in fact every field of the section — as unanswered, even
   * when the reporter had answered. Both catalogue FKs are nullable, and the query INNER JOINed
   * them, so one missing answer dropped the whole row and the drawer received `[]`.
   *
   * The SQL text is the behaviour here, so that is what is asserted: there is no query builder to
   * inspect and no database in a unit test.
   */
  describe('getCapacitySharingBilateralResultById — nullable catalogues must LEFT JOIN', () => {
    const sqlOf = () =>
      (queryMock.mock.calls[0][0] as string).replace(/\s+/g, ' ');

    beforeEach(() => {
      queryMock.mockResolvedValue([]);
    });

    it('LEFT JOINs both nullable catalogues, so a half-answered row still comes back', async () => {
      await repo.getCapacitySharingBilateralResultById(123);

      const sql = sqlOf();
      expect(sql).toContain('LEFT JOIN capdevs_delivery_methods');
      expect(sql).toContain('LEFT JOIN capdevs_term');
      // The INNER form is what dropped the row. Catch it however it is spelled.
      expect(sql).not.toMatch(/(?<!LEFT )(?<!OUTER )JOIN capdevs_term/);
      expect(sql).not.toMatch(
        /(?<!LEFT )(?<!OUTER )JOIN capdevs_delivery_methods/,
      );
    });

    it('still INNER JOINs the capacity-development row itself, which is not optional', async () => {
      await repo.getCapacitySharingBilateralResultById(123);

      const sql = sqlOf();
      // No capdev record means there is genuinely nothing to show; that join must NOT be relaxed.
      expect(sql).toMatch(/JOIN results_capacity_developments/);
      expect(sql).not.toContain('LEFT JOIN results_capacity_developments');
      expect(queryMock).toHaveBeenCalledWith(expect.any(String), [123]);
    });
  });

  /**
   * The identical defect one function below the Capacity Sharing one, authorised as its own fix after
   * being raised: same INNER JOIN on nullable catalogue FKs, same blank block in the review drawer.
   * Here it also takes the implementing organizations down with it, because they hang off the same
   * result set through a LEFT JOIN.
   */
  describe('getPolicyChangeBilateralResultById — nullable catalogues must LEFT JOIN', () => {
    const sqlOf = () =>
      (queryMock.mock.calls[0][0] as string).replace(/\s+/g, ' ');

    beforeEach(() => {
      queryMock.mockResolvedValue([]);
    });

    it('LEFT JOINs both nullable catalogues, so a half-answered row still comes back', async () => {
      await repo.getPolicyChangeBilateralResultById(456);

      const sql = sqlOf();
      expect(sql).toContain('LEFT JOIN clarisa_policy_stage');
      expect(sql).toContain('LEFT JOIN clarisa_policy_type');
      expect(sql).not.toMatch(/(?<!LEFT )(?<!OUTER )JOIN clarisa_policy_stage/);
      expect(sql).not.toMatch(/(?<!LEFT )(?<!OUTER )JOIN clarisa_policy_type/);
    });

    it('keeps the implementing organizations reachable and the policy-change row itself required', async () => {
      await repo.getPolicyChangeBilateralResultById(456);

      const sql = sqlOf();
      // These were collateral damage: the INNER catalogue joins emptied the whole result set.
      expect(sql).toContain('LEFT JOIN results_by_institution');
      expect(sql).toContain('LEFT JOIN clarisa_institutions');
      // No policy-change record means there is genuinely nothing to show; do not relax this one.
      expect(sql).toMatch(/JOIN results_policy_changes/);
      expect(sql).not.toContain('LEFT JOIN results_policy_changes');
      expect(queryMock).toHaveBeenCalledWith(expect.any(String), [456]);
    });

    // Night sweep 2026-09-23, D-1 (prtest 12039 / 12040): the org without an acronym was skipped, the
    // review drawer sent the short list back and the writer deactivated it. Control negative: with
    // `&& row.acronym` back in the two conditions this test fails.
    it('D-1: returns every implementing organization, including one with no acronym', async () => {
      const base = {
        result_policy_change_id: 7,
        policy_type_id: 2,
        policy_stage_id: 1,
        institution_roles_id: 4,
        policy_stage_name: 'Stage 1',
        policy_type_name: 'Legal instrument',
      };
      queryMock.mockResolvedValue([
        {
          ...base,
          institution_id: 1,
          acronym: 'WUR',
          institution_name: 'Wageningen',
        },
        {
          ...base,
          institution_id: 768,
          acronym: null,
          institution_name: 'Mancomunidad La Montañona',
        },
      ]);

      const [pc] = await repo.getPolicyChangeBilateralResultById(12039);

      expect(pc.implementing_organization).toEqual([
        { institution_id: 1, acronym: 'WUR', institution_name: 'Wageningen' },
        {
          institution_id: 768,
          acronym: null,
          institution_name: 'Mancomunidad La Montañona',
        },
      ]);
    });
  });

  /**
   * IU26-T-8 prerequisite — the fallback Innovation Use read LEFT JOINed actors, institutions and
   * legacy measures with no `is_active` condition, so soft-deleted rows (user deletions and the
   * 2025 copies the IU26 cleanup deactivates) came back in the bilateral detail.
   */
  describe('getInnovationUseBilateralResultById — only active child rows', () => {
    const sqlOf = () =>
      (queryMock.mock.calls[0][0] as string).replace(/\s+/g, ' ');

    beforeEach(() => {
      queryMock.mockResolvedValue([]);
    });

    it('filters each LEFT JOIN on is_active inside its ON clause', async () => {
      await repo.getInnovationUseBilateralResultById(321);

      const sql = sqlOf();
      expect(sql).toContain(
        'LEFT JOIN result_actors ra ON r.id = ra.result_id AND ra.is_active = 1',
      );
      expect(sql).toContain(
        'LEFT JOIN results_by_institution rbi ON r.id = rbi.result_id AND rbi.is_active = 1',
      );
      expect(sql).toContain(
        'LEFT JOIN results_innovations_use_measures rium ON riu.result_innovation_use_id = rium.result_innovation_use_id AND rium.is_active = 1',
      );
      expect(queryMock).toHaveBeenCalledWith(expect.any(String), [321]);
    });

    it('keeps the child filters out of WHERE, so a result with no active rows still returns', async () => {
      await repo.getInnovationUseBilateralResultById(321);

      const where = sqlOf().split(' WHERE ')[1];
      expect(where).not.toMatch(/\b(ra|rbi|rium)\.is_active/);
    });
  });
});

/**
 * P2-3498 — `getResultById` concatenated the path segment straight into the SQL
 * (`r.id = ${id}`) and ran it through `this.query(queryData)` with no parameter list, so whatever
 * arrived in the URL became part of the statement. The rest of this repository already binds
 * (lines 206, 219, 435, 1353 …); this one method did not.
 *
 * Reached from `results.controller.ts` — `GET results/get/:id` → `results.service.ts`
 * `findResultById` → here. Only this proved path is fixed; the ticket is explicit about not
 * turning it into a sweep.
 */
describe('ResultRepository — getResultById binds the id (P2-3498)', () => {
  let repo: ResultRepository;
  let queryMock: jest.Mock;

  const mockDataSource = {
    createEntityManager: jest.fn(() => ({}) as any),
  } as unknown as DataSource;

  const mockHandlersError = {
    returnErrorRepository: jest.fn(({ error }: any) => ({
      response: { error: true },
      message: `${error}`,
      status: HttpStatus.INTERNAL_SERVER_ERROR,
    })),
  } as any;

  /** What a path segment can carry when nothing parses it. */
  const INJECTED = '1 OR 1=1 UNION SELECT 1 -- ' as unknown as number;

  beforeEach(() => {
    repo = new ResultRepository(mockDataSource, mockHandlersError);
    queryMock = jest.fn().mockResolvedValue([]);
    (repo as any).query = queryMock;
  });

  it('keeps the id out of the SQL text and hands it over as a bound parameter', async () => {
    await repo.getResultById(INJECTED);

    const [sql, params] = queryMock.mock.calls[0];

    // The placeholder replaces the interpolation.
    expect(sql).toContain('r.id = ?');
    expect(sql).not.toContain('r.id = 1 OR');
    // Nothing the caller sent may appear in the statement itself.
    expect(sql).not.toContain('UNION SELECT');
    expect(sql).not.toContain('1 OR 1=1');
    // …it travels in the parameter list instead, where the driver escapes it.
    expect(params).toEqual([INJECTED]);
  });

  it('always passes a parameter list, never a lone statement', async () => {
    await repo.getResultById(1234);

    expect(queryMock).toHaveBeenCalledTimes(1);
    expect(queryMock).toHaveBeenCalledWith(expect.any(String), [1234]);
    // The unbound call took a single argument; that is what regressing would look like.
    expect(queryMock.mock.calls[0]).toHaveLength(2);
  });

  it('still returns the first row, and undefined when there is none', async () => {
    queryMock.mockResolvedValueOnce([{ result_id: 7 }, { result_id: 8 }]);
    await expect(repo.getResultById(7)).resolves.toEqual({ result_id: 7 });

    queryMock.mockResolvedValueOnce([]);
    await expect(repo.getResultById(9)).resolves.toBeUndefined();
  });

  /**
   * P2-3458 — the metadata popover beside the result code asked for a `Center` and a `Created by`
   * line; this payload carried neither, so both rows sat on a `Coming soon` tag. The PO ruled the
   * tag out, so the two values have to arrive from here: a creator *name* (the numeric
   * `created_by` this query already returned is unusable on screen) and the lead center.
   *
   * The SQL comments are stripped before asserting on purpose: otherwise these expectations could
   * be satisfied by the prose that documents them instead of by the statement itself.
   */
  describe('P2-3458 — created_by_name and lead_center', () => {
    /** The statement without its `/* … *\/` comment blocks. */
    const sqlWithoutComments = () =>
      String(queryMock.mock.calls[0][0]).replace(/\/\*[\s\S]*?\*\//g, '');

    it('resolves the creator display name from the users table', async () => {
      await repo.getResultById(1234);
      const sql = sqlWithoutComments();

      expect(sql).toContain('AS created_by_name');
      expect(sql).toMatch(
        /CONCAT\(COALESCE\(u\.first_name, ''\), ' ', COALESCE\(u\.last_name, ''\)\)/,
      );
      expect(sql).toMatch(/FROM\s+users u\s+WHERE\s+u\.id = r\.created_by/);
    });

    it('resolves the lead center through clarisa_center, with the definition the rest of the server uses', async () => {
      await repo.getResultById(1234);
      const sql = sqlWithoutComments();

      expect(sql).toContain('AS lead_center');
      // The name lives in clarisa_institutions, two hops away from results_center.
      expect(sql).toContain(
        'INNER JOIN clarisa_center cc ON cc.code = rc.center_id',
      );
      expect(sql).toContain(
        'INNER JOIN clarisa_institutions ci2 ON ci2.id = cc.institutionId',
      );
      // Same lead definition as the `lead_centers` CTE of getResultsByProgramAndCenters.
      expect(sql).toContain('rc.is_leading_result = 1 OR rc.is_primary = 1');
      expect(sql).toContain('rc.is_active = 1');
    });

    it('keeps the center a scalar subquery, so several contributing centers cannot multiply the row', async () => {
      await repo.getResultById(1234);
      const sql = sqlWithoutComments();

      // A `join results_center` in the FROM block would return one row per center.
      expect(sql).toMatch(/AS lead_center\s*\nFROM/);
      expect(sql).toContain('LIMIT 1');
      expect(sql.slice(sql.indexOf('\nFROM'))).not.toContain('results_center');
    });
  });

  /**
   * P2-3272 — the submit looks the Lead Contact Person up by `lead_contact_person_id` to send the
   * IP confirmation email. The query only returned the typed name, so the id was always undefined
   * and the email was skipped on every 2026 Innovation Development submit.
   */
  it('returns lead_contact_person_id for the IP confirmation email (P2-3272)', async () => {
    await repo.getResultById(1234);
    const sql = String(queryMock.mock.calls[0][0]).replace(
      /\/\*[\s\S]*?\*\//g,
      '',
    );

    expect(sql).toMatch(/r\.lead_contact_person_id,/);
  });
});

/**
 * PAU-R-1 / PAU-NFR-2 / DD-4 — two unsubmit writes. The guarded one (QIN-R-6) is unchanged; the
 * admin one has the same SET and no QA predicate. Neither may ever write `in_qa`.
 */
describe('ResultRepository — unsubmit writes (PAU-DD-4)', () => {
  let repo: ResultRepository;
  let queryMock: jest.Mock;

  const mockDataSource = {
    createEntityManager: jest.fn(() => ({}) as any),
  } as unknown as DataSource;

  const normalize = (sql: string) => sql.replace(/\s+/g, ' ').trim();

  beforeEach(() => {
    repo = new ResultRepository(mockDataSource, {} as any);
    queryMock = jest.fn().mockResolvedValue({ affectedRows: 1 });
    (repo as any).query = queryMock;
  });

  describe('unsubmitAsAdmin', () => {
    it('sets status = 0, status_id = 1 by id only: no in_qa and no version predicate anywhere', async () => {
      await repo.unsubmitAsAdmin(321);

      const [sql, params] = queryMock.mock.calls[0];
      expect(normalize(sql)).toBe(
        'UPDATE `result` r SET r.status = 0, r.status_id = 1 WHERE r.id = ?',
      );
      expect(sql).not.toMatch(/in_qa/i);
      expect(params).toEqual([321]);
    });

    it('returns the matched row count as a number', async () => {
      queryMock.mockResolvedValueOnce({ affectedRows: '1' });
      await expect(repo.unsubmitAsAdmin(321)).resolves.toBe(1);

      queryMock.mockResolvedValueOnce(undefined);
      await expect(repo.unsubmitAsAdmin(321)).resolves.toBe(0);
    });
  });

  describe('unsubmitUnlessUnderQaReview (unchanged, QIN-R-6)', () => {
    it('keeps its statement byte for byte', async () => {
      await repo.unsubmitUnlessUnderQaReview(321);

      const [sql, params] = queryMock.mock.calls[0];
      expect(sql).toBe(`
      UPDATE \`result\` r
      JOIN \`version\` v ON v.id = r.version_id
      SET r.status = 0, r.status_id = 1
      WHERE r.id = ? AND NOT (r.in_qa = 1 AND v.status = 1)
    `);
      expect(params).toEqual([321]);
    });

    it('never writes in_qa: it only reads it in the WHERE guard', async () => {
      await repo.unsubmitUnlessUnderQaReview(321);

      const set = /SET (.+?) WHERE/i.exec(
        normalize(queryMock.mock.calls[0][0]),
      );
      expect(set?.[1]).toBe('r.status = 0, r.status_id = 1');
    });
  });
});

/**
 * P2-3527 — the similar-results list of the result creator is served from MySQL again (the Elastic
 * host stopped resolving). Uncapped, `title like '%a%'` answered with ~10 360 rows / 8 MB and the
 * UI fires the search while the user types, so the cap and the relevance order are the contract.
 */
describe('ResultRepository — AllResultsLegacyNewByTitle (P2-3527)', () => {
  let repo: ResultRepository;
  let queryMock: jest.Mock;

  const mockDataSource = {
    createEntityManager: jest.fn(() => ({}) as any),
  } as unknown as DataSource;

  const mockHandlersError = {
    returnErrorRepository: jest.fn(() => ({})),
  } as any;

  beforeEach(() => {
    repo = new ResultRepository(mockDataSource, mockHandlersError);
    queryMock = jest.fn().mockResolvedValue([]);
    (repo as any).query = queryMock;
  });

  const sqlOf = () => queryMock.mock.calls[0][0] as string;
  const paramsOf = () => queryMock.mock.calls[0][1] as any[];

  it('caps the page at 20 rows by default', async () => {
    await repo.AllResultsLegacyNewByTitle('climate');

    expect(sqlOf()).toContain('limit 20');
  });

  it('honours a caller limit but never above 50', async () => {
    await repo.AllResultsLegacyNewByTitle('climate', { limit: 5 });
    expect(sqlOf()).toContain('limit 5');

    queryMock.mockClear();
    await repo.AllResultsLegacyNewByTitle('climate', { limit: 500 });
    expect(sqlOf()).toContain('limit 50');
  });

  it('ignores a non-numeric limit instead of interpolating it', async () => {
    await repo.AllResultsLegacyNewByTitle('climate', {
      limit: 'DROP' as unknown as number,
    });

    expect(sqlOf()).toContain('limit 20');
    expect(sqlOf()).not.toContain('DROP');
  });

  it('orders exact titles first, then prefix matches', async () => {
    await repo.AllResultsLegacyNewByTitle('climate');

    const sql = sqlOf();
    expect(sql).toContain('when lower(q.title) = lower(?) then 0');
    expect(sql).toContain('when lower(q.title) like lower(?) then 1');
    expect(paramsOf()).toEqual([
      '%climate%',
      '',
      '',
      '%climate%',
      'climate',
      'climate%',
    ]);
  });

  it('returns the columns the similar-results list renders', async () => {
    await repo.AllResultsLegacyNewByTitle('climate');

    const sql = sqlOf();
    // Without version_id the client cannot resolve the phase of a suggestion, and every row renders
    // as "This result does not exist in this reporting phase" with Map-to-ToC disabled.
    expect(sql).toContain('r.version_id');
    expect(sql).toContain('null as version_id');
    expect(sql).toContain('rt.name as type');
    expect(sql).toContain('lr.indicator_type as type');
  });

  it('narrows only the legacy rows by indicator type', async () => {
    await repo.AllResultsLegacyNewByTitle('climate', { type: 'Innovation' });

    expect(sqlOf()).toContain("(? = '' or lr.indicator_type = ?)");
    expect(paramsOf()).toEqual([
      '%climate%',
      'Innovation',
      'Innovation',
      '%climate%',
      'climate',
      'climate%',
    ]);
  });
});

/**
 * P2-3663 — a phase change must carry the lead contact person's DIRECTORY LINK, not just the typed
 * name. Until 2026-09-14 the replication SQL copied `lead_contact_person` alone, so every
 * rolled-over result landed in the new phase with `lead_contact_person_id` empty while the name
 * still showed on screen. From the 2026 phase the live `validation_general_information_P25`
 * requires that id, so the copy could never turn General information green and Submit stayed
 * disabled with nothing for the reporter to act on (measured on prtest: 5 of 5 such results
 * answered `general-information: false` and `submit: false`).
 *
 * 🛑 The position check is the point, not the `toContain`. An INSERT whose column list and SELECT
 * drift apart still compiles and still runs — it just writes every value into the wrong column.
 * Asserting only that the name appears somewhere would pass on exactly that bug.
 */
describe('ResultRepository — replication carries the contact directory link (P2-3663)', () => {
  const repo = new ResultRepository(
    {
      createEntityManager: jest.fn(() => ({}) as any),
    } as unknown as DataSource,
    { returnErrorRepository: jest.fn() } as any,
  );
  const config = {
    phase: 5,
    user: { id: 77 } as any,
    old_result_id: 1000,
    new_result_id: 2000,
  } as any;

  it('copies lead_contact_person_id alongside the name in findQuery', () => {
    const { findQuery } = repo.createQueries(config);

    expect(findQuery).toContain('r2.lead_contact_person,');
    expect(findQuery).toContain('r2.lead_contact_person_id,');
  });

  it('writes lead_contact_person_id into its own column in insertQuery', () => {
    const { columns, values } = insertLists(
      repo.createQueries(config).insertQuery,
      'result',
      'r2',
    );
    const index = columns.indexOf('lead_contact_person_id');

    expect(index).toBeGreaterThan(-1);
    expect(values[index]).toBe('r2.lead_contact_person_id');
  });

  it('keeps every INSERT column aligned with the value written into it', () => {
    const { columns, values } = insertLists(
      repo.createQueries(config).insertQuery,
      'result',
      'r2',
    );

    expect(values).toHaveLength(columns.length);
    expect(misalignedColumns(columns, values, 'r2')).toEqual([]);
  });
});

/**
 * P2-3228 — phase replication must carry "led by partner". `docs/specs/bugfix/
 * p2-3228-lead-center-replication/requirements.md` VER-R-3, scenario VER-S-3.1. Until the fix,
 * `is_lead_by_partner` is absent from both `insertQuery` and `findQuery`, so a replicated
 * result's new version loses which partner leads it.
 *
 * The BUT clause of VER-S-3.1 says this change must NOT alter the columns the earlier P2-3663 fix
 * already carries (`source`, `creation_method`, `external_*`), nor `status_id` — checked here by
 * asserting those columns are still present, aligned and (for `status_id`) still the literal `1`.
 */
describe('ResultRepository — replication carries is_lead_by_partner (P2-3228)', () => {
  const repo = new ResultRepository(
    {
      createEntityManager: jest.fn(() => ({}) as any),
    } as unknown as DataSource,
    { returnErrorRepository: jest.fn() } as any,
  );
  const config = {
    phase: 5,
    user: { id: 77 } as any,
    old_result_id: 1000,
    new_result_id: 2000,
  } as any;

  it('copies is_lead_by_partner in findQuery', () => {
    const { findQuery } = repo.createQueries(config);

    expect(findQuery).toContain('r2.is_lead_by_partner');
  });

  it('writes is_lead_by_partner into its own column in insertQuery, verbatim from the source row', () => {
    const { columns, values } = insertLists(
      repo.createQueries(config).insertQuery,
      'result',
      'r2',
    );
    const index = columns.indexOf('is_lead_by_partner');

    expect(index).toBeGreaterThan(-1);
    expect(values[index]).toBe('r2.is_lead_by_partner');
  });

  it('does not alter status_id or the P2-3663 provenance columns (source, creation_method, external_*)', () => {
    const { columns, values } = insertLists(
      repo.createQueries(config).insertQuery,
      'result',
      'r2',
    );

    const statusIndex = columns.indexOf('status_id');
    expect(statusIndex).toBeGreaterThan(-1);
    expect(values[statusIndex]).toBe('1 as status_id');

    for (const column of [
      'source',
      'creation_method',
      'external_submitter',
      'external_platform_id',
      'external_platform_code',
      'external_reference',
    ]) {
      const index = columns.indexOf(column);
      expect(index).toBeGreaterThan(-1);
      expect(values[index]).toBe(`r2.${column}`);
    }
  });

  it('keeps every INSERT column aligned with the value written into it', () => {
    const { columns, values } = insertLists(
      repo.createQueries(config).insertQuery,
      'result',
      'r2',
    );

    expect(values).toHaveLength(columns.length);
    expect(misalignedColumns(columns, values, 'r2')).toEqual([]);
  });
});

// BSR-T-1 (design.md §4.1, requirements.md BSR-R-1/BSR-R-2/BSR-AC-2): SQL-string spec for
// getResultsByProgramAndCenters. This is a presence assertion over the generated SQL text — it
// proves the alias/join/GROUP BY shape, never that MySQL actually returns those rows (that gap
// is closed by BSR-T-6's HITL check, not by this spec).
describe('ResultRepository — getResultsByProgramAndCenters source/reporter columns (BSR-T-1)', () => {
  let repo: ResultRepository;
  let queryMock: jest.Mock;

  const mockDataSource = {
    createEntityManager: jest.fn(() => ({}) as any),
  } as unknown as DataSource;

  const mockHandlersError = {
    returnErrorRepository: jest.fn(({ error }: any) => ({
      response: { error: true },
      message: `${error}`,
      status: HttpStatus.INTERNAL_SERVER_ERROR,
    })),
  } as any;

  beforeEach(() => {
    repo = new ResultRepository(mockDataSource, mockHandlersError);
    queryMock = jest.fn().mockResolvedValue([]);
    (repo as any).query = queryMock;
  });

  const previouslySelectedAliases = [
    'r.id,',
    'MAX(cp.id) AS project_id',
    'MAX(cp.short_name) AS project_name',
    'r.result_code,',
    'r.title AS result_title',
    'rt.name AS result_category',
    'AS indicator_category',
    'rs.result_status_id,',
    'rs.status_name,',
    'MAX(twp.acronym) AS acronym',
    'MAX(tr.result_title) AS toc_title',
    'AS indicator,',
    'r.external_submitted_date AS submission_date',
    'ir.id AS initiative_role_id',
    'ir.name AS initiative_role_name',
    'AS lead_center',
  ];

  it('selects the three new columns, keeps every previously selected alias, and puts the two per-result columns in GROUP BY', async () => {
    await repo.getResultsByProgramAndCenters('SP01');

    const [sql] = queryMock.mock.calls[0];

    // Scope the presence assertions to the outer SELECT list, not the whole SQL string — the
    // GROUP BY clause repeats several of the same alias tokens (e.g. `r.creation_method,`) and a
    // whole-string `toContain` is satisfied by that repeat even when the SELECT list itself has
    // dropped the column (Reviewer finding, attempt 1).
    //
    // Marker choice: `'FROM result r'` occurs exactly once in this query (the CTE joins
    // `results_center`/`clarisa_center`/`clarisa_institutions`, never `result`), so
    // `indexOf('FROM result r')` is unambiguous. `'SELECT'` is NOT unique — it also opens the
    // `lead_centers` CTE (`WITH lead_centers AS ( SELECT rc.result_id, ... )`) — so a bare
    // `indexOf('SELECT')` would anchor the slice at the CTE's SELECT instead of the outer one.
    // `lastIndexOf('SELECT', fromIndex)` finds the closest SELECT keyword *before* `FROM result r`,
    // which is the outer query's SELECT, regardless of either keyword's surrounding whitespace.
    const fromIndex = sql.indexOf('FROM result r');
    expect(fromIndex).toBeGreaterThan(-1);
    expect(sql.indexOf('FROM result r', fromIndex + 1)).toBe(-1); // marker is unique

    const selectIndex = sql.lastIndexOf('SELECT', fromIndex);
    expect(selectIndex).toBeGreaterThan(-1);

    const selectClause = sql.slice(selectIndex, fromIndex);

    // New aliases present (BSR-R-1) — scoped to the SELECT list.
    expect(selectClause).toContain('r.creation_method,');
    expect(selectClause).toContain('r.external_platform_code,');
    expect(selectClause).toMatch(
      /MAX\(COALESCE\(\s*NULLIF\(TRIM\(CONCAT\(us\.first_name, ' ', us\.last_name\)\), ''\),\s*NULLIF\(TRIM\(CONCAT\(uc\.first_name, ' ', uc\.last_name\)\), ''\)\s*\)\) AS reporter_name/,
    );

    // Every previously selected alias still present (BSR-AC-2 / falsifies a column drop) —
    // scoped to the SELECT list so a drop cannot hide behind a GROUP BY repeat.
    for (const alias of previouslySelectedAliases) {
      expect(selectClause).toContain(alias);
    }

    // Both users joins are LEFT (BSR-R-2 — external_submitter first, created_by fallback).
    expect(sql).toContain(
      'LEFT JOIN users us\n        ON r.external_submitter = us.id',
    );
    expect(sql).toContain(
      'LEFT JOIN users uc\n        ON r.created_by = uc.id',
    );
    expect(sql).not.toMatch(/(?<!LEFT )JOIN users/);

    // The two new per-result columns are in the GROUP BY; reporter_name (aggregated) is not.
    const groupByClause = sql.slice(sql.indexOf('GROUP BY'));
    expect(groupByClause).toContain('r.creation_method');
    expect(groupByClause).toContain('r.external_platform_code');
    expect(groupByClause).not.toContain('reporter_name');
  });

  it('keeps the `?` placeholder count equal to the params array length across filter combinations', async () => {
    await repo.getResultsByProgramAndCenters(
      'SP01',
      ['CT01', 'CT02'],
      34,
      '1,2,3',
    );

    const [sql, params] = queryMock.mock.calls[0];
    const placeholderCount = (sql.match(/\?/g) || []).length;

    expect(placeholderCount).toBe(params.length);
    expect(params).toEqual(['SP01', 'CT01', 'CT02', 34, 1, 2, 3]);
  });

  it('keeps the `?` placeholder count equal to the params array length with no optional filters', async () => {
    await repo.getResultsByProgramAndCenters('SP01');

    const [sql, params] = queryMock.mock.calls[0];
    const placeholderCount = (sql.match(/\?/g) || []).length;

    expect(placeholderCount).toBe(params.length);
    expect(params).toEqual(['SP01']);
  });
});

/**
 * BTC-T-1 (docs/specs/bilateral/toc-indicator-target-contribution): `getTocMappingsByResultId`
 * gains an `indicators[]` key per ToC mapping, filled by a correlated sub-select over
 * `results_toc_result_indicators` → ToC catalogue → `result_indicators_targets` (BTC-DD-1,
 * join/activity conditions reused verbatim from `results-toc-results.repository.ts:580-589`,
 * P-6). The row/mapping count contract is unchanged — this is a correlated sub-select, never an
 * outer JOIN, so `toc_mappings[]` keeps exactly the same number of entries (P-4: the QA mapper
 * reads `toc_mappings[0]`).
 */
describe('ResultRepository — getTocMappingsByResultId indicators[] (BTC-T-1)', () => {
  let repo: ResultRepository;
  let queryMock: jest.Mock;

  const mockDataSource = {
    createEntityManager: jest.fn(() => ({}) as any),
  } as unknown as DataSource;

  const mockHandlersError = {
    returnErrorRepository: jest.fn(({ error }: any) => ({
      response: { error: true },
      message: `${error}`,
      status: HttpStatus.INTERNAL_SERVER_ERROR,
    })),
  } as any;

  beforeEach(() => {
    repo = new ResultRepository(mockDataSource, mockHandlersError);
    queryMock = jest.fn();
    (repo as any).query = queryMock;
  });

  const sqlOf = () =>
    (queryMock.mock.calls[0][0] as string).replace(/\s+/g, ' ');

  it("builds the indicators[] sub-select reusing P-6's join and activity conditions verbatim", async () => {
    queryMock.mockResolvedValue([]);

    await repo.getTocMappingsByResultId(42);

    const sql = sqlOf();
    // Correlated sub-select, not an outer JOIN — count the mapping's active indicators without
    // multiplying the outer toc_mappings[] row.
    expect(sql).toContain("'indicators', ( ");
    expect(sql).toContain('FROM results_toc_result_indicators rtri');
    expect(sql).toContain(
      'WHERE rtri.results_toc_results_id = rtr.result_toc_result_id',
    );
    // P-6 join/activity conditions, verbatim.
    expect(sql).toContain(
      'ON CONVERT(tri.related_node_id USING utf8mb4) = CONVERT(rtri.toc_results_indicator_id USING utf8mb4) AND tri.is_active = 1',
    );
    expect(sql).toContain(
      'AND rtri.is_active = 1 AND (rtri.is_not_aplicable = 0 OR rtri.is_not_aplicable IS NULL)',
    );
    expect(sql).toContain(
      'ON rit.result_toc_result_indicator_id = rtri.result_toc_result_indicator_id AND rit.is_active = 1',
    );
    // Design §4.1 key names, in order.
    expect(sql).toContain(
      "'toc_results_indicator_id', rtri.toc_results_indicator_id",
    );
    expect(sql).toContain("'indicator_description', tri.indicator_description");
    expect(sql).toContain("'indicator_type', tri.type_value");
    expect(sql).toContain("'number_target', rit.number_target");
    expect(sql).toContain("'target_date', rit.target_date");
    // decimal → JSON number, not string (design §4.1 note).
    expect(sql).toContain(
      "'target_contribution', CAST(rit.contributing_indicator AS DOUBLE)",
    );
  });

  it('does not change the outer GROUP BY / row shape — same params, same official_code/name/initiative_role select list', async () => {
    queryMock.mockResolvedValue([]);

    await repo.getTocMappingsByResultId(42);

    const [sql, params] = queryMock.mock.calls[0];
    expect(params).toEqual([42]);
    expect(sql).toContain('GROUP BY ci.official_code, ci.name, ir.name');
    expect(sql).toContain('ir.name AS initiative_role');
  });

  it('normalises a null indicators aggregate to [] (mapped indicator without any active row)', async () => {
    queryMock.mockResolvedValue([
      {
        official_code: 'SP01',
        name: 'Sustainable Farming',
        initiative_role: 'Owner',
        toc_mappings: JSON.stringify([
          {
            toc_result_id: 10,
            official_code: 'SP01',
            name: 'Sustainable Farming',
            aow: 'AOW1',
            planned_result: 'Yes',
            level: 'High Level Output',
            title: 'Some ToC result',
            indicators: null,
          },
        ]),
      },
    ]);

    const result = await repo.getTocMappingsByResultId(42);

    expect(result).toHaveLength(1);
    expect(result[0].toc_mappings).toHaveLength(1);
    expect(result[0].toc_mappings[0].indicators).toEqual([]);
    // Every pre-existing key is still present with the same value (requirements.md BTC-R-1).
    expect(result[0].toc_mappings[0]).toMatchObject({
      toc_result_id: 10,
      title: 'Some ToC result',
    });
  });

  it('parses a JSON-string indicators aggregate into an array with two elements', async () => {
    queryMock.mockResolvedValue([
      {
        official_code: 'SP01',
        name: 'Sustainable Farming',
        initiative_role: 'Owner',
        toc_mappings: JSON.stringify([
          {
            toc_result_id: 10,
            title: 'Some ToC result',
            // Simulates a MySQL/driver combination that returns the nested aggregate as a
            // JSON-encoded string rather than an already-parsed array.
            indicators: JSON.stringify([
              {
                toc_results_indicator_id: '1',
                indicator_description: 'Indicator A',
                indicator_type: 'Percentage',
                number_target: 50,
                target_date: 2026,
                target_contribution: 12.5,
              },
              {
                toc_results_indicator_id: '2',
                indicator_description: 'Indicator B',
                indicator_type: 'Number',
                number_target: 100,
                target_date: 2027,
                target_contribution: null,
              },
            ]),
          },
        ]),
      },
    ]);

    const result = await repo.getTocMappingsByResultId(42);

    expect(result[0].toc_mappings).toHaveLength(1);
    expect(result[0].toc_mappings[0].indicators).toHaveLength(2);
    expect(result[0].toc_mappings[0].indicators[0]).toEqual({
      toc_results_indicator_id: '1',
      indicator_description: 'Indicator A',
      indicator_type: 'Percentage',
      number_target: 50,
      target_date: 2026,
      target_contribution: 12.5,
    });
    expect(
      result[0].toc_mappings[0].indicators[1].target_contribution,
    ).toBeNull();
  });

  it('normalises indicators to [] on the all-null LEFT JOIN mapping (initiative with no active ToC row)', async () => {
    queryMock.mockResolvedValue([
      {
        official_code: 'SP01',
        name: 'Sustainable Farming',
        initiative_role: 'Contributor',
        toc_mappings: JSON.stringify([
          {
            toc_result_id: null,
            official_code: null,
            name: null,
            aow: null,
            planned_result: 'No',
            level: null,
            title: null,
            indicators: null,
          },
        ]),
      },
    ]);

    const result = await repo.getTocMappingsByResultId(42);

    expect(result[0].toc_mappings).toHaveLength(1);
    expect(result[0].toc_mappings[0].indicators).toEqual([]);
    expect(result[0].toc_mappings[0].toc_result_id).toBeNull();
  });

  it('keeps an already-parsed array of indicators untouched (does not double-encode)', async () => {
    queryMock.mockResolvedValue([
      {
        official_code: 'SP01',
        name: 'Sustainable Farming',
        initiative_role: 'Owner',
        toc_mappings: [
          {
            toc_result_id: 10,
            title: 'Some ToC result',
            indicators: [
              {
                toc_results_indicator_id: '1',
                indicator_description: 'Indicator A',
                indicator_type: 'Percentage',
                number_target: 50,
                target_date: 2026,
                target_contribution: 12.5,
              },
            ],
          },
        ],
      },
    ]);

    const result = await repo.getTocMappingsByResultId(42);

    expect(result[0].toc_mappings[0].indicators).toHaveLength(1);
    expect(result[0].toc_mappings[0].indicators[0].target_contribution).toBe(
      12.5,
    );
  });

  // @akili-spec bilateral/resubmit-followups — RSF-T-8 (RSF-R-12, DD-9; supersedes the T-2 / DD-4
  // role-1-scoped predicate): only ACTIVE rows of ANY role are listed. A presence check on the SQL
  // (execution is proven live by T-7).
  it('RSF-R-12: the WHERE keeps only active rows of any role (SP06 r2 inactive dropped, SP07 r2 and SP11 r1 active kept), with no role condition', async () => {
    queryMock.mockResolvedValue([]);

    await repo.getTocMappingsByResultId(42);

    const sql = (queryMock.mock.calls[0][0] as string)
      .replace(/--[^\n]*/g, '')
      .replace(/\s+/g, ' ');
    expect(sql).toContain('WHERE rbi.result_id = ? AND rbi.is_active = 1');
    // DD-9: one blanket is_active predicate and no role-scoped condition on rbi.
    expect(sql.match(/rbi\.is_active/g)).toHaveLength(1);
    expect(sql).not.toMatch(/rbi\.initiative_role_id\s*<>/);
  });
});

// @akili-spec changes/portfolio-overview-revamp/global-filters (GLF-T-1, GLF-R-11, S-11.1, S-11.2)
// Presence assertions on the SQL text and binds (data source mocked). They cannot prove the pairs
// are right against real rows; GLF-T-8 proves that live.
describe('ResultRepository — getPortfolioResultDimensions (GLF-T-1)', () => {
  let repo: ResultRepository;
  let queryMock: jest.Mock;

  const handlersError = {
    returnErrorRepository: jest.fn(
      ({ error, className }: { error: Error; className: string }) => ({
        response: { error: true },
        message: `[${className}] => error: ${error}`,
        status: HttpStatus.INTERNAL_SERVER_ERROR,
      }),
    ),
  } as any;

  const normalise = (sql: string) =>
    sql.replace(/--[^\n]*/g, '').replace(/\s+/g, ' ');

  beforeEach(() => {
    repo = new ResultRepository(
      {
        createEntityManager: jest.fn(() => ({}) as any),
      } as unknown as DataSource,
      handlersError,
    );
    queryMock = jest.fn().mockResolvedValue([]);
    (repo as any).query = queryMock;
  });

  const statements = () =>
    queryMock.mock.calls.map(([sql, params]) => ({
      sql: normalise(sql as string),
      params: params as unknown[],
    }));

  const pairStatements = () =>
    statements().filter((s) =>
      /SELECT DISTINCT r\.id AS result_id, (rbp\.project_id|rc\.center_id)/.test(
        s.sql,
      ),
    );

  it('runs exactly five statements, each bound to [versionId] only', async () => {
    await repo.getPortfolioResultDimensions(7);

    expect(queryMock).toHaveBeenCalledTimes(5);
    for (const { params } of statements()) {
      expect(params).toEqual([7]);
    }
  });

  it('both pair queries are SELECT DISTINCT (S-11.1 duplicates, S-11.2 no truncation)', async () => {
    await repo.getPortfolioResultDimensions(7);

    const pairs = pairStatements();
    expect(pairs).toHaveLength(2);
    expect(pairs.some((s) => s.sql.includes('rbp.project_id'))).toBe(true);
    expect(pairs.some((s) => s.sql.includes('rc.center_id'))).toBe(true);
    for (const { params } of pairs) {
      expect(params).toEqual([7]);
    }
  });

  it('never uses GROUP_CONCAT, JSON_ARRAYAGG or a template placeholder', async () => {
    await repo.getPortfolioResultDimensions(7);

    for (const { sql } of statements()) {
      expect(sql).not.toMatch(/GROUP_CONCAT/i);
      expect(sql).not.toMatch(/JSON_ARRAYAGG/i);
      expect(sql).not.toContain('${');
    }
  });

  it('keeps only active links and active in-scope results in every statement', async () => {
    await repo.getPortfolioResultDimensions(7);

    const all = statements();
    for (const { sql } of all) {
      expect(sql).toContain('r.version_id = ?');
      expect(sql).toContain('r.is_active = 1');
      expect(sql).toContain('r.result_type_id NOT IN (10, 11)');
    }
    const projectSql = all.filter((s) => s.sql.includes('rbp.'));
    expect(projectSql.length).toBeGreaterThanOrEqual(2);
    for (const { sql } of projectSql) {
      expect(sql).toContain('rbp.is_active = 1');
    }
    const centerSql = all.filter((s) => s.sql.includes('rc.center_id'));
    expect(centerSql.length).toBeGreaterThanOrEqual(2);
    for (const { sql } of centerSql) {
      expect(sql).toContain('rc.is_active = 1');
    }
  });

  it('flags W3 projects through r.source = API in the project label statement', async () => {
    await repo.getPortfolioResultDimensions(7);

    const labels = statements().find((s) => s.sql.includes('clarisa_projects'));
    expect(labels?.sql).toContain("r.source = 'API'");
  });

  it('selects and groups the owner Center columns in the project label statement (BOC-T-1 F6)', async () => {
    await repo.getPortfolioResultDimensions(7);

    const labels = statements().find((s) => s.sql.includes('clarisa_projects'));
    expect(labels?.sql).toContain('cp.organization_code AS organization_code');
    expect(labels?.sql).toContain(
      'cp.source_center_acronym AS source_center_acronym',
    );
    expect(labels?.sql).toMatch(
      /GROUP BY cp\.id, cp\.short_name, cp\.full_name, cp\.organization_code, cp\.source_center_acronym/,
    );
  });

  it('labels Centers from clarisa_center joined to clarisa_institutions', async () => {
    await repo.getPortfolioResultDimensions(7);

    const labels = statements().find((s) => s.sql.includes('clarisa_center '));
    expect(labels?.sql).toContain('clarisa_institutions');
  });

  it('returns the four row sets as the statements returned them', async () => {
    queryMock.mockImplementation(async (sql: string) => {
      const s = normalise(sql);
      if (s.includes('SELECT DISTINCT r.id AS result_id, rbp.project_id'))
        return [{ result_id: 1, project_id: 5 }];
      if (s.includes('SELECT DISTINCT r.id AS result_id, rc.center_id'))
        return [{ result_id: 1, center_id: 'CENTER-03' }];
      if (s.includes('clarisa_projects'))
        return [{ id: 5, short_name: 'P5', full_name: 'Project 5', is_w3: 1 }];
      if (s.includes('result_review_history'))
        return [
          {
            result_id: 1,
            comment: 'No evidence',
            initiative_code: 'SP03',
            initiative_name: 'Program',
            rejected_at: '2026-11-10',
          },
        ];
      return [{ code: 'CENTER-03', acronym: 'CIAT', name: 'Alliance' }];
    });

    const out = await repo.getPortfolioResultDimensions(7);

    expect(out).toEqual({
      projectLinks: [{ result_id: 1, project_id: 5 }],
      centerLinks: [{ result_id: 1, center_id: 'CENTER-03' }],
      projects: [{ id: 5, short_name: 'P5', full_name: 'Project 5', is_w3: 1 }],
      centers: [{ code: 'CENTER-03', acronym: 'CIAT', name: 'Alliance' }],
      rejections: [
        {
          result_id: 1,
          comment: 'No evidence',
          initiative_code: 'SP03',
          initiative_name: 'Program',
          rejected_at: '2026-11-10',
        },
      ],
    });
  });

  // @akili-spec changes/portfolio-rejection-reason-export (PRE-T-1, PRE-R-7, PRE-R-8)
  it('rejections statement: status 7, both reject spellings, the newest record, same scope', async () => {
    await repo.getPortfolioResultDimensions(7);

    const rej = statements().find((s) =>
      s.sql.includes('result_review_history'),
    );
    expect(rej).toBeDefined();
    expect(rej!.params).toEqual([7]);
    expect(rej!.sql).toContain('r.status_id = 7');
    expect(rej!.sql).toContain("IN ('REJECT', 'REJECTED')");
    expect(rej!.sql).toContain('r.result_type_id NOT IN (10, 11)');
    expect(rej!.sql).toContain('r.is_active = 1');
    expect(rej!.sql).toContain('r.version_id = ?');
    expect(rej!.sql).toContain('ORDER BY h2.created_at DESC, h2.id DESC');
    expect(rej!.sql).toContain('LIMIT 1');
    expect(rej!.sql).toContain('LEFT JOIN clarisa_initiatives');
    expect(rej!.sql).toContain("'%Y-%m-%d'");
  });

  it('wraps a database failure through the repository error handler', async () => {
    queryMock.mockRejectedValue(new Error('boom'));

    await expect(repo.getPortfolioResultDimensions(7)).rejects.toMatchObject({
      status: HttpStatus.INTERNAL_SERVER_ERROR,
    });
  });

  it('never asks the error handler to log the driver error (debug false: it would log the SQL text and binds)', async () => {
    handlersError.returnErrorRepository.mockClear();
    queryMock.mockRejectedValue(new Error('select * from results_center boom'));

    await expect(repo.getPortfolioResultDimensions(7)).rejects.toBeDefined();

    expect(handlersError.returnErrorRepository).toHaveBeenCalledTimes(1);
    expect(handlersError.returnErrorRepository).toHaveBeenCalledWith(
      expect.objectContaining({ debug: false }),
    );
  });
});
