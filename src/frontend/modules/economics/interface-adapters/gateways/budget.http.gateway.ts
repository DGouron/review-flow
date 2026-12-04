import { z } from 'zod';

import type { BudgetStatus } from '@/frontend/modules/economics/entities/budget.js';
import type {
  BudgetGateway,
  BudgetLimitAnswer,
} from '@/frontend/modules/economics/entities/economics.gateway.js';
import type { HttpClient, HttpResponse } from '@/frontend/shared/foundation/httpClient.js';

export const budgetStatusSchema = z.object({
  limitUsdFormatted: z.string(),
  consumedUsdFormatted: z.string(),
  remainingUsdFormatted: z.string(),
  percentUsedFormatted: z.string(),
  gaugeWidthPercent: z.number(),
  exceeded: z.boolean(),
});

const budgetConfigSchema = z.object({ limitUsd: z.number() });

const saveAnswerSchema = z.object({ success: z.boolean(), error: z.string().optional() });

function okBody(response: HttpResponse, request: string): unknown {
  if (!response.ok) throw new Error(`${request} failed: ${response.status}`);
  return response.body;
}

/** `/api/budget` and `/api/budget/status` (`BudgetStatusPresenter`, server side). */
export class BudgetHttpGateway implements BudgetGateway {
  constructor(private readonly httpClient: HttpClient) {}

  async fetchLimit(): Promise<number> {
    const response = await this.httpClient.get('/api/budget');
    return budgetConfigSchema.parse(okBody(response, 'Budget fetch')).limitUsd;
  }

  async fetchStatus(): Promise<BudgetStatus> {
    const response = await this.httpClient.get('/api/budget/status');
    return budgetStatusSchema.parse(okBody(response, 'Budget status fetch'));
  }

  /** The server answers `{ success }` even when it refuses (400), like legacy `submitBudget`. */
  async saveLimit(limitUsd: number): Promise<BudgetLimitAnswer> {
    const response = await this.httpClient.send('POST', '/api/budget', { limitUsd });
    const answer = saveAnswerSchema.parse(response.body);
    return answer.success ? { saved: true } : { saved: false, error: answer.error ?? null };
  }
}
