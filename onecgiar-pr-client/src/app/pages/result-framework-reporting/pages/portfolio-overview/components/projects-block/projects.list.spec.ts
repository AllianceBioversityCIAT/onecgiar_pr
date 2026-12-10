// @akili-spec changes/itsm-2153-portfolio-overview-adjustments/w1w2-contributing-projects-detail
import { PortfolioBilateralProjectListItem } from '../../../../../../shared/interfaces/portfolio-bilateral-projects.interface';
import { resultUrl } from '../results-detail/results-detail.rows';
import { listRowView, projectsExportFileName, projectsForKpi, ProjectsListLabels, toProjectsSheet } from './projects.list';

const labels: ProjectsListLabels = {
  sheetMapped: 'Mapped projects',
  sheetWithW3: 'With W3 results',
  sheetW1w2: 'Contributing W1W2',
  unassigned: 'Unassigned',
  none: 'None',
  noStatus: 'No status',
  noLiveResults: 'No live W1/W2 results',
  yes: 'Yes',
  no: 'No',
  headers: {
    projectCode: 'Project code',
    projectName: 'Project name',
    ownerCenter: 'Owner Center',
    programs: 'P/As',
    hasBilateral: 'Has W3/Bilateral results',
    hasW1w2: 'Contributes to W1/W2',
    resultCode: 'Result code',
    title: 'Title',
    leadProgram: 'Lead P/A',
    status: 'Status',
    link: 'Link'
  }
};
const ctx = { versionId: 36, origin: 'https://x' };

const item = (over: Partial<PortfolioBilateralProjectListItem>): PortfolioBilateralProjectListItem => ({
  id: 1,
  code: 'P1',
  name: 'Project one',
  ownerCenter: { code: 'CENTER-1', acronym: 'AAA' },
  programCodes: ['SP01', 'SP02'],
  hasBilateral: false,
  hasW1w2: false,
  w1w2Results: [],
  ...over
});

// 4 items, 2 contributing to W1/W2 (one with 2 results, one whose results could not be read), 2 with bilateral.
const fixture: PortfolioBilateralProjectListItem[] = [
  item({
    id: 1,
    code: 'P1',
    hasW1w2: true,
    hasBilateral: true,
    w1w2Results: [
      { resultCode: 101, title: 'Res A', leadProgramCode: 'SP01', statusName: 'Submitted' },
      { resultCode: 102, title: 'Res B', leadProgramCode: null, statusName: null }
    ]
  }),
  item({ id: 2, code: 'P2', hasW1w2: true, w1w2Results: [] }),
  item({ id: 3, code: 'P3', ownerCenter: null, programCodes: [] }),
  item({ id: 4, code: 'P4', hasBilateral: true })
];

