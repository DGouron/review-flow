import { z } from 'zod';

import type { TokenUsageGateway } from '@/frontend/modules/economics/entities/economics.gateway.js';
import type { TokenUsageSummary } from '@/frontend/modules/economics/entities/tokenUsageSummary.js';
import type { HttpClient } from '@/frontend/shared/foundation/httpClient.js';

const summarySchema = z.object({
  isEmpty: z.boolean(),
  totalCostUsd: z.string(),
  recordCount: z.number(),
  totalTokens: z.number(),
  providers: z
    .array(
      z.object({
        displayName: z.string(),
        totalTokens: z.number(),
        costUsd: z.string(),
        costShare: z.string(),
      }),
    )
    .optional(),
  jobTypes: z
    .array(
      z.object({
        name: z.enum(['review', 'followup']),
        count: z.number(),
        costUsd: z.string(),
      }),
    )
    .optional(),
  medianMergeRequestCostUsd: z.string().nullish(),
  models: z.array(
    z.object({ name: z.string(), count: z.number(), costUsd: z.string(), costShare: z.string() }),
  ),
});

/** `/api/token-usage/summary` (`TokenUsageSummaryPresenter`, server side). */
export class TokenUsageHttpGateway implements TokenUsageGateway {
  constructor(private readonly httpClient: HttpClient) {}

  async fetchSummary(projectPath: string, since: string): Promise<TokenUsageSummary> {
    const query = new URLSearchParams({ projectPath, since });
    const response = await this.httpClient.get(`/api/token-usage/summary?${query.toString()}`);
    if (!response.ok) {
      throw new Error(`Token usage summary request failed: ${response.status}`);
    }
    const summary = summarySchema.parse(response.body);
    return {
      ...summary,
      providers: summary.providers ?? [],
      jobTypes: summary.jobTypes ?? [],
      medianMergeRequestCostUsd: summary.medianMergeRequestCostUsd ?? null,
    };
  }
}
