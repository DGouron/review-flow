import { playbackStepMilliseconds } from '@/frontend/modules/tribunal/entities/hearingPlayback.js';
import type { TribunalLiveEventsGateway } from '@/frontend/modules/tribunal/entities/tribunal.gateway.js';
import type { HearingPhase } from '@/frontend/modules/tribunal/entities/tribunalHearing.js';
import { HEARING_PHASES } from '@/frontend/modules/tribunal/entities/tribunalHearing.js';
import type { TribunalSession } from '@/frontend/modules/tribunal/entities/tribunalSession.js';
import { DEFAULT_SELECTED_ROLE } from '@/frontend/modules/tribunal/entities/tribunalSession.js';
import type {
  CourtroomAnimation,
  CourtroomCanvasController,
} from '@/frontend/modules/tribunal/interface-adapters/controllers/courtroomCanvas.controller.js';
import { HearingPollingController } from '@/frontend/modules/tribunal/interface-adapters/controllers/hearingPolling.controller.js';
import type { TribunalPagePresenter } from '@/frontend/modules/tribunal/interface-adapters/presenters/tribunalPage.presenter.js';
import type { CourtroomSceneViewModel } from '@/frontend/modules/tribunal/interface-adapters/viewModels/tribunalPage.viewModel.js';
import { tribunalPageView } from '@/frontend/modules/tribunal/interface-adapters/views/tribunalPage.view.js';
import type { FollowTribunalProjectUseCase } from '@/frontend/modules/tribunal/usecases/followTribunalProject.usecase.js';
import type { OpenTribunalHearingUseCase } from '@/frontend/modules/tribunal/usecases/openTribunalHearing.usecase.js';
import type { RefreshTribunalHearingUseCase } from '@/frontend/modules/tribunal/usecases/refreshTribunalHearing.usecase.js';
import type { RefreshTribunalLiveStateUseCase } from '@/frontend/modules/tribunal/usecases/refreshTribunalLiveState.usecase.js';
import type {
  CourtroomCommand,
  SteerCourtroomUseCase,
} from '@/frontend/modules/tribunal/usecases/steerCourtroom.usecase.js';
import type { ActionHandler } from '@/frontend/shared/foundation/actionDelegation.js';
import { delegateActions } from '@/frontend/shared/foundation/actionDelegation.js';
import { setHtmlIfChanged } from '@/frontend/shared/foundation/domPatch.js';
import type { ActionElement, ViewRoot } from '@/frontend/shared/foundation/domSeam.js';
import type { InteractiveCanvas } from '@/frontend/shared/foundation/paintCanvasSeam.js';
import type { Unsubscribe } from '@/frontend/shared/foundation/realtimeClient.js';
import type { Cancel, Scheduler } from '@/frontend/shared/foundation/scheduler.js';
import type { Language } from '@/frontend/shared/foundation/translator.js';
import type { IconRenderer } from '@/frontend/shared/shell/browserPorts.js';
import type { NavigationBadgesPort, NavigationPort } from '@/frontend/shared/shell/navigation.js';
import type { ReadableValue } from '@/frontend/shared/shell/observableValue.js';
import type { ProjectSelection } from '@/frontend/shared/shell/projectSelection.js';
import type { OpenTribunalRequest } from '@/frontend/shared/shell/viewSlot.js';

/** The shell ports the Tribunal view reads and drives. */
export type TribunalShellPorts = {
  readonly language: ReadableValue<Language>;
  readonly projectSelection: ReadableValue<ProjectSelection>;
  readonly navigation: NavigationPort;
  readonly navigationBadges: NavigationBadgesPort;
  readonly icons: IconRenderer;
  readonly openTribunalRequests: {
    subscribe(listener: (request: OpenTribunalRequest) => void): Unsubscribe;
  };
};

/** Gestures that leave the Tribunal view (the merge request sheet, the project settings). */
export type TribunalCrossViewPorts = {
  openMergeRequestDetail(mergeRequestId: string): void;
  openProjectSettings(): void;
};

export type TribunalEnvironment<Image> = {
  reducedMotion(): boolean;
  /** The `#tribunal-canvas` just rendered, or null. */
  findCanvas(): InteractiveCanvas<Image> | null;
};

