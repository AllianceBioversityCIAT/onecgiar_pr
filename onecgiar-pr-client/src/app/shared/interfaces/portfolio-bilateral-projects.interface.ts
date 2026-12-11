// @akili-spec changes/portfolio-overview-revamp/w3-projects-section (WPS-T-3)

/** The three counts shared by `totals`, every `byProgram` item and every `byCenter` item. */
export interface ProjectCounts {
  mapped: number;
  withBilateralResults: number;
  w1w2Contributors: number;
}

/** One Program or Accelerator of the open portfolio (unordered on the wire; zeros included). */
export interface ProjectsByProgram extends ProjectCounts {
  code: string;
  shortName: string;
  name: string;
}

/** One owning Center (only mapped > 0); `code` is `null` for the Unassigned bucket. */
export interface ProjectsByCenter extends ProjectCounts {
  code: string | null;
  acronym: string | null;
  name: string | null;
}

/** `response` of GET api/results-framework-reporting/portfolio/bilateral-projects. */
export interface PortfolioBilateralProjects {
  versionId: number;
  phaseName: string | null;
  phaseYear: number;
  totals: ProjectCounts;
  byProgram: ProjectsByProgram[];
  byCenter: ProjectsByCenter[];
  /** Projects with W3/Bilateral results but no approved P/A mapping (not counted anywhere else). */
  unmappedWithBilateralResults: number;
}

// @akili-spec changes/itsm-2153-portfolio-overview-adjustments/w1w2-contributing-projects-detail (WCP-T-2)

/** Owner Center of a listed project (`acronym` is `null` when the code has no Center row). */
export interface BilateralProjectListOwnerCenter {
  code: string;
  acronym: string | null;
}

/** One live W1/W2 result linked to a listed project. */
export interface BilateralProjectListW1w2Result {
  resultCode: number;
  title: string | null;
  leadProgramCode: string | null;
  statusName: string | null;
}

/** One mapped project of the phase. */
export interface PortfolioBilateralProjectListItem {
  id: number;
  code: string | null;
  name: string | null;
  ownerCenter: BilateralProjectListOwnerCenter | null;
  programCodes: string[];
  hasBilateral: boolean;
  hasW1w2: boolean;
  /** Empty when `hasW1w2` is false (or when the results could not be read). */
  w1w2Results: BilateralProjectListW1w2Result[];
}

/** `response` of GET api/results-framework-reporting/portfolio/bilateral-projects/list. */
export interface PortfolioBilateralProjectList {
  versionId: number;
  phaseYear: number;
  projects: PortfolioBilateralProjectListItem[];
}
