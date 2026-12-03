import type { MergeRequestTokenUsage } from '@/frontend/modules/pullRequestDetail/entities/mergeRequestTokenUsage.js';
import type { MergeRequestTrackingGateway } from '@/frontend/modules/pullRequestDetail/entities/pullRequestDetail.gateway.js';
import type { UseCase } from '@/frontend/shared/foundation/useCase.js';

export type TokenUsageRequest = {
  readonly project: string | null;
  readonly mrNumber: number | null;
};

/** Legacy `refreshMrSheetTokenUsage`: `null` when the sessions cannot be loaded. */
export class LoadMergeRequestTokenUsageUseCase implements UseCase<
  TokenUsageRequest,
  Promise<MergeRequestTokenUsage | null>
> {
  constructor(private readonly trackingGateway: MergeRequestTrackingGateway) {}

  async execute(request: TokenUsageRequest): Promise<MergeRequestTokenUsage | null> {
    try {
      return await this.trackingGateway.fetchTokenUsage(request.project, request.mrNumber);
    } catch {
      return null;
    }
  }
}
