import type { DormantCloseRequest } from '@/frontend/modules/reviewQueue/entities/dormantClose.js';
import {
  buildDormantCloseRequest,
  projectNameOf,
} from '@/frontend/modules/reviewQueue/entities/dormantClose.js';
import { projectAliasesOf } from '@/frontend/modules/reviewQueue/entities/projectAliases.js';
import type { QueueActionOutcome } from '@/frontend/modules/reviewQueue/entities/queueActionOutcome.js';
import { adjacentRowId } from '@/frontend/modules/reviewQueue/entities/queueKeyboard.js';
import { collectQueueRows } from '@/frontend/modules/reviewQueue/entities/queueRows.js';
import { queueRowSummariesOf } from '@/frontend/modules/reviewQueue/entities/queueRowSummaries.js';
import type { QueueSession } from '@/frontend/modules/reviewQueue/entities/queueSession.js';
import type {
  MergeRequestTracking,
  PendingReview,
  SizeBlock,
} from '@/frontend/modules/reviewQueue/entities/queueSources.js';
import { trackedMergeRequestsOf } from '@/frontend/modules/reviewQueue/entities/queueSources.js';
import type {
  ActiveJobsGateway,
  QueueDensityGateway,
  QueueEventsGateway,
} from '@/frontend/modules/reviewQueue/entities/reviewQueue.gateway.js';
import type { ReviewQueueModel } from '@/frontend/modules/reviewQueue/entities/reviewQueueModel.js';
import {
  buildReviewQueueModel,
  parseQueueSortOrder,
} from '@/frontend/modules/reviewQueue/entities/reviewQueueModel.js';
import {
  savedSlaPolicyOf,
  slaPolicyOf,
  withSlaPolicy,
} from '@/frontend/modules/reviewQueue/entities/slaPolicy.js';
import { TrackedProject } from '@/frontend/modules/reviewQueue/entities/trackedProject.js';
import type {
  QueueFocus,
  QueueRoot,
} from '@/frontend/modules/reviewQueue/interface-adapters/controllers/queueElements.controller.js';
import {
  isCheckedElement,
  setDisabled,
  setIconSpinning,
  valueOf,
} from '@/frontend/modules/reviewQueue/interface-adapters/controllers/queueElements.controller.js';
import { QueueKeyboardController } from '@/frontend/modules/reviewQueue/interface-adapters/controllers/queueKeyboard.controller.js';
import type { QueueNoticePresenter } from '@/frontend/modules/reviewQueue/interface-adapters/presenters/queueNotice.presenter.js';
import { UNDO_PARK_DURATION_MILLISECONDS } from '@/frontend/modules/reviewQueue/interface-adapters/presenters/queueNotice.presenter.js';
import type { ReviewQueuePresenter } from '@/frontend/modules/reviewQueue/interface-adapters/presenters/reviewQueue.presenter.js';
import {
  queueBannersView,
  queueBulkBarView,
  queueContextView,
  queueHeadView,
  queuePaginationView,
  queueSlotsView,
  queueTableView,
  queueToolbarView,
} from '@/frontend/modules/reviewQueue/interface-adapters/views/reviewQueue.view.js';
import type { ConfirmPendingReviewUseCase } from '@/frontend/modules/reviewQueue/usecases/confirmPendingReview.usecase.js';
import type { DismissPendingReviewUseCase } from '@/frontend/modules/reviewQueue/usecases/dismissPendingReview.usecase.js';
import type { ForceLaunchReviewUseCase } from '@/frontend/modules/reviewQueue/usecases/forceLaunchReview.usecase.js';
import type { LoadPendingReviewsUseCase } from '@/frontend/modules/reviewQueue/usecases/loadPendingReviews.usecase.js';
import type { LoadProjectRemoteUseCase } from '@/frontend/modules/reviewQueue/usecases/loadProjectRemote.usecase.js';
import type { LoadSizeBlocksUseCase } from '@/frontend/modules/reviewQueue/usecases/loadSizeBlocks.usecase.js';
import type { LoadTrackingUseCase } from '@/frontend/modules/reviewQueue/usecases/loadTracking.usecase.js';
import type { NudgeAuthorsUseCase } from '@/frontend/modules/reviewQueue/usecases/nudgeAuthors.usecase.js';
import type { ParkMergeRequestsUseCase } from '@/frontend/modules/reviewQueue/usecases/parkMergeRequests.usecase.js';
import type { RequestFollowupUseCase } from '@/frontend/modules/reviewQueue/usecases/requestFollowup.usecase.js';
import type { SyncThreadsUseCase } from '@/frontend/modules/reviewQueue/usecases/syncThreads.usecase.js';
import type { UnparkMergeRequestsUseCase } from '@/frontend/modules/reviewQueue/usecases/unparkMergeRequests.usecase.js';
import type { BrowserDialogs } from '@/frontend/shared/browser/browserDialogs.js';
import type { SparkEffects } from '@/frontend/shared/browser/sparkEffects.js';
import { delegateActions } from '@/frontend/shared/foundation/actionDelegation.js';
import type { ActionHandler } from '@/frontend/shared/foundation/actionDelegation.js';
import { setHtmlIfChanged } from '@/frontend/shared/foundation/domPatch.js';
import type { ActionElement, ActionRoot } from '@/frontend/shared/foundation/domSeam.js';
import type { SafeHtml } from '@/frontend/shared/foundation/html.js';
import type { Cancel, Scheduler } from '@/frontend/shared/foundation/scheduler.js';
import type { Language, Translator } from '@/frontend/shared/foundation/translator.js';
import { rankForNowLane } from '@/frontend/shared/pullRequest/nowLanePriority.js';
import { parseQueueLane } from '@/frontend/shared/pullRequest/pullRequestRow.js';
import type { PullRequestRow } from '@/frontend/shared/pullRequest/pullRequestRow.js';
import type {
  LoadingTracker,
  Notifier,
  SessionActivity,
} from '@/frontend/shared/shell/activityPorts.js';
import type { IconRenderer } from '@/frontend/shared/shell/browserPorts.js';
import type { NavigationBadgesPort, NavigationPort } from '@/frontend/shared/shell/navigation.js';
import type { ObservableValue, ReadableValue } from '@/frontend/shared/shell/observableValue.js';
import type { ProjectSelectionPort, Repository } from '@/frontend/shared/shell/projectSelection.js';
import { loadedProjectConfig } from '@/frontend/shared/shell/projectSelection.js';
import type { ReviewQueueCommand } from '@/frontend/shared/shell/reviewQueueCommand.js';
import type { ReviewQueueRowsPort } from '@/frontend/shared/shell/reviewQueueRows.js';
import type { SlaImpactPreview, SlaPolicyDraft } from '@/frontend/shared/shell/slaImpactPreview.js';
import type { ShellIntents } from '@/frontend/shared/shell/viewSlot.js';

