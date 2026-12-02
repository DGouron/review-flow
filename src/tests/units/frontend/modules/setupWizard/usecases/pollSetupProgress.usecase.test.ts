import { SetupWizardSession } from '@/frontend/modules/setupWizard/entities/setupWizardSession.js';
import { PollSetupProgressUseCase } from '@/frontend/modules/setupWizard/usecases/pollSetupProgress.usecase.js';
import { StepEventBuilder } from '@/tests/builders/frontend/stepEvent.builder.js';
import { StubSetupRunGateway } from '@/tests/stubs/frontend/setupWizard.stub.js';

function pollProgress() {
  const gateway = new StubSetupRunGateway();
  const session = new SetupWizardSession({ canvasSupported: false, reducedMotion: false });
  return { gateway, session, pollSetupProgress: new PollSetupProgressUseCase(gateway, session) };
}

describe('PollSetupProgressUseCase', () => {
  it('displays the persisted progress', async () => {
    const { gateway, session, pollSetupProgress } = pollProgress();
    const persisted = [new StepEventBuilder().succeeded().build()];
    gateway.persistedProgress = persisted;

    await pollSetupProgress.execute();

    expect(session.snapshot().events).toEqual(persisted);
  });

  it('keeps the displayed progress when the poll fails', async () => {
    const { gateway, session, pollSetupProgress } = pollProgress();
    const streamed = new StepEventBuilder().build();
    session.receive(streamed);
    gateway.persistedProgress = new Error('Setup state request failed with status 500');

    await pollSetupProgress.execute();

    expect(session.snapshot().events).toEqual([streamed]);
  });
});
