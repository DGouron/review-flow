import type { AnswerInput } from '@/frontend/modules/setupWizard/entities/setupAnswer.js';
import type { SetupCompletionGateway } from '@/frontend/modules/setupWizard/entities/setupCompletion.gateway.js';
import type { SetupRunEvent } from '@/frontend/modules/setupWizard/entities/setupRunEvent.js';
import type { SetupRunEventsGateway } from '@/frontend/modules/setupWizard/entities/setupRunEvents.gateway.js';
import type { SetupWizardSession } from '@/frontend/modules/setupWizard/entities/setupWizardSession.js';
import type {
  AvatarAnimation,
  WireframeAvatarController,
} from '@/frontend/modules/setupWizard/interface-adapters/controllers/wireframeAvatar.controller.js';
import type { SetupWizardPresenter } from '@/frontend/modules/setupWizard/interface-adapters/presenters/setupWizard.presenter.js';
import type { SetupWizardViewModel } from '@/frontend/modules/setupWizard/interface-adapters/viewModels/setupWizard.viewModel.js';
import {
  avatarFormView,
  bannersView,
  plainTextView,
  stepRowsView,
} from '@/frontend/modules/setupWizard/interface-adapters/views/setupWizard.view.js';
import type { HandleSetupStreamLossUseCase } from '@/frontend/modules/setupWizard/usecases/handleSetupStreamLoss.usecase.js';
import type { PollSetupProgressUseCase } from '@/frontend/modules/setupWizard/usecases/pollSetupProgress.usecase.js';
import type { RecordSetupEventUseCase } from '@/frontend/modules/setupWizard/usecases/recordSetupEvent.usecase.js';
import type { RelaunchSetupUseCase } from '@/frontend/modules/setupWizard/usecases/relaunchSetup.usecase.js';
import type { StartSetupRunUseCase } from '@/frontend/modules/setupWizard/usecases/startSetupRun.usecase.js';
import type { SubmitSetupAnswerUseCase } from '@/frontend/modules/setupWizard/usecases/submitSetupAnswer.usecase.js';
import { delegateActions } from '@/frontend/shared/foundation/actionDelegation.js';
import type { StrokeCanvas } from '@/frontend/shared/foundation/canvasSeam.js';
import { setHtmlIfChanged } from '@/frontend/shared/foundation/domPatch.js';
import type { ActionRoot, ViewTarget } from '@/frontend/shared/foundation/domSeam.js';
import type {
  DataAttributeTarget,
  DisableTarget,
  VisibilityTarget,
} from '@/frontend/shared/foundation/elementSeam.js';
import { readFieldValues } from '@/frontend/shared/foundation/elementSeam.js';
import type { Scheduler } from '@/frontend/shared/foundation/scheduler.js';

export const SETUP_STATE_POLL_INTERVAL_MILLISECONDS = 2000;
export const DASHBOARD_URL = '/dashboard/';
export const SETUP_URL = '/setup';

/** The regions of `setup.html` the controller writes to; events are delegated on the shell. */
export type SetupWizardPage = {
  readonly shell: ActionRoot & DataAttributeTarget;
  readonly heading: ViewTarget;
  readonly banners: ViewTarget;
  readonly disconnectBanner: VisibilityTarget;
  readonly readOnlyBanner: ViewTarget & VisibilityTarget;
  readonly relaunchButton: VisibilityTarget & DisableTarget;
  readonly avatarPanel: VisibilityTarget;
  readonly avatarCanvas: StrokeCanvas;
  readonly avatarStatus: ViewTarget;
  readonly avatarForm: ViewTarget;
  readonly steps: ViewTarget & VisibilityTarget;
  readonly liveRegion: ViewTarget;
};

export type SetupWizardControllerDependencies = {
  session: SetupWizardSession;
  startSetupRun: StartSetupRunUseCase;
  recordSetupEvent: RecordSetupEventUseCase;
  handleStreamLoss: HandleSetupStreamLossUseCase;
  pollSetupProgress: PollSetupProgressUseCase;
  submitSetupAnswer: SubmitSetupAnswerUseCase;
  relaunchSetup: RelaunchSetupUseCase;
  runEvents: SetupRunEventsGateway;
  completion: SetupCompletionGateway;
  presenter: SetupWizardPresenter;
  avatar: WireframeAvatarController;
  scheduler: Scheduler;
  navigate: (url: string) => void;
};

export class SetupWizardController {
  private page: SetupWizardPage | null = null;
  private animation: AvatarAnimation | null = null;
  private stops: Array<() => void> = [];
  private stopFollowing: (() => void) | null = null;

  constructor(private readonly dependencies: SetupWizardControllerDependencies) {}