export type ReviewQueueRegions = {
  readonly queue: QueueRoot;
  /** The page: receives the queue keyboard shortcuts. */
  readonly page: ActionRoot;
};

export type CancelPrompt = {
  readonly jobId: string;
  readonly mrNumber: number;
  readonly jobType: 'review' | 'followup';
};

/** The modals the queue opens (owned by `QueueModalsController`). */
export interface QueuePrompts {
  promptCancel(prompt: CancelPrompt): void;
  promptDormantClose(request: DormantCloseRequest): void;
}

export type ReviewQueueUseCases = {
  readonly loadTracking: LoadTrackingUseCase;
  readonly loadPendingReviews: LoadPendingReviewsUseCase;
  readonly loadSizeBlocks: LoadSizeBlocksUseCase;
  readonly loadProjectRemote: LoadProjectRemoteUseCase;
  readonly requestFollowup: RequestFollowupUseCase;
  readonly nudgeAuthors: NudgeAuthorsUseCase;
  readonly parkMergeRequests: ParkMergeRequestsUseCase;
  readonly unparkMergeRequests: UnparkMergeRequestsUseCase;
  readonly syncThreads: SyncThreadsUseCase;
  readonly confirmPendingReview: ConfirmPendingReviewUseCase;
  readonly dismissPendingReview: DismissPendingReviewUseCase;
  readonly forceLaunchReview: ForceLaunchReviewUseCase;
};

