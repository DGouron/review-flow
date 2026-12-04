import type { SetupWizardSession } from '@/frontend/modules/setupWizard/entities/setupWizardSession.js';
import type { UseCase } from '@/frontend/shared/foundation/useCase.js';

/** How the page falls back on the persisted state once the stream is lost. */
export type StreamLossFallback = 'pollRepeatedly' | 'pollOnce' | 'none';

export class HandleSetupStreamLossUseCase implements UseCase<void, StreamLossFallback> {
  constructor(private readonly session: SetupWizardSession) {}

  execute(): StreamLossFallback {
    const run = this.session.attachedRun();
    if (run === null || this.session.isComplete()) return 'none';
    if (run.ownership === 'observer') return 'pollOnce';
    this.session.markDisconnected();
    return 'pollRepeatedly';
  }
}
