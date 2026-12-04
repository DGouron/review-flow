import { QueueSession } from '@/frontend/modules/reviewQueue/entities/queueSession.js';
import type { MergeRequestTracking } from '@/frontend/modules/reviewQueue/entities/queueSources.js';
import { EMPTY_TRACKING } from '@/frontend/modules/reviewQueue/entities/queueSources.js';
import type { CompletedReviewsRegions } from '@/frontend/modules/reviewQueue/interface-adapters/controllers/completedReviews.controller.js';
import { CompletedReviewsController } from '@/frontend/modules/reviewQueue/interface-adapters/controllers/completedReviews.controller.js';
import type { LiveReviewsRegions } from '@/frontend/modules/reviewQueue/interface-adapters/controllers/liveReviews.controller.js';
import { LiveReviewsController } from '@/frontend/modules/reviewQueue/interface-adapters/controllers/liveReviews.controller.js';
import type { QueueFocus } from '@/frontend/modules/reviewQueue/interface-adapters/controllers/queueElements.controller.js';
import type { QueueModalsRegions } from '@/frontend/modules/reviewQueue/interface-adapters/controllers/queueModals.controller.js';
import { QueueModalsController } from '@/frontend/modules/reviewQueue/interface-adapters/controllers/queueModals.controller.js';
import type { ReviewQueueRegions } from '@/frontend/modules/reviewQueue/interface-adapters/controllers/reviewQueue.controller.js';
import { ReviewQueueController } from '@/frontend/modules/reviewQueue/interface-adapters/controllers/reviewQueue.controller.js';
import { MergeRequestTrackingHttpGateway } from '@/frontend/modules/reviewQueue/interface-adapters/gateways/mergeRequestTracking.http.gateway.js';
import { QueueDensityStorageGateway } from '@/frontend/modules/reviewQueue/interface-adapters/gateways/queueDensity.storage.gateway.js';
import {
  ActiveJobsRealtimeGateway,
  QueueEventsRealtimeGateway,
} from '@/frontend/modules/reviewQueue/interface-adapters/gateways/queueEvents.realtime.gateway.js';
import {
  PendingReviewsHttpGateway,
  ProjectRemotesHttpGateway,
  ReviewCancellationHttpGateway,
  SizeBlocksHttpGateway,
} from '@/frontend/modules/reviewQueue/interface-adapters/gateways/queueWorkload.http.gateway.js';
import { ReviewFilesHttpGateway } from '@/frontend/modules/reviewQueue/interface-adapters/gateways/reviewFiles.http.gateway.js';
import { CompletedReviewsPresenter } from '@/frontend/modules/reviewQueue/interface-adapters/presenters/completedReviews.presenter.js';
import { LiveReviewsPresenter } from '@/frontend/modules/reviewQueue/interface-adapters/presenters/liveReviews.presenter.js';
import { QueueModalsPresenter } from '@/frontend/modules/reviewQueue/interface-adapters/presenters/queueModals.presenter.js';
import { QueueNoticePresenter } from '@/frontend/modules/reviewQueue/interface-adapters/presenters/queueNotice.presenter.js';
import { QueueRowPresenter } from '@/frontend/modules/reviewQueue/interface-adapters/presenters/queueRow.presenter.js';
import { ReviewQueuePresenter } from '@/frontend/modules/reviewQueue/interface-adapters/presenters/reviewQueue.presenter.js';
import { CancelReviewUseCase } from '@/frontend/modules/reviewQueue/usecases/cancelReview.usecase.js';
import { CloseDormantMergeRequestsUseCase } from '@/frontend/modules/reviewQueue/usecases/closeDormantMergeRequests.usecase.js';
import { ConfirmPendingReviewUseCase } from '@/frontend/modules/reviewQueue/usecases/confirmPendingReview.usecase.js';
import { DeleteReviewFileUseCase } from '@/frontend/modules/reviewQueue/usecases/deleteReviewFile.usecase.js';
import { DismissPendingReviewUseCase } from '@/frontend/modules/reviewQueue/usecases/dismissPendingReview.usecase.js';
import { ForceLaunchReviewUseCase } from '@/frontend/modules/reviewQueue/usecases/forceLaunchReview.usecase.js';
import { LoadPendingReviewsUseCase } from '@/frontend/modules/reviewQueue/usecases/loadPendingReviews.usecase.js';
import { LoadProjectRemoteUseCase } from '@/frontend/modules/reviewQueue/usecases/loadProjectRemote.usecase.js';
import { LoadReviewFilesUseCase } from '@/frontend/modules/reviewQueue/usecases/loadReviewFiles.usecase.js';
import { LoadSizeBlocksUseCase } from '@/frontend/modules/reviewQueue/usecases/loadSizeBlocks.usecase.js';
import { LoadTrackingUseCase } from '@/frontend/modules/reviewQueue/usecases/loadTracking.usecase.js';
import { MarkAsMergedUseCase } from '@/frontend/modules/reviewQueue/usecases/markAsMerged.usecase.js';
import { NudgeAuthorsUseCase } from '@/frontend/modules/reviewQueue/usecases/nudgeAuthors.usecase.js';
import { ParkMergeRequestsUseCase } from '@/frontend/modules/reviewQueue/usecases/parkMergeRequests.usecase.js';
import { ReadReviewFileUseCase } from '@/frontend/modules/reviewQueue/usecases/readReviewFile.usecase.js';
import { RequestFollowupUseCase } from '@/frontend/modules/reviewQueue/usecases/requestFollowup.usecase.js';
import { SyncThreadsUseCase } from '@/frontend/modules/reviewQueue/usecases/syncThreads.usecase.js';
import { UnparkMergeRequestsUseCase } from '@/frontend/modules/reviewQueue/usecases/unparkMergeRequests.usecase.js';
import type { BrowserDialogs } from '@/frontend/shared/browser/browserDialogs.js';
import type { SparkEffects } from '@/frontend/shared/browser/sparkEffects.js';
import type { BrowserStorage } from '@/frontend/shared/foundation/browserStorage.js';
import type { HttpClient } from '@/frontend/shared/foundation/httpClient.js';
import type { RealtimeClient } from '@/frontend/shared/foundation/realtimeClient.js';
import type { Scheduler } from '@/frontend/shared/foundation/scheduler.js';
import type { Language, Translator } from '@/frontend/shared/foundation/translator.js';
import type {
  LoadingTracker,
  Notifier,
  ReviewJobsFeed,
  SessionActivity,
} from '@/frontend/shared/shell/activityPorts.js';
import type { IconRenderer } from '@/frontend/shared/shell/browserPorts.js';
import type { NavigationBadgesPort, NavigationPort } from '@/frontend/shared/shell/navigation.js';
import type { ReadableValue } from '@/frontend/shared/shell/observableValue.js';
import { ObservableValue } from '@/frontend/shared/shell/observableValue.js';
import type { ProjectSelectionPort, Repository } from '@/frontend/shared/shell/projectSelection.js';
import type { ReviewQueueRowsPort } from '@/frontend/shared/shell/reviewQueueRows.js';
import type { SlaImpactPreview } from '@/frontend/shared/shell/slaImpactPreview.js';
import type { ShellIntents } from '@/frontend/shared/shell/viewSlot.js';

