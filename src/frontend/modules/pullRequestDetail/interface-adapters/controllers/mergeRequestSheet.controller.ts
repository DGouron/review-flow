import type { TrackedMergeRequestSheet } from '@/frontend/modules/pullRequestDetail/entities/mergeRequestSheet.js';
import type { MergeRequestChartsPresenter } from '@/frontend/modules/pullRequestDetail/interface-adapters/presenters/mergeRequestCharts.presenter.js';
import type { MergeRequestSheetPresenter } from '@/frontend/modules/pullRequestDetail/interface-adapters/presenters/mergeRequestSheet.presenter.js';
import type { TrackingNoticePresenter } from '@/frontend/modules/pullRequestDetail/interface-adapters/presenters/trackingNotice.presenter.js';
import {
  mergeRequestSheetView,
  tokenUsageView,
} from '@/frontend/modules/pullRequestDetail/interface-adapters/views/mergeRequestSheet.view.js';
import type { ApproveMergeRequestUseCase } from '@/frontend/modules/pullRequestDetail/usecases/approveMergeRequest.usecase.js';
import type { LoadMergeRequestTokenUsageUseCase } from '@/frontend/modules/pullRequestDetail/usecases/loadMergeRequestTokenUsage.usecase.js';
import type { OpenMergeRequestSheetUseCase } from '@/frontend/modules/pullRequestDetail/usecases/openMergeRequestSheet.usecase.js';
import type { BrowserDialogs } from '@/frontend/shared/browser/browserDialogs.js';
import type { ChartCanvas } from '@/frontend/shared/charts/chartCanvas.js';
import { paintChart } from '@/frontend/shared/charts/chartCanvas.js';
import { delegateActions } from '@/frontend/shared/foundation/actionDelegation.js';
import type { AnimationFrames } from '@/frontend/shared/foundation/animationFrames.js';
import type {
  ActionElement,
  ActionRoot,
  DelegatedEvent,
  ViewTarget,
} from '@/frontend/shared/foundation/domSeam.js';
import type { Scheduler } from '@/frontend/shared/foundation/scheduler.js';
import type { QualityGrade } from '@/frontend/shared/quality/qualityGrade.js';
import type { SessionActivity } from '@/frontend/shared/shell/activityPorts.js';
import type { IconRenderer } from '@/frontend/shared/shell/browserPorts.js';
import type { ReadableValue } from '@/frontend/shared/shell/observableValue.js';
import type { ProjectSelection } from '@/frontend/shared/shell/projectSelection.js';
import {
  loadedProjectConfig,
  selectedProjectPath,
} from '@/frontend/shared/shell/projectSelection.js';
import type { ShellElement } from '@/frontend/shared/shell/shellElement.js';
import { keyOf } from '@/frontend/shared/shell/shellElement.js';
import type { ShellIntents } from '@/frontend/shared/shell/viewSlot.js';

export type MergeRequestSheetRegions = {
  readonly body: ShellElement;
  readonly overlay: ShellElement;
  readonly sheet: ShellElement;
  /** The page: closing a sheet or opening the logs cancels a pending opening. */
  readonly page: ActionRoot;
  /** `#mr-sheet-content`: rewritten on open, receives the footer clicks. */
  readonly content: ShellElement;
  readonly tokenUsage: () => ViewTarget | null;
  readonly scoreCanvas: () => ChartCanvas | null;
  readonly issuesCanvas: () => ChartCanvas | null;
};

export type MergeRequestSheetControllerDependencies = {
  readonly openSheet: OpenMergeRequestSheetUseCase;
  readonly loadTokenUsage: LoadMergeRequestTokenUsageUseCase;
  readonly approve: ApproveMergeRequestUseCase;
  readonly presenter: MergeRequestSheetPresenter;
  readonly chartsPresenter: MergeRequestChartsPresenter;
  readonly noticePresenter: TrackingNoticePresenter;
  readonly projectSelection: ReadableValue<ProjectSelection>;
  readonly scheduler: Scheduler;
  readonly animationFrames: AnimationFrames;
  readonly pixelRatio: () => number;
  readonly intents: ShellIntents;
  readonly sessionActivity: SessionActivity;
  readonly dialogs: BrowserDialogs;
  readonly icons: IconRenderer;
};

/** Legacy `openMrSheet`, `refreshMrSheetTokenUsage`, the sheet charts and footer actions. */
export class MergeRequestSheetController {
  private regions: MergeRequestSheetRegions | null = null;
  private shownMrId: string | null = null;

