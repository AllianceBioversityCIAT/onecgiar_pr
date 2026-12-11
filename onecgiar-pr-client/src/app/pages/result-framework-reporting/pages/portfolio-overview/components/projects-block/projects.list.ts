// @akili-spec changes/itsm-2153-portfolio-overview-adjustments/w1w2-contributing-projects-detail
// Pure builders for the W3/Bilateral projects list and its Excel export (WCP-R-2, WCP-R-4). No Angular. The caller passes
// the list response, the link context and the copy strings, so the screen and the file cannot drift (same `resultUrl`).
import type { ExcelSheetSpec } from '../../../../../../shared/services/export-tables.service';
import { PortfolioBilateralProjectListItem } from '../../../../../../shared/interfaces/portfolio-bilateral-projects.interface';
import { resultUrl } from '../results-detail/results-detail.rows';

/** The three KPIs of the block that open a list. */
export type ProjectsKpi = 'mapped' | 'withBilateral' | 'w1w2';

/** Link inputs: `versionId` is the list response's version, `origin` the page origin (design section 9). */
export interface ProjectsListContext {
  versionId: number | string | null | undefined;
  origin: string;
}

/** Copy the builders need (the block passes `PORTFOLIO_OVERVIEW_COPY.projects`); keys of `headers` are the column keys. */
export interface ProjectsListLabels {
  sheetMapped: string;
  sheetWithW3: string;
  sheetW1w2: string;
  unassigned: string;
  none: string;
  noStatus: string;
  noLiveResults: string;
  yes: string;
  no: string;
  headers: Record<string, string>;
}

export interface ProjectsListResultView {
  resultCode: number;
  title: string;
  leadProgram: string;
  status: string;
  url: string;
}

export interface ProjectsListRowView {
  id: number;
  code: string;
  name: string;
  ownerCenter: string;
  programs: string;
  hasBilateral: boolean;
  hasW1w2: boolean;
  results: ProjectsListResultView[];
  /** A contributing project whose results could not be read (J-8): the screen shows "No live W1/W2 results". */
  noLiveResults: boolean;
}

/** The projects behind a KPI: `mapped` = all, `withBilateral` = `hasBilateral`, `w1w2` = `hasW1w2`. */
export function projectsForKpi(items: readonly PortfolioBilateralProjectListItem[], kpi: ProjectsKpi): PortfolioBilateralProjectListItem[] {
  if (kpi === 'withBilateral') return items.filter(p => p.hasBilateral);
  if (kpi === 'w1w2') return items.filter(p => p.hasW1w2);
  return [...items];
}

const programsText = (item: PortfolioBilateralProjectListItem): string => item.programCodes.join(', ');

const ownerText = (item: PortfolioBilateralProjectListItem, labels: ProjectsListLabels): string =>
  item.ownerCenter ? item.ownerCenter.acronym || item.ownerCenter.code : labels.unassigned;

/** WCP-S-2.1 / S-2.2 row content with the fallbacks (Unassigned, None, No status). */
export function listRowView(item: PortfolioBilateralProjectListItem, ctx: ProjectsListContext, labels: ProjectsListLabels): ProjectsListRowView {
  return {
    id: item.id,
    code: item.code ?? '',
    name: item.name ?? '',
    ownerCenter: ownerText(item, labels),
    programs: programsText(item),
    hasBilateral: item.hasBilateral,
    hasW1w2: item.hasW1w2,
    results: item.w1w2Results.map(r => ({
      resultCode: r.resultCode,
      title: r.title ?? '',
      leadProgram: r.leadProgramCode ?? labels.none,
      status: r.statusName ?? labels.noStatus,
      url: resultUrl(r.resultCode, ctx.versionId, ctx.origin)
    })),
    noLiveResults: item.hasW1w2 && item.w1w2Results.length === 0
  };
}

const col = (labels: ProjectsListLabels, key: string, width: number) => ({ header: labels.headers[key], key, width });

const yesNo = (value: boolean, labels: ProjectsListLabels): string => (value ? labels.yes : labels.no);

/**
 * WCP-S-4.1: W1/W2 is one row per (project, result), a project with no readable result is still one row with empty
 * result cells. WCP-S-4.2: mapped / with-W3 is one row per project with Yes/No.
 */
export function toProjectsSheet(
  items: readonly PortfolioBilateralProjectListItem[],
  kpi: ProjectsKpi,
  ctx: ProjectsListContext,
  labels: ProjectsListLabels
): ExcelSheetSpec {
  if (kpi === 'w1w2') {
    const rows: Record<string, unknown>[] = [];
    for (const item of items) {
      const view = listRowView(item, ctx, labels);
      const project = { projectCode: view.code, projectName: view.name, ownerCenter: view.ownerCenter, programs: view.programs };
      if (view.noLiveResults) {
        rows.push({ ...project, resultCode: '', title: labels.noLiveResults, leadProgram: '', status: '', link: '' });
        continue;
      }
      for (const r of view.results) {
        // exceljs writes a { text, hyperlink } value as given, so the result code cell itself is the link (WCP-S-4.1).
        rows.push({ ...project, resultCode: { text: String(r.resultCode), hyperlink: r.url }, title: r.title, leadProgram: r.leadProgram, status: r.status, link: r.url });
      }
    }
    return {
      name: labels.sheetW1w2,
      columns: [
        col(labels, 'projectCode', 14),
        col(labels, 'projectName', 48),
        col(labels, 'ownerCenter', 16),
        col(labels, 'programs', 24),
        col(labels, 'resultCode', 14),
        col(labels, 'title', 60),
        col(labels, 'leadProgram', 14),
        col(labels, 'status', 18),
        col(labels, 'link', 60)
      ],
      linkKeys: ['link'],
      rows
    };
  }
  return {
    name: kpi === 'withBilateral' ? labels.sheetWithW3 : labels.sheetMapped,
    columns: [
      col(labels, 'projectCode', 14),
      col(labels, 'projectName', 48),
      col(labels, 'ownerCenter', 16),
      col(labels, 'programs', 24),
      col(labels, 'hasBilateral', 24),
      col(labels, 'hasW1w2', 22)
    ],
    rows: items.map(item => ({
      projectCode: item.code ?? '',
      projectName: item.name ?? '',
      ownerCenter: ownerText(item, labels),
      programs: programsText(item),
      hasBilateral: yesNo(item.hasBilateral, labels),
      hasW1w2: yesNo(item.hasW1w2, labels)
    }))
  };
}

const KPI_SLUG: Record<ProjectsKpi, string> = { mapped: 'mapped', withBilateral: 'with_w3_results', w1w2: 'contributing_w1w2' };

const pad = (n: number): string => String(n).padStart(2, '0');

/** WCP-S-4.3: `PRMS_w3_projects_<kpi-slug>_<phaseYear>_<YYYY-MM-DD>.xlsx`, local date. */
export function projectsExportFileName(kpi: ProjectsKpi, phaseYear: number | string, date: Date): string {
  const day = `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
  return `PRMS_w3_projects_${KPI_SLUG[kpi]}_${phaseYear}_${day}.xlsx`;
}
