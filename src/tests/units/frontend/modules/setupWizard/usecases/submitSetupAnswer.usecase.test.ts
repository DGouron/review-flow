import type { AwaitingInputEvent } from '@/frontend/modules/setupWizard/entities/setupRunEvent.js';
import { SetupWizardSession } from '@/frontend/modules/setupWizard/entities/setupWizardSession.js';
import { SubmitSetupAnswerUseCase } from '@/frontend/modules/setupWizard/usecases/submitSetupAnswer.usecase.js';
import { AwaitingInputEventBuilder } from '@/tests/builders/frontend/awaitingInputEvent.builder.js';
import { SetupRunBuilder } from '@/tests/builders/frontend/setupRun.builder.js';
import { StubSetupRunGateway } from '@/tests/stubs/frontend/setupWizard.stub.js';

function answering(prompt: AwaitingInputEvent | null, run = new SetupRunBuilder()) {
  const gateway = new StubSetupRunGateway();
  const session = new SetupWizardSession({ canvasSupported: false, reducedMotion: false });
  session.attach(run.build());
  if (prompt) session.receive(prompt);
  return { gateway, session, submitSetupAnswer: new SubmitSetupAnswerUseCase(gateway, session) };
}

describe('SubmitSetupAnswerUseCase', () => {
  it('delivers the answer for the attached run', async () => {
    const { gateway, session, submitSetupAnswer } = answering(
      new AwaitingInputEventBuilder().build(),
      new SetupRunBuilder().withRunId('run-7'),
    );

    await submitSetupAnswer.execute({ source: 'fields', values: ['/home/u/api'] });

    expect(gateway.submittedAnswers).toEqual([
      { runId: 'run-7', answer: { kind: 'text', value: '/home/u/api' } },
    ]);
    expect(session.snapshot().answerFeedback).toBeNull();
  });

  it('refuses an option that was not offered, keeping nothing to post', async () => {
    const { gateway, session, submitSetupAnswer } = answering(
      new AwaitingInputEventBuilder().asChoice([{ label: 'Backend', value: 'backend' }]).build(),
    );

    await submitSetupAnswer.execute({ source: 'option', value: 'database' });

    expect(gateway.submittedAnswers).toEqual([]);
    expect(session.snapshot().answerFeedback).toEqual({ failure: 'choiceNotOffered', draft: [] });
  });

  it.each([
    ['sessionExpired', 'sessionExpired'],
    ['refused', 'refused'],
  ] as const)('records a %s delivery with the typed draft', async (delivery, failure) => {
    const { gateway, session, submitSetupAnswer } = answering(
      new AwaitingInputEventBuilder().build(),
    );
    gateway.delivery = delivery;

    await submitSetupAnswer.execute({ source: 'fields', values: ['/home/u/api'] });

    expect(session.snapshot().answerFeedback).toEqual({ failure, draft: ['/home/u/api'] });
  });

  it('records an unreachable server', async () => {
    const { gateway, session, submitSetupAnswer } = answering(
      new AwaitingInputEventBuilder().asConfirm().build(),
    );
    gateway.delivery = new TypeError('Failed to fetch');

    await submitSetupAnswer.execute({ source: 'confirmation', confirmed: true });

    expect(session.snapshot().answerFeedback).toEqual({ failure: 'unreachable', draft: [] });
  });

  it('ignores an answer without pending prompt, for an observed run or of another kind', async () => {
    const withoutPrompt = answering(null);
    const observed = answering(
      new AwaitingInputEventBuilder().build(),
      new SetupRunBuilder().observed(),
    );
    const otherKind = answering(new AwaitingInputEventBuilder().asConfirm().build());

    await withoutPrompt.submitSetupAnswer.execute({ source: 'fields', values: ['x'] });
    await observed.submitSetupAnswer.execute({ source: 'fields', values: ['x'] });
    await otherKind.submitSetupAnswer.execute({ source: 'fields', values: [] });

    expect(withoutPrompt.gateway.submittedAnswers).toEqual([]);
    expect(observed.gateway.submittedAnswers).toEqual([]);
    expect(otherKind.gateway.submittedAnswers).toEqual([]);
    expect(otherKind.session.snapshot().answerFeedback).toBeNull();
  });
});
