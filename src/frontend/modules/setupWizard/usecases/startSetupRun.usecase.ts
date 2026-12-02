import type { SetupRunGateway } from '@/frontend/modules/setupWizard/entities/setupRun.gateway.js';
import type { SetupRun } from '@/frontend/modules/setupWizard/entities/setupRun.js';
import type { SetupWizardSession } from '@/frontend/modules/setupWizard/entities/setupWizardSession.js';
import type { UseCase } from '@/frontend/shared/foundation/useCase.js';

/** Starts a run, or attaches to the one already active in another tab; null when the server fails. */
export class StartSetupRunUseCase implements UseCase<void, Promise<SetupRun | null>> {
  constructor(
    private readonly setupRunGateway: SetupRunGateway,
    private readonly session: SetupWizardSession,
  ) {}

  async execute(): Promise<SetupRun | null> {
    try {
      const run = await this.setupRunGateway.start();
      this.session.attach(run);
      return run;
    } catch {
      return null;
    }
  }
}