  /** Renders the page, starts or joins the run and follows it; returns the unmount function. */
  mount(page: SetupWizardPage): () => void {
    this.page = page;
    const viewModel = this.render();
    if (viewModel.avatar) {
      this.animation = this.dependencies.avatar.mount(page.avatarCanvas, viewModel.avatar.state);
    }
    this.stops.push(
      delegateActions(page.shell, 'click', {
        'relaunch-setup': () => void this.relaunch(),
        'confirm-setup-prompt': (element) =>
          void this.answer({
            source: 'confirmation',
            confirmed: element.dataset.confirmValue === 'true',
          }),
        'choose-setup-option': (element) =>
          void this.answer({ source: 'option', value: element.dataset.choiceValue ?? null }),
      }),
      delegateActions(page.shell, 'submit', {
        'answer-setup-prompt': (_element, event) => {
          event.preventDefault();
          void this.answer({ source: 'fields', values: readFieldValues(event.target, 'value') });
        },
      }),
      this.dependencies.completion.onCompletedInAnotherTab(() => this.leaveFor(DASHBOARD_URL)),
    );
    void this.start();
    return () => this.unmount();
  }

  private async start(): Promise<void> {
    const run = await this.dependencies.startSetupRun.execute();
    if (this.page === null) return;
    this.render();
    if (run === null) return;
    this.stopFollowing = this.dependencies.runEvents.follow(run.runId, {
      onEvent: (event) => this.receive(event),
      onStreamLost: () => this.recoverFromStreamLoss(),
    });
  }

  private receive(event: SetupRunEvent): void {
    const progress = this.dependencies.recordSetupEvent.execute(event);
    this.render();
    if (progress.kind === 'running') return;
    this.stopFollowingRun();
    this.stops.push(
      this.dependencies.scheduler.after(progress.redirectDelayMilliseconds, () =>
        this.leaveFor(DASHBOARD_URL),
      ),
    );
  }

  private recoverFromStreamLoss(): void {
    const fallback = this.dependencies.handleStreamLoss.execute();
    this.render();
    if (fallback === 'none') return;
    void this.poll();
    if (fallback === 'pollOnce') return;
    this.stops.push(
      this.dependencies.scheduler.every(
        SETUP_STATE_POLL_INTERVAL_MILLISECONDS,
        () => void this.poll(),
      ),
    );
  }

  private async poll(): Promise<void> {
    await this.dependencies.pollSetupProgress.execute();
    this.render();
  }

  private async answer(input: AnswerInput): Promise<void> {
    await this.dependencies.submitSetupAnswer.execute(input);
    this.render();
  }

  private async relaunch(): Promise<void> {
    const cancelling = this.dependencies.relaunchSetup.execute();
    this.render();
    await cancelling;
    this.dependencies.navigate(SETUP_URL);
  }

  private leaveFor(url: string): void {
    this.animation?.stop();
    this.animation = null;
    this.dependencies.navigate(url);
  }

  private stopFollowingRun(): void {
    this.stopFollowing?.();
    this.stopFollowing = null;
  }

  private unmount(): void {
    for (const stop of this.stops) stop();
    this.stops = [];
    this.stopFollowingRun();
    this.animation?.stop();
    this.animation = null;
    this.page = null;
  }

  private render(): SetupWizardViewModel {
    const viewModel = this.dependencies.presenter.present(this.dependencies.session.snapshot());
    if (this.page) applyViewModel(this.page, viewModel, this.animation);
    return viewModel;
  }
}

function applyViewModel(
  page: SetupWizardPage,
  viewModel: SetupWizardViewModel,
  animation: AvatarAnimation | null,
): void {
  page.shell.dataset.boot = viewModel.boot;
  if (viewModel.reducedMotion) page.shell.dataset.reducedMotion = 'true';
  if (viewModel.heading !== null) setHtmlIfChanged(page.heading, plainTextView(viewModel.heading));
  setHtmlIfChanged(page.banners, bannersView(viewModel.banners));
  page.disconnectBanner.hidden = viewModel.disconnectHidden;
  page.readOnlyBanner.hidden = viewModel.readOnlyHidden;
  if (viewModel.readOnlyNotice !== null) {
    setHtmlIfChanged(page.readOnlyBanner, plainTextView(viewModel.readOnlyNotice));
  }
  page.relaunchButton.hidden = viewModel.relaunchHidden;
  page.relaunchButton.disabled = viewModel.relaunchDisabled;
  page.steps.hidden = viewModel.stepsHidden;
  setHtmlIfChanged(page.steps, stepRowsView(viewModel.steps));
  page.avatarPanel.hidden = viewModel.avatarHidden;
  if (viewModel.avatar) {
    setHtmlIfChanged(page.avatarStatus, plainTextView(viewModel.avatar.statusLabel));
    setHtmlIfChanged(page.avatarForm, avatarFormView(viewModel.avatar.form));
    animation?.show(viewModel.avatar.state);
  }
  if (viewModel.announcement !== null) {
    setHtmlIfChanged(page.liveRegion, plainTextView(viewModel.announcement));
  }
}
