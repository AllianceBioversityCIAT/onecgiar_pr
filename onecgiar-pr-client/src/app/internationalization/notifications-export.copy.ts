// @akili-spec notifications/notifications-excel-export (NEX-T-4, NEX-R-1)
/**
 * Notifications "Export to Excel" — centralized user-facing copy (NFR i18n). The component and its
 * spec import this constant instead of typing literals.
 */
export const NOTIFICATIONS_EXPORT_COPY = {
  /** The button label (also its accessible name). */
  label: 'Export to Excel',
  /** Shown while the export request is in flight. */
  exporting: 'Exporting...',
  /** NEX-R-1: tooltip on the disabled button when no phase is selected. */
  noPhaseTooltip: 'Select a phase to export its notifications',
  /** NEX-R-1: error toast text; no file is downloaded. */
  errorToast: 'The notifications export could not be generated. Please try again',
  /** Name of the one worksheet (NEX-R-3). */
  sheetName: 'Notifications',
  /** `PRMS_Notifications_<phase name>_<YYYY-MM-DD>.xlsx` (NEX-R-1). */
  fileName: (phaseName: string, isoDate: string): string => `PRMS_Notifications_${phaseName}_${isoDate}.xlsx`
} as const;
