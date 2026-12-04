import type { MergeRequestBatch } from '@/frontend/modules/reviewQueue/entities/mergeRequestTarget.js';
import type { QueueActionOutcome } from '@/frontend/modules/reviewQueue/entities/queueActionOutcome.js';
import type { MergeRequestTrackingGateway } from '@/frontend/modules/reviewQueue/entities/reviewQueue.gateway.js';
import type { Language } from '@/frontend/shared/foundation/translator.js';
import type { UseCase } from '@/frontend/shared/foundation/useCase.js';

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
