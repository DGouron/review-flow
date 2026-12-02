import type { QueueActionOutcome } from '@/frontend/modules/reviewQueue/entities/queueActionOutcome.js';
import type { MergeRequestTrackingGateway } from '@/frontend/modules/reviewQueue/entities/reviewQueue.gateway.js';
import type { Language } from '@/frontend/shared/foundation/translator.js';
import type { UseCase } from '@/frontend/shared/foundation/useCase.js';

export type MergeRequestTarget = {
  readonly projectPath: string;
  readonly mrId: string;
};

export type MergeRequestBatch = {
  readonly projectPath: string;
  readonly mrIds: readonly string[];
};

export class RequestFollowupUseCase implements UseCase<
  MergeRequestTarget,
  Promise<QueueActionOutcome>
> {
  constructor(private readonly gateway: MergeRequestTrackingGateway) {}

  async execute(target: MergeRequestTarget): Promise<QueueActionOutcome> {
    try {
      const answer = await this.gateway.requestFollowup(target.mrId, target.projectPath);
      return answer.success
        ? { kind: 'followupRequested', mrNumber: answer.mrNumber }
        : { kind: 'followupRefused', error: answer.error };
    } catch {
      return { kind: 'followupUnreachable' };
    }
  }
}

export class NudgeAuthorsUseCase implements UseCase<
  MergeRequestBatch & { readonly language: Language },
  Promise<QueueActionOutcome>
> {
  constructor(private readonly gateway: MergeRequestTrackingGateway) {}

  async execute(
    batch: MergeRequestBatch & { readonly language: Language },
  ): Promise<QueueActionOutcome> {
    try {
      const answer = await this.gateway.nudge(batch.projectPath, batch.mrIds, batch.language);
      return {
        kind: 'nudged',
        nudgedCount: answer.doneIds.length,
        failed: !answer.success || answer.failedCount > 0,
      };
    } catch {
      return { kind: 'nudgeUnreachable' };
    }
  }
}

/** Parked only when the server parked at least one merge request. */
export class ParkMergeRequestsUseCase implements UseCase<
  MergeRequestBatch,
  Promise<QueueActionOutcome>
> {
  constructor(private readonly gateway: MergeRequestTrackingGateway) {}

  async execute(batch: MergeRequestBatch): Promise<QueueActionOutcome> {
    try {
      const answer = await this.gateway.park(batch.projectPath, batch.mrIds);
      return answer.success && answer.doneIds.length > 0
        ? { kind: 'parked', parkedIds: answer.doneIds }
        : { kind: 'parkFailed' };
    } catch {
      return { kind: 'parkFailed' };
    }
  }
}

export class UnparkMergeRequestsUseCase implements UseCase<
  MergeRequestBatch,
  Promise<QueueActionOutcome>
> {
  constructor(private readonly gateway: MergeRequestTrackingGateway) {}

  async execute(batch: MergeRequestBatch): Promise<QueueActionOutcome> {
    try {
      const answer = await this.gateway.unpark(batch.projectPath, batch.mrIds);
      return answer.success && answer.doneIds.length > 0
        ? { kind: 'unparked', unparkedIds: answer.doneIds }
        : { kind: 'unparkFailed' };
    } catch {
      return { kind: 'unparkFailed' };
    }
  }
}

export class SyncThreadsUseCase implements UseCase<string | null, Promise<QueueActionOutcome>> {
  constructor(private readonly gateway: MergeRequestTrackingGateway) {}

  async execute(projectPath: string | null): Promise<QueueActionOutcome> {
    if (projectPath === null) return { kind: 'syncNeedsProject' };
    try {
      const answer = await this.gateway.syncThreads(projectPath);
      return answer.success ? { kind: 'synced' } : { kind: 'syncRefused', error: answer.error };
    } catch {
      return { kind: 'syncUnreachable' };
    }
  }
}
