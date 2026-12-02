import { composeReviewQueue } from '@/frontend/modules/reviewQueue/reviewQueue.composition.js';
import { reviewQueueTranslations } from '@/frontend/modules/reviewQueue/reviewQueue.translations.js';
import type { Language } from '@/frontend/shared/foundation/translator.js';
import { DictionaryTranslator } from '@/frontend/shared/foundation/translator.js';
import type { ReviewJobsSnapshot } from '@/frontend/shared/shell/activityPorts.js';
import { ExplainingPullRequestsChannel } from '@/frontend/shared/shell/explainingPullRequests.js';
import { IntentChannel, ObservableValue } from '@/frontend/shared/shell/observableValue.js';
import type { Repository } from '@/frontend/shared/shell/projectSelection.js';
import type { PullRequestDetailRequest } from '@/frontend/shared/shell/pullRequestDetail.js';
import type { ReviewQueueCommand } from '@/frontend/shared/shell/reviewQueueCommand.js';
import { ReviewQueueRowsChannel } from '@/frontend/shared/shell/reviewQueueRows.js';
import { SlaImpactPreview } from '@/frontend/shared/shell/slaImpactPreview.js';
import type {
  FocusReviewQueueRequest,
  OpenMergeRequestDetailRequest,
  OpenTribunalRequest,
  ReviewFilesChange,
  ShellIntents,
} from '@/frontend/shared/shell/viewSlot.js';
import { ProjectConfigBuilder } from '@/tests/builders/frontend/projectConfig.builder.js';
import { TrackingAnswerPayloadBuilder } from '@/tests/builders/frontend/trackingAnswerPayload.builder.js';
import { flushPendingWork } from '@/tests/helpers/frontend/flushPendingWork.js';
import { FakeHttpServer } from '@/tests/stubs/frontend/fakeHttpServer.stub.js';
import { FakeRealtimeClient } from '@/tests/stubs/frontend/fakeRealtimeClient.stub.js';
import { FakeShellElement } from '@/tests/stubs/frontend/fakeShellElement.stub.js';
import { FakeViewRoot } from '@/tests/stubs/frontend/fakeViewRoot.stub.js';
import { InMemoryStorage } from '@/tests/stubs/frontend/inMemoryStorage.stub.js';
import { ManualScheduler } from '@/tests/stubs/frontend/manualScheduler.stub.js';
import {
  FakeDormantDialog,
  FakeQueueFocus,
  FakeQueueRoot,
  RecordingDialogs,
  RecordingNavigationBadges,
  RecordingSparks,
  StubNavigation,
  StubProjectSelection,
} from '@/tests/stubs/frontend/reviewQueue.stub.js';
import {
  CountingIconRenderer,
  RecordingLoadingTracker,
  RecordingNotifier,
  RecordingSessionActivity,
} from '@/tests/stubs/frontend/shellPorts.stub.js';

export const PROJECT_PATH = '/repos/api';
export const TRACKING_URL = '/api/mr-tracking?path=%2Frepos%2Fapi';
export const REVIEW_FILES_URL = '/api/reviews?path=%2Frepos%2Fapi';

export type ElapsedSlotFake = { dataset: Record<string, string>; textContent: string | null };

function confirmModalFakes() {
  return {
    overlay: new FakeShellElement('modal-overlay hidden'),
    title: new FakeShellElement('modal-title'),
    message: new FakeShellElement(),
    back: new FakeShellElement(),
    confirm: new FakeShellElement(),
  };
}

/** A server answering the empty queue of `/repos/api` (remote `acme/api`). */
export function emptyQueueServer(): FakeHttpServer {
  return new FakeHttpServer()
    .answerJson('GET', TRACKING_URL, new TrackingAnswerPayloadBuilder().build())
    .answerJson('GET', '/api/pending-reviews', { pendingReviews: [] })
    .answerJson('GET', '/api/size-blocks', { blocks: [], isEmpty: true })
    .answerJson('GET', REVIEW_FILES_URL, { reviews: [], count: 0 })
    .answerJson('GET', '/api/reviews', { reviews: [], count: 0 })
    .answerJson('GET', '/api/repositories', {
      repositories: [
        { name: 'api', localPath: PROJECT_PATH, remoteUrl: 'git@gitlab.example.com:acme/api.git' },
      ],
    });
}