describe('projects.list', () => {
  describe('projectsForKpi', () => {
    it('mapped returns every item', () => expect(projectsForKpi(fixture, 'mapped').map(p => p.id)).toEqual([1, 2, 3, 4]));
    it('withBilateral keeps hasBilateral only', () => expect(projectsForKpi(fixture, 'withBilateral').map(p => p.id)).toEqual([1, 4]));
    it('w1w2 keeps hasW1w2 only (4 items, 2 contributing)', () => expect(projectsForKpi(fixture, 'w1w2').map(p => p.id)).toEqual([1, 2]));
  });

  describe('listRowView', () => {
    it('applies the fallbacks for owner, lead P/A and status', () => {
      const row = listRowView(fixture[2], ctx, labels);
      expect(row.ownerCenter).toBe('Unassigned');
      expect(row.programs).toBe('');
      const r = listRowView(fixture[0], ctx, labels).results;
      expect(r[1].leadProgram).toBe('None');
      expect(r[1].status).toBe('No status');
      expect(r[0].leadProgram).toBe('SP01');
      expect(r[0].status).toBe('Submitted');
    });
    it('uses the acronym, falling back to the code, and joins P/As', () => {
      expect(listRowView(fixture[0], ctx, labels).ownerCenter).toBe('AAA');
      expect(listRowView(item({ ownerCenter: { code: 'CENTER-9', acronym: null } }), ctx, labels).ownerCenter).toBe('CENTER-9');
      expect(listRowView(fixture[0], ctx, labels).programs).toBe('SP01, SP02');
    });
    it('flags a contributing project without readable results', () => {
      expect(listRowView(fixture[1], ctx, labels).noLiveResults).toBe(true);
      expect(listRowView(fixture[0], ctx, labels).noLiveResults).toBe(false);
      expect(listRowView(fixture[3], ctx, labels).noLiveResults).toBe(false);
    });
    it('links every result through resultUrl with the context', () => {
      expect(listRowView(fixture[0], ctx, labels).results[0].url).toBe(resultUrl(101, 36, 'https://x'));
    });
  });

  describe('toProjectsSheet w1w2', () => {
    const sheet = toProjectsSheet(projectsForKpi(fixture, 'w1w2'), 'w1w2', ctx, labels);
    it('writes one row per (project, result) with the project columns repeated', () => {
      const p1 = sheet.rows.filter(r => r.projectCode === 'P1');
      expect(p1.length).toBe(2);
      expect(p1.map(r => (r.resultCode as { text: string }).text)).toEqual(['101', '102']);
      expect(p1[1].projectName).toBe('Project one');
    });
    it('keeps a project without results as one row with empty result cells', () => {
      const p2 = sheet.rows.filter(r => r.projectCode === 'P2');
      expect(p2.length).toBe(1);
      expect(p2[0].resultCode).toBe('');
      expect(p2[0].title).toBe(labels.noLiveResults);
      expect(p2[0].link).toBe('');
      expect(sheet.rows.length).toBe(3);
    });
    it('writes None and No status, never null', () => {
      const row = sheet.rows.find(r => (r.resultCode as { text: string }).text === '102');
      expect(row?.leadProgram).toBe('None');
      expect(row?.status).toBe('No status');
    });
    it('makes the result code cell itself a hyperlink to the screen URL (WCP-S-4.1)', () => {
      expect(sheet.rows[0].resultCode).toEqual({ text: '101', hyperlink: resultUrl(101, 36, 'https://x') });
    });
    it('links through resultUrl with the context version', () => {
      expect(sheet.rows[0].link).toBe(resultUrl(101, 36, 'https://x'));
      expect(sheet.linkKeys).toEqual(['link']);
      expect(sheet.name).toBe('Contributing W1W2');
    });
  });

  describe('toProjectsSheet mapped / withBilateral', () => {
    it('writes one row per project with joined P/As and Yes/No', () => {
      const sheet = toProjectsSheet(fixture, 'mapped', ctx, labels);
      expect(sheet.rows.length).toBe(4);
      expect(sheet.rows[0]).toEqual({
        projectCode: 'P1',
        projectName: 'Project one',
        ownerCenter: 'AAA',
        programs: 'SP01, SP02',
        hasBilateral: 'Yes',
        hasW1w2: 'Yes'
      });
      expect(sheet.rows[2].ownerCenter).toBe('Unassigned');
      expect(sheet.rows[2].hasBilateral).toBe('No');
      expect(sheet.name).toBe('Mapped projects');
      expect(sheet.columns.map(c => c.header)).toEqual(['Project code', 'Project name', 'Owner Center', 'P/As', 'Has W3/Bilateral results', 'Contributes to W1/W2']);
    });
    it('names the withBilateral sheet from its own label', () => {
      expect(toProjectsSheet(projectsForKpi(fixture, 'withBilateral'), 'withBilateral', ctx, labels).name).toBe('With W3 results');
    });
  });

  describe('projectsExportFileName', () => {
    const d = new Date(2026, 11, 10);
    it('uses the kpi slug, the phase year and the local date', () => {
      expect(projectsExportFileName('mapped', 2026, d)).toBe('PRMS_w3_projects_mapped_2026_2026-12-10.xlsx');
      expect(projectsExportFileName('withBilateral', 2026, d)).toBe('PRMS_w3_projects_with_w3_results_2026_2026-12-10.xlsx');
      expect(projectsExportFileName('w1w2', 2026, d)).toBe('PRMS_w3_projects_contributing_w1w2_2026_2026-12-10.xlsx');
    });
  });
});
