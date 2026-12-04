import type {
  ReviewProgress,
  ServerActivity,
} from '@/frontend/modules/serverActivity/entities/serverActivity.js';
import type { ReviewJobsSnapshot } from '@/frontend/shared/shell/activityPorts.js';

export interface ServerActivityGateway {
  /** Rejects when the server cannot be reached or answers no JSON object. */
  fetchActivity(): Promise<ServerActivity>;
}

export interface ServerActivityEventsGateway {
  /** Realtime `init` and `state` messages. */
  onJobsSnapshot(listener: (jobs: ReviewJobsSnapshot) => void): () => void;
  /** Realtime `progress` messages. */
  onReviewProgress(listener: (update: ReviewProgress) => void): () => void;
}
