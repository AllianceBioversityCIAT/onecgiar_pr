// @akili-spec bugfix/itsm-1842-project-owner-center-fallback
import { buildOwnerCenterAliasJoin } from './project-owner-center-sql.util';

describe('buildOwnerCenterAliasJoin (ITSM-1842, POC-FR-2)', () => {
  it('builds one (acronym = ? AND code = ?) per alias entry, OR-joined, with flat params in map order', () => {
    const { joinSql, params } = buildOwnerCenterAliasJoin(
      'cp',
      'cc_alias',
      '',
      { CIAT: 'CENTER-03', CIP: 'CENTER-06' },
    );

    expect(joinSql).toBe(
      'LEFT JOIN clarisa_center cc_alias ON cp.organization_code IS NULL AND ' +
        '((cp.source_center_acronym = ? AND cc_alias.code = ?) OR ' +
        '(cp.source_center_acronym = ? AND cc_alias.code = ?))',
    );
    expect(params).toEqual(['CIAT', 'CENTER-03', 'CIP', 'CENTER-06']);
  });

  it('qualifies the table with the schema prefix', () => {
    const { joinSql } = buildOwnerCenterAliasJoin('p', 'c', 'db1.', {
      CIAT: 'CENTER-03',
    });

    expect(joinSql).toContain('LEFT JOIN db1.clarisa_center c ON');
    expect(joinSql).toContain('p.organization_code IS NULL');
  });

  it('yields FALSE and no params for an empty map', () => {
    const { joinSql, params } = buildOwnerCenterAliasJoin(
      'cp',
      'cc_alias',
      '',
      {},
    );

    expect(joinSql).toBe(
      'LEFT JOIN clarisa_center cc_alias ON cp.organization_code IS NULL AND (FALSE)',
    );
    expect(params).toEqual([]);
  });

  it('defaults to the W3 alias map (CIAT -> CENTER-03 first, 10 entries)', () => {
    const { joinSql, params } = buildOwnerCenterAliasJoin('cp', 'cc_alias');

    expect(params.slice(0, 2)).toEqual(['CIAT', 'CENTER-03']);
    expect(params).toHaveLength(20);
    expect(joinSql.match(/\?/g)).toHaveLength(20);
  });
});
