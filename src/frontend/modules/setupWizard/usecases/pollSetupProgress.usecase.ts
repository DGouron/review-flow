import type { SetupRunGateway } from '@/frontend/modules/setupWizard/entities/setupRun.gateway.js';
import type { SetupWizardSession } from '@/frontend/modules/setupWizard/entities/setupWizardSession.js';
import type { UseCase } from '@/frontend/shared/foundation/useCase.js';

/** Best effort: a failed poll leaves the displayed progress as it is. */
export class PollSetupProgressUseCase implements UseCase<void, Promise<void>> {
  constructor(
    private readonly setupRunGateway: SetupRunGateway,
    private readonly session: SetupWizardSession,
  ) {}

  async execute(): Promise<void> {
    try {
      this.session.showPersistedProgress(await this.setupRunGateway.loadPersistedProgress());
    } catch {
      return;
    }
  }
}
