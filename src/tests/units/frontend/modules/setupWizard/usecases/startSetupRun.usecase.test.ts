import { SetupWizardSession } from '@/frontend/modules/setupWizard/entities/setupWizardSession.js';
import { StartSetupRunUseCase } from '@/frontend/modules/setupWizard/usecases/startSetupRun.usecase.js';
import { SetupRunBuilder } from '@/tests/builders/frontend/setupRun.builder.js';
import { StubSetupRunGateway } from '@/tests/stubs/frontend/setupWizard.stub.js';

function startSetup() {
  const gateway = new StubSetupRunGateway();
  const session = new SetupWizardSession({ canvasSupported: false, reducedMotion: false });
  return { gateway, session, startSetupRun: new StartSetupRunUseCase(gateway, session) };
}

describe('StartSetupRunUseCase', () => {
  it('attaches the started run to the session', async () => {
    const { gateway, session, startSetupRun } = startSetup();
    const run = new SetupRunBuilder().observed().build();
    gateway.startResult = run;

    const started = await startSetupRun.execute();

    expect(started).toEqual(run);
    expect(session.attachedRun()).toEqual(run);
  });

  it('answers null and attaches nothing when the server fails', async () => {
    const { gateway, session, startSetupRun } = startSetup();
    gateway.startResult = new Error('Setup start failed with status 500');

    const started = await startSetupRun.execute();

    expect(started).toBeNull();
    expect(session.attachedRun()).toBeNull();
  });
});
