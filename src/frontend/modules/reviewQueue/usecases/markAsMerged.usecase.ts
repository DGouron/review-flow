import type { QueueActionOutcome } from '@/frontend/modules/reviewQueue/entities/queueActionOutcome.js';
import type { MergeRequestTrackingGateway } from '@/frontend/modules/reviewQueue/entities/reviewQueue.gateway.js';
import type { UseCase } from '@/frontend/shared/foundation/useCase.js';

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
