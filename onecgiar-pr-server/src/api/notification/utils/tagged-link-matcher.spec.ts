// @akili-spec bugfix/itsm-1529-stale-tag-notifications
import {
  CenterLink,
  ProjectLink,
  ResultLinks,
  matchCenterTaggedText,
  matchProjectTaggedText,
  resolveTaggedRow,
} from './tagged-link-matcher';

/**
 * STN-T-4 / STN-DD-5 (JD-4, JD-6) - shape cases come from the stored-text history of
 * `result-tagged-notification.service.ts` (design P-17). Every text below is INVENTED from the
 * producer's templates: it proves the parser, not the data. The `P-19 real PROD samples` block at
 * the bottom holds the real PROD samples received so far; the shapes with no sample stay `it.todo`.
 */
const match = (linkId: number) => ({ outcome: 'match', linkId });
const NONE = { outcome: 'none' };
const AMBIGUOUS = { outcome: 'ambiguous' };

describe('tagged-link-matcher', () => {
  describe('centers (C1-C3)', () => {
    const links: CenterLink[] = [
      {
        id: 1,
        acronym: 'CIAT',
        name: 'International Center for Tropical Agriculture',
        centerCode: 'CGIAR-01',
      },
      {
        id: 2,
        acronym: 'IRRI',
        name: 'International Rice Research Institute',
        centerCode: 'CGIAR-05',
      },
      {
        id: 3,
        acronym: null,
        name: 'No Acronym Institute',
        centerCode: 'CGIAR-09',
      },
    ];

    it('C1: direct tag, acronym', () => {
      expect(
        matchCenterTaggedText(
          'created by SP01 has tagged the CIAT. Click to see the result.',
          links,
        ),
      ).toEqual(match(1));
    });
    it('C1: direct tag, center code fallback', () => {
      expect(
        matchCenterTaggedText(
          'created by SP01 has tagged the CGIAR-05. Click to see the result.',
          links,
        ),
      ).toEqual(match(2));
    });
    it('C1: legacy direct tag by institution name', () => {
      expect(
        matchCenterTaggedText(
          'created by SP01 has tagged the International Rice Research Institute. Click to see the result.',
          links,
        ),
      ).toEqual(match(2));
    });
    it('C2: BCT sentence by institution name; the reporter label is not the target', () => {
      expect(
        matchCenterTaggedText(
          'reported by IRRI has tagged the International Center for Tropical Agriculture. Click to see the result.',
          links,
        ),
      ).toEqual(match(1));
    });
    it('C2: BCT sentence by center id', () => {
      expect(
        matchCenterTaggedText(
          'reported by a CGIAR Center has tagged the CGIAR-09. Click to see the result.',
          links,
        ),
      ).toEqual(match(3));
    });
    it('C3: bare acronym, trimmed and case-insensitive', () => {
      expect(matchCenterTaggedText('  irri ', links)).toEqual(match(2));
    });
    it('C3: bare center code', () => {
      expect(matchCenterTaggedText('CGIAR-09', links)).toEqual(match(3));
    });
    it('an institution name that ends with a period is not cut at its own period', () => {
      const dotted: CenterLink[] = [
        { id: 4, acronym: 'XYZ', name: 'Intl. Research Inst.' },
      ];
      expect(
        matchCenterTaggedText(
          'created by SP01 has tagged the Intl. Research Inst.. Click to see the result.',
          dotted,
        ),
      ).toEqual(match(4));
    });
    it('the lead-in (program or reporting Center) is never the target', () => {
      expect(
        matchCenterTaggedText(
          'created by CIAT has tagged the IRRI. Click to see the result.',
          links,
        ),
      ).toEqual(match(2));
    });
    it('never matches a substring in either direction', () => {
      expect(matchCenterTaggedText('CIATX', links)).toEqual(NONE);
      expect(matchCenterTaggedText('CIA', links)).toEqual(NONE);
    });
    it('empty or missing text, and rows with no acronym, never match', () => {
      expect(matchCenterTaggedText('', links)).toEqual(NONE);
      expect(matchCenterTaggedText(null, links)).toEqual(NONE);
      expect(matchCenterTaggedText('ILRI', links)).toEqual(NONE);
    });
    it('two Centers sharing an acronym are ambiguous, never the first', () => {
      const shared: CenterLink[] = [
        { id: 1, acronym: 'ABC', name: 'Alpha', centerCode: 'CGIAR-01' },
        { id: 2, acronym: 'ABC', name: 'Beta', centerCode: 'CGIAR-02' },
      ];
      expect(matchCenterTaggedText('ABC', shared)).toEqual(AMBIGUOUS);
    });
    it('duplicate link rows of the same Center are ambiguous (P-5)', () => {
      const dup: CenterLink[] = [
        { id: 1, acronym: 'ABC', centerCode: 'CGIAR-01' },
        { id: 2, acronym: 'ABC', centerCode: 'CGIAR-01' },
      ];
      expect(matchCenterTaggedText('ABC', dup)).toEqual(AMBIGUOUS);
    });
    it('one row matching on two of its own keys is still one match', () => {
      expect(
        matchCenterTaggedText('CGIAR-01', [
          { id: 7, acronym: 'CGIAR-01', centerCode: 'CGIAR-01' },
        ]),
      ).toEqual(match(7));
    });
  });

  describe('projects (P1-P6 and the project <id> fallback)', () => {
    const links: ProjectLink[] = [
      {
        id: 10,
        projectId: 343005,
        shortName: 'N-343005',
        fullName: 'Nutrition project',
      },
      { id: 11, projectId: 12, shortName: 'N-12', fullName: 'Twelve' },
      { id: 12, projectId: 1, shortName: 'N-1', fullName: 'One' },
      {
        id: 13,
        projectId: '77',
        shortName: 'ZZ-77',
        fullName: 'Seventy seven',
      },
      {
        id: 14,
        projectId: 88,
        shortName: 'Seeds (Phase 2) project',
        fullName: 'Seeds programme',
      },
      // A plain 'Seeds' project: what stripping the FIRST (or any non-last) group of
      // 'Seeds (Phase 2) project (ABC)' would wrongly land on.
      { id: 15, projectId: 89, shortName: 'Seeds', fullName: 'Seeds only' },
    ];

    it('P1: direct tag, short name', () => {
      expect(
        matchProjectTaggedText(
          'created by SP01 has tagged the N-343005. Click to see the result.',
          links,
        ),
      ).toEqual(match(10));
    });
    it('P1: direct tag, full name', () => {
      expect(
        matchProjectTaggedText(
          'created by SP01 has tagged the Nutrition project. Click to see the result.',
          links,
        ),
      ).toEqual(match(10));
    });
    it('P2: bare short name', () => {
      expect(matchProjectTaggedText('N-343005', links)).toEqual(match(10));
    });
    it('P3: bare "<code> (<owner>)"', () => {
      expect(matchProjectTaggedText('N-343005 (CIAT)', links)).toEqual(
        match(10),
      );
    });
    it('P4: BCT "<code> of your center"', () => {
      expect(
        matchProjectTaggedText(
          'reported by CIAT has tagged the N-343005 of your center. Click to see the result.',
          links,
        ),
      ).toEqual(match(10));
    });
    it('P5: BCT "<code> of your center (<owner>)"', () => {
      expect(
        matchProjectTaggedText(
          'reported by CIAT has tagged the N-343005 of your center (CIAT). Click to see the result.',
          links,
        ),
      ).toEqual(match(10));
    });
    it('P6: stored sentence "<reporter> has tagged the bilateral project <code> from your center (<owner>)"', () => {
      expect(
        matchProjectTaggedText(
          'CIAT has tagged the bilateral project N-343005 from your center (CIAT)',
          links,
        ),
      ).toEqual(match(10));
    });
    it('fallback "project <id>" matches project_id, bare and inside P6', () => {
      expect(matchProjectTaggedText('project 77 (CIAT)', links)).toEqual(
        match(13),
      );
      expect(
        matchProjectTaggedText(
          'CIAT has tagged the bilateral project project 77 from your center (CIAT)',
          links,
        ),
      ).toEqual(match(13));
    });
    it('a project name containing parentheses: only the LAST group is the owner', () => {
      expect(
        matchProjectTaggedText('Seeds (Phase 2) project (ABC)', links),
      ).toEqual(match(14));
    });
    it('an owner label that itself contains parentheses is one balanced group (P3)', () => {
      // Real PROD shape (r35225): `C-A511 (CIAT (Alliance))`, owner `CIAT (Alliance)`.
      expect(
        matchProjectTaggedText('N-343005 (CIAT (Alliance))', links),
      ).toEqual(match(10));
    });
    it('a nested owner label is balanced in P5 and P6 too', () => {
      expect(
        matchProjectTaggedText(
          'reported by CIAT has tagged the N-343005 of your center (CIAT (Alliance)). Click to see the result.',
          links,
        ),
      ).toEqual(match(10));
      expect(
        matchProjectTaggedText(
          'CIAT (Alliance) has tagged the bilateral project N-343005 from your center (CIAT (Alliance))',
          links,
        ),
      ).toEqual(match(10));
    });
    it('P6 with a project name containing parentheses keeps the whole name', () => {
      expect(
        matchProjectTaggedText(
          'CIAT has tagged the bilateral project Seeds (Phase 2) project from your center (ABC)',
          links,
        ),
      ).toEqual(match(14));
    });
    it('an unbalanced tail is not an owner group: no strip, no match', () => {
      expect(matchProjectTaggedText('N-343005 (CIAT))', links)).toEqual(NONE);
      expect(matchProjectTaggedText('N-343005 ()', links)).toEqual(NONE);
    });
    it('the owner label and the reporter are never matched as the project', () => {
      expect(matchProjectTaggedText('N-343005 (N-12)', links)).toEqual(
        match(10),
      );
      expect(
        matchProjectTaggedText(
          'N-12 has tagged the bilateral project N-343005 from your center (N-1)',
          links,
        ),
      ).toEqual(match(10));
    });
    it('fallback "project <id>" inside the composed shapes P1 and P5', () => {
      expect(
        matchProjectTaggedText(
          'created by SP01 has tagged the project 77. Click to see the result.',
          links,
        ),
      ).toEqual(match(13));
      expect(
        matchProjectTaggedText(
          'reported by CIAT has tagged the project 77 of your center (CIAT). Click to see the result.',
          links,
        ),
      ).toEqual(match(13));
    });
    it('trimmed and case-insensitive, and empty or missing text is none', () => {
      expect(matchProjectTaggedText('  n-343005 (ciat)  ', links)).toEqual(
        match(10),
      );
      expect(matchProjectTaggedText('', links)).toEqual(NONE);
      expect(matchProjectTaggedText(undefined, links)).toEqual(NONE);
    });
    it('a project name containing parentheses, with no owner suffix, still matches', () => {
      expect(matchProjectTaggedText('Seeds (Phase 2) project', links)).toEqual(
        match(14),
      );
    });
    it('collision: N-1 never matches N-12 (exact, not substring)', () => {
      expect(matchProjectTaggedText('N-12 (CIAT)', links)).toEqual(match(11));
      expect(matchProjectTaggedText('N-1 (CIAT)', links)).toEqual(match(12));
      expect(matchProjectTaggedText('project 1', links)).toEqual(match(12));
    });
    it('unknown code is none', () => {
      expect(matchProjectTaggedText('N-999 (CIAT)', links)).toEqual(NONE);
    });
    it('duplicate short_name on two rows is ambiguous, never the first', () => {
      const dup: ProjectLink[] = [
        { id: 1, projectId: 5, shortName: 'DUP' },
        { id: 2, projectId: 6, shortName: 'DUP' },
      ];
      expect(matchProjectTaggedText('DUP (CIAT)', dup)).toEqual(AMBIGUOUS);
    });
    it('two link rows for the same project are ambiguous (P-5)', () => {
      const dup: ProjectLink[] = [
        { id: 1, projectId: 5, shortName: 'DUP' },
        { id: 2, projectId: 5, shortName: 'DUP' },
      ];
      expect(matchProjectTaggedText('DUP', dup)).toEqual(AMBIGUOUS);
    });
  });

  describe('resolveTaggedRow: one result at a time', () => {
    const resultsLinks = new Map<number, ResultLinks>([
      [
        1,
        {
          centers: [{ id: 100, acronym: 'ABC' }],
          projects: [{ id: 200, projectId: 5, shortName: 'SHARED' }],
        },
      ],
      [
        2,
        {
          centers: [{ id: 101, acronym: 'ABC' }],
          projects: [
            { id: 201, projectId: 6, shortName: 'SHARED' },
            { id: 202, projectId: 7, shortName: 'ONLY-IN-2' },
          ],
        },
      ],
    ]);

    it('binds against its own result, even when another result has the same label', () => {
      expect(
        resolveTaggedRow(
          { resultId: 1, kind: 'center', text: 'ABC' },
          resultsLinks,
        ),
      ).toEqual(match(100));
      expect(
        resolveTaggedRow(
          { resultId: 2, kind: 'center', text: 'ABC' },
          resultsLinks,
        ),
      ).toEqual(match(101));
    });
    it('a label that only exists in another result is none', () => {
      expect(
        resolveTaggedRow(
          { resultId: 1, kind: 'project', text: 'ONLY-IN-2 (X)' },
          resultsLinks,
        ),
      ).toEqual(NONE);
    });
    it('a result with no link rows is none', () => {
      expect(
        resolveTaggedRow(
          { resultId: 3, kind: 'project', text: 'SHARED' },
          resultsLinks,
        ),
      ).toEqual(NONE);
    });
    it('dispatches on kind', () => {
      expect(
        resolveTaggedRow(
          { resultId: 1, kind: 'project', text: 'SHARED' },
          resultsLinks,
        ),
      ).toEqual(match(200));
    });
  });

  describe('P-19 real PROD samples', () => {
    // Read-only SQL on PROD, 2026-12-02 (run by the user, passed on by the Leader). Only the P3
    // shape `<code> (<owner>)` appeared; P1, P2, P4, P5, P6 and the `project <id>` fallback have no
    // real sample yet (`it.todo` at the bottom). The stored texts are what the notification row
    // holds after 'tagged the '; the matcher is also tested above against the full sentences.

    describe('the reporter result (internal id 34792, result_code 31436)', () => {
      // 138 `results_by_projects` rows on PROD, ALL inactive, no repeated short_name; the matcher
      // takes links of any state. Reduced here to the 11 rows the stored texts name (real row id
      // `id`, `project_id`, `short_name`, and the `full_name` where the data said it starts with
      // the code) plus decoys. Decoy row ids and project ids are placeholders: the data named
      // only their short_names.
      const r34792: ProjectLink[] = [
        { id: 3419, projectId: 1065, shortName: 'T-PJ-003357' },
        { id: 3538, projectId: 1042, shortName: 'S-YIT24' },
        { id: 3450, projectId: 935, shortName: 'R-A-2019-188' },
        { id: 3521, projectId: 880, shortName: 'P-1520-GOO0' },
        {
          id: 3504,
          projectId: 766,
          shortName: 'N-341007',
          fullName: 'N-341007 AGRONOMY AI ADVISORY IND',
        },
        {
          id: 3489,
          projectId: 693,
          shortName: 'M-C0042',
          fullName: 'M-C0042-USAID-CSISA-MI',
        },
        { id: 3477, projectId: 612, shortName: 'L-AGR003' },
        { id: 3533, projectId: 584, shortName: 'F-AG10499' },
        { id: 3520, projectId: 524, shortName: 'D-200287' },
        { id: 3458, projectId: 327, shortName: 'B-A1585' },
        { id: 3409, projectId: 303, shortName: 'A-AG10173' },
        // Decoys that exist on the same result (placeholder ids).
        { id: 9101, projectId: 9101, shortName: 'A-AG10179' },
        { id: 9102, projectId: 9102, shortName: 'A-AG10185' },
        { id: 9103, projectId: 9103, shortName: 'L-BMG029' },
        { id: 9104, projectId: 9104, shortName: 'T-PJ-004113' },
      ];

      it.each([
        ['T-PJ-003357 (IITA)', 3419],
        ['S-YIT24 (ICRISAT)', 3538],
        ['R-A-2019-188 (IRRI)', 3450],
        ['P-1520-GOO0 (CIP)', 3521],
        ['N-341007 (IFPRI)', 3504],
        ['M-C0042 (CIMMYT)', 3489],
        ['L-AGR003 (ILRI)', 3477],
        ['F-AG10499 (WorldFish)', 3533],
        ['D-200287 (ICARDA)', 3520],
        // Second nested-owner case: the owner label is `Bioversity (Alliance)`.
        ['B-A1585 (Bioversity (Alliance))', 3458],
        ['A-AG10173 (AfricaRice)', 3409],
      ])('P3 real: "%s" binds link row %i', (text, linkId) => {
        expect(matchProjectTaggedText(text, r34792)).toEqual(match(linkId));
      });

      it('a code never matches a full_name by prefix: only the exact short_name binds', () => {
        // On PROD the full_name of 3504 and 3489 starts with the code. SYNTHETIC decoy (not from
        // PROD): a second row whose short_name merely STARTS with `N-341007` must not join in.
        const withPrefixDecoy: ProjectLink[] = [
          ...r34792,
          { id: 9105, projectId: 9105, shortName: 'N-3410070' },
        ];
        expect(
          matchProjectTaggedText('N-341007 (IFPRI)', withPrefixDecoy),
        ).toEqual(match(3504));
        expect(
          matchProjectTaggedText('M-C0042 (CIMMYT)', withPrefixDecoy),
        ).toEqual(match(3489));
      });

      it('the decoy short_names bind their own rows and never each other', () => {
        expect(matchProjectTaggedText('A-AG10179 (CIAT)', r34792)).toEqual(
          match(9101),
        );
        expect(matchProjectTaggedText('L-BMG029 (ILRI)', r34792)).toEqual(
          match(9103),
        );
        expect(matchProjectTaggedText('T-PJ-004113 (IITA)', r34792)).toEqual(
          match(9104),
        );
      });

      it('a code from another result is none', () => {
        expect(matchProjectTaggedText('D-200385 (ICARDA)', r34792)).toEqual(
          NONE,
        );
      });

      it('C3 real: the bare center text "IITA" binds its only center link', () => {
        // results_center 55789, center_id CENTER-11, active. The acronym is NOT in the data we
        // received (it comes from clarisa_center); the fixture ASSUMES IITA.
        const centers: CenterLink[] = [
          { id: 55789, centerCode: 'CENTER-11', acronym: 'IITA' },
        ];
        expect(matchCenterTaggedText('IITA', centers)).toEqual(match(55789));
        expect(matchCenterTaggedText('CENTER-11', centers)).toEqual(
          match(55789),
        );
      });
    });

    describe('other PROD results (P3)', () => {
      // `rNNNNN` numbers as received; whether they are internal ids or result codes was not
      // stated, and the matcher never reads them. The link ROW ids (`id`) are placeholders: the
      // sample gave `project_id = short_name`, not row ids.
      const r34640: ProjectLink[] = [
        { id: 9001, projectId: 1030, shortName: 'S-YBH01' },
        { id: 9002, projectId: 1058, shortName: 'S-YOR30' },
      ];
      const r35225: ProjectLink[] = [
        { id: 9011, projectId: 390, shortName: 'C-A511' },
        { id: 9012, projectId: 397, shortName: 'C-A532' },
      ];
      const r35223: ProjectLink[] = [
        { id: 9021, projectId: 390, shortName: 'C-A511' },
        { id: 9022, projectId: 397, shortName: 'C-A532' },
        { id: 9023, projectId: 1030, shortName: 'S-YBH01' },
      ];

      it('r34640: "S-YOR30 (ICRISAT)" binds the S-YOR30 link, not S-YBH01', () => {
        expect(matchProjectTaggedText('S-YOR30 (ICRISAT)', r34640)).toEqual(
          match(9002),
        );
      });
      it('r35225, r35224, r35223: the nested owner "C-A511 (CIAT (Alliance))" binds the C-A511 link', () => {
        expect(
          matchProjectTaggedText('C-A511 (CIAT (Alliance))', r35225),
        ).toEqual(match(9011));
        expect(
          matchProjectTaggedText('C-A511 (CIAT (Alliance))', r35223),
        ).toEqual(match(9021));
      });
      it('r35223, r35222: "D-200385 (ICARDA)" is absent from the result links, so none', () => {
        expect(matchProjectTaggedText('D-200385 (ICARDA)', r35223)).toEqual(
          NONE,
        );
        expect(matchProjectTaggedText('D-200385 (ICARDA)', r35225)).toEqual(
          NONE,
        );
      });
    });

    it.todo(
      'P1 real sample: stored text and the linked clarisa_projects.short_name',
    );
    it.todo(
      'P2 real sample: stored text and the linked clarisa_projects.short_name',
    );
    it.todo(
      'P4 real sample: stored text and the linked clarisa_projects.short_name',
    );
    it.todo(
      'P5 real sample: stored text and the linked clarisa_projects.short_name',
    );
    it.todo(
      'P6 real sample: stored text and the linked clarisa_projects.short_name',
    );
    it.todo(
      'fallback "project <id>" real sample: stored text and the link project_id',
    );
  });
});