export type TribunalControllerDependencies<Image> = {
  session: TribunalSession;
  followProject: FollowTribunalProjectUseCase;
  refreshLiveState: RefreshTribunalLiveStateUseCase;
  refreshHearing: RefreshTribunalHearingUseCase;
  openHearing: OpenTribunalHearingUseCase;
  steer: SteerCourtroomUseCase;
  liveEvents: TribunalLiveEventsGateway;
  presenter: TribunalPagePresenter;
  canvas: CourtroomCanvasController<Image>;
  scheduler: Scheduler;
  shell: TribunalShellPorts;
  crossView: TribunalCrossViewPorts;
  environment: TribunalEnvironment<Image>;
};

function phaseOf(value: string | undefined): HearingPhase {
  return HEARING_PHASES.find((phase) => phase === value) ?? 'opening';
}

function selectedValueOf(element: ActionElement): string {
  return 'value' in element && typeof element.value === 'string' ? element.value : '';
}

/** One mounted Tribunal view: the section root, the poller, the drawing and the playback timer. */
class MountedTribunal<Image> {
  private animation: CourtroomAnimation | null = null;
  private cancelPlayTimer: Cancel | null = null;
  private hasRendered = false;
  private readonly polling: HearingPollingController;
  private readonly stops: Array<() => void>;

  constructor(
    private readonly dependencies: TribunalControllerDependencies<Image>,
    private readonly root: ViewRoot,
  ) {
    const { shell, liveEvents } = dependencies;
    this.polling = new HearingPollingController(dependencies.scheduler, () =>
      this.refreshHearing(),
    );
    this.stops = [
      delegateActions(root, 'click', this.clickHandlers()),
      delegateActions(root, 'change', {
        'tribunal-select-pr': (element) => this.chooseHearing(selectedValueOf(element)),
      }),
      shell.projectSelection.subscribe((selection) => this.followProject(selection)),
      shell.navigation.subscribe((view) => this.showView(view === 'tribunal')),
      shell.language.subscribe(() => this.renderAgain()),
      shell.openTribunalRequests.subscribe((request) => this.openHearing(request)),
      liveEvents.onStateChanged(() => void this.refreshLiveState()),
    ];
    this.followProject(shell.projectSelection.current());
    this.showView(shell.navigation.current() === 'tribunal');
  }

  unmount(): void {
    this.polling.stop();
    this.stopDrawing();
    for (const stop of this.stops) stop();
  }

  private clickHandlers(): Record<string, ActionHandler> {
    const steerThenRender =
      (command: (element: ActionElement) => CourtroomCommand): ActionHandler =>
      (element) => {
        this.dependencies.steer.execute(command(element));
        this.render();
      };
    return {
      'tribunal-mode': steerThenRender((element) => ({
        kind: 'showMode',
        mode: element.dataset.mode === '2d' ? '2d' : '3d',
      })),
      'tribunal-side-tab': steerThenRender((element) => ({
        kind: 'showSideTab',
        sideTab: element.dataset.sideTab === 'dossier' ? 'dossier' : 'transcript',
      })),
      'tribunal-select-role': steerThenRender((element) => ({
        kind: 'selectRole',
        role: element.dataset.role ?? DEFAULT_SELECTED_ROLE,
      })),
      'tribunal-phase': steerThenRender((element) => ({
        kind: 'jumpToPhase',
        phase: phaseOf(element.dataset.phase),
      })),
      'tribunal-step': steerThenRender((element) => ({
        kind: 'step',
        delta: Number(element.dataset.delta) || 0,
      })),
      'tribunal-select-event': steerThenRender((element) => ({
        kind: 'selectStatement',
        index: Number(element.dataset.index) || 0,
      })),
      'tribunal-play-toggle': steerThenRender(() => ({ kind: 'togglePlay' })),
      'tribunal-speed': steerThenRender(() => ({ kind: 'toggleSpeed' })),
      'tribunal-replay': steerThenRender(() => ({ kind: 'replay' })),
      'tribunal-toggle-orbit': steerThenRender(() => ({ kind: 'toggleAutoOrbit' })),
      'tribunal-reset-camera': () => {
        this.dependencies.steer.execute({ kind: 'resetCamera' });
        this.animation?.resetCamera();
      },
      'open-history': (element) =>
        this.dependencies.crossView.openMergeRequestDetail(element.dataset.mrId ?? ''),
      'open-settings': () => this.dependencies.crossView.openProjectSettings(),
    };
  }

