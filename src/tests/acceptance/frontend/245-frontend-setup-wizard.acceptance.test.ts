import { STEP_IDS } from '@/frontend/modules/setupWizard/entities/setupRunEvent.js';
import { composeSetupWizard } from '@/frontend/modules/setupWizard/setupWizard.composition.js';
import { setupWizardTranslations } from '@/frontend/modules/setupWizard/setupWizard.translations.js';
import type { FetchFunction } from '@/frontend/shared/foundation/fetchHttpClient.js';
import { FetchHttpClient } from '@/frontend/shared/foundation/fetchHttpClient.js';
import { DictionaryTranslator } from '@/frontend/shared/foundation/translator.js';
import { AwaitingInputEventBuilder } from '@/tests/builders/frontend/awaitingInputEvent.builder.js';
import { DoneEventBuilder } from '@/tests/builders/frontend/doneEvent.builder.js';
import { ResumeEventBuilder } from '@/tests/builders/frontend/resumeEvent.builder.js';
import { SetupStatePayloadBuilder } from '@/tests/builders/frontend/setupStatePayload.builder.js';
import { StepEventBuilder } from '@/tests/builders/frontend/stepEvent.builder.js';
import { WarningEventBuilder } from '@/tests/builders/frontend/warningEvent.builder.js';
import { flushPendingWork } from '@/tests/helpers/frontend/flushPendingWork.js';
import { FakeAnimationFrames } from '@/tests/stubs/frontend/fakeAnimationFrames.stub.js';
import {
  FakeStorageChanges,
  MemoryBrowserStorage,
} from '@/tests/stubs/frontend/fakeBrowserStorage.stub.js';
import { FakeEventStreamClient } from '@/tests/stubs/frontend/fakeEventStreamClient.stub.js';
import {
  checkbox,
  FakeSetupWizardPage,
  textField,
} from '@/tests/stubs/frontend/fakeSetupWizardPage.stub.js';
import { ManualScheduler } from '@/tests/stubs/frontend/manualScheduler.stub.js';

type RecordedRequest = { readonly method: string; readonly url: string; readonly body: unknown };

class FakeSetupServer {
  readonly requests: RecordedRequest[] = [];
  startResponse: () => Response = () => Response.json({ runId: 'run-1' });
  stateResponse: () => Response = () => Response.json(new SetupStatePayloadBuilder().build());
  inputResponse: () => Response = () => Response.json({ status: 'written' });

  readonly fetch: FetchFunction = async (url, init) => {
    const body = typeof init?.body === 'string' ? JSON.parse(init.body) : null;
    this.requests.push({ method: init?.method ?? 'GET', url, body });
    if (url === '/api/setup/start') return this.startResponse();
    if (url === '/api/setup/state') return this.stateResponse();
    if (url === '/api/setup/input') return this.inputResponse();
    return Response.json({ status: 'cancelled' });
  };

  requestsTo(url: string): RecordedRequest[] {
    return this.requests.filter((request) => request.url === url);
  }
}

type Environment = { canvasSupported?: boolean; reducedMotion?: boolean };

async function openSetupPage(environment: Environment = {}) {
  const server = new FakeSetupServer();
  const stream = new FakeEventStreamClient();
  const storage = new MemoryBrowserStorage();
  const storageChanges = new FakeStorageChanges();
  const scheduler = new ManualScheduler();
  const frames = new FakeAnimationFrames();
  const page = new FakeSetupWizardPage();
  const visited: string[] = [];
  const controller = composeSetupWizard({
    httpClient: new FetchHttpClient(server.fetch),
    eventStreamClient: stream,
    storage,
    storageChanges,
    scheduler,
    animationFrames: frames,
    translator: new DictionaryTranslator('fr', [setupWizardTranslations]),
    environment: {
      canvasSupported: environment.canvasSupported ?? false,
      reducedMotion: environment.reducedMotion ?? false,
    },
    readCssVariable: () => ' #36C5A0 ',
    navigate: (url) => visited.push(url),
  });
  return { server, stream, storage, storageChanges, scheduler, frames, page, visited, controller };
}

async function mountedSetupPage(environment: Environment = {}) {
  const opened = await openSetupPage(environment);
  opened.controller.mount(opened.page);
  await flushPendingWork();
  return opened;
}