export type ReviewQueueModuleDependencies = {
  readonly httpClient: HttpClient;
  readonly realtimeClient: RealtimeClient;
  readonly scheduler: Scheduler;
  readonly translator: Translator;
  readonly storage: BrowserStorage;
  readonly language: ReadableValue<Language>;
  readonly projectSelection: ProjectSelectionPort;
  readonly repositories: ReadableValue<readonly Repository[]>;
  readonly navigation: NavigationPort;
  readonly navigationBadges: NavigationBadgesPort;
  readonly notifier: Notifier;
  readonly sessionActivity: SessionActivity;
  readonly loading: LoadingTracker;
  readonly reviewJobs: ReviewJobsFeed;
  readonly icons: IconRenderer;
  readonly intents: ShellIntents;
  readonly focus: QueueFocus;
  readonly dialogs: BrowserDialogs;
  readonly sparks: SparkEffects;
  /** Published by the PR detail panel (lot 249): rows whose brief is loading. */
  readonly explainingPullRequests: ReadableValue<readonly string[]>;
  readonly reviewQueueRows: Pick<ReviewQueueRowsPort, 'publish'>;
  readonly slaImpactPreview: Pick<SlaImpactPreview, 'provide'>;
};

export type ReviewQueuePageRegions = {
  readonly queue: ReviewQueueRegions;
  readonly liveReviews: LiveReviewsRegions;
  readonly completedReviews: CompletedReviewsRegions;
  readonly modals: QueueModalsRegions;
};

export type ReviewQueueModule = {
  mount(regions: ReviewQueuePageRegions): () => void;
  /** Opens `#mark-merged-modal` (legacy `showMarkMergedModal`); the PR detail panel (lot 249) wires it. */
  promptMarkMerged(mrId: string, mrNumber: number): void;
};

