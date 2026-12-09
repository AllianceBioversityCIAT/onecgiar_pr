export type BilateralAiJobStatus = 'PENDING' | 'PROCESSING' | 'COMPLETED' | 'FAILED';

export interface BilateralAiJobUser {
  id: number;
  first_name?: string;
  last_name?: string;
  email?: string;
}

export interface BilateralAiWebLink {
  url: string;
  kind: string;
}

export interface BilateralAiJob {
  job_id: string;
  user_id: number;
  user?: BilateralAiJobUser;
  center_id: number | null;
  project_id: number;
  program_code: string;
  bucket_name: string;
  document_keys: string[];
  audio_keys: string[];
  /** `AWL-R-14`: submitted web links without snapshot keys (`AWL-DD-7`); null or absent on old jobs. */
  web_links?: BilateralAiWebLink[] | null;
  text_context: string | null;
  status: BilateralAiJobStatus;
  attempts: number;
  external_interaction_id: string | null;
  response_snapshot: Record<string, unknown> | null;
  result_count: number;
  error_code: string | null;
  error_message: string | null;
  created_date: string;
  started_date: string | null;
  completed_date: string | null;
  last_updated_date: string;
}

export interface BilateralAiDraft {
  id: number;
  job_id: string;
  result_id: number;
  candidate_index: number;
  extracted_mds: Record<string, any> | null;
  candidate_snapshot: Record<string, any> | null;
  mapping_warnings: string[] | null;
  is_discarded: boolean;
  created_date: string;
  last_updated_date: string;
  job: BilateralAiJob;
}

/** `ABD-R-6`: body of `POST …/ai/drafts/discard`; partial failure is still HTTP 200. */
export interface BulkDiscardDraftsResponse {
  discarded: number[];
  failed: { id: number; reason: string }[];
}

export interface BilateralAiUploadState {
  jobId: string | null;
  status:
    | 'idle'
    | 'uploading'
    | 'pending'
    | 'processing'
    /** Polling ceiling reached (30 min) while the server is still alive — never a client failure (`APF-R-7`). */
    | 'still_running'
    | 'completed'
    | 'completed_no_candidates'
    | 'failed'
    | 'discarded'
    | 'promoted';
  errorMessage?: string;
  uploadProgress: number;
}

/**
 * What the app-wide completion dialog shows once an AI job reaches a terminal state. Carries the
 * centre captured when the job STARTED — by the time it finishes the user may be anywhere in the
 * app (or have reloaded), so the bilateral context signals cannot be trusted for the link.
 */
export interface BilateralAiCompletionNotice {
  jobId: string;
  centerAcronym: string;
  status: 'completed' | 'completed_no_candidates' | 'failed';
  resultCount: number;
  errorMessage?: string;
}
