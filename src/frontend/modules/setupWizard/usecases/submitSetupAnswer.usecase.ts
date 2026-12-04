import type {
  AnswerInput,
  SetupAnswer,
} from '@/frontend/modules/setupWizard/entities/setupAnswer.js';
import { resolveAnswer } from '@/frontend/modules/setupWizard/entities/setupAnswer.js';
import type { SetupRunGateway } from '@/frontend/modules/setupWizard/entities/setupRun.gateway.js';
import type {
  AnswerFailure,
  SetupWizardSession,
} from '@/frontend/modules/setupWizard/entities/setupWizardSession.js';
import type { UseCase } from '@/frontend/shared/foundation/useCase.js';

function draftOf(input: AnswerInput): readonly string[] {
  return input.source === 'fields' ? input.values : [];
}

export class SubmitSetupAnswerUseCase implements UseCase<AnswerInput, Promise<void>> {
  constructor(
    private readonly setupRunGateway: SetupRunGateway,
    private readonly session: SetupWizardSession,
  ) {}

  async execute(input: AnswerInput): Promise<void> {
    const prompt = this.session.interactivePrompt();
    const run = this.session.attachedRun();
    if (prompt === null || run === null) return;
    const resolution = resolveAnswer(prompt, input);
    if (resolution.kind === 'ignored') return;
    if (resolution.kind === 'rejected') {
      this.session.recordAnswerFailure(resolution.rejection, draftOf(input));
      return;
    }
    const failure = await this.deliver(run.runId, resolution.answer);
    if (failure !== null) this.session.recordAnswerFailure(failure, draftOf(input));
  }

  private async deliver(runId: string, answer: SetupAnswer): Promise<AnswerFailure | null> {
    try {
      const delivery = await this.setupRunGateway.submitAnswer(runId, answer);
      return delivery === 'accepted' ? null : delivery;
    } catch {
      return 'unreachable';
    }
  }
}
