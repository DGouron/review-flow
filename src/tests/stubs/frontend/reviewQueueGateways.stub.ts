import type {
  MergeRequestTracking,
  PendingReview,
  ReviewFile,
} from '@/frontend/modules/reviewQueue/entities/queueSources.js';
import type {
  ActionAnswer,
  BatchAnswer,
  CancelAnswer,
  FollowupAnswer,
  MergeRequestTrackingGateway,
  PendingAnswer,
  PendingReviewsGateway,
  ReviewCancellationGateway,
  ReviewFilesGateway,
} from '@/frontend/modules/reviewQueue/entities/reviewQueue.gateway.js';

const UNREACHABLE = new TypeError('Failed to fetch');

function answerOrThrow<Answer>(answer: Answer | Error): Answer {
  if (answer instanceof Error) throw answer;
  return answer;
}

const SUCCESS: ActionAnswer = { success: true, error: null };
const BATCH: BatchAnswer = { success: true, doneIds: ['mr-1'], failedCount: 0, error: null };

/** Every action answers what the test set; `Error` makes it unreachable. */
export class StubMergeRequestTrackingGateway implements MergeRequestTrackingGateway {
  tracking: MergeRequestTracking | null | Error = null;
  followup: FollowupAnswer | Error = { ...SUCCESS, mrNumber: '12' };
  batch: BatchAnswer | Error = BATCH;
  action: ActionAnswer | Error = SUCCESS;

  async fetchTracking(): Promise<MergeRequestTracking | null> {
    return answerOrThrow(this.tracking);
  }

  async requestFollowup(): Promise<FollowupAnswer> {
    return answerOrThrow(this.followup);
  }

  async nudge(): Promise<BatchAnswer> {
    return answerOrThrow(this.batch);
  }

  async park(): Promise<BatchAnswer> {
    return answerOrThrow(this.batch);
  }

  async unpark(): Promise<BatchAnswer> {
    return answerOrThrow(this.batch);
  }

  async syncThreads(): Promise<ActionAnswer> {
    return answerOrThrow(this.action);
  }

  async markAsMerged(): Promise<ActionAnswer> {
    return answerOrThrow(this.action);
  }

  async closeDormant(): Promise<BatchAnswer> {
    return answerOrThrow(this.batch);
  }

  async forceStart(): Promise<ActionAnswer> {
    return answerOrThrow(this.action);
  }

  unreachable(): this {
    this.tracking = UNREACHABLE;
    this.followup = UNREACHABLE;
    this.batch = UNREACHABLE;
    this.action = UNREACHABLE;
    return this;
  }
}

export class StubPendingReviewsGateway implements PendingReviewsGateway {
  pendingReviews: readonly PendingReview[] | Error = [];
  answer: PendingAnswer | Error = { ok: true, message: null };

  async fetchPendingReviews(): Promise<readonly PendingReview[]> {
    return answerOrThrow(this.pendingReviews);
  }

  async confirm(): Promise<PendingAnswer> {
    return answerOrThrow(this.answer);
  }

  async dismiss(): Promise<PendingAnswer> {
    return answerOrThrow(this.answer);
  }
}

export class StubReviewCancellationGateway implements ReviewCancellationGateway {
  answer: CancelAnswer | Error = { kind: 'cancelled' };

  async cancel(): Promise<CancelAnswer> {
    return answerOrThrow(this.answer);
  }
}

export class StubReviewFilesGateway implements ReviewFilesGateway {
  files: readonly ReviewFile[] | Error = [];
  content: string | Error = '# Report';
  deletion: ActionAnswer | Error = SUCCESS;

  async fetchReviewFiles(): Promise<readonly ReviewFile[]> {
    return answerOrThrow(this.files);
  }

  async readReviewFile(): Promise<string> {
    return answerOrThrow(this.content);
  }

  async deleteReviewFile(): Promise<ActionAnswer> {
    return answerOrThrow(this.deletion);
  }
}

export const UNREACHABLE_SERVER = UNREACHABLE;
