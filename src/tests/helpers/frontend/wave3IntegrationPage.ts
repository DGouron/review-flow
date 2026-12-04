import { APP_SHELL_TRANSLATIONS, mountAppShell } from '@/frontend/main/appShell.main.js';
import { composeReviewQueue } from '@/frontend/modules/reviewQueue/reviewQueue.composition.js';
import { reviewQueueTranslations } from '@/frontend/modules/reviewQueue/reviewQueue.translations.js';
import { composeSettings } from '@/frontend/modules/settings/settings.composition.js';
import { settingsTranslations } from '@/frontend/modules/settings/settings.translations.js';
import { composeTeamIntelligence } from '@/frontend/modules/teamIntelligence/teamIntelligence.composition.js';
import { teamIntelligenceTranslations } from '@/frontend/modules/teamIntelligence/teamIntelligence.translations.js';
import { composeWorktrees } from '@/frontend/modules/worktrees/worktrees.composition.js';
import { worktreesTranslations } from '@/frontend/modules/worktrees/worktrees.translations.js';
import { DictionaryTranslator } from '@/frontend/shared/foundation/translator.js';
import type { PullRequestDetailRequest } from '@/frontend/shared/shell/pullRequestDetail.js';
import { RepositoryPayloadBuilder } from '@/tests/builders/frontend/repositoryPayload.builder.js';
import { TeamIntelligencePayloadBuilder } from '@/tests/builders/frontend/teamIntelligencePayload.builder.js';
import type { TrackingAnswerPayloadBuilder } from '@/tests/builders/frontend/trackingAnswerPayload.builder.js';
import { WorktreePoolBuilder } from '@/tests/builders/frontend/worktreePool.builder.js';
import { fakeAppShellPage } from '@/tests/helpers/frontend/fakeAppShellPage.js';
import { flushPendingWork } from '@/tests/helpers/frontend/flushPendingWork.js';
import {
  fakeReviewQueueRegions,
  REVIEW_FILES_URL,
  TRACKING_URL,
} from '@/tests/helpers/frontend/reviewQueuePage.js';
import {
  fakeSettingsDialog,
  settingsOverviewServer,
} from '@/tests/helpers/frontend/settingsOverviewPage.js';
import {
  PROJECT_STATS_URL,
  TEAM_INTELLIGENCE_URL,
} from '@/tests/helpers/frontend/teamViewHarness.js';
import type { FakeHttpServer } from '@/tests/stubs/frontend/fakeHttpServer.stub.js';
import { FakeRealtimeClient } from '@/tests/stubs/frontend/fakeRealtimeClient.stub.js';
import { FakeShellElement } from '@/tests/stubs/frontend/fakeShellElement.stub.js';
import { FakeViewRoot } from '@/tests/stubs/frontend/fakeViewRoot.stub.js';
import { InMemoryStorage } from '@/tests/stubs/frontend/inMemoryStorage.stub.js';
import { ManualScheduler } from '@/tests/stubs/frontend/manualScheduler.stub.js';
import {
  FakeQueueFocus,
  RecordingDialogs,
  RecordingSparks,
} from '@/tests/stubs/frontend/reviewQueue.stub.js';
import {
  CountingIconRenderer,
  RecordingClipboard,
  RecordingDesktopNotifier,
  RecordingPageControl,
  RecordingVisualEffects,
} from '@/tests/stubs/frontend/shellPorts.stub.js';
import {
  FakePatternDialog,
  RecordingTeamViewBrowser,
} from '@/tests/stubs/frontend/teamIntelligence.stub.js';
import { RecordingWorktreePoolMotion } from '@/tests/stubs/frontend/worktreePoolMotion.stub.js';

export const OPEN_PROJECT = { 'review-flow-active-tab': '/repos/api' };

/**
 * Every answer the shell and the wave-3 views need on `/repos/api` (remote `acme/api`), with the
 * given tracked merge requests.
 */
export function wave3Server(tracking: TrackingAnswerPayloadBuilder): FakeHttpServer {
  return settingsOverviewServer()
    .answerJson('GET', '/api/repositories', {
      repositories: [
        {
          ...new RepositoryPayloadBuilder().named('api').build(),
          remoteUrl: 'git@gitlab.example.com:acme/api.git',
        },
      ],
    })
    .answerJson('GET', TRACKING_URL, tracking.build())
    .answerJson('GET', '/api/pending-reviews', { pendingReviews: [] })
    .answerJson('GET', '/api/size-blocks', { blocks: [], isEmpty: true })
    .answerJson('GET', REVIEW_FILES_URL, { reviews: [], count: 0 })
    .answerJson('GET', TEAM_INTELLIGENCE_URL, new TeamIntelligencePayloadBuilder().build())
    .answerJson('GET', PROJECT_STATS_URL, { stats: null, summary: null })
    .answerJson('GET', '/api/worktrees', new WorktreePoolBuilder().build())
    .answerJson('POST', '/api/reviews/cleanup', { success: true, deletedCount: 2 });
}

function fakeTeamRegions() {
  return {
    section: new FakeShellElement('team-view'),
    title: new FakeShellElement(),
    subtitle: new FakeShellElement('view-header-subtitle'),
    statsLabel: new FakeShellElement(),
    statsButton: new FakeShellElement('view-header-button'),
    content: new FakeShellElement('section-content'),
    dialog: new FakePatternDialog(),
  };
}

/**
 * The real shell (`mountAppShell`) with the review queue, team, settings and worktrees views
 * mounted on its ports like their view slots, every I/O boundary faked.
 */
export async function startedWave3Page(server: FakeHttpServer) {
  const scheduler = new ManualScheduler();
  const translator = new DictionaryTranslator('en', [
    ...APP_SHELL_TRANSLATIONS,
    reviewQueueTranslations,
    teamIntelligenceTranslations,
    settingsTranslations,
    worktreesTranslations,
  ]);
  const shellPage = fakeAppShellPage();
  const shell = mountAppShell(
    {
      httpClient: server.httpClient(),
      realtimeClient: new FakeRealtimeClient(),
      scheduler,
      translator,
      storage: new InMemoryStorage(OPEN_PROJECT),
      icons: new CountingIconRenderer(),
      pageControl: new RecordingPageControl(),
      clipboard: new RecordingClipboard(),
      desktopNotifier: new RecordingDesktopNotifier(),
      effects: new RecordingVisualEffects(),
    },
    shellPage.regions,
  );
  const { ports } = shell;
  const detailRequests: PullRequestDetailRequest[] = [];
  ports.intents.openPullRequestDetail.subscribe((request) => detailRequests.push(request));
  const queue = fakeReviewQueueRegions();
  const unmountQueue = composeReviewQueue({
    ...ports,
    focus: new FakeQueueFocus(),
    dialogs: new RecordingDialogs(),
    sparks: new RecordingSparks(),
  }).mount(queue.regions);
  const team = fakeTeamRegions();
  composeTeamIntelligence({
    ...ports,
    focusReviewQueue: ports.intents.focusReviewQueue,
    browser: new RecordingTeamViewBrowser(),
  }).mount(team);
  const settings = fakeSettingsDialog(shellPage.page);
  composeSettings({ ...ports }).mount(settings.regions);
  const worktreeSection = new FakeViewRoot();
  composeWorktrees({ ...ports, motion: new RecordingWorktreePoolMotion() }).mount(worktreeSection);
  shell.start();
  await flushPendingWork();
  return {
    server,
    scheduler,
    ports,
    shellPage,
    queue,
    unmountQueue,
    team,
    settings,
    worktreeSection,
    detailRequests,
  };
}