export type ReviewQueueControllerDependencies = {
  readonly useCases: ReviewQueueUseCases;
  readonly session: QueueSession;
  readonly tracking: ObservableValue<MergeRequestTracking>;
  readonly activeJobs: ActiveJobsGateway;
  readonly events: QueueEventsGateway;
  readonly density: QueueDensityGateway;
  readonly presenter: ReviewQueuePresenter;
  readonly noticePresenter: QueueNoticePresenter;
  readonly translator: Translator;
  readonly scheduler: Scheduler;
  readonly language: ReadableValue<Language>;
  readonly projectSelection: ProjectSelectionPort;
  readonly repositories: ReadableValue<readonly Repository[]>;
  readonly navigation: NavigationPort;
  readonly navigationBadges: NavigationBadgesPort;
  readonly notifier: Notifier;
  readonly sessionActivity: SessionActivity;
  readonly loading: LoadingTracker;
  readonly icons: IconRenderer;
  readonly intents: ShellIntents;
  readonly focus: QueueFocus;
  readonly dialogs: BrowserDialogs;
  readonly sparks: SparkEffects;
  readonly prompts: QueuePrompts;
  /** Pull requests whose brief the PR detail panel is loading (busy Explain button). */
  readonly explainingPullRequests: ReadableValue<readonly string[]>;
  /** The team view counts the published rows. */
  readonly reviewQueueRows: Pick<ReviewQueueRowsPort, 'publish'>;
  /** The settings dialog asks the breach count of a drafted SLA policy. */
  readonly slaImpactPreview: Pick<SlaImpactPreview, 'provide'>;
};

/** The drawer commands the queue runs itself; `markMerged` goes to the modals. */
export type QueueDetailCommand = Exclude<ReviewQueueCommand, { kind: 'markMerged' }>;

const TRACKING_POLL_MILLISECONDS = 30_000;
const SIZE_BLOCK_POLL_MILLISECONDS = 5_000;
const NUDGE_ARM_MILLISECONDS = 6_000;

/**
 * `#review-queue` (legacy `renderReviewQueue`, `fetchMrTracking`, `fetchPendingReviews`,
 * `refreshSizeBlocks` and the row actions of `handleShellAction`).
 */
export class ReviewQueueController {
  private regions: ReviewQueueRegions | null = null;
  private readonly project = new TrackedProject();
  private pendingReviews: readonly PendingReview[] = [];
  private sizeBlocks: readonly SizeBlock[] = [];
  private remoteUrl: string | null = null;
  private isLoadingTracking = false;
  private model: ReviewQueueModel | null = null;
  private cancelNudgeTimer: Cancel | null = null;
  private lastDetailKey: string | null = null;
  private lastRowsKey: string | null = null;

  constructor(private readonly dependencies: ReviewQueueControllerDependencies) {}

  mount(regions: ReviewQueueRegions): () => void {
    this.regions = regions;
    const { events, scheduler } = this.dependencies;
    const keyboard = new QueueKeyboardController(this.dependencies.focus, {
      context: () => this.keyboardContext(),
      moveCursor: (rowId) =>
        this.changeAndRender(() => this.dependencies.session.moveCursor(rowId)),
      toggleCheck: (rowId) =>
        this.changeAndRender(() => this.dependencies.session.toggleChecked(rowId)),
      openDetails: (rowId) => this.selectRow(rowId),
    });
    const stops = [
      this.dependencies.projectSelection.subscribe(() => this.followProject()),
      this.dependencies.activeJobs.onChange(() => this.render()),
      events.onServerState(() => void this.refreshTracking()),
      events.onPendingReviewsChanged(() => void this.refreshPendingReviews()),
      this.dependencies.language.subscribe(() => this.render()),
      this.dependencies.explainingPullRequests.subscribe(() => this.render()),
      this.dependencies.intents.focusReviewQueue.subscribe((request) => {
        this.dependencies.session.focus({ ...request, lane: parseQueueLane(request.lane) });
        this.dependencies.navigation.show('queue');
        this.render();
      }),
      delegateActions(regions.queue, 'click', this.clickHandlers()),
      delegateActions(regions.queue, 'change', this.changeHandlers()),
      delegateActions(regions.queue, 'input', {
        'queue-search': (element) =>
          this.changeAndRender(() => this.dependencies.session.search(valueOf(element))),
      }),
      keyboard.mount(regions.page),
      scheduler.every(TRACKING_POLL_MILLISECONDS, () => {
        void this.refreshTracking();
        void this.refreshPendingReviews();
      }),
      scheduler.every(SIZE_BLOCK_POLL_MILLISECONDS, () => void this.refreshSizeBlocks()),
      this.dependencies.slaImpactPreview.provide((draft) => this.previewSlaBreachCount(draft)),
    ];
    this.followProject();
    void this.refreshPendingReviews();
    void this.refreshSizeBlocks();
    return () => {
      stops.forEach((stop) => stop());
      this.disarmNudge();
      this.regions = null;
    };
  }

