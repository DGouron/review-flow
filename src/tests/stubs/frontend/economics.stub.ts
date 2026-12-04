import type { BudgetStatus } from '@/frontend/modules/economics/entities/budget.js';
import type {
  BudgetGateway,
  BudgetLimitAnswer,
  TokenUsageGateway,
} from '@/frontend/modules/economics/entities/economics.gateway.js';
import type { TokenUsageSummary } from '@/frontend/modules/economics/entities/tokenUsageSummary.js';

export class StubTokenUsageGateway implements TokenUsageGateway {
  readonly requests: string[] = [];

  constructor(public answer: TokenUsageSummary | Error) {}

  async fetchSummary(projectPath: string, since: string): Promise<TokenUsageSummary> {
    this.requests.push(`${projectPath} since ${since}`);
    if (this.answer instanceof Error) throw this.answer;
    return this.answer;
  }
}

export class StubBudgetGateway implements BudgetGateway {
  readonly savedLimits: number[] = [];

  constructor(
    public status: BudgetStatus | Error,
    public limit: number | Error = 200,
    public saveAnswer: BudgetLimitAnswer | Error = { saved: true },
  ) {}

  async fetchLimit(): Promise<number> {
    if (this.limit instanceof Error) throw this.limit;
    return this.limit;
  }

  async fetchStatus(): Promise<BudgetStatus> {
    if (this.status instanceof Error) throw this.status;
    return this.status;
  }

  async saveLimit(limitUsd: number): Promise<BudgetLimitAnswer> {
    this.savedLimits.push(limitUsd);
    if (this.saveAnswer instanceof Error) throw this.saveAnswer;
    return this.saveAnswer;
  }
}
