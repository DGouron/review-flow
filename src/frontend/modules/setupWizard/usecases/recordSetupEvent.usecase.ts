import type { SetupCompletionGateway } from '@/frontend/modules/setupWizard/entities/setupCompletion.gateway.js';
import type { SetupRunEvent } from '@/frontend/modules/setupWizard/entities/setupRunEvent.js';
import type { SetupWizardSession } from '@/frontend/modules/setupWizard/entities/setupWizardSession.js';
import type { Scheduler } from '@/frontend/shared/foundation/scheduler.js';
import type { UseCase } from '@/frontend/shared/foundation/useCase.js';

export type RunProgress =
  | { readonly kind: 'running' }
  | { readonly kind: 'completed'; readonly redirectDelayMilliseconds: number };

export class RecordSetupEventUseCase implements UseCase<SetupRunEvent, RunProgress> {
  constructor(
    private readonly session: SetupWizardSession,
    private readonly completionGateway: SetupCompletionGateway,
    private readonly clock: Pick<Scheduler, 'now'>,
  ) {}

  execute(event: SetupRunEvent): RunProgress {
    this.session.receive(event);
    if (!this.session.isComplete()) return { kind: 'running' };
    this.completionGateway.announceCompletion(this.clock.now());
    return {
      kind: 'completed',
      redirectDelayMilliseconds: this.session.redirectDelayMilliseconds(),
    };
  }
}