  /** Legacy `fetchMrTracking`; the overview clears the tracked merge requests. */
  async refreshTracking(): Promise<void> {
    const { loading, tracking, useCases } = this.dependencies;
    const projectPath = this.project.path();
    loading.start('mrTracking');
    this.isLoadingTracking = true;
    const loaded = await useCases.loadTracking.execute(projectPath);
    this.isLoadingTracking = false;
    loading.finish('mrTracking');
    if (projectPath === null) this.dependencies.session.clearChecked();
    if (loaded !== null) tracking.set(loaded);
    this.trackPriorityItems();
    this.render();
  }

  /** PR detail drawer → queue (lot 249): the actions its buttons share with the queue. */
  runCommand(command: QueueDetailCommand): void {
    const { session } = this.dependencies;
    switch (command.kind) {
      case 'followup':
        void this.followup(command.mrId);
        return;
      case 'park':
        if (command.mrId) void this.park([command.mrId]);
        return;
      case 'unpark':
        if (command.mrId) void this.unpark([command.mrId]);
        return;
      case 'stepSelection': {
        const pageRowIds = (this.model?.pageRows ?? []).map((row) => row.id);
        const nextId = adjacentRowId(
          pageRowIds,
          session.selectedId() ?? session.cursorId(),
          command.step,
        );
        if (nextId !== null) this.changeAndRender(() => session.select(nextId));
        return;
      }
      case 'selectCursorRow': {
        const cursorId = session.cursorId();
        if (session.selectedId() === null && cursorId !== null) {
          this.changeAndRender(() => session.select(cursorId));
        }
        return;
      }
      case 'reloadTracking':
        void this.refreshTracking();
    }
  }

  /** After the mark-as-merged modal confirmed (legacy `confirmMarkAsMerged`). */
  async afterMarkedAsMerged(mrId: string): Promise<void> {
    this.dependencies.session.deselect(mrId);
    await this.refreshTracking();
  }

  /** After the polite close modal sent its request (legacy close-dormant submit). */
  async afterDormantClosed(mrIds: readonly string[]): Promise<void> {
    this.dependencies.session.uncheck(mrIds);
    await this.refreshTracking();
  }

  private followProject(): void {
    const { session } = this.dependencies;
    const change = this.project.follow(this.dependencies.projectSelection.current());
    if (change === 'overview') {
      session.leaveProject();
      this.remoteUrl = null;
      void this.refreshTracking();
    } else if (change === 'chosen') {
      session.startProject();
      this.disarmNudge();
    } else if (change === 'opened') {
      void this.refreshTracking();
      void this.loadRemote();
    } else if (change === 'saved') {
      this.applySavedSlaPolicy();
    }
    this.render();
  }

  /** Legacy settings save: the saved dormant threshold and SLA apply at once, without a reload. */
  private applySavedSlaPolicy(): void {
    const config = loadedProjectConfig(this.dependencies.projectSelection.current());
    if (config === null) return;
    const { tracking } = this.dependencies;
    tracking.set(withSlaPolicy(tracking.current(), savedSlaPolicyOf(config.rawConfig)));
  }

  /** Legacy `previewSlaBreachCount`: the breaches of the loaded queue under a drafted policy. */
  private previewSlaBreachCount(draft: SlaPolicyDraft): number | null {
    if (this.project.isOverview()) return null;
    const tracking = withSlaPolicy(this.dependencies.tracking.current(), slaPolicyOf(draft));
    return this.buildModel(tracking).totalSlaBreachCount;
  }

  private publishRows(rows: readonly PullRequestRow[]): void {
    const summaries = queueRowSummariesOf(rows);
    const key = JSON.stringify(summaries);
    if (key === this.lastRowsKey) return;
    this.lastRowsKey = key;
    this.dependencies.reviewQueueRows.publish(summaries);
  }

  private async loadRemote(): Promise<void> {
    const projectPath = this.project.path();
    if (projectPath === null) return;
    const remoteUrl = await this.dependencies.useCases.loadProjectRemote.execute(projectPath);
    if (projectPath !== this.project.path()) return;
    this.remoteUrl = remoteUrl;
    this.render();
  }

