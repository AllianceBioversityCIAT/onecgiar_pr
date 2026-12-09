// @akili-spec bilateral/ai-processing-queue (AIQ-T-7, AIQ-T-8)
/**
 * Bilateral "AI processes" queue — centralized user-facing copy (NFR i18n), mirroring
 * `bilateral-manual-create.copy.ts`'s shape (a plain exported const, grouped by surface, functions
 * for templated strings). `AIQ-T-8` extends this same object with the drawer/job-card strings —
 * keep it one object others can add sections to, never split it.
 *
 * `AIQ-T-8` attempt 2 (a11y + spec review): every card/drawer string moved in here, including the
 * stage labels, the "(estimated)" suffix, "text notes", the live-region "moved to" sentence, the
 * still-running "Checking every 30 seconds" line and the retrying explanation/last-error prefix.
 * `waitReasonCopy`'s own three strings stay in `bilateral-ai-job.model.ts` (that function IS the
 * copy source for wait reasons — the fix was making the card CALL it instead of duplicating its
 * `switch` inline, not moving those strings a second time).
 */

export const BILATERAL_AI_PROCESSES_COPY = {
  /** `ai-processes-trigger` (`AIQ-T-9`, `AIQ-R-10`). Visible label stays "AI processes" in every
   * state (idle / working / done) — only the icon and badge change; the accessible name is what
   * carries the counts (`AIQ-R-10` C). */
  trigger: {
    label: 'AI processes',
    ariaIdle: 'AI processes',
    ariaWorking: (running: number, waiting: number): string => {
      const parts: string[] = [];
      if (running > 0) parts.push(`${running} running`);
      if (waiting > 0) parts.push(`${waiting} waiting`);
      return `AI processes: ${parts.join(', ')}`;
    },
    ariaDone: (unseen: number): string => `AI processes: ${unseen} finished`,
  },
  /** `bilateral-ai-upload`'s post-submit confirmation card (`AIQ-R-7` B). */
  confirmation: {
    title: (project: string): string => `${project} was added to the AI queue`,
    subtitle: 'It keeps running in the background — you can keep reporting while it works.',
    openAiProcesses: 'Open AI processes',
    chooseAnotherProject: 'Choose another project',
  },
  /** The action toast fired on the same 202 (`AIQ-R-7` B "a toast confirms with a View action"). */
  toast: {
    summary: (project: string): string => `${project} was added to the AI queue`,
    detail: "We'll notify you when it finishes. You can keep working in the meantime.",
    viewAction: 'View',
  },
  // @akili-spec bilateral/ai-web-link-sources (AWL-T-7, AWL-R-1, AWL-R-6, AWL-R-15)
  /** `bilateral-ai-upload` "Web links" block. `reasons` is keyed by the server's refusal category
   * (`AWL-R-6`); the client never invents a reason, it only renders the one the server sent. */
  webLinks: {
    heading: 'Web links',
    hint: (max: number): string => `Each link counts as one of your ${max} sources. Only public pages with readable text can be used.`,
    inputLabel: 'Add a web link',
    inputPlaceholder: 'https://example.org/report',
    addButton: 'Add',
    listLabel: 'Added web links',
    removeLabel: (url: string): string => `Remove link ${url}`,
    added: (url: string): string => `Link added: ${url}`,
    removed: (url: string): string => `Link removed: ${url}`,
    errors: {
      empty: 'Enter a web address.',
      tooLong: (max: number): string => `The address is too long. The limit is ${max.toLocaleString('en-US')} characters.`,
      invalid: 'Enter a valid address that starts with http:// or https://.',
      duplicate: 'You already added this link.',
      limit: (max: number): string => `A maximum of ${max} sources is allowed. Remove a file, a link or the additional context to add this link.`,
    },
    /** `400 WEB_LINKS_REFUSED`: the summary above the list, then one message per failing link. */
    refusedSummary: 'Some links could not be used, so nothing was sent. Fix or remove them and try again.',
    saveAsPdf: 'You can also open the page, save it as a PDF and upload it as a file.',
    reasons: {
      invalid_address: 'This is not a valid public web address.',
      blocked_address: 'This address points to a private or restricted network and cannot be used.',
      unreachable: 'We could not open this page. It may need a login or be temporarily unavailable.',
      too_large: 'This page is too large to read.',
      unsupported_content: 'This link is not a readable web page or text document.',
      not_enough_text: 'This page has too little readable text. Pages that load their text with scripts are not supported.',
    } as Record<string, string>,
    reasonFallback: 'This link could not be used.',
    rateLimited: 'Too many link checks in a short time. Please try again in a few minutes.',
    rateLimitedTitle: 'Please try again later',
  },
  /** `ai-processes-drawer` (`AIQ-R-9`, `AIQ-R-12`). */
  drawer: {
    title: 'AI processes',
    closeLabel: 'Close AI processes',
    subtitle: 'You can keep working or leave this page. Each job finishes on its own and its results go to My drafts.',
    lanesInUse: (busy: number, total: number): string => `${busy} of ${total} lanes in use`,
    othersWaiting: (count: number): string => `${count} job${count === 1 ? '' : 's'} from other users ${count === 1 ? 'is' : 'are'} waiting`,
    groupRunning: 'Running',
    groupWaiting: 'Waiting',
    groupFinished: 'Finished',
    footer:
      "Time depends on the evidence: from about 30 seconds to a few minutes, longer with audio. You'll get a notification in the bell when each job finishes.",
    refreshError: "Couldn't refresh. Retrying…",
    emptyTitle: 'No AI processes yet',
    emptyBody: 'Upload evidence for a project and the AI will draft results for you. Jobs you start will show up here.',
    emptyCta: 'Start with evidence',
    skeletonLabel: 'Loading AI processes…',
    /** `AIQ-R-9` H live-region announcement on a group change. */
    movedTo: (label: string, group: string): string => `${label} moved to ${group}.`,
  },
  // @akili-spec bilateral/ai-draft-new-indicator (ADN-T-2)
  /** `my-draft-results` session header badge (`ADN-R-4`, DD-9): visible `label` + `sr-only` suffix. */
  drafts: {
    newBadge: {
      label: 'New',
      srSuffix: 'generated in your latest AI run',
    },
    // @akili-spec bilateral/ai-draft-spotlight (ADS-T-2, ADS-NFR-4): popover of the one-shot draft spotlight.
    // `title` takes plain text only (the spotlight service HTML-escapes it); `body` is static trusted markup.
    spotlight: {
      title: (n: number, label: string): string => `${n} new draft${n === 1 ? '' : 's'} from ${label}`,
      body: 'These are the drafts this AI run just found. Open each one with <strong>Review</strong>, then create the result or discard it.',
      button: 'Got it',
    },
  },
  /** `ai-job-card` (`AIQ-R-9` B–H, parity list `AIQ-DD-8`). */
  card: {
    elapsedLabel: 'elapsed',
    inQueueLabel: 'in queue',
    finishedLabel: 'finished',
    nextPosition: 'Next',
    aheadPosition: (n: number): string => `${n} ahead`,
    stillWorkingTitle: 'Still working',
    stillWorkingBody: "You don't need to do anything; we'll notify you.",
    /** `AIQ-DD-8` parity: "Checking every 30 seconds" on the still-running card. */
    checkingEvery30Seconds: 'Checking every 30 seconds',
    draftsReady: (n: number): string => `${n} draft${n === 1 ? '' : 's'} ready`,
    viewDrafts: (n: number): string => `View ${n} draft${n === 1 ? '' : 's'}`,
    /** "took 1 min 52 s" (mockup) — `duration` is the pre-formatted "Xm Ys"/"Ns" label. */
    took: (duration: string): string => `took ${duration}`,
    noCandidatesTitle: 'No results found in this evidence',
    noCandidatesHint: 'Try evidence that describes outputs or outcomes',
    reportManually: 'Report manually',
    tryAgain: 'Try again',
    tryAgainHint: 'Uses the same files, no re-upload',
    uploadDifferentFiles: 'Upload different files',
    attemptBadge: (attempt: number, max: number): string => `Attempt ${attempt} of ${max}`,
    expectedRangeFallback: 'This usually takes a few minutes; audio takes longer',
    expectedRange: (p25: number, p75: number): string => `Usually ${p25}–${p75} min`,
    /** `AIQ-DD-8` parity: retrying explanation + "Last error: …" (`ai-processing-panel`'s copy). */
    retryingExplanation: 'The AI service did not answer in time. Your job is queued again automatically — nothing to do.',
    lastError: (message: string): string => `Last error: ${message}`,
    /** Current-stage labels (`AIQ-R-9` B) — moved out of the template per client `CLAUDE.md` §10. */
    stage: {
      queued: 'Queued',
      uploading: 'Uploading your sources to the AI service',
      readingDocuments: 'Reading your documents',
      transcribingAudio: 'Transcribing audio',
      readingAndTranscribing: 'Reading and transcribing your sources',
      extracting: 'Extracting results',
      validating: 'Validating and mapping',
      creatingDrafts: 'Creating drafts',
    },
    /** Steps PRMS pre-sets from the source mix rather than observes (`APF-DD-1`). */
    estimatedSuffix: '(estimated)',
    /** Source-mix line fallback when neither documents nor audio are present but `hasText` is. */
    textNotes: 'text notes',
    /** Non-color highlight cue (`AIQ-R-8` D) — visually-hidden text alongside the ring/offset. */
    highlightedSrText: 'Opened from link',
  },
} as const;
