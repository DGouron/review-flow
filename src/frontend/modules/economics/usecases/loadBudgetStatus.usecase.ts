import type { BudgetStatus } from '@/frontend/modules/economics/entities/budget.js';
import type { BudgetGateway } from '@/frontend/modules/economics/entities/economics.gateway.js';
import type { UseCase } from '@/frontend/shared/foundation/useCase.js';

/** `null` when the status cannot be loaded (the tile then shows a loading error). */
export class LoadBudgetStatusUseCase implements UseCase<void, Promise<BudgetStatus | null>> {
  constructor(private readonly budgetGateway: BudgetGateway) {}

  async execute(): Promise<BudgetStatus | null> {
    try {
      return await this.budgetGateway.fetchStatus();
    } catch {
      return null;
    }
  }
}
