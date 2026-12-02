import type { BudgetGateway } from '@/frontend/modules/economics/entities/economics.gateway.js';
import type { UseCase } from '@/frontend/shared/foundation/useCase.js';

/** The stored monthly limit in dollars; `null` keeps the slider as it is. */
export class LoadBudgetLimitUseCase implements UseCase<void, Promise<number | null>> {
  constructor(private readonly budgetGateway: BudgetGateway) {}

  async execute(): Promise<number | null> {
    try {
      return await this.budgetGateway.fetchLimit();
    } catch {
      return null;
    }
  }
}
