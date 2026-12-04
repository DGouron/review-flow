import type { ConnectionState } from '@/frontend/modules/systemHealth/entities/connectionState.js';
import {
  INITIAL_CONNECTION_STATE,
  nextConnectionState,
} from '@/frontend/modules/systemHealth/entities/connectionState.js';
import type { ConnectionEventsGateway } from '@/frontend/modules/systemHealth/entities/systemHealth.gateway.js';
import type {
  AiEngineHealth,
  PlatformHealth,
} from '@/frontend/modules/systemHealth/entities/systemHealth.js';
import type { ConnectionIndicatorPresenter } from '@/frontend/modules/systemHealth/interface-adapters/presenters/connectionIndicator.presenter.js';
import type { HealthPanelPresenter } from '@/frontend/modules/systemHealth/interface-adapters/presenters/healthPanel.presenter.js';
import type { LoginNoticesPresenter } from '@/frontend/modules/systemHealth/interface-adapters/presenters/loginNotices.presenter.js';
import {
  healthLinesView,
  healthPillView,
  platformInstructionsView,
  platformNoticeTitleView,
} from '@/frontend/modules/systemHealth/interface-adapters/views/systemHealth.view.js';
import type {
  CheckAiEngineUseCase,
  NoticeChange,
} from '@/frontend/modules/systemHealth/usecases/checkAiEngine.usecase.js';
import type { CheckPlatformCliUseCase } from '@/frontend/modules/systemHealth/usecases/checkPlatformCli.usecase.js';
import { delegateActions } from '@/frontend/shared/foundation/actionDelegation.js';
import { setHtmlIfChanged } from '@/frontend/shared/foundation/domPatch.js';
import type { Language } from '@/frontend/shared/foundation/translator.js';
import type { IconRenderer } from '@/frontend/shared/shell/browserPorts.js';
import type { ReadableValue } from '@/frontend/shared/shell/observableValue.js';
import type {
  ProjectPlatform,
  ProjectSelection,
} from '@/frontend/shared/shell/projectSelection.js';
import type { ServerStatusFeed, ServerVersion } from '@/frontend/shared/shell/serverStatusFeed.js';
import type { ShellElement } from '@/frontend/shared/shell/shellElement.js';
import type { ShellPopovers } from '@/frontend/shared/shell/shellPopovers.js';
import type { WorktreeHealth } from '@/frontend/shared/shell/worktreeHealth.js';

export type SystemHealthRegions = {
  /** `.health`: the pill and its popover. */
  readonly health: ShellElement;
  readonly pill: ShellElement;
  readonly popover: ShellElement;
  readonly popoverTitle: ShellElement;
  readonly versionTag: ShellElement;
  readonly lines: ShellElement;
  readonly recheckButton: ShellElement;
  readonly aiEngineNotice: ShellElement;
  readonly aiEngineNoticeTitle: ShellElement;
  readonly aiEngineNoticeInstruction: ShellElement;
  readonly aiEngineNoticeReload: ShellElement;
  readonly remediation: ShellElement;
  readonly platformNotice: ShellElement;
  readonly platformNoticeTitle: ShellElement;
  readonly platformInstructions: ShellElement;
  readonly connectionIndicator: ShellElement;
  readonly connectionDot: ShellElement;
  readonly connectionMode: ShellElement;
  readonly footerVersion: ShellElement;
};

export type SystemHealthControllerDependencies = {
  checkAiEngine: CheckAiEngineUseCase;
  checkPlatformCli: CheckPlatformCliUseCase;
  connectionEvents: ConnectionEventsGateway;
  healthPresenter: HealthPanelPresenter;
  connectionPresenter: ConnectionIndicatorPresenter;
  noticesPresenter: LoginNoticesPresenter;
  serverStatus: ServerStatusFeed;
  version: ReadableValue<ServerVersion>;
  worktreeHealth: ReadableValue<WorktreeHealth | null>;
  projectSelection: ReadableValue<ProjectSelection>;
  popovers: ShellPopovers;
  language: ReadableValue<Language>;
  icons: IconRenderer;
};

function applyNotice(notice: ShellElement, change: NoticeChange): void {
  if (change === 'show') notice.classList.remove('hidden');
  if (change === 'hide') notice.classList.add('hidden');
}

/** Health pill and popover, login notices and footer connection (legacy `renderHealth` and checks). */
export class SystemHealthController {
  private regions: SystemHealthRegions | null = null;
  private aiEngine: AiEngineHealth = { state: 'checking', detail: null };
  private platform: PlatformHealth = {
    platform: null,
    state: 'checking',
    user: null,
    message: null,
  };
  private connection: ConnectionState = INITIAL_CONNECTION_STATE;
  private loadedProjectPath: string | null = null;

  constructor(private readonly dependencies: SystemHealthControllerDependencies) {}