  private async refreshPendingReviews(): Promise<void> {
    const pendingReviews = await this.dependencies.useCases.loadPendingReviews.execute();
    if (pendingReviews === null) return;
    this.pendingReviews = pendingReviews;
    this.render();
  }

  private async refreshSizeBlocks(): Promise<void> {
    const sizeBlocks = await this.dependencies.useCases.loadSizeBlocks.execute();
    if (sizeBlocks === null || JSON.stringify(sizeBlocks) === JSON.stringify(this.sizeBlocks)) {
      return;
    }
    this.sizeBlocks = sizeBlocks;
    this.render();
  }

  private trackPriorityItems(): void {
    const ranked = rankForNowLane(
      this.dependencies.tracking.current().pendingFix.map((mergeRequest) => ({
        id: mergeRequest.id,
        mrNumber: mergeRequest.mrNumber,
        openThreads: mergeRequest.openThreads,
        grade: mergeRequest.outcome.grade,
        lastReviewAt: mergeRequest.lastReviewAt,
        createdAt: mergeRequest.createdAt,
      })),
      this.project.targetGrade(),
      this.dependencies.scheduler.now(),
    );
    this.dependencies.sessionActivity.trackPriorityItems({
      nowLaneItemId: ranked[0]?.id ?? null,
      pendingFixIds: ranked.map((candidate) => candidate.id),
    });
  }

  private buildModel(tracking = this.dependencies.tracking.current()): ReviewQueueModel {
    const nowMilliseconds = this.dependencies.scheduler.now();
    const rows = collectQueueRows({
      tracking,
      pendingReviews: this.pendingReviews,
      sizeBlocks: this.sizeBlocks,
      activeJobs: this.dependencies.activeJobs.current(),
      projectPath: this.project.path(),
      projectAliases: projectAliasesOf(this.remoteUrl, trackedMergeRequestsOf(tracking)),
      nowMilliseconds,
    });
    return buildReviewQueueModel({
      rows,
      filters: this.dependencies.session.filters(),
      dormantThresholdDays: tracking.dormantThresholdDays,
      reviewSla: tracking.reviewSla,
      nowMilliseconds,
    });
  }

  private render(publishDetail = true): void {
    const regions = this.regions;
    if (!regions) return;
    const { session, presenter, navigationBadges } = this.dependencies;
    const isOverview = this.project.isOverview();
    regions.queue.hidden = isOverview;
    if (isOverview) {
      this.model = null;
      navigationBadges.publish({ queue: 0 });
      this.publishRows([]);
      if (publishDetail) this.publishDetail();
      return;
    }
    const model = this.buildModel();
    this.model = model;
    session.settle(
      model.filters.page,
      model.pageRows.map((row) => row.id),
    );
    regions.queue.setAttribute(
      'aria-label',
      this.dependencies.translator.translate('reviewQueue.lanesLabel'),
    );
    const viewModel = presenter.present({
      model,
      cursorId: session.cursorId(),
      selectedId: session.selectedId(),
      checkedIds: session.checkedIds(),
      armedNudge: session.armedNudge(),
      isLoading: this.isLoadingTracking,
      explainingIds: this.dependencies.explainingPullRequests.current(),
    });
    let changed = false;
    if (!regions.queue.querySelector('#queue-table-slot')) {
      regions.queue.innerHTML = queueSlotsView().toString();
      changed = true;
    }
    const patch = (slot: string, content: SafeHtml): void => {
      changed =
        setHtmlIfChanged(regions.queue.querySelector(`#queue-${slot}-slot`), content) || changed;
    };
    patch('tabs', queueHeadView(viewModel.head));
    patch('context', queueContextView(viewModel.context));
    if (!this.dependencies.focus.isSearchFocused())
      patch('toolbar', queueToolbarView(viewModel.toolbar));
    patch('concentration', queueBannersView(viewModel.banners));
    patch('table', queueTableView(viewModel.table));
    patch('pagination', queuePaginationView(viewModel.pagination));
    patch('bulk', queueBulkBarView(viewModel.bulkBar));
    if (changed) this.dependencies.icons.refresh();
    navigationBadges.publish({ queue: model.visibleCount });
    this.publishRows(model.allRows);
    if (publishDetail) this.publishDetail();
  }

  private changeAndRender(change: () => void): void {
    change();
    this.render();
  }

  private rowById(rowId: string): PullRequestRow | null {
    return this.model?.allRows.find((row) => row.id === rowId) ?? null;
  }

