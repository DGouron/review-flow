import type { BackfillEventsGateway } from '@/frontend/modules/teamIntelligence/entities/teamIntelligence.gateway.js';
import type { TeamIntelligence } from '@/frontend/modules/teamIntelligence/entities/teamIntelligence.js';
import { findDefectPattern } from '@/frontend/modules/teamIntelligence/entities/teamIntelligence.js';
import type {
  TeamContent,
  TeamTab,
} from '@/frontend/modules/teamIntelligence/entities/teamViewState.js';
import {
  DEFAULT_TEAM_TAB,
  parseTeamTab,
} from '@/frontend/modules/teamIntelligence/entities/teamViewState.js';
import type {
  PatternDialog,
  PreventiveActionContext,
  PreventiveActionsController,
} from '@/frontend/modules/teamIntelligence/interface-adapters/controllers/preventiveActions.controller.js';
import type { TeamActionPlanPresenter } from '@/frontend/modules/teamIntelligence/interface-adapters/presenters/teamActionPlan.presenter.js';
import type { TeamContentPresenter } from '@/frontend/modules/teamIntelligence/interface-adapters/presenters/teamContent.presenter.js';
import type { TeamHeaderPresenter } from '@/frontend/modules/teamIntelligence/interface-adapters/presenters/teamHeader.presenter.js';
import type { TeamNoticePresenter } from '@/frontend/modules/teamIntelligence/interface-adapters/presenters/teamNotice.presenter.js';
import { teamContentView } from '@/frontend/modules/teamIntelligence/interface-adapters/views/teamContent.view.js';
import type { BuildTeamBoardUseCase } from '@/frontend/modules/teamIntelligence/usecases/buildTeamBoard.usecase.js';
import type { LoadTeamIntelligenceUseCase } from '@/frontend/modules/teamIntelligence/usecases/loadTeamIntelligence.usecase.js';
import type { ReloadProjectStatsUseCase } from '@/frontend/modules/teamIntelligence/usecases/reloadProjectStats.usecase.js';
import type { ToggleCoReviewerUseCase } from '@/frontend/modules/teamIntelligence/usecases/toggleCoReviewer.usecase.js';
import type { ActionHandler } from '@/frontend/shared/foundation/actionDelegation.js';
import { delegateActions } from '@/frontend/shared/foundation/actionDelegation.js';
import { setHtmlIfChanged } from '@/frontend/shared/foundation/domPatch.js';
import type {
  ActionElement,
  ActionRoot,
  ViewTarget,
} from '@/frontend/shared/foundation/domSeam.js';
import type { Scheduler } from '@/frontend/shared/foundation/scheduler.js';
import type { Language } from '@/frontend/shared/foundation/translator.js';
import type { LoadingTracker, Notifier } from '@/frontend/shared/shell/activityPorts.js';
import type { ClipboardWriter, IconRenderer } from '@/frontend/shared/shell/browserPorts.js';
import type { NavigationBadgesPort, ShellViewName } from '@/frontend/shared/shell/navigation.js';
import type { IntentChannel, ReadableValue } from '@/frontend/shared/shell/observableValue.js';
import type { ProjectSelection, Repository } from '@/frontend/shared/shell/projectSelection.js';
import type { ReviewQueueRowSummary } from '@/frontend/shared/shell/reviewQueueRows.js';
import type { ShellElement } from '@/frontend/shared/shell/shellElement.js';
import type { FocusReviewQueueRequest } from '@/frontend/shared/shell/viewSlot.js';

export const TEAM_REFRESH_INTERVAL_MILLISECONDS = 30_000;

export type DownloadedTextFile = {
  readonly fileName: string;
  readonly content: string;
  readonly mimeType: string;
};

/** The browser around the view, implemented by the team slot. */
export interface TeamViewBrowser {
  navigateTo(url: string): void;
  downloadTextFile(file: DownloadedTextFile): void;
}

/** The legacy elements of `#team-section`, plus `#pattern-action-modal`. */
export type TeamViewRegions = {
  readonly section: ActionRoot;
  readonly title: ShellElement;
  readonly subtitle: ShellElement;
  readonly statsLabel: ShellElement;
  readonly statsButton: ShellElement;
  readonly content: ViewTarget;
  readonly dialog: PatternDialog;
};

