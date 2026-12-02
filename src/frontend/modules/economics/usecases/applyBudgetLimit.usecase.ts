import type { BudgetLimitSave } from '@/frontend/modules/economics/entities/budget.js';
import type { BudgetGateway } from '@/frontend/modules/economics/entities/economics.gateway.js';
import type { UseCase } from '@/frontend/shared/foundation/useCase.js';

/** Stores a new monthly limit; the server enforces its range. */
export class ApplyBudgetLimitUseCase implements UseCase<number, Promise<BudgetLimitSave>> {
  constructor(private readonly budgetGateway: BudgetGateway) {}

  async execute(limitUsd: number): Promise<BudgetLimitSave> {
    try {
      const answer = await this.budgetGateway.saveLimit(limitUsd);
      return answer.saved ? { kind: 'saved' } : { kind: 'refused', error: answer.error };
    } catch {
      return { kind: 'unreachable' };
    }
  }
}