  private detailOf(row: PullRequestRow) {
    const tracked = trackedMergeRequestsOf(this.dependencies.tracking.current()).find(
      (mergeRequest) => mergeRequest.id === row.id,
    );
    return {
      projectPath: this.project.path(),
      row,
      pageRowIds: (this.model?.pageRows ?? []).map((pageRow) => pageRow.id),
      trackedMergeRequest: tracked?.record ?? null,
    };
  }

  /** Keeps the PR detail panel on the selected row: `refresh` with new data, `clear` when it is gone. */
  private publishDetail(): void {
    const selectedId = this.dependencies.session.selectedId();
    const row = selectedId === null ? null : this.rowById(selectedId);
    const channel = this.dependencies.intents.openPullRequestDetail;
    if (row === null) {
      if (this.lastDetailKey !== null && this.lastDetailKey !== 'clear')
        channel.request({ reason: 'clear' });
      if (this.lastDetailKey !== null) this.lastDetailKey = 'clear';
      return;
    }
    const detail = this.detailOf(row);
    const key = JSON.stringify([detail.row, detail.pageRowIds]);
    if (key === this.lastDetailKey) return;
    this.lastDetailKey = key;
    channel.request({ reason: 'refresh', ...detail });
  }

  private requestDetail(reason: 'select' | 'explain', row: PullRequestRow): void {
    const detail = this.detailOf(row);
    this.lastDetailKey = JSON.stringify([detail.row, detail.pageRowIds]);
    this.dependencies.intents.openPullRequestDetail.request({ reason, ...detail });
  }

  /** Legacy `selectMergeRequest`: the row becomes selected and the cursor; the panel opens on it. */
  private selectRow(rowId: string): void {
    this.dependencies.session.select(rowId);
    this.render(false);
    const row = this.rowById(rowId);
    if (row) this.requestDetail('select', row);
    else this.publishDetail();
  }

  /** Legacy `explainMergeRequest`: only a known row of a loaded project. */
  private explain(rowId: string): void {
    const row = this.rowById(rowId);
    if (!row || this.project.path() === null) return;
    this.dependencies.session.select(rowId);
    this.render(false);
    this.requestDetail('explain', row);
  }

  private keyboardContext() {
    const pageRows = this.model?.pageRows ?? [];
    return {
      isQueueShown:
        this.dependencies.navigation.current() === 'queue' && !this.project.isOverview(),
      pageRowIds: pageRows.map((row) => row.id),
      selectableRowIds: pageRows
        .filter((row) => row.lane !== 'review' && row.lane !== 'pending')
        .map((row) => row.id),
      cursorId: this.dependencies.session.cursorId(),
    };
  }

  private laneRowIds(): readonly string[] {
    return (this.model?.rows ?? []).map((row) => row.id);
  }

  private checkedInLane(): readonly string[] {
    return this.dependencies.session.checkedAmong(this.laneRowIds());
  }

  private dormantIdsOf(author: string): readonly string[] {
    return (this.model?.allRows ?? [])
      .filter((row) => row.lane === 'dormant' && row.author?.username === author)
      .map((row) => row.id);
  }

  private notify(outcome: QueueActionOutcome, undo: (() => void) | null = null): void {
    for (const notice of this.dependencies.noticePresenter.present(outcome)) {
      if (notice.channel === 'alert') {
        this.dependencies.dialogs.alert(notice.message);
      } else if (notice.undoLabel !== null && undo !== null) {
        this.dependencies.notifier.notify(notice.message, notice.tone, {
          durationMilliseconds: UNDO_PARK_DURATION_MILLISECONDS,
          action: { label: notice.undoLabel, run: undo },
        });
      } else {
        this.dependencies.notifier.notify(notice.message, notice.tone);
      }
    }
  }

  private disarmNudge(): void {
    this.cancelNudgeTimer?.();
    this.cancelNudgeTimer = null;
    this.dependencies.session.disarmNudge();
  }

  private armNudge(target: string): void {
    this.disarmNudge();
    this.dependencies.session.armNudge(target);
    this.cancelNudgeTimer = this.dependencies.scheduler.after(NUDGE_ARM_MILLISECONDS, () => {
      this.dependencies.session.disarmNudge();
      this.cancelNudgeTimer = null;
      this.render();
    });
    this.render();
  }

