import type { SetupRunGateway } from '@/frontend/modules/setupWizard/entities/setupRun.gateway.js';
import type { SetupWizardSession } from '@/frontend/modules/setupWizard/entities/setupWizardSession.js';
import type { UseCase } from '@/frontend/shared/foundation/useCase.js';

/** Cancels the run before the wizard is reloaded; a failed cancel still lets the reload start afresh. */
export class RelaunchSetupUseCase implements UseCase<void, Promise<void>> {
  constructor(
    private readonly setupRunGateway: SetupRunGateway,
    private readonly session: SetupWizardSession,
  ) {}

  async execute(): Promise<void> {
    this.session.requestRelaunch();
    try {
      await this.setupRunGateway.cancel();
    } catch {
      return;
    }
  }
}
