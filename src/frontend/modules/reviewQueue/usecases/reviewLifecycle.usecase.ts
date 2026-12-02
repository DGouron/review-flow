import type { QueueActionOutcome } from '@/frontend/modules/reviewQueue/entities/queueActionOutcome.js';
import type {
  MergeRequestTrackingGateway,
  PendingReviewsGateway,
  ReviewCancellationGateway,
} from '@/frontend/modules/reviewQueue/entities/reviewQueue.gateway.js';
import type { MergeRequestTarget } from '@/frontend/modules/reviewQueue/usecases/triageMergeRequests.usecase.js';
import type { UseCase } from '@/frontend/shared/foundation/useCase.js';

export type ReviewJobTarget = {
  readonly jobId: string;
  readonly projectPath: string | null;
};

export class CancelReviewUseCase implements UseCase<ReviewJobTarget, Promise<QueueActionOutcome>> {
  constructor(private readonly gateway: ReviewCancellationGateway) {}

  async execute(target: ReviewJobTarget): Promise<QueueActionOutcome> {
    try {
      const answer = await this.gateway.cancel(target.jobId, target.projectPath);
      if (answer.kind === 'cancelled') return { kind: 'reviewCancelled' };
      if (answer.kind === 'already-completed') return { kind: 'reviewAlreadyCompleted' };
      return { kind: 'cancelRefused', error: answer.error };
    } catch {
      return { kind: 'cancelRefused', error: null };
    }
  }
}

export class MarkAsMergedUseCase implements UseCase<
  { readonly mrId: string; readonly projectPath: string | null },
  Promise<QueueActionOutcome>
> {
  constructor(private readonly gateway: MergeRequestTrackingGateway) {}

  async execute(target: {
    readonly mrId: string;
    readonly projectPath: string | null;
  }): Promise<QueueActionOutcome> {
    try {
      const answer = await this.gateway.markAsMerged(target.mrId, target.projectPath);
      return answer.success
        ? { kind: 'markedAsMerged' }
        : { kind: 'markAsMergedRefused', error: answer.error };
    } catch {
      return { kind: 'markAsMergedRefused', error: null };
    }
  }
}

export class ForceLaunchReviewUseCase implements UseCase<
  MergeRequestTarget,
  Promise<QueueActionOutcome>
> {
  constructor(private readonly gateway: MergeRequestTrackingGateway) {}

  async execute(target: MergeRequestTarget): Promise<QueueActionOutcome> {
    try {
      const answer = await this.gateway.forceStart(target.mrId, target.projectPath);
      return answer.success
        ? { kind: 'forceLaunched' }
        : { kind: 'forceLaunchRefused', error: answer.error };
    } catch {
      return { kind: 'forceLaunchRefused', error: null };
    }
  }
}

export class ConfirmPendingReviewUseCase implements UseCase<string, Promise<QueueActionOutcome>> {
  constructor(private readonly gateway: PendingReviewsGateway) {}

  async execute(pendingId: string): Promise<QueueActionOutcome> {
    try {
      const answer = await this.gateway.confirm(pendingId);
      return answer.ok
        ? { kind: 'pendingConfirmed' }
        : { kind: 'pendingConfirmRefused', message: answer.message };
    } catch {
      return { kind: 'pendingConfirmRefused', message: null };
    }
  }
}

export class DismissPendingReviewUseCase implements UseCase<string, Promise<QueueActionOutcome>> {
  constructor(private readonly gateway: PendingReviewsGateway) {}

  async execute(pendingId: string): Promise<QueueActionOutcome> {
    try {
      const answer = await this.gateway.dismiss(pendingId);
      return answer.ok
        ? { kind: 'pendingDismissed' }
        : { kind: 'pendingDismissRefused', message: answer.message };
    } catch {
      return { kind: 'pendingDismissRefused', message: null };
    }
  }
}