/** The page regions of the review queue (`#review-queue`, live banners, completed reviews, modals) as Node fakes. */
export function fakeReviewQueueRegions() {
  const queue = new FakeQueueRoot('card review-queue');
  const page = new FakeShellElement();
  const liveRoot = new FakeViewRoot();
  const elapsedSlots: ElapsedSlotFake[] = [];
  const completed = {
    section: new FakeShellElement('card completed-reviews'),
    title: new FakeShellElement(),
    showLabel: new FakeShellElement('when-closed'),
    hideLabel: new FakeShellElement('when-open'),
    count: new FakeShellElement('mono'),
    merged: new FakeViewRoot(),
    files: new FakeShellElement(),
  };
  const modals = {
    cancel: confirmModalFakes(),
    markMerged: confirmModalFakes(),
    dormantClose: new FakeDormantDialog(),
  };
  return {
    queue,
    page,
    liveRoot,
    elapsedSlots,
    completed,
    modals,
    regions: {
      queue: { queue, page },
      liveReviews: { root: liveRoot, elapsedSlots: () => elapsedSlots },
      completedReviews: completed,
      modals,
    },
  };
}

export type ReviewQueuePageOptions = {
  readonly server?: FakeHttpServer;
  readonly language?: Language;
  readonly stored?: Record<string, string>;
};

/** The review queue module composed on Node fakes of its page regions and shell ports. */
export function reviewQueuePage(options: ReviewQueuePageOptions = {}) {
  const server = options.server ?? emptyQueueServer();
  const realtimeClient = new FakeRealtimeClient();
  const scheduler = new ManualScheduler();
  const translator = new DictionaryTranslator(options.language ?? 'en', [reviewQueueTranslations]);
  const language = new ObservableValue<Language>(options.language ?? 'en');
  const projectSelection = new StubProjectSelection();
  const navigation = new StubNavigation();
  const navigationBadges = new RecordingNavigationBadges();
  const notifier = new RecordingNotifier();
  const sessionActivity = new RecordingSessionActivity();
  const loading = new RecordingLoadingTracker();
  const reviewJobs = new ObservableValue<ReviewJobsSnapshot>({
    activeReviews: [],
    recentReviews: [],
  });
  const repositories = new ObservableValue<readonly Repository[]>([]);
  const intents: ShellIntents = {
    openTribunal: new IntentChannel<OpenTribunalRequest>(),
    focusReviewQueue: new IntentChannel<FocusReviewQueueRequest>(),
    reviewFilesChanged: new IntentChannel<ReviewFilesChange>(),
    openPullRequestDetail: new IntentChannel<PullRequestDetailRequest>(),
    openMergeRequestDetail: new IntentChannel<OpenMergeRequestDetailRequest>(),
    reviewQueueCommand: new IntentChannel<ReviewQueueCommand>(),
  };
  const explainingPullRequests = new ExplainingPullRequestsChannel();
  const tribunalRequests: OpenTribunalRequest[] = [];
  const detailRequests: PullRequestDetailRequest[] = [];
  intents.openTribunal.subscribe((request) => tribunalRequests.push(request));
  intents.openPullRequestDetail.subscribe((request) => detailRequests.push(request));
  const focus = new FakeQueueFocus();
  const dialogs = new RecordingDialogs();
  const sparks = new RecordingSparks();
  const icons = new CountingIconRenderer();
  const reviewQueueRows = new ReviewQueueRowsChannel();
  const slaImpactPreview = new SlaImpactPreview();
  const { queue, page, liveRoot, elapsedSlots, completed, modals, regions } =
    fakeReviewQueueRegions();
  const module = composeReviewQueue({
    httpClient: server.httpClient(),
    realtimeClient,
    scheduler,
    translator,
    storage: new InMemoryStorage(options.stored ?? {}),
    language,
    projectSelection,
    repositories,
    navigation,
    navigationBadges,
    notifier,
    sessionActivity,
    loading,
    reviewJobs,
    reviewQueueRows,
    slaImpactPreview,
    icons,
    intents,
    focus,
    dialogs,
    sparks,
    explainingPullRequests,
  });
  const unmount = module.mount(regions);
  return {
    server,
    realtimeClient,
    scheduler,
    translator,
    language,
    projectSelection,
    navigation,
    navigationBadges,
    notifier,
    sessionActivity,
    loading,
    reviewJobs,
    repositories,
    reviewQueueRows,
    slaImpactPreview,
    intents,
    explainingPullRequests,
    tribunalRequests,
    detailRequests,
    focus,
    dialogs,
    sparks,
    icons,
    queue,
    page,
    liveRoot,
    elapsedSlots,
    completed,
    modals,
    module,
    unmount,
    /** Opens `/repos/api` on GitLab and lets every load settle. */
    async openProject(config = new ProjectConfigBuilder().onGitlab().build()): Promise<void> {
      projectSelection.open(PROJECT_PATH, config);
      await flushPendingWork();
    },
    setActiveJobs(activeReviews: readonly Record<string, unknown>[]): void {
      reviewJobs.set({ activeReviews, recentReviews: [] });
    },
    switchLanguage(next: Language): void {
      translator.setLanguage(next);
      language.set(next);
    },
  };
}