export type TeamViewControllerDependencies = {
  loadTeamIntelligence: LoadTeamIntelligenceUseCase;
  reloadProjectStats: ReloadProjectStatsUseCase;
  buildTeamBoard: BuildTeamBoardUseCase;
  toggleCoReviewer: ToggleCoReviewerUseCase;
  backfillEvents: BackfillEventsGateway;
  preventiveActions: PreventiveActionsController;
  headerPresenter: TeamHeaderPresenter;
  contentPresenter: TeamContentPresenter;
  actionPlanPresenter: TeamActionPlanPresenter;
  noticePresenter: TeamNoticePresenter;
  scheduler: Scheduler;
  language: ReadableValue<Language>;
  projectSelection: ReadableValue<ProjectSelection>;
  repositories: ReadableValue<readonly Repository[]>;
  navigation: ReadableValue<ShellViewName>;
  navigationBadges: NavigationBadgesPort;
  reviewQueueRows: ReadableValue<readonly ReviewQueueRowSummary[]>;
  focusReviewQueue: IntentChannel<FocusReviewQueueRequest>;
  notifier: Notifier;
  loading: LoadingTracker;
  icons: IconRenderer;
  clipboard: ClipboardWriter;
  browser: TeamViewBrowser;
};

type Placeholder = Exclude<TeamContent['kind'], 'board'>;

/**
 * Legacy `fetchTeamInsights`, `renderTeamView`, `renderTeamTitle`, the team cases of the click
 * dispatcher, `exportTeamActionPlan`, the `backfill-complete` refresh and `fetchProjectStats`.
 */
export class TeamViewController {
  private loadedProjectPath: string | null = null;
  private intelligence: TeamIntelligence | null = null;
  private placeholder: Placeholder = 'initial';
  private activeTab: TeamTab = DEFAULT_TEAM_TAB;

  constructor(private readonly dependencies: TeamViewControllerDependencies) {}

  mount(regions: TeamViewRegions): () => void {
    const { dependencies } = this;
    const context = this.preventiveActionContext(regions);
    this.renderHeader(regions);
    this.renderContent(regions);
    const stops = [
      dependencies.projectSelection.subscribe((selection) => this.select(regions, selection)),
      dependencies.repositories.subscribe(() => this.renderHeader(regions)),
      dependencies.language.subscribe(() => {
        this.renderHeader(regions);
        this.renderContent(regions);
      }),
      dependencies.navigation.subscribe((view) => this.renderContentWhenShown(regions, view)),
      dependencies.reviewQueueRows.subscribe(() =>
        this.renderContentWhenShown(regions, dependencies.navigation.current()),
      ),
      dependencies.backfillEvents.onBackfillComplete(() => this.refresh(regions)),
      dependencies.scheduler.every(TEAM_REFRESH_INTERVAL_MILLISECONDS, () => this.refresh(regions)),
      dependencies.preventiveActions.mount(regions.dialog, context),
      delegateActions(regions.section, 'click', this.sectionActions(regions, context)),
    ];
    return () => stops.forEach((stop) => stop());
  }

  private sectionActions(
    regions: TeamViewRegions,
    context: PreventiveActionContext,
  ): Readonly<Record<string, ActionHandler>> {
    return {
      'open-stats': () => this.openStats(),
      'switch-team-tab': (element) => this.switchTab(regions, element),
      'export-action-plan': () => void this.exportActionPlan(),
      'filter-member': (element) =>
        this.focusQueue({
          author: element.dataset.author || null,
          lane: element.dataset.lane || 'approve',
        }),
      'filter-member-sla': (element) =>
        this.focusQueue({ author: element.dataset.author || null, slaBreachOnly: true }),
      'jump-sla-breach': () => this.focusQueue({ slaBreachOnly: true }),
      'jump-dormant-lane': () => this.focusQueue({ lane: 'dormant' }),
      'jump-scope': (element) => this.focusQueue({ search: element.dataset.scope ?? '' }),
      'toggle-co-reviewer': (element) => void this.toggleCoReviewer(regions, element),
      'apply-budget-pattern': (element) =>
        void this.dependencies.preventiveActions.applyBudget(element, context),
      'open-pattern-modal': (element) => this.openPatternModal(regions, element),
    };
  }

  private preventiveActionContext(regions: TeamViewRegions): PreventiveActionContext {
    return {
      patternById: (patternId) => findDefectPattern(this.intelligence, patternId),
      projectPath: () => this.loadedProjectPath,
      afterApplied: () => void this.loadTeamIntelligence(regions),
    };
  }

  private select(regions: TeamViewRegions, selection: ProjectSelection): void {
    if (selection.kind === 'overview') {
      this.loadedProjectPath = null;
      this.intelligence = null;
      this.activeTab = DEFAULT_TEAM_TAB;
      this.placeholder = 'cleared';
      this.dependencies.navigationBadges.publish({ team: 0 });
      this.renderContent(regions);
    } else if (selection.status === 'loaded') {
      this.loadedProjectPath = selection.path;
      if (selection.origin === 'opened') this.refresh(regions);
    }
    this.renderHeader(regions);
  }

