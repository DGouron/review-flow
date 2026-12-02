import { SetupWizardSession } from '@/frontend/modules/setupWizard/entities/setupWizardSession.js';
import { HandleSetupStreamLossUseCase } from '@/frontend/modules/setupWizard/usecases/handleSetupStreamLoss.usecase.js';
import { DoneEventBuilder } from '@/tests/builders/frontend/doneEvent.builder.js';
import { SetupRunBuilder } from '@/tests/builders/frontend/setupRun.builder.js';

function lossOf(run: SetupRunBuilder | null) {
  const session = new SetupWizardSession({ canvasSupported: false, reducedMotion: false });
  if (run) session.attach(run.build());
  return { session, handleStreamLoss: new HandleSetupStreamLossUseCase(session) };
}

describe('HandleSetupStreamLossUseCase', () => {
  it('owned run: marks the disconnection and polls repeatedly', () => {
    const { session, handleStreamLoss } = lossOf(new SetupRunBuilder());

    expect(handleStreamLoss.execute()).toBe('pollRepeatedly');
    expect(session.snapshot().disconnected).toBe(true);
  });

  it('observed run: polls once without showing a disconnection', () => {
    const { session, handleStreamLoss } = lossOf(new SetupRunBuilder().observed());

    expect(handleStreamLoss.execute()).toBe('pollOnce');
    expect(session.snapshot().disconnected).toBe(false);
  });

  it('does nothing once the run is complete or without a run', () => {
    const complete = lossOf(new SetupRunBuilder());
    complete.session.receive(new DoneEventBuilder().build());

    expect(complete.handleStreamLoss.execute()).toBe('none');
    expect(complete.session.snapshot().disconnected).toBe(false);
    expect(lossOf(null).handleStreamLoss.execute()).toBe('none');
  });
});