  constructor(private readonly dependencies: MergeRequestSheetControllerDependencies) {}

  mount(regions: MergeRequestSheetRegions): () => void {
    this.regions = regions;
    const cancelPending = (): void => this.dependencies.openSheet.cancelPending();
    const cancelOnEscape = (event: DelegatedEvent): void => {
      if (keyOf(event) === 'Escape') cancelPending();
    };
    regions.page.addEventListener('keydown', cancelOnEscape);
    const stops = [
      delegateActions(regions.page, 'click', {
        'close-mr-sheet': cancelPending,
        'toggle-logs': cancelPending,
      }),
      () => regions.page.removeEventListener('keydown', cancelOnEscape),
      this.dependencies.intents.openMergeRequestDetail.subscribe((request) =>
        this.open(request.mergeRequestId),
      ),
      delegateActions(regions.content, 'click', {
        'sheet-followup': (element) =>
          this.dependencies.intents.reviewQueueCommand.request({
            kind: 'followup',
            mrId: element.dataset.mrId ?? '',
          }),
        'sheet-approve': (element) => void this.approve(element),
        'sheet-open': () => this.dependencies.sessionActivity.trackAction('open'),
      }),
    ];
    return () => {
      stops.forEach((stop) => stop());
      this.regions = null;
    };
  }

  open(mrId: string): void {
    void this.show(mrId);
  }

  private async show(mrId: string): Promise<void> {
    const opened = await this.dependencies.openSheet.execute(mrId);
    const regions = this.regions;
    if (opened === null || regions === null) return;
    const { sheet, targetGrade } = opened;
    const { presenter, scheduler } = this.dependencies;
    regions.content.innerHTML = mergeRequestSheetView(
      presenter.present({ sheet, targetGrade, nowMilliseconds: scheduler.now() }),
    ).toString();
    regions.overlay.classList.add('open');
    regions.sheet.classList.add('open');
    regions.body.style.setProperty('overflow', 'hidden');
    this.shownMrId = sheet.id;
    this.dependencies.icons.refresh();
    void this.showTokenUsage(regions, sheet);
    this.dependencies.animationFrames.request(() => this.paintCharts(regions, sheet, targetGrade));
  }

  private async showTokenUsage(
    regions: MergeRequestSheetRegions,
    sheet: TrackedMergeRequestSheet,
  ): Promise<void> {
    const usage = await this.dependencies.loadTokenUsage.execute({
      project: sheet.project,
      mrNumber: sheet.mrNumber,
    });
    const container = regions.tokenUsage();
    if (container === null || this.shownMrId !== sheet.id) return;
    container.innerHTML = tokenUsageView(this.dependencies.presenter.tokenUsage(usage)).toString();
  }

  private paintCharts(
    regions: MergeRequestSheetRegions,
    sheet: TrackedMergeRequestSheet,
    targetGrade: QualityGrade,
  ): void {
    const { chartsPresenter, pixelRatio, scheduler } = this.dependencies;
    const scoreCanvas = regions.scoreCanvas();
    if (sheet.reviews.length > 0 && scoreCanvas !== null) {
      paintChart(scoreCanvas, pixelRatio(), (width) =>
        chartsPresenter.gradeTimeline(
          { reviews: sheet.reviews, targetGrade, nowMilliseconds: scheduler.now() },
          width,
        ),
      );
    }
    const issuesCanvas = regions.issuesCanvas();
    if (issuesCanvas !== null) {
      paintChart(issuesCanvas, pixelRatio(), (width) =>
        chartsPresenter.issuesBreakdown(sheet, width),
      );
    }
  }

  /** Legacy `approveMr`: confirmed, then the queue reloads its tracking. */
  private async approve(element: ActionElement): Promise<void> {
    const { noticePresenter, dialogs, projectSelection } = this.dependencies;
    const config = loadedProjectConfig(projectSelection.current());
    if (!dialogs.confirm(noticePresenter.approvalQuestion(config?.platform ?? null))) return;
    this.dependencies.sessionActivity.trackAction('approve');
    const outcome = await this.dependencies.approve.execute({
      mrId: element.dataset.mrId ?? '',
      projectPath: selectedProjectPath(projectSelection.current()),
    });
    const alert = noticePresenter.present({ action: 'approveMr', outcome });
    if (alert === null)
      this.dependencies.intents.reviewQueueCommand.request({ kind: 'reloadTracking' });
    else dialogs.alert(alert);
  }
}