  mount(regions: SystemHealthRegions): () => void {
    this.regions = regions;
    const { popovers } = this.dependencies;
    this.renderNoticeTexts();
    this.renderHealth();
    this.renderConnection();
    const stops = [
      this.dependencies.connectionEvents.onLinkEvent((event) => {
        this.connection = nextConnectionState(this.connection, event);
        this.renderConnection();
        this.renderHealth();
      }),
      this.dependencies.serverStatus.subscribe((report) => {
        if (report.kind === 'pending') return;
        this.connection = nextConnectionState(
          this.connection,
          report.kind === 'reachable' ? 'status-loaded' : 'status-failed',
        );
        if (report.kind === 'reachable') {
          regions.footerVersion.textContent = `v${report.version.current}`;
        }
        this.renderConnection();
        this.renderHealth();
      }),
      this.dependencies.version.subscribe(() => this.renderHealth()),
      this.dependencies.worktreeHealth.subscribe(() => this.renderHealth()),
      this.dependencies.projectSelection.subscribe((selection) => this.followSelection(selection)),
      popovers.subscribe(() => this.renderHealth()),
      this.dependencies.language.subscribe(() => {
        this.renderNoticeTexts();
        this.renderConnection();
        this.applyPlatform(this.platform.platform);
      }),
      delegateActions(regions.health, 'click', {
        'toggle-health': () => popovers.toggle('health'),
        'recheck-claude': () => void this.checkAiEngine(),
      }),
    ];
    return () => {
      stops.forEach((stop) => stop());
      this.regions = null;
    };
  }

  /** The start-up AI engine check (legacy `checkClaudeStatus()` at init). */
  async start(): Promise<void> {
    await this.checkAiEngine();
  }

  private followSelection(selection: ProjectSelection): void {
    if (selection.kind === 'overview') {
      this.loadedProjectPath = null;
      this.applyPlatform(null);
      return;
    }
    if (selection.status !== 'loaded') return;
    this.loadedProjectPath = selection.path;
    void this.checkAiEngine();
    if (selection.origin === 'opened') this.applyPlatform(selection.config.platform);
  }

  private async checkAiEngine(): Promise<void> {
    this.aiEngine = { state: 'checking', detail: null };
    this.renderHealth();
    const check = await this.dependencies.checkAiEngine.execute(this.loadedProjectPath);
    this.aiEngine = check.health;
    if (this.regions) {
      if (check.remediation !== null) this.regions.remediation.textContent = check.remediation;
      applyNotice(this.regions.aiEngineNotice, check.notice);
    }
    this.renderHealth();
  }

  private applyPlatform(platform: ProjectPlatform | null): void {
    if (platform === null) {
      this.platform = { platform: null, state: 'checking', user: null, message: null };
      this.regions?.platformNotice.classList.add('hidden');
      this.renderHealth();
      return;
    }
    this.renderPlatformNotice(platform);
    void this.checkPlatform(platform);
  }

  private async checkPlatform(platform: ProjectPlatform): Promise<void> {
    this.platform = { platform, state: 'checking', user: null, message: null };
    this.renderHealth();
    const check = await this.dependencies.checkPlatformCli.execute(platform);
    this.platform = check.health;
    if (this.regions) applyNotice(this.regions.platformNotice, check.notice);
    this.renderHealth();
  }

  private renderHealth(): void {
    const regions = this.regions;
    if (!regions) return;
    const isOpen = this.dependencies.popovers.isOpen('health');
    const viewModel = this.dependencies.healthPresenter.present({
      aiEngine: this.aiEngine,
      platform: this.platform,
      connection: this.connection.mode,
      worktrees: this.dependencies.worktreeHealth.current(),
      version: this.dependencies.version.current(),
    });
    setHtmlIfChanged(regions.pill, healthPillView(viewModel));
    regions.pill.dataset.tone = viewModel.tone;
    regions.pill.setAttribute('aria-expanded', isOpen ? 'true' : 'false');
    regions.lines.innerHTML = healthLinesView(viewModel).toString();
    regions.versionTag.textContent = viewModel.versionTag;
    regions.popoverTitle.textContent = viewModel.title;
    regions.recheckButton.textContent = viewModel.recheckLabel;
    regions.popover.hidden = !isOpen;
  }

  private renderConnection(): void {
    const regions = this.regions;
    if (!regions) return;
    const viewModel = this.dependencies.connectionPresenter.present(this.connection.mode);
    regions.connectionMode.textContent = viewModel.label;
    regions.connectionDot.className = viewModel.dotClassName;
    regions.connectionIndicator.dataset.state = viewModel.state;
  }

  private renderNoticeTexts(): void {
    const regions = this.regions;
    if (!regions) return;
    const viewModel = this.dependencies.noticesPresenter.present(this.platform.platform);
    regions.aiEngineNoticeTitle.textContent = viewModel.aiEngineTitle;
    regions.aiEngineNoticeInstruction.textContent = viewModel.aiEngineInstruction;
    regions.aiEngineNoticeReload.textContent = viewModel.aiEngineReload;
    if (viewModel.platformTitleIsGeneric) {
      regions.platformNoticeTitle.innerHTML = platformNoticeTitleView(
        viewModel.platformTitle,
        true,
      ).toString();
    }
  }

  private renderPlatformNotice(platform: ProjectPlatform): void {
    const regions = this.regions;
    if (!regions) return;
    const viewModel = this.dependencies.noticesPresenter.present(platform);
    regions.platformNoticeTitle.innerHTML = platformNoticeTitleView(
      viewModel.platformTitle,
      false,
    ).toString();
    if (viewModel.platformInstructions) {
      regions.platformInstructions.innerHTML = platformInstructionsView(
        viewModel.platformInstructions,
      ).toString();
    }
    this.dependencies.icons.refresh();
  }
}
