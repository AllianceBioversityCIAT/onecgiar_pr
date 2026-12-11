/**
 * Portfolio overview › status section — user-facing copy (client CLAUDE.md §5/§10).
 * Holds only the strings added by spec `changes/portfolio-overview-revamp/remove-rankings-status-copy`;
 * the rest of the page's template copy has not been migrated.
 */
export const PORTFOLIO_OVERVIEW_COPY = {
  // W3/Bilateral card status split (spec changes/portfolio-overview-feedback-round/cleanup-and-approved, PCA-R-3)
  w3Split: {
    submitted: 'Submitted',
    approved: 'Approved',
    editing: 'Editing',
    'in-qa': 'Quality Assessed',
    rejected: 'Rejected',
    discontinued: 'Discontinued'
  },
  statusTitle: 'Portfolio Results Reporting Status',
  statusSubtitle: 'All W1/W2 and W3/Bilateral results reported in this phase, by status',
  statusTableCaption: 'Portfolio Results Reporting Status breakdown',
  statusGuideLink: 'What do these statuses mean?',
  opensInNewTab: '(opens in a new tab)',
  rejectedHint: 'Applies to W3/Bilateral results only',
  // Typology view (spec changes/portfolio-overview-revamp/typology-view)
  typologyTitle: 'Results by typology',
  typologySubtitle: 'All results reported in this phase, grouped by level: Output, Outcome and Impact',
  levelOutput: 'Output',
  levelOutcome: 'Outcome',
  levelImpact: 'Impact',
  levelUnclassified: 'Unclassified',
  levelEmpty: 'No results at this level',
  noType: 'No type',
  // Typology bar chart (spec changes/portfolio-typology-bar-chart, TBC-R-2, R-3, R-7)
  typologyChart: {
    bucketLabels: { submitted: 'Submitted', editing: 'Editing' },
    unclassifiedLabel: 'Unclassified',
    noProgramLabel: 'No Program / Accelerator',
    tableCaption: 'Results by Program / Accelerator, status and result type',
    tableProgramHeader: 'Program / Accelerator',
    tableStatusHeader: 'Status',
    tableTotalHeader: 'Total',
    segmentActionLabel: 'Filter the page to {program}, {bucket}, {type} ({count} results)',
    programActionLabel: 'Filter the page to {program}'
  },
  // Key of the two bars per row (INC-168045 follow-up): same bucket rule as the chart (TBC-DD-2)
  barKey: {
    ariaLabel: 'How to read the bars',
    submitted: 'Top bar: Submitted',
    submittedHint: '(every status except Editing)',
    editing: 'Bottom bar, striped: Editing',
    singleBar: 'A row with only one bar has results in only one of the two groups.',
    countsHint: 'Numbers show inside a segment when they fit; hover a row for the full breakdown.'
  },
  // "By Center" tab, view-only (TBC-R-10, TBC-DD-9): same shape as typologyChart, no action labels are used
  dimensionProgram: 'By Program / Accelerator',
  dimensionCenter: 'By Center (W3/Bilateral)',
  dimensionAriaLabel: 'Group the chart by',
  centerNote:
    'Each result is counted once, under its lead Center. The Center filter also keeps results where that Center only contributes, so other Centers can appear in this chart while it is on.',
  typologyCenterChart: {
    bucketLabels: { submitted: 'Submitted', editing: 'Editing' },
    unclassifiedLabel: 'Unclassified',
    noProgramLabel: 'No lead Center',
    tableCaption: 'W3/Bilateral results by lead Center, status and result type',
    tableProgramHeader: 'Lead Center',
    tableStatusHeader: 'Status',
    tableTotalHeader: 'Total',
    segmentActionLabel: '',
    programActionLabel: ''
  },
  // Global filters group (design 6.7); GLF-T-4 adds its keys here (spec changes/portfolio-overview-revamp/global-filters, GLF-R-7, GLF-R-9)
  filters: {
    dimensions: { program: 'Program', project: 'Project', center: 'Center', typology: 'Typology', status: 'Status', funding: 'Funding source', origin: 'Origin' },
    fundingOptions: { w1w2: 'W1/W2', bilateral: 'W3/Bilateral' },
    // Origin (spec changes/portfolio-selection-breakdown, PSB-R-1): `new` | `replicated`, the Centers block's wording.
    originOptions: { new: 'New', replicated: 'Replicated' },
    // Status option and chip label overrides (PSB-R-3, DD-2); a slot without one keeps its `PORTFOLIO_STATUS_SLOTS` label.
    statusOptionLabels: { submitted: 'Submitted / Pending review' },
    notAffected: (labels: string) => `Not affected by: ${labels}`,
    totalsWholePortfolio: 'Totals cover the whole portfolio',
    // Filter bar (GLF-T-4, design 6.4 / 6.7)
    barLabel: 'Portfolio filters',
    clearAll: 'Clear all',
    noResults: 'No results match these filters.',
    count: (shown: string, total: string) => `${shown} of ${total} results`,
    countAll: (total: string, n: number) => (n === 1 ? `${total} result` : `${total} results`),
    applying: 'Applying filters…',
    remove: (label: string) => `Remove ${label}`,
    selectedCount: (n: number) => `${n} selected`,
    searchPlaceholder: (label: string) => `Search ${label.toLowerCase()}`,
    searchLabel: (label: string) => `Search ${label}`,
    noMatches: 'No matches',
    levelAll: (label: string) => `All ${label} types`,
    mapLoading: 'Loading the Project and Center filters…',
    mapError: 'The Project and Center filters are unavailable right now.',
    retry: 'Retry',
    hintLoading: 'Available when the Project and Center data has loaded',
    hintError: 'Unavailable right now. Use Retry.',
    droppedNotice: 'Your Project and Center selection was removed because their data could not be loaded.',
    sheetTrigger: (n: number) => (n > 0 ? `Filters (${n})` : 'Filters'),
    sheetTitle: 'Filters',
    activeChips: 'Active filters',
    showResults: (n: number) => (n === 1 ? 'Show 1 result ↓' : `Show ${n} results ↓`)
  },
  // Progress against ToC KPIs (spec changes/portfolio-overview-revamp/toc-kpi-progress, TKP-R-4..7)
  tocKpi: {
    title: 'Progress against ToC KPIs',
    subtitle: (year: string) =>
      `KPIs covered by at least one W1/W2 result in QA or Submitted status, out of the KPIs with a target in each Program's Theory of Change for ${year}`,
    summaryLabel: 'All Programs and Accelerators',
    splitLine: (outputs: { covered: number; total: number }, outcomes: { covered: number; total: number }) =>
      `Outputs ${outputs.covered} / ${outputs.total} · Outcomes ${outcomes.covered} / ${outcomes.total}`,
    noKpis: 'No ToC KPIs in this phase',
    // KPIs without a target are excluded from the figures and disclosed (spec toc-kpi-no-target-disclosure, TND-R-2..R-3)
    excludesNoTarget: (n: number) => (n === 1 ? 'excludes 1 KPI with no target set' : `excludes ${n} KPIs with no target set`),
    noTargetOnly: (n: number) => `No KPIs with a target · ${n} with no target set`,
    empty: 'No ToC KPIs are defined for this phase yet.',
    emptyNoTarget: (n: number) => `No ToC KPIs have a target for this phase yet · ${n} with no target set`,
    error: 'Progress against ToC KPIs could not be loaded right now.',
    retry: 'Retry',
    loading: 'Loading progress against ToC KPIs',
    barLabel: (percent: number, covered: number, total: number) => `${percent}% — ${covered} of ${total} KPIs covered`,
    openProgramme: (name: string) => `Open the Results tab of ${name}`
  },
  // W3/Bilateral projects (spec changes/portfolio-overview-revamp/w3-projects-section, WPS-R-4..R-9)
  projects: {
    title: 'W3/Bilateral projects',
    subtitle: (year: string | number) =>
      `Projects mapped to a Program or Accelerator for ${year}. Per Program/Accelerator, "With W3/Bilateral results" counts the projects whose W3/Bilateral results name it as primary or contributing.`,
    centerSubtitle: (year: string | number) => `Projects mapped to a Program or Accelerator for ${year}, grouped by the Center that leads each project.`,
    kpiMapped: 'Mapped projects',
    kpiWithBilateral: 'With W3/Bilateral results',
    kpiW1w2: 'Contributing to W1/W2',
    percentOfMapped: (percent: string) => `${percent}% of mapped`,
    tabProgram: 'By P/A',
    tabCenter: 'By Center',
    dimensionAriaLabel: 'Group the projects by',
    viewChart: 'Chart',
    viewTable: 'Table',
    viewAriaLabel: 'Show the projects as',
    multiProgramCaption:
      'A project counts under every P/A it is mapped to and every P/A its results name, so a P/A can show more projects with results than mapped projects, and the bars add up to more than the total.',
    footnote: (n: number) =>
      n === 1
        ? '1 project has W3/Bilateral results but no approved P/A mapping, so it is not counted.'
        : `${n} projects have W3/Bilateral results but no approved P/A mapping, so they are not counted.`,
    unassigned: 'Unassigned',
    empty: (year: string | number) => `No W3/Bilateral projects are mapped to a Program for ${year} yet.`,
    error: 'W3/Bilateral projects could not be loaded right now.',
    retry: 'Retry',
    loading: 'Loading W3/Bilateral projects',
    colProgram: 'Program / Accelerator',
    colCenter: 'Center',
    totalLabel: 'Total',
    tableCaptionProgram: 'W3/Bilateral projects by Program / Accelerator',
    tableCaptionCenter: 'W3/Bilateral projects by Center',
    // Projects behind each KPI (spec changes/itsm-2153-portfolio-overview-adjustments/w1w2-contributing-projects-detail, WCP-T-3)
    kpiW1w2Help: 'Discontinued W1/W2 results are not counted',
    listHeading: (kpi: string, n: number) => `${kpi}: ${n} ${n === 1 ? 'project' : 'projects'}`,
    listLoading: 'Loading the projects',
    listError: 'The projects could not be loaded right now.',
    listRetry: 'Retry',
    listEmpty: 'No projects for this figure',
    showAll: (n: number) => `Show all (${n})`,
    ownerCenterLabel: 'Owner Center',
    programsLabel: 'P/A',
    leadProgramLabel: 'Lead P/A',
    chipW3: 'W3/Bilateral results',
    chipW1w2: 'W1/W2',
    noStatus: 'No status',
    none: 'None',
    noLiveResults: 'No live W1/W2 results',
    yes: 'Yes',
    no: 'No',
    exportLabel: 'Export to Excel',
    exporting: 'Exporting…',
    sheetMapped: 'Mapped projects',
    sheetWithW3: 'With W3 results',
    sheetW1w2: 'Contributing to W1-W2',
    headers: {
      projectCode: 'Project code',
      projectName: 'Project name',
      ownerCenter: 'Owner Center',
      programs: 'Programs / Accelerators',
      hasBilateral: 'With W3/Bilateral results',
      hasW1w2: 'Contributing to W1/W2',
      resultCode: 'Result code',
      title: 'Result title',
      leadProgram: 'Lead P/A',
      status: 'Status',
      link: 'Link'
    }
  },
  // Contribution requests by P/A (spec changes/portfolio-overview-feedback-round/contribution-requests-by-pa, CRP-R-2..R-6)
  contributions: {
    title: 'Contribution requests by Program/Accelerator',
    subtitle:
      'Requests between Programs/Accelerators to contribute to a result. Only Programs/Accelerators send and answer them; W3/Bilateral projects and Centers do not receive requests and need no action. Pending = not answered yet.',
    kpiPending: 'Pending',
    kpiAccepted: 'Accepted',
    kpiDeclined: 'Declined',
    colProgram: 'Program / Accelerator',
    colReceived: 'Received',
    colSent: 'Sent',
    colExpand: 'Pending requests',
    pending: 'Pending',
    accepted: 'Accepted',
    declined: 'Declined',
    tableCaption: 'Contribution requests received and sent by each Program / Accelerator, by status',
    expandLabel: (code: string) => `Show the pending requests of ${code}`,
    collapseLabel: (code: string) => `Hide the pending requests of ${code}`,
    rowEmpty: 'No pending requests',
    allPending: (n: number) => `All pending (${n})`,
    hideAllPending: (n: number) => `Hide all pending (${n})`,
    allPendingEmpty: 'No pending requests',
    listCaption: 'Pending contribution requests, oldest first',
    colResult: 'Result',
    colTitle: 'Title',
    colFromTo: 'From to',
    colRequested: 'Requested',
    colWaiting: 'Waiting',
    noDate: 'No date',
    noCode: 'None',
    days: (n: number) => (n === 1 ? '1 day' : `${n} days`),
    openResult: (code: number | string) => `Open result ${code} in a new tab`,
    empty: 'No contribution requests in this phase',
    noMatch: 'No Program/Accelerator matches the filter',
    phaseLabel: 'Phase',
    error: 'Contribution requests could not be loaded right now.',
    retry: 'Retry',
    loading: 'Loading contribution requests',
    // Excel export (spec changes/itsm-2153-portfolio-overview-adjustments/contribution-requests-export, CRX-R-1..R-3)
    exportLabel: 'Export to Excel',
    exporting: 'Exporting…',
    sheetPrograms: 'By Program-Accelerator',
    sheetPending: 'Pending requests',
    headers: {
      code: 'Program / Accelerator',
      shortName: 'Short name',
      receivedPending: 'Received - Pending',
      receivedAccepted: 'Received - Accepted',
      receivedDeclined: 'Received - Declined',
      sentPending: 'Sent - Pending',
      sentAccepted: 'Sent - Accepted',
      sentDeclined: 'Sent - Declined',
      resultCode: 'Result',
      title: 'Title',
      requestedBy: 'Requested by',
      requestedTo: 'Requested to',
      requestedDate: 'Requested date',
      daysWaiting: 'Days waiting',
      link: 'Link'
    }
  },
  // Selection breakdown (spec changes/portfolio-selection-breakdown, PSB-R-4)
  breakdown: {
    title: 'Selection breakdown',
    note: 'W3/Bilateral results are counted under the Center that owns each linked project. A result linked to projects of two Centers counts under both.',
    centersHeading: 'By project owner Center',
    projectsHeading: 'By project',
    programsHeading: 'By lead Program / Accelerator',
    distinctProjects: (n: number) => (n === 1 ? '1 distinct project' : `${n} distinct projects`),
    empty: 'No W3/Bilateral results in this selection.',
    loading: 'Loading the breakdown',
    unavailable: 'Unavailable',
    showAll: (n: number) => `Show all (${n})`,
    showFewer: 'Show fewer',
    noOwnerCenter: 'No owner Center',
    noProject: 'No project',
    noLeadProgram: 'No lead P/A'
  },
  // Results detail (spec changes/portfolio-overview-revamp/filtered-detail-export, FDE-R-1..R-10)
  detail: {
    title: 'Results detail',
    count: (n: number) => (n === 1 ? '1 result' : `${n} results`),
    countOf: (matching: number, total: number) => `${matching} of ${total} results`,
    searchLabel: 'Search results by code or title',
    searchPlaceholder: 'Search by code or title',
    exportLabel: 'Export to Excel',
    exporting: 'Exporting…',
    partial: (n: number) => `Showing the first ${n} results the page loaded; the export has the same rows.`,
    loading: 'Loading the results detail',
    noResults: 'No results match this search',
    clearSearch: 'Clear search',
    tableCaption: 'Results of the current selection',
    opensInNewTab: '(opens in new tab)',
    // Filters dropdown in the toolbar (spec changes/portfolio-rejection-reason-export, PRE-R-1..R-6)
    filters: {
      label: 'Filters',
      triggerName: (n: number) => (n > 0 ? `Filters, ${n} selected` : 'Filters'),
      funding: 'Funding',
      status: 'Status',
      origin: 'Origin',
      hint: 'These filters also filter the whole page.',
      clear: 'Clear'
    },
    sortBy: (column: string) => `Sort by ${column}`,
    previous: 'Previous page',
    next: 'Next page',
    pagination: 'Results pages',
    range: (from: number, to: number, total: number) => `${from}–${to} of ${total}`,
    columns: {
      code: 'Code',
      title: 'Title',
      type: 'Type',
      level: 'Level',
      program: 'P/A',
      source: 'Source',
      status: 'Status',
      origin: 'Origin',
      leadCenter: 'Lead Center',
      contributingCenters: 'Contributing Centers',
      projects: 'Projects',
      phase: 'Phase'
    }
  }
} as const;