  private followProject(selection: ProjectSelection): void {
    if (this.dependencies.followProject.execute(selection) !== 'refresh') return;
    if (this.dependencies.shell.navigation.current() === 'tribunal') this.polling.start();
    else void this.refreshLiveState();
  }

  private showView(isTribunal: boolean): void {
    if (isTribunal) {
      this.polling.start();
      return;
    }
    this.polling.stop();
    this.stopDrawing();
  }

  private openHearing(request: OpenTribunalRequest): void {
    this.dependencies.openHearing.execute(request);
    this.dependencies.shell.navigation.show('tribunal');
  }

  private chooseHearing(jobId: string): void {
    this.dependencies.steer.execute({ kind: 'chooseHearing', jobId: jobId || null });
    void this.refreshHearing();
  }

  private async refreshLiveState(): Promise<void> {
    try {
      await this.dependencies.refreshLiveState.execute();
      this.publishLiveBadge();
    } catch {
      return;
    }
  }

  private async refreshHearing(): Promise<boolean> {
    try {
      const refresh = await this.dependencies.refreshHearing.execute();
      if (refresh === 'noProject') return false;
      this.publishLiveBadge();
      this.render();
      return refresh === 'live';
    } catch {
      this.publishLiveBadge();
      return false;
    }
  }

  private publishLiveBadge(): void {
    this.dependencies.shell.navigationBadges.publish({
      tribunalLive: this.dependencies.session.isLive(),
    });
  }

  private renderAgain(): void {
    if (this.hasRendered) this.render();
  }

  private render(): void {
    const { presenter, environment, session, shell } = this.dependencies;
    this.hasRendered = true;
    const reducedMotion = environment.reducedMotion();
    const page = presenter.present({ snapshot: session.snapshot(), reducedMotion });
    this.stopDrawing();
    setHtmlIfChanged(this.root, tribunalPageView(page));
    shell.icons.refresh();
    if (shell.navigation.current() !== 'tribunal') return;
    const scene = page.kind === 'hearing' ? page.canvasScene : null;
    if (scene) this.startDrawing(scene, reducedMotion);
    this.syncPlayTimer();
  }

  private startDrawing(scene: CourtroomSceneViewModel, reducedMotion: boolean): void {
    const canvas = this.dependencies.environment.findCanvas();
    if (!canvas) return;
    this.animation = this.dependencies.canvas.mount({
      canvas,
      scene,
      reducedMotion,
      onSelectRole: (role) => {
        this.dependencies.steer.execute({ kind: 'selectRole', role });
        this.render();
      },
    });
  }

  private stopDrawing(): void {
    this.animation?.stop();
    this.animation = null;
    this.cancelPlayTimer?.();
    this.cancelPlayTimer = null;
  }

  /** Legacy `syncTribunalPlaybackTimer`: restarted on every render, one statement per tick. */
  private syncPlayTimer(): void {
    this.cancelPlayTimer?.();
    this.cancelPlayTimer = null;
    const { session, scheduler, steer } = this.dependencies;
    if (!session.playback.isPlaying || !session.hearing) return;
    this.cancelPlayTimer = scheduler.every(playbackStepMilliseconds(session.playback), () => {
      steer.execute({ kind: 'advance' });
      this.render();
      if (!session.playback.isPlaying) this.syncPlayTimer();
    });
  }
}

/** Mounts the Tribunal view on `#tribunal-section` (legacy tribunal part of `index.html`). */
export class TribunalController<Image> {
  constructor(private readonly dependencies: TribunalControllerDependencies<Image>) {}

  mount(root: ViewRoot): () => void {
    const mounted = new MountedTribunal(this.dependencies, root);
    return () => mounted.unmount();
  }
}
