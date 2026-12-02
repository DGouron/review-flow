import type { TokenUsageGateway } from '@/frontend/modules/economics/entities/economics.gateway.js';
import type { TokenUsageSummary } from '@/frontend/modules/economics/entities/tokenUsageSummary.js';
import { startOfMonthUtc } from '@/frontend/modules/economics/entities/tokenUsageSummary.js';
import type { UseCase } from '@/frontend/shared/foundation/useCase.js';

export type TokenUsageRequest = {
  readonly projectPath: string;
  readonly nowMilliseconds: number;
};

/** The project's token usage since the first day of the month; `null` when it cannot be loaded. */
export class LoadTokenUsageUseCase implements UseCase<
  TokenUsageRequest,
  Promise<TokenUsageSummary | null>
> {
  constructor(private readonly tokenUsageGateway: TokenUsageGateway) {}

  async execute(request: TokenUsageRequest): Promise<TokenUsageSummary | null> {
    try {
      return await this.tokenUsageGateway.fetchSummary(
        request.projectPath,
        startOfMonthUtc(request.nowMilliseconds),
      );
    } catch {
      return null;
    }
  }
}
