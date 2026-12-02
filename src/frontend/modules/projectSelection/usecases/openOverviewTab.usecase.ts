import type { ProjectTabGateway } from '@/frontend/modules/projectSelection/entities/projectSelection.gateway.js';
import { OVERVIEW_TAB_ID } from '@/frontend/modules/projectSelection/entities/projectSelection.gateway.js';
import type { UseCase } from '@/frontend/shared/foundation/useCase.js';

export class OpenOverviewTabUseCase implements UseCase<void, void> {
  constructor(private readonly projectTabGateway: ProjectTabGateway) {}

  execute(): void {
    this.projectTabGateway.writeActiveTab(OVERVIEW_TAB_ID);
  }
}