describe('SPEC-245 setup wizard page', () => {
  it('owned run: follows the run stream and leaves the boot state', async () => {
    const { server, stream, page } = await mountedSetupPage();

    expect(server.requestsTo('/api/setup/start')).toEqual([
      { method: 'POST', url: '/api/setup/start', body: null },
    ]);
    expect(stream.openedUrls).toEqual(['/api/setup/events?runId=run-1']);
    expect(page.shell.dataset.boot).toBe('ready');
    expect(page.readOnlyBanner.hidden).toBe(true);
    expect(page.relaunchButton.hidden).toBe(true);
  });

  it('observed run: shows the read-only notice and never offers a form', async () => {
    const opened = await openSetupPage();
    opened.server.startResponse = () =>
      Response.json({ error: 'setup-already-active', runId: 'run-1' }, { status: 409 });
    opened.controller.mount(opened.page);
    await flushPendingWork();

    opened.stream.send(new AwaitingInputEventBuilder().build());

    expect(opened.page.readOnlyBanner.hidden).toBe(false);
    expect(opened.page.readOnlyBanner.innerHTML).toBe(
      '// SETUP DÉJÀ EN COURS dans un autre onglet',
    );
    expect(opened.page.relaunchButton.hidden).toBe(false);
    expect(opened.stream.openedUrls).toEqual(['/api/setup/events?runId=run-1']);
    expect(opened.page.steps.innerHTML).not.toContain('setup-form');
  });

  it('progress: lists the 10 steps and announces the step in progress', async () => {
    const { stream, page } = await mountedSetupPage();

    stream.send(new StepEventBuilder().withStep('dependencies').build());

    for (const stepId of STEP_IDS) expect(page.stepRow(stepId)).not.toBe('');
    expect(page.stepRow('dependencies')).toContain('IN PROGRESS');
    expect(page.stepRow('daemon')).toContain('data-status="pending"');
    expect(page.liveRegion.innerHTML).toBe('Step 1 of 10, in progress: Dependencies');
  });

  it('completed steps: every step succeeded, banners never become an 11th row', async () => {
    const { stream, page } = await mountedSetupPage();

    for (const stepId of STEP_IDS) {
      stream.send(new StepEventBuilder().withStep(stepId).build());
      stream.send(new StepEventBuilder().withStep(stepId).succeeded().build());
    }
    stream.send(new ResumeEventBuilder().at('add-project', 5).build());
    stream.send(new WarningEventBuilder().withMessage('Daemon already running').build());

    expect(page.steps.innerHTML.match(/<li /g)).toHaveLength(10);
    expect(page.steps.innerHTML.match(/data-status="succeeded"/g)).toHaveLength(20);
    expect(page.heading.innerHTML).toBe('// REPRISE — Étape 5/10');
    expect(page.banners.innerHTML).toContain('// REPRISE — Étape 5/10');
    expect(page.banners.innerHTML).toContain('// ATTENTION');
    expect(page.banners.innerHTML.indexOf('REPRISE')).toBeLessThan(
      page.banners.innerHTML.indexOf('ATTENTION'),
    );
  });

  it('text answer: posts the typed text for the run', async () => {
    const { server, stream, page } = await mountedSetupPage();
    stream.send(new AwaitingInputEventBuilder().withStep('add-project').build());

    const submit = page.submitAnswer([textField('/home/u/api')]);
    await flushPendingWork();

    expect(page.stepRow('add-project')).toContain('class="setup-form"');
    expect(submit.defaultPrevented).toBe(true);
    expect(server.requestsTo('/api/setup/input')).toEqual([
      {
        method: 'POST',
        url: '/api/setup/input',
        body: { runId: 'run-1', kind: 'text', value: '/home/u/api' },
      },
    ]);
  });

  it('confirm answer: posts a boolean', async () => {
    const { server, stream, page } = await mountedSetupPage();
    stream.send(new AwaitingInputEventBuilder().withStep('secrets').asConfirm().build());

    page.shell.clickAction('confirm-setup-prompt', { confirmValue: 'true' });
    await flushPendingWork();

    expect(server.requestsTo('/api/setup/input')[0]?.body).toEqual({
      runId: 'run-1',
      kind: 'confirm',
      value: true,
    });
  });

  it('choice answer: posts the picked option', async () => {
    const { server, stream, page } = await mountedSetupPage();
    stream.send(
      new AwaitingInputEventBuilder()
        .withStep('pipeline')
        .asChoice([
          { label: 'Backend', value: 'backend' },
          { label: 'Frontend', value: 'frontend' },
        ])
        .build(),
    );

    page.shell.clickAction('choose-setup-option', { choiceValue: 'backend' });
    await flushPendingWork();

    expect(server.requestsTo('/api/setup/input')[0]?.body).toEqual({
      runId: 'run-1',
      kind: 'choice',
      value: 'backend',
    });
  });

  it('multi-select answer: posts the checked options', async () => {
    const { server, stream, page } = await mountedSetupPage();
    stream.send(
      new AwaitingInputEventBuilder()
        .withStep('pipeline')
        .asMultiSelect([
          { label: 'SOLID', value: 'solid' },
          { label: 'Testing', value: 'testing' },
        ])
        .build(),
    );

    page.submitAnswer([checkbox('solid', true), checkbox('testing', true)]);
    await flushPendingWork();

    expect(server.requestsTo('/api/setup/input')[0]?.body).toEqual({
      runId: 'run-1',
      kind: 'multiSelect',
      value: ['solid', 'testing'],
    });
  });

  it('choice not offered: refuses before posting', async () => {
    const { server, stream, page } = await mountedSetupPage();
    stream.send(
      new AwaitingInputEventBuilder()
        .withStep('pipeline')
        .asChoice([{ label: 'Backend', value: 'backend' }])
        .build(),
    );

    page.shell.clickAction('choose-setup-option', { choiceValue: 'database' });
    await flushPendingWork();

    expect(page.stepRow('pipeline')).toContain(
      'Le choix sélectionné ne fait pas partie des options proposées',
    );
    expect(server.requestsTo('/api/setup/input')).toEqual([]);
  });

  it('session expired: shows the server refusal until the next event', async () => {
    const { server, stream, page } = await mountedSetupPage();
    server.inputResponse = () => Response.json({ error: 'no-active-run' }, { status: 409 });
    stream.send(new AwaitingInputEventBuilder().withStep('add-project').build());

    page.submitAnswer([textField('/home/u/api')]);
    await flushPendingWork();
    const rowAfterRefusal = page.stepRow('add-project');
    stream.send(new StepEventBuilder().withStep('add-project').succeeded().build());

    expect(rowAfterRefusal).toContain('// SESSION EXPIRÉE — relancez le wizard');
    expect(rowAfterRefusal).toContain('value="/home/u/api"');
    expect(page.steps.innerHTML).not.toContain('SESSION EXPIRÉE');
  });

  it('stream lost (owner): shows the disconnection and polls the state every 2 s', async () => {
    const { server, stream, scheduler, page } = await mountedSetupPage();
    server.stateResponse = () =>
      Response.json(
        new SetupStatePayloadBuilder()
          .withStepOutcome('pipeline', { status: 'blocked', remediation: 'Add a git remote' })
          .build(),
      );

    stream.dropConnection();
    await flushPendingWork();
    const pollsAfterLoss = server.requestsTo('/api/setup/state').length;
    scheduler.advanceBy(2000);
    await flushPendingWork();

    expect(page.disconnectBanner.hidden).toBe(false);
    expect(page.relaunchButton.hidden).toBe(false);
    expect(pollsAfterLoss).toBe(1);
    expect(server.requestsTo('/api/setup/state')).toHaveLength(2);
    expect(page.stepRow('pipeline')).toContain('Add a git remote');
    expect(page.stepRow('dependencies')).toContain('data-status="succeeded"');
  });

  it('stream lost (observer): polls once, silently', async () => {
    const opened = await openSetupPage();
    opened.server.startResponse = () =>
      Response.json({ error: 'setup-already-active', runId: 'run-1' }, { status: 409 });
    opened.controller.mount(opened.page);
    await flushPendingWork();

    opened.stream.dropConnection();
    await flushPendingWork();
    opened.scheduler.advanceBy(10000);
    await flushPendingWork();

    expect(opened.server.requestsTo('/api/setup/state')).toHaveLength(1);
    expect(opened.page.disconnectBanner.hidden).toBe(true);
  });

  it('completion: remembers it for other tabs and goes to the dashboard after 3 s', async () => {
    const { stream, storage, scheduler, page, visited } = await mountedSetupPage();
    const completedAt = scheduler.now();

    stream.send(new DoneEventBuilder().build());
    scheduler.advanceBy(2999);
    const visitedBeforeDelay = [...visited];
    scheduler.advanceBy(1);

    expect(page.banners.innerHTML).toContain('// SETUP TERMINÉ');
    expect(storage.read('reviewflow.setup.completed')).toBe(String(completedAt));
    expect(stream.closed).toBe(true);
    expect(visitedBeforeDelay).toEqual([]);
    expect(visited).toEqual(['/dashboard/']);
  });

  it('completion with reduced motion: goes to the dashboard at once', async () => {
    const { stream, scheduler, page, visited } = await mountedSetupPage({ reducedMotion: true });

    stream.send(new DoneEventBuilder().build());
    scheduler.advanceBy(0);

    expect(page.shell.dataset.reducedMotion).toBe('true');
    expect(visited).toEqual(['/dashboard/']);
  });

  it('other tab completed: goes to the dashboard at once', async () => {
    const { storageChanges, visited } = await mountedSetupPage();

    storageChanges.changeFromAnotherTab('reviewflow.setup.completed');

    expect(visited).toEqual(['/dashboard/']);
  });

  it('relaunch: disables the button, cancels the run and reloads the wizard', async () => {
    const { server, stream, page, visited } = await mountedSetupPage();
    stream.dropConnection();
    await flushPendingWork();

    page.shell.clickAction('relaunch-setup');
    const disabledWhileCancelling = page.relaunchButton.disabled;
    await flushPendingWork();

    expect(disabledWhileCancelling).toBe(true);
    expect(server.requestsTo('/api/setup/cancel')).toEqual([
      { method: 'POST', url: '/api/setup/cancel', body: null },
    ]);
    expect(visited).toEqual(['/setup']);
  });

  it('avatar: replaces the step list and follows the run state', async () => {
    const { stream, scheduler, frames, page } = await mountedSetupPage({ canvasSupported: true });
    const timeline: string[] = [page.avatarStatus.innerHTML];

    stream.send(new StepEventBuilder().withStep('dependencies').build());
    timeline.push(page.avatarStatus.innerHTML);
    stream.send(new StepEventBuilder().withStep('dependencies').succeeded().build());
    timeline.push(page.avatarStatus.innerHTML);
    stream.send(
      new StepEventBuilder().withStep('pipeline').blocked('Ajoutez un remote git').build(),
    );
    timeline.push(page.avatarStatus.innerHTML);
    stream.send(
      new AwaitingInputEventBuilder().asChoice([{ label: 'GitHub', value: 'github' }]).build(),
    );
    timeline.push(page.avatarStatus.innerHTML);
    stream.send(new WarningEventBuilder().build());
    timeline.push(page.avatarStatus.innerHTML);
    frames.runFrame(16);
    stream.send(new DoneEventBuilder().build());
    timeline.push(page.avatarStatus.innerHTML);
    scheduler.advanceBy(3000);

    expect(page.steps.hidden).toBe(true);
    expect(page.avatarPanel.hidden).toBe(false);
    expect(timeline).toEqual([
      '// ÉTAT — IDLE',
      '// ÉTAT — WORKING',
      '// ÉTAT — SUCCESS',
      '// ÉTAT — ERROR',
      '// ÉTAT — LISTENING',
      '// ÉTAT — WORKING',
      '// ÉTAT — CELEBRATING',
    ]);
    expect(page.avatarCanvas.context?.strokes()).toEqual([
      { kind: 'stroke', lineWidth: 1.5, strokeStyle: '#36C5A0' },
    ]);
    expect(frames.pendingFrameCount()).toBe(0);
  });

  it('avatar prompt: the form is shown under the avatar', async () => {
    const { stream, page } = await mountedSetupPage({ canvasSupported: true });

    stream.send(new AwaitingInputEventBuilder().asConfirm().build());

    expect(page.avatarForm.innerHTML).toContain('data-kind="confirm"');
    expect(page.avatarForm.innerHTML).toContain('Confirmer');
  });

  it('reduced motion: keeps the step list instead of the avatar', async () => {
    const { page } = await mountedSetupPage({ canvasSupported: true, reducedMotion: true });

    expect(page.steps.hidden).toBe(false);
    expect(page.avatarPanel.hidden).toBe(true);
    expect(page.steps.innerHTML).toContain('data-step-id="dependencies"');
  });
});