  private refresh(regions: TeamViewRegions): void {
    void this.reloadProjectStats();
    void this.loadTeamIntelligence(regions);
  }

  private async reloadProjectStats(): Promise<void> {
    const projectPath = this.loadedProjectPath;
    if (projectPath === null) return;
    this.dependencies.loading.start('stats');
    await this.dependencies.reloadProjectStats.execute(projectPath);
    this.dependencies.loading.finish('stats');
  }

  private async loadTeamIntelligence(regions: TeamViewRegions): Promise<void> {
    const projectPath = this.loadedProjectPath;
    if (projectPath === null) return;
    if (this.intelligence === null) {
      this.placeholder = 'loading';
      this.renderContent(regions);
    }
    const intelligence = await this.dependencies.loadTeamIntelligence.execute(projectPath);
    if (intelligence === null) {
      if (this.intelligence === null) this.placeholder = 'failed';
      this.writeContent(regions, { kind: 'failed' });
      return;
    }
    this.intelligence = intelligence;
    this.renderContent(regions);
    this.dependencies.navigationBadges.publish({ team: intelligence.defectPatterns.length });
  }

  private renderHeader(regions: TeamViewRegions): void {
    const header = this.dependencies.headerPresenter.present({
      selection: this.dependencies.projectSelection.current(),
      repositories: this.dependencies.repositories.current(),
      loadedProjectPath: this.loadedProjectPath,
    });
    regions.title.textContent = header.title;
    regions.subtitle.textContent = header.subtitle;
    regions.statsLabel.textContent = header.statsLabel;
    if (header.statsDisabled) regions.statsButton.setAttribute('disabled', '');
    else regions.statsButton.removeAttribute('disabled');
    regions.statsButton.setAttribute('aria-disabled', header.statsDisabled ? 'true' : 'false');
  }

  private renderContentWhenShown(regions: TeamViewRegions, view: ShellViewName): void {
    if (view === 'team') this.renderContent(regions);
  }

  private renderContent(regions: TeamViewRegions): void {
    this.writeContent(regions, this.currentContent());
  }

  private currentContent(): TeamContent {
    if (this.intelligence === null) return { kind: this.placeholder };
    const board = this.dependencies.buildTeamBoard.execute({
      intelligence: this.intelligence,
      queueRows: this.dependencies.reviewQueueRows.current(),
    });
    return { kind: 'board', board, activeTab: this.activeTab };
  }

  private writeContent(regions: TeamViewRegions, content: TeamContent): void {
    const viewModel = this.dependencies.contentPresenter.present(content);
    if (setHtmlIfChanged(regions.content, teamContentView(viewModel))) {
      this.dependencies.icons.refresh();
    }
  }

  private switchTab(regions: TeamViewRegions, element: ActionElement): void {
    this.activeTab = parseTeamTab(element.dataset.teamTab);
    this.renderContent(regions);
  }

  private openStats(): void {
    if (this.loadedProjectPath === null) return;
    this.dependencies.browser.navigateTo(
      `/stats?path=${encodeURIComponent(this.loadedProjectPath)}`,
    );
  }

  private focusQueue(request: Partial<FocusReviewQueueRequest>): void {
    this.dependencies.focusReviewQueue.request({
      author: request.author ?? null,
      lane: request.lane ?? null,
      slaBreachOnly: request.slaBreachOnly ?? false,
      search: request.search ?? null,
    });
  }

  private async toggleCoReviewer(regions: TeamViewRegions, element: ActionElement): Promise<void> {
    if (this.loadedProjectPath === null) return;
    const changed = await this.dependencies.toggleCoReviewer.execute({
      projectPath: this.loadedProjectPath,
      scope: element.dataset.scope ?? '',
      coReviewer: element.dataset.coReviewer || null,
    });
    if (changed) await this.loadTeamIntelligence(regions);
  }

  private openPatternModal(regions: TeamViewRegions, element: ActionElement): void {
    const pattern = findDefectPattern(this.intelligence, element.dataset.patternId ?? '');
    if (pattern) this.dependencies.preventiveActions.open(regions.dialog, pattern);
  }

  private async exportActionPlan(): Promise<void> {
    const content = this.currentContent();
    if (content.kind !== 'board') return;
    const plan = this.dependencies.actionPlanPresenter.present(content.board);
    try {
      await this.dependencies.clipboard.write(plan.markdown);
    } catch {
      // Legacy: the clipboard is optional, the file is still downloaded.
    }
    this.dependencies.browser.downloadTextFile({
      fileName: plan.fileName,
      content: plan.markdown,
      mimeType: plan.mimeType,
    });
    const notice = this.dependencies.noticePresenter.present({ kind: 'actionPlanExported' });
    this.dependencies.notifier.notify(notice.message, notice.tone);
  }
}
