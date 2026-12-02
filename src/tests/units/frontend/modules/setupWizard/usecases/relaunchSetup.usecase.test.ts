import { SetupWizardSession } from '@/frontend/modules/setupWizard/entities/setupWizardSession.js';
import { RelaunchSetupUseCase } from '@/frontend/modules/setupWizard/usecases/relaunchSetup.usecase.js';
import { StubSetupRunGateway } from '@/tests/stubs/frontend/setupWizard.stub.js';

function relaunching() {
  const gateway = new StubSetupRunGateway();
  const session = new SetupWizardSession({ canvasSupported: false, reducedMotion: false });
  return { gateway, session, relaunchSetup: new RelaunchSetupUseCase(gateway, session) };
}

describe('RelaunchSetupUseCase', () => {
  it('marks the relaunch at once, then cancels the run', async () => {
    const { gateway, session, relaunchSetup } = relaunching();

    const relaunch = relaunchSetup.execute();
    const requestedBeforeCancel = session.snapshot().relaunchRequested;
    await relaunch;

    expect(requestedBeforeCancel).toBe(true);
    expect(gateway.cancelCount).toBe(1);
  });

  it('resolves even when the cancel fails', async () => {
    const { gateway, relaunchSetup } = relaunching();
    gateway.cancelResult = new TypeError('Failed to fetch');

    await expect(relaunchSetup.execute()).resolves.toBeUndefined();
  });
});
