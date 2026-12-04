import type { SetupRunEvent } from '@/frontend/modules/setupWizard/entities/setupRunEvent.js';
import type { SetupWizardEnvironment } from '@/frontend/modules/setupWizard/entities/setupWizardSession.js';
import { SetupWizardSession } from '@/frontend/modules/setupWizard/entities/setupWizardSession.js';
import { SetupAnswerFormPresenter } from '@/frontend/modules/setupWizard/interface-adapters/presenters/setupAnswerForm.presenter.js';
import { SetupWizardPresenter } from '@/frontend/modules/setupWizard/interface-adapters/presenters/setupWizard.presenter.js';
import { setupWizardTranslations } from '@/frontend/modules/setupWizard/setupWizard.translations.js';
import type { Language } from '@/frontend/shared/foundation/translator.js';
import { DictionaryTranslator } from '@/frontend/shared/foundation/translator.js';
import { AwaitingInputEventBuilder } from '@/tests/builders/frontend/awaitingInputEvent.builder.js';
import { DoneEventBuilder } from '@/tests/builders/frontend/doneEvent.builder.js';
import { InstructionsEventBuilder } from '@/tests/builders/frontend/instructionsEvent.builder.js';
import { ResumeEventBuilder } from '@/tests/builders/frontend/resumeEvent.builder.js';
import { SetupRunBuilder } from '@/tests/builders/frontend/setupRun.builder.js';
import { StepEventBuilder } from '@/tests/builders/frontend/stepEvent.builder.js';
import { WarningEventBuilder } from '@/tests/builders/frontend/warningEvent.builder.js';

const STEPS_DISPLAY: SetupWizardEnvironment = { canvasSupported: false, reducedMotion: false };
const AVATAR_DISPLAY: SetupWizardEnvironment = { canvasSupported: true, reducedMotion: false };

type Scene = {
  environment?: SetupWizardEnvironment;
  run?: SetupRunBuilder | null;
  events?: readonly SetupRunEvent[];
  language?: Language;
};

function present(scene: Scene = {}) {
  const session = new SetupWizardSession(scene.environment ?? STEPS_DISPLAY);
  const run = scene.run === undefined ? new SetupRunBuilder() : scene.run;
  if (run) session.attach(run.build());
  for (const event of scene.events ?? []) session.receive(event);
  const translator = new DictionaryTranslator(scene.language ?? 'fr', [setupWizardTranslations]);
  const presenter = new SetupWizardPresenter(translator, new SetupAnswerFormPresenter(translator));
  return { session, viewModel: presenter.present(session.snapshot()), presenter };
}

describe('SetupWizardPresenter', () => {
  it('boot: pending without run, nothing announced, no heading change', () => {
    const { viewModel } = present({ run: null });

    expect(viewModel).toMatchObject({
      boot: 'pending',
      heading: null,
      banners: [],
      disconnectHidden: true,
      readOnlyNotice: null,
      readOnlyHidden: true,
      relaunchHidden: true,
      relaunchDisabled: false,
      stepsHidden: false,
      avatarHidden: true,
      avatar: null,
      announcement: null,
    });
    expect(viewModel.steps).toHaveLength(10);
  });

  it('rows: labels, status labels and modifiers of each step', () => {
    const { viewModel } = present({
      events: [
        new StepEventBuilder().withStep('claude-login').blocked('Lancez claude login').build(),
        new AwaitingInputEventBuilder().withStep('add-project').build(),
      ],
    });

    expect(viewModel.steps[1]).toEqual({
      stepId: 'claude-login',
      status: 'blocked',
      statusModifier: 'blocked',
      label: '// CLAUDE LOGIN',
      statusLabel: 'BLOCKED',
      message: 'Vérification des dépendances',
      remediation: 'Lancez claude login',
      form: null,
    });
    expect(viewModel.steps[4]).toMatchObject({
      status: 'awaiting_input',
      statusModifier: 'awaiting-input',
      statusLabel: 'AWAITING INPUT',
      message: 'Chemin du projet ?',
      form: { stepId: 'add-project', kind: 'text' },
    });
    expect(viewModel.steps[0].form).toBeNull();
  });

  it('announcement: the step in progress, its position and lowercase status', () => {
    const { viewModel } = present({
      events: [new StepEventBuilder().withStep('daemon').build()],
    });

    expect(viewModel.announcement).toBe('Step 3 of 10, in progress: Daemon');
  });

  it('banners: resume, done, instructions and warning in arrival order, resume as heading', () => {
    const { viewModel } = present({
      events: [
        new InstructionsEventBuilder().withLines(['Run claude login', 'Then retry']).build(),
        new ResumeEventBuilder().at('pipeline', 6).build(),
        new WarningEventBuilder().withMessage('Daemon already running').build(),
        new DoneEventBuilder().build(),
      ],
    });

    expect(viewModel.heading).toBe('// REPRISE — Étape 6/10');
    expect(viewModel.banners).toEqual([
      { kind: 'instructions', title: '// INSTRUCTIONS', lines: ['Run claude login', 'Then retry'] },
      { kind: 'resume', text: '// REPRISE — Étape 6/10' },
      { kind: 'warning', title: '// ATTENTION', message: 'Daemon already running' },
      { kind: 'done', text: '// SETUP TERMINÉ' },
    ]);
  });

  it('observed run: read-only notice, relaunch offered, no form', () => {
    const { viewModel } = present({
      run: new SetupRunBuilder().observed(),
      events: [new AwaitingInputEventBuilder().build()],
    });

    expect(viewModel).toMatchObject({
      boot: 'ready',
      readOnlyNotice: '// SETUP DÉJÀ EN COURS dans un autre onglet',
      readOnlyHidden: false,
      relaunchHidden: false,
    });
    expect(viewModel.steps.every((row) => row.form === null)).toBe(true);
  });

  it('disconnected and relaunching: banner shown, relaunch offered then disabled', () => {
    const { session, presenter } = present();
    session.markDisconnected();
    session.requestRelaunch();

    expect(presenter.present(session.snapshot())).toMatchObject({
      disconnectHidden: false,
      relaunchHidden: false,
      relaunchDisabled: true,
    });
  });

  it('avatar: hides the rows and carries the state, its label and the form', () => {
    const { viewModel } = present({
      environment: AVATAR_DISPLAY,
      events: [new AwaitingInputEventBuilder().asConfirm().build()],
    });

    expect(viewModel.stepsHidden).toBe(true);
    expect(viewModel.steps).toEqual([]);
    expect(viewModel.avatarHidden).toBe(false);
    expect(viewModel.avatar).toMatchObject({
      state: 'listening',
      statusLabel: '// ÉTAT — LISTENING',
      form: { kind: 'confirm' },
    });
  });

  it('reduced motion is carried to the shell', () => {
    expect(
      present({ environment: { canvasSupported: true, reducedMotion: true } }).viewModel,
    ).toMatchObject({ reducedMotion: true, stepsHidden: false });
  });

  it('speaks english', () => {
    const { viewModel } = present({
      language: 'en',
      environment: AVATAR_DISPLAY,
      run: new SetupRunBuilder().observed(),
      events: [new ResumeEventBuilder().at('pipeline', 6).build()],
    });

    expect(viewModel.heading).toBe('// RESUMING — Step 6/10');
    expect(viewModel.readOnlyNotice).toBe('// SETUP ALREADY RUNNING in another tab');
    expect(viewModel.avatar?.statusLabel).toBe('// STATE — IDLE');
  });
});