  private async nudge(mrIds: readonly string[]): Promise<void> {
    this.disarmNudge();
    this.render();
    const projectPath = this.project.path();
    if (projectPath === null || mrIds.length === 0) return;
    this.dependencies.sessionActivity.trackAction('other');
    this.notify(
      await this.dependencies.useCases.nudgeAuthors.execute({
        projectPath,
        mrIds,
        language: this.dependencies.language.current(),
      }),
    );
  }

  private async park(mrIds: readonly string[]): Promise<void> {
    const projectPath = this.project.path();
    if (projectPath === null || mrIds.length === 0) return;
    const outcome = await this.dependencies.useCases.parkMergeRequests.execute({
      projectPath,
      mrIds,
    });
    if (outcome.kind === 'parked') {
      this.dependencies.session.uncheck(outcome.parkedIds);
      outcome.parkedIds.forEach(() => this.dependencies.sessionActivity.trackAction('park'));
      await this.refreshTracking();
      this.notify(outcome, () => void this.unpark(outcome.parkedIds));
      return;
    }
    this.notify(outcome);
  }

  private async unpark(mrIds: readonly string[]): Promise<void> {
    const projectPath = this.project.path();
    if (projectPath === null || mrIds.length === 0) return;
    const outcome = await this.dependencies.useCases.unparkMergeRequests.execute({
      projectPath,
      mrIds,
    });
    if (outcome.kind === 'unparked') {
      this.dependencies.session.uncheck(outcome.unparkedIds);
      await this.refreshTracking();
    }
    this.notify(outcome);
  }

  private async followup(mrId: string): Promise<void> {
    this.dependencies.sessionActivity.trackAction('followup');
    const projectPath = this.project.path();
    if (projectPath === null) return;
    this.notify(await this.dependencies.useCases.requestFollowup.execute({ mrId, projectPath }));
  }

  private async syncThreads(button: ActionElement): Promise<void> {
    const projectPath = this.project.path();
    if (projectPath === null) {
      this.notify({ kind: 'syncNeedsProject' });
      return;
    }
    this.dependencies.sessionActivity.trackAction('syncThreads');
    setDisabled(button, true);
    setIconSpinning(button, true);
    const outcome = await this.dependencies.useCases.syncThreads.execute(projectPath);
    if (outcome.kind === 'synced') await this.refreshTracking();
    setDisabled(button, false);
    setIconSpinning(button, false);
    this.notify(outcome);
  }

  private async confirmPending(pendingId: string): Promise<void> {
    this.notify(await this.dependencies.useCases.confirmPendingReview.execute(pendingId));
    await this.refreshPendingReviews();
  }

  private async dismissPending(pendingId: string): Promise<void> {
    this.notify(await this.dependencies.useCases.dismissPendingReview.execute(pendingId));
    await this.refreshPendingReviews();
  }

  private async forceLaunch(mrId: string): Promise<void> {
    const projectPath = this.project.path();
    if (projectPath === null) return;
    this.notify(await this.dependencies.useCases.forceLaunchReview.execute({ mrId, projectPath }));
    await this.refreshSizeBlocks();
  }

  private promptDormantClose(mrIds: readonly string[], author: string | null): void {
    const projectPath = this.project.path();
    if (projectPath === null || mrIds.length === 0) return;
    const repositoryName =
      this.dependencies.repositories
        .current()
        .find((repository) => repository.localPath === projectPath)?.name ?? null;
    const tracked = trackedMergeRequestsOf(this.dependencies.tracking.current());
    const request = buildDormantCloseRequest(
      this.model?.allRows ?? [],
      mrIds,
      author,
      (rowId) =>
        tracked.find((mergeRequest) => mergeRequest.id === rowId)?.project ??
        projectNameOf(projectPath, repositoryName),
    );
    if (request) this.dependencies.prompts.promptDormantClose(request);
  }

