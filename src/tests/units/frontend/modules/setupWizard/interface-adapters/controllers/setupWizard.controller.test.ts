import type { SetupWizardEnvironment } from '@/frontend/modules/setupWizard/entities/setupWizardSession.js';
import { SetupWizardSession } from '@/frontend/modules/setupWizard/entities/setupWizardSession.js';
import { SetupWizardController } from '@/frontend/modules/setupWizard/interface-adapters/controllers/setupWizard.controller.js';
import { WireframeAvatarController } from '@/frontend/modules/setupWizard/interface-adapters/controllers/wireframeAvatar.controller.js';
import { SetupAnswerFormPresenter } from '@/frontend/modules/setupWizard/interface-adapters/presenters/setupAnswerForm.presenter.js';
import { SetupWizardPresenter } from '@/frontend/modules/setupWizard/interface-adapters/presenters/setupWizard.presenter.js';
import { WireframeAvatarPresenter } from '@/frontend/modules/setupWizard/interface-adapters/presenters/wireframeAvatar.presenter.js';
import { setupWizardTranslations } from '@/frontend/modules/setupWizard/setupWizard.translations.js';
import { HandleSetupStreamLossUseCase } from '@/frontend/modules/setupWizard/usecases/handleSetupStreamLoss.usecase.js';
import { PollSetupProgressUseCase } from '@/frontend/modules/setupWizard/usecases/pollSetupProgress.usecase.js';
import { RecordSetupEventUseCase } from '@/frontend/modules/setupWizard/usecases/recordSetupEvent.usecase.js';
import { RelaunchSetupUseCase } from '@/frontend/modules/setupWizard/usecases/relaunchSetup.usecase.js';
import { StartSetupRunUseCase } from '@/frontend/modules/setupWizard/usecases/startSetupRun.usecase.js';
import { SubmitSetupAnswerUseCase } from '@/frontend/modules/setupWizard/usecases/submitSetupAnswer.usecase.js';
import { DictionaryTranslator } from '@/frontend/shared/foundation/translator.js';
import { AwaitingInputEventBuilder } from '@/tests/builders/frontend/awaitingInputEvent.builder.js';
import { DoneEventBuilder } from '@/tests/builders/frontend/doneEvent.builder.js';
import { SetupRunBuilder } from '@/tests/builders/frontend/setupRun.builder.js';
import { StepEventBuilder } from '@/tests/builders/frontend/stepEvent.builder.js';
import { flushPendingWork } from '@/tests/helpers/frontend/flushPendingWork.js';
import { FakeAnimationFrames } from '@/tests/stubs/frontend/fakeAnimationFrames.stub.js';
import { FakeSetupWizardPage } from '@/tests/stubs/frontend/fakeSetupWizardPage.stub.js';
import { ManualScheduler } from '@/tests/stubs/frontend/manualScheduler.stub.js';
import {
  StubSetupCompletionGateway,
  StubSetupRunEventsGateway,
  StubSetupRunGateway,
} from '@/tests/stubs/frontend/setupWizard.stub.js';

const STEPS_DISPLAY: SetupWizardEnvironment = { canvasSupported: false, reducedMotion: false };

function setupWizard(environment: SetupWizardEnvironment = STEPS_DISPLAY) {
  const session = new SetupWizardSession(environment);
  const setupRunGateway = new StubSetupRunGateway();
  const runEvents = new StubSetupRunEventsGateway();
  const completion = new StubSetupCompletionGateway();
  const scheduler = new ManualScheduler();
  const animationFrames = new FakeAnimationFrames();
  const translator = new DictionaryTranslator('fr', [setupWizardTranslations]);
  const visited: string[] = [];
  const controller = new SetupWizardController({
    session,
    startSetupRun: new StartSetupRunUseCase(setupRunGateway, session),
    recordSetupEvent: new RecordSetupEventUseCase(session, completion, scheduler),
    handleStreamLoss: new HandleSetupStreamLossUseCase(session),
    pollSetupProgress: new PollSetupProgressUseCase(setupRunGateway, session),
    submitSetupAnswer: new SubmitSetupAnswerUseCase(setupRunGateway, session),
    relaunchSetup: new RelaunchSetupUseCase(setupRunGateway, session),
    runEvents,
    completion,
    presenter: new SetupWizardPresenter(translator, new SetupAnswerFormPresenter(translator)),
    avatar: new WireframeAvatarController({
      presenter: new WireframeAvatarPresenter(),
      animationFrames,
      readCssVariable: () => '',
    }),
    scheduler,
    navigate: (url) => visited.push(url),
  });
  const page = new FakeSetupWizardPage();
  return {
    setupRunGateway,
    runEvents,
    completion,
    scheduler,
    animationFrames,
    visited,
    controller,
    page,
  };
}

