/** The server may take up to 60 s to write a brief; the dashboard leaves it room before giving up. */
export const BRIEF_TIMEOUT_MILLISECONDS = 75_000;

export type BriefSize = {
  readonly additions: number;
  readonly deletions: number;
  readonly changedFiles: number;
};

/** What `POST /api/mr-tracking/brief` writes about one pull request (spec 232). */
export type PullRequestBrief = {
  readonly what: string;
  readonly problem: string;
  readonly risks: readonly string[];
  readonly toCheck: readonly string[];
  readonly size: BriefSize;
  readonly areas: readonly string[];
};

export type BriefError =
  | 'notTracked'
  | 'failed'
  | 'unexpected'
  | 'malformed'
  | 'network'
  | 'timeout';

/** Legacy `BriefState`. */
export type BriefState =
  | { readonly status: 'idle' }
  | { readonly status: 'loading' }
  | { readonly status: 'ready'; readonly brief: PullRequestBrief }
  | { readonly status: 'error'; readonly error: BriefError; readonly detail: string | null };

/** The answer of a brief request: a brief or why there is none. */
export type BriefOutcome = Extract<BriefState, { status: 'ready' } | { status: 'error' }>;

export const IDLE_BRIEF: BriefState = { status: 'idle' };

/** A ready or loading brief is not asked again unless the reader regenerates it. */
export function needsBriefRequest(current: BriefState, refresh: boolean): boolean {
  if (refresh) return true;
  return current.status !== 'ready' && current.status !== 'loading';
}