  private clickHandlers(): Record<string, ActionHandler> {
    const { session } = this.dependencies;
    const mrIdOf = (element: ActionElement): string => element.dataset.mrId ?? '';
    return {
      lane: (element) => {
        const lane = parseQueueLane(element.dataset.lane);
        this.disarmNudge();
        this.changeAndRender(() => session.showLane(lane ?? 'approve'));
      },
      author: (element) =>
        this.changeAndRender(() => session.filterAuthor(element.dataset.author || null)),
      select: (element) => this.selectRow(mrIdOf(element)),
      explain: (element) => this.explain(mrIdOf(element) || (session.selectedId() ?? '')),
      'toggle-sla-breach': () => this.changeAndRender(() => session.toggleBreachOnly()),
      'queue-density': () =>
        this.changeAndRender(() => this.dependencies.density.write(session.toggleDensity())),
      'page-prev': () => this.changeAndRender(() => session.previousPage()),
      'page-next': () => this.changeAndRender(() => session.nextPage(this.model?.totalPages ?? 1)),
      'bulk-followup': () => {
        this.checkedInLane().forEach((mrId) => void this.followup(mrId));
        this.changeAndRender(() => session.clearChecked());
      },
      'bulk-nudge': () => {
        const targets = this.checkedInLane();
        if (targets.length > 0) void this.nudge(targets);
        this.changeAndRender(() => session.clearChecked());
      },
      'bulk-park': () => void this.park(this.checkedInLane()),
      'bulk-unpark': () => void this.unpark(this.checkedInLane()),
      followup: (element) => void this.followup(mrIdOf(element)),
      cancel: (element) =>
        this.dependencies.prompts.promptCancel({
          jobId: element.dataset.jobId ?? '',
          mrNumber: Number(element.dataset.mrNumber),
          jobType: element.dataset.jobType === 'followup' ? 'followup' : 'review',
        }),
      nudge: (element) => {
        const mrId = mrIdOf(element);
        if (session.armedNudge() === mrId) void this.nudge([mrId]);
        else this.armNudge(mrId);
      },
      'nudge-all': () => {
        if (session.armedNudge() === 'all') void this.nudge(this.model?.dormantIds ?? []);
        else this.armNudge('all');
      },
      park: (element) => {
        if (mrIdOf(element)) void this.park([mrIdOf(element)]);
      },
      unpark: (element) => {
        if (mrIdOf(element)) void this.unpark([mrIdOf(element)]);
      },
      'park-author': (element) => {
        const ids = this.dormantIdsOf(element.dataset.author ?? '');
        if (ids.length > 0) void this.park(ids);
      },
      'open-close-dormant': (element) => {
        const author = element.dataset.author ?? '';
        this.promptDormantClose(this.dormantIdsOf(author), author);
      },
      'open-close-selected': () => this.promptDormantClose(this.checkedInLane(), null),
      'clear-selection': () => this.changeAndRender(() => session.clearChecked()),
      'sync-threads': (element) => void this.syncThreads(element),
      approve: (element) => {
        this.dependencies.sessionActivity.trackAction('approve');
        this.dependencies.sparks.sparkFrom(element, 'var(--ok)');
      },
      'confirm-pending': (element) => {
        const pendingId = element.dataset.pendingId;
        if (!pendingId) return;
        this.dependencies.sparks.sparkFrom(element, 'var(--ok)');
        setDisabled(element, true);
        void this.confirmPending(pendingId);
      },
      'dismiss-pending': (element) => {
        const pendingId = element.dataset.pendingId;
        if (!pendingId) return;
        setDisabled(element, true);
        void this.dismissPending(pendingId);
      },
      'force-launch': (element) => {
        if (!mrIdOf(element)) return;
        setDisabled(element, true);
        void this.forceLaunch(mrIdOf(element));
      },
      'open-tribunal': (element) => {
        const mrNumber = Number(element.dataset.mrNumber);
        this.dependencies.intents.openTribunal.request({
          jobId: element.dataset.jobId || null,
          mrNumber: element.dataset.mrNumber && Number.isFinite(mrNumber) ? mrNumber : null,
        });
      },
    };
  }

  private changeHandlers(): Record<string, ActionHandler> {
    const { session } = this.dependencies;
    return {
      'queue-sort': (element) =>
        this.changeAndRender(() =>
          session.sort(parseQueueSortOrder(valueOf(element)) ?? 'sla-urgency'),
        ),
      'queue-author': (element) =>
        this.changeAndRender(() => session.filterAuthor(valueOf(element) || null)),
      'toggle-select': (element) => {
        const rowId = element.dataset.mrId ?? '';
        if (!rowId) return;
        this.changeAndRender(() => session.setChecked([rowId], isCheckedElement(element)));
      },
      'toggle-select-page': (element) => {
        const selectable = (this.model?.pageRows ?? []).filter((row) => row.lane !== 'review');
        this.changeAndRender(() =>
          session.setChecked(
            selectable.map((row) => row.id),
            isCheckedElement(element),
          ),
        );
      },
    };
  }
}
