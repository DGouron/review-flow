import type { EmberEvent } from '@/frontend/modules/pullRequestDetail/entities/emberConversation.js';
import type { TrackedMergeRequestSheet } from '@/frontend/modules/pullRequestDetail/entities/mergeRequestSheet.js';
import type { MergeRequestTokenUsage } from '@/frontend/modules/pullRequestDetail/entities/mergeRequestTokenUsage.js';
import type { BriefOutcome } from '@/frontend/modules/pullRequestDetail/entities/pullRequestBrief.js';
import type { SelectionRequest } from '@/frontend/modules/pullRequestDetail/entities/sidePanelState.js';
import type { ProjectConfig } from '@/frontend/shared/shell/projectSelection.js';

/** The project the dashboard shows now (the shell selection), read when an answer comes back. */
export interface ActiveProject {
  path(): string | null;
  /** `null` until its config is loaded. */
  config(): ProjectConfig | null;
}

export type BriefRequest = {
  readonly projectPath: string;
  readonly mrNumber: number;
  readonly refresh: boolean;
};

export interface PullRequestBriefGateway {
  /** Never rejects: an unreachable or silent server is an error outcome. */
  requestBrief(request: BriefRequest): Promise<BriefOutcome>;
}

/** The answer of a tracking action: done, refused by the server (with its message), or unreachable. */
export type TrackingActionOutcome =
  | { readonly outcome: 'done' }
  | { readonly outcome: 'refused'; readonly error: string | null }
  | { readonly outcome: 'unreachable' };

export type MergeRequestAction = {
  readonly mrId: string;
  readonly projectPath: string | null;
};

export interface MergeRequestTrackingGateway {
  /** Pending fix, pending approval then parked, in server order; `null` when unavailable. */
  fetchTrackedMergeRequests(
    projectPath: string,
  ): Promise<readonly TrackedMergeRequestSheet[] | null>;
  /** Rejects when the server cannot be reached or refuses. */
  fetchTokenUsage(project: string | null, mrNumber: number | null): Promise<MergeRequestTokenUsage>;
  setAutoFollowup(action: MergeRequestAction, enabled: boolean): Promise<TrackingActionOutcome>;
  approve(action: MergeRequestAction): Promise<TrackingActionOutcome>;
}

export interface EmberGateway {
  /**
   * Streams the answer of `question`, calling `onEvent` for each event as it arrives.
   * Resolves `false` when the answer came without a body; rejects when the server cannot be reached.
   */
  ask(question: string, onEvent: (event: EmberEvent) => void): Promise<boolean>;
}

export interface SelectionRequestsGateway {
  /** The queue selection changes, each tracked merge request read into its typed shape. */
  onRequest(listener: (request: SelectionRequest) => void): () => void;
}
