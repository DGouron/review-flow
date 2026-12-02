import type { TribunalGateway } from '@/frontend/modules/tribunal/entities/tribunal.gateway.js';
import type { TribunalSession } from '@/frontend/modules/tribunal/entities/tribunalSession.js';
import type { UseCase } from '@/frontend/shared/foundation/useCase.js';

/** Reads the overview of the tracked project; does nothing while no project is loaded. */
export class RefreshTribunalLiveStateUseCase implements UseCase<void, Promise<void>> {
  constructor(
    private readonly gateway: TribunalGateway,
    private readonly session: TribunalSession,
  ) {}

  async execute(): Promise<void> {
    const projectPath = this.session.projectPath;
    if (!projectPath) return;
    this.session.overview = await this.gateway.fetchOverview(projectPath);
  }
}