/** Instantiates the review queue: queue, live banners, completed reviews and modals. */
export function composeReviewQueue(dependencies: ReviewQueueModuleDependencies): ReviewQueueModule {
  const { httpClient, translator, scheduler, language, projectSelection, notifier } = dependencies;
  const trackingGateway = new MergeRequestTrackingHttpGateway(httpClient);
  const pendingGateway = new PendingReviewsHttpGateway(httpClient);
  const reviewFilesGateway = new ReviewFilesHttpGateway(httpClient);
  const activeJobs = new ActiveJobsRealtimeGateway(dependencies.reviewJobs);
  const densityGateway = new QueueDensityStorageGateway(dependencies.storage);
  const tracking = new ObservableValue<MergeRequestTracking>(EMPTY_TRACKING);
  const noticePresenter = new QueueNoticePresenter(translator);
  let queueController: ReviewQueueController | null = null;
  const modals = new QueueModalsController({
    cancelReview: new CancelReviewUseCase(new ReviewCancellationHttpGateway(httpClient)),
    markAsMerged: new MarkAsMergedUseCase(trackingGateway),
    closeDormant: new CloseDormantMergeRequestsUseCase(trackingGateway),
    presenter: new QueueModalsPresenter(translator),
    noticePresenter,
    notifier,
    sessionActivity: dependencies.sessionActivity,
    scheduler,
    projectSelection,
    language,
    events: {
      afterMarkedAsMerged: async (mrId) => queueController?.afterMarkedAsMerged(mrId),
      afterDormantClosed: async (mrIds) => queueController?.afterDormantClosed(mrIds),
    },
  });
  queueController = new ReviewQueueController({
    useCases: {
      loadTracking: new LoadTrackingUseCase(trackingGateway),
      loadPendingReviews: new LoadPendingReviewsUseCase(pendingGateway),
      loadSizeBlocks: new LoadSizeBlocksUseCase(new SizeBlocksHttpGateway(httpClient)),
      loadProjectRemote: new LoadProjectRemoteUseCase(new ProjectRemotesHttpGateway(httpClient)),
      requestFollowup: new RequestFollowupUseCase(trackingGateway),
      nudgeAuthors: new NudgeAuthorsUseCase(trackingGateway),
      parkMergeRequests: new ParkMergeRequestsUseCase(trackingGateway),
      unparkMergeRequests: new UnparkMergeRequestsUseCase(trackingGateway),
      syncThreads: new SyncThreadsUseCase(trackingGateway),
      confirmPendingReview: new ConfirmPendingReviewUseCase(pendingGateway),
      dismissPendingReview: new DismissPendingReviewUseCase(pendingGateway),
      forceLaunchReview: new ForceLaunchReviewUseCase(trackingGateway),
    },
    session: new QueueSession(densityGateway.read()),
    tracking,
    activeJobs,
    events: new QueueEventsRealtimeGateway(dependencies.realtimeClient),
    density: densityGateway,
    presenter: new ReviewQueuePresenter(translator, new QueueRowPresenter(translator)),
    noticePresenter,
    translator,
    scheduler,
    language,
    projectSelection,
    repositories: dependencies.repositories,
    navigation: dependencies.navigation,
    navigationBadges: dependencies.navigationBadges,
    notifier,
    sessionActivity: dependencies.sessionActivity,
    loading: dependencies.loading,
    icons: dependencies.icons,
    intents: dependencies.intents,
    focus: dependencies.focus,
    dialogs: dependencies.dialogs,
    sparks: dependencies.sparks,
    prompts: modals,
    explainingPullRequests: dependencies.explainingPullRequests,
    reviewQueueRows: dependencies.reviewQueueRows,
    slaImpactPreview: dependencies.slaImpactPreview,
  });
  const queue = queueController;
  const liveReviews = new LiveReviewsController({
    activeJobs,
    presenter: new LiveReviewsPresenter(translator),
    scheduler,
    language,
    icons: dependencies.icons,
    intents: dependencies.intents,
    prompts: modals,
  });
  const completedReviews = new CompletedReviewsController({
    loadReviewFiles: new LoadReviewFilesUseCase(reviewFilesGateway),
    readReviewFile: new ReadReviewFileUseCase(reviewFilesGateway),
    deleteReviewFile: new DeleteReviewFileUseCase(reviewFilesGateway),
    tracking,
    presenter: new CompletedReviewsPresenter(translator),
    noticePresenter,
    dialogs: dependencies.dialogs,
    projectSelection,
    language,
    loading: dependencies.loading,
    scheduler,
    icons: dependencies.icons,
    reviewFilesChanged: dependencies.intents.reviewFilesChanged,
  });
  return {
    mount(regions) {
      const stops = [
        modals.mount(regions.modals),
        liveReviews.mount(regions.liveReviews),
        queue.mount(regions.queue),
        completedReviews.mount(regions.completedReviews),
        dependencies.intents.reviewQueueCommand.subscribe((command) => {
          if (command.kind === 'markMerged')
            modals.promptMarkMerged(command.mrId, command.mrNumber);
          else queue.runCommand(command);
        }),
      ];
      return () => stops.forEach((stop) => stop());
    },
    promptMarkMerged: (mrId, mrNumber) => modals.promptMarkMerged(mrId, mrNumber),
  };
}