describe('SetupWizardController', () => {
  it('renders the pending boot synchronously, then follows the started run', async () => {
    const { runEvents, controller, page } = setupWizard();

    controller.mount(page);
    const bootBeforeStart = page.shell.dataset.boot;
    await flushPendingWork();

    expect(bootBeforeStart).toBe('pending');
    expect(page.steps.innerHTML.match(/<li /g)).toHaveLength(10);
    expect(page.liveRegion.innerHTML).toBe('');
    expect(page.heading.innerHTML).toBe('// SÉQUENCE DE DÉMARRAGE');
    expect(page.shell.dataset.boot).toBe('ready');
    expect(page.shell.dataset.reducedMotion).toBeUndefined();
    expect(runEvents.followedRunIds).toEqual(['run-1']);
  });

  it('stays in the boot state and follows nothing when the start fails', async () => {
    const { setupRunGateway, runEvents, controller, page } = setupWizard();
    setupRunGateway.startResult = new Error('Setup start failed with status 500');

    controller.mount(page);
    await flushPendingWork();

    expect(page.shell.dataset.boot).toBe('pending');
    expect(runEvents.followedRunIds).toEqual([]);
  });

  it('does not follow a run started after the page was unmounted', async () => {
    const { runEvents, controller, page } = setupWizard();

    const unmount = controller.mount(page);
    unmount();
    await flushPendingWork();

    expect(runEvents.followedRunIds).toEqual([]);
  });

  it('keeps the last announcement while no step left pending', async () => {
    const { setupRunGateway, runEvents, controller, page } = setupWizard();
    controller.mount(page);
    await flushPendingWork();
    runEvents.emit(new StepEventBuilder().withStep('dependencies').build());
    setupRunGateway.persistedProgress = [];

    runEvents.loseStream();
    await flushPendingWork();

    expect(page.steps.innerHTML).not.toContain('IN PROGRESS');
    expect(page.liveRegion.innerHTML).toBe('Step 1 of 10, in progress: Dependencies');
  });

  it('ignores an answer action without a pending prompt', async () => {
    const { setupRunGateway, controller, page } = setupWizard();
    controller.mount(page);
    await flushPendingWork();

    page.shell.clickAction('confirm-setup-prompt', { confirmValue: 'false' });
    page.shell.clickAction('choose-setup-option');
    await flushPendingWork();

    expect(setupRunGateway.submittedAnswers).toEqual([]);
  });

  it('answers a confirm prompt with false from the cancel button', async () => {
    const { setupRunGateway, runEvents, controller, page } = setupWizard();
    controller.mount(page);
    await flushPendingWork();
    runEvents.emit(new AwaitingInputEventBuilder().withStep('secrets').asConfirm().build());

    page.shell.clickAction('confirm-setup-prompt', { confirmValue: 'false' });
    await flushPendingWork();

    expect(setupRunGateway.submittedAnswers).toEqual([
      { runId: 'run-1', answer: { kind: 'confirm', value: false } },
    ]);
  });

  it('stops following the run once complete, but still reacts to the other tabs', async () => {
    const { runEvents, completion, controller, page, visited } = setupWizard();
    controller.mount(page);
    await flushPendingWork();

    runEvents.emit(new DoneEventBuilder().build());
    completion.completeInAnotherTab();

    expect(runEvents.stopCount).toBe(1);
    expect(visited).toEqual(['/dashboard/']);
  });

  it('observed run: polls once and keeps the relaunch available', async () => {
    const { setupRunGateway, runEvents, scheduler, controller, page } = setupWizard();
    setupRunGateway.startResult = new SetupRunBuilder().observed().build();
    controller.mount(page);
    await flushPendingWork();

    runEvents.loseStream();
    await flushPendingWork();
    scheduler.advanceBy(6000);
    await flushPendingWork();

    expect(setupRunGateway.loadCount).toBe(1);
    expect(page.relaunchButton.hidden).toBe(false);
    expect(scheduler.pendingTaskCount()).toBe(0);
  });

  it('cleans everything up once unmounted', async () => {
    const { runEvents, completion, scheduler, animationFrames, controller, page } = setupWizard({
      canvasSupported: true,
      reducedMotion: false,
    });
    const unmount = controller.mount(page);
    await flushPendingWork();
    runEvents.loseStream();
    await flushPendingWork();

    unmount();
    page.shell.clickAction('relaunch-setup');

    expect(runEvents.stopCount).toBe(1);
    expect(completion.listenerCount()).toBe(0);
    expect(scheduler.pendingTaskCount()).toBe(0);
    expect(animationFrames.pendingFrameCount()).toBe(0);
    expect(page.shell.listenerCount('click')).toBe(0);
    expect(page.shell.listenerCount('submit')).toBe(0);
    expect(page.relaunchButton.disabled).toBe(false);
  });
});
