import { composePullRequestDetail } from '@/frontend/modules/pullRequestDetail/pullRequestDetail.composition.js';
import { pullRequestDetailTranslations } from '@/frontend/modules/pullRequestDetail/pullRequestDetail.translations.js';
import type { Language } from '@/frontend/shared/foundation/translator.js';
import { DictionaryTranslator } from '@/frontend/shared/foundation/translator.js';
import type { PullRequestRow } from '@/frontend/shared/pullRequest/pullRequestRow.js';
import { ExplainingPullRequestsChannel } from '@/frontend/shared/shell/explainingPullRequests.js';
import { IntentChannel, ObservableValue } from '@/frontend/shared/shell/observableValue.js';
import type { ProjectConfig, Repository } from '@/frontend/shared/shell/projectSelection.js';
import type { PullRequestDetailRequest } from '@/frontend/shared/shell/pullRequestDetail.js';
import type { ReviewQueueCommand } from '@/frontend/shared/shell/reviewQueueCommand.js';
import type {
  FocusReviewQueueRequest,
  OpenMergeRequestDetailRequest,
  OpenTribunalRequest,
  ReviewFilesChange,
  ShellIntents,
} from '@/frontend/shared/shell/viewSlot.js';
import { ProjectConfigBuilder } from '@/tests/builders/frontend/projectConfig.builder.js';
import { PullRequestRowBuilder } from '@/tests/builders/frontend/pullRequestRow.builder.js';
import { flushPendingWork } from '@/tests/helpers/frontend/flushPendingWork.js';
import { FakeAnimationFrames } from '@/tests/stubs/frontend/fakeAnimationFrames.stub.js';
import { FakeHttpServer } from '@/tests/stubs/frontend/fakeHttpServer.stub.js';
import { FakeShellElement } from '@/tests/stubs/frontend/fakeShellElement.stub.js';
import { ManualScheduler } from '@/tests/stubs/frontend/manualScheduler.stub.js';
import {
  FakeConversationThread,
  FakeEmberSection,
  FakeGlowCanvas,
  FakeQuestionField,
  FakeTextStreamClient,
} from '@/tests/stubs/frontend/pullRequestDetail.stub.js';
import { RecordingChartCanvas } from '@/tests/stubs/frontend/recordingCanvas.stub.js';
import {
  RecordingDialogs,
  StubNavigation,
  StubProjectSelection,
} from '@/tests/stubs/frontend/reviewQueue.stub.js';
import {
  CountingIconRenderer,
  RecordingClipboard,
  RecordingNotifier,
  RecordingSessionActivity,
} from '@/tests/stubs/frontend/shellPorts.stub.js';

export const PROJECT_PATH = '/repos/api';
export const TRACKING_URL = '/api/mr-tracking?path=%2Frepos%2Fapi';
export const BRIEF_URL = '/api/mr-tracking/brief';
export const TOKEN_USAGE_URL = '/api/token-usage/merge-request?project=acme%2Fapi&mrNumber=42';

export type PullRequestDetailPageOptions = {
  readonly server?: FakeHttpServer;
  readonly language?: Language;
};

/** The PR detail module composed on Node fakes of its page regions and shell ports. */
export function pullRequestDetailPage(options: PullRequestDetailPageOptions = {}) {
  const server = options.server ?? new FakeHttpServer();
  const stream = new FakeTextStreamClient();
  const scheduler = new ManualScheduler();
  const translator = new DictionaryTranslator(options.language ?? 'en', [
    pullRequestDetailTranslations,
  ]);
  const language = new ObservableValue<Language>(options.language ?? 'en');
  const animationFrames = new FakeAnimationFrames();
  const navigation = new StubNavigation();
  const projectSelection = new StubProjectSelection();
  const repositories = new ObservableValue<readonly Repository[]>([]);
  const intents: ShellIntents = {
    openTribunal: new IntentChannel<OpenTribunalRequest>(),
    focusReviewQueue: new IntentChannel<FocusReviewQueueRequest>(),
    reviewFilesChanged: new IntentChannel<ReviewFilesChange>(),
    openPullRequestDetail: new IntentChannel<PullRequestDetailRequest>(),
    openMergeRequestDetail: new IntentChannel<OpenMergeRequestDetailRequest>(),
    reviewQueueCommand: new IntentChannel<ReviewQueueCommand>(),
  };
  const commands: ReviewQueueCommand[] = [];
  const tribunalRequests: OpenTribunalRequest[] = [];
  intents.reviewQueueCommand.subscribe((command) => commands.push(command));
  intents.openTribunal.subscribe((request) => tribunalRequests.push(request));
  const explainingPullRequests = new ExplainingPullRequestsChannel();
  const explainingHistory: string[][] = [];
  explainingPullRequests.subscribe((ids) => explainingHistory.push([...ids]));
  const sessionActivity = new RecordingSessionActivity();
  const notifier = new RecordingNotifier();
  const clipboard = new RecordingClipboard();
  const dialogs = new RecordingDialogs();
  const icons = new CountingIconRenderer();
  const sidePanel = {
    page: new FakeShellElement(),
    panel: new FakeShellElement('card side-panel'),
    overlay: new FakeShellElement('side-drawer-overlay'),
    tabs: new FakeShellElement('segments'),
    pullRequest: new FakeShellElement('panel-pr'),
    emberSection: new FakeEmberSection('ember-chat-panel'),
    stepPrevious: new FakeShellElement('side-drawer-icon'),
    stepNext: new FakeShellElement('side-drawer-icon'),
  };
  const ember = {
    section: sidePanel.emberSection,
    avatarCanvas: new FakeGlowCanvas(),
    contextTitle: new FakeShellElement(),
    contextEngine: new FakeShellElement(),
    contextSummary: new FakeShellElement(),
    suggestions: new FakeShellElement(),
    thread: new FakeConversationThread(),
    status: new FakeShellElement(),
    retry: new FakeShellElement(),
    form: new FakeShellElement(),
    input: new FakeQuestionField(),
    inputLabel: new FakeShellElement(),
    send: new FakeShellElement(),
  };
  const tokenUsage = { innerHTML: '' };
  const scoreCanvas = new RecordingChartCanvas();
  const issuesCanvas = new RecordingChartCanvas();
  const sheet = {
    page: sidePanel.page,
    body: new FakeShellElement(),
    overlay: new FakeShellElement('sheet-overlay'),
    sheet: new FakeShellElement('sheet-panel'),
    content: new FakeShellElement('sheet-content'),
    tokenUsage: () => (sheet.content.innerHTML.includes('sheet-token-usage') ? tokenUsage : null),
    scoreCanvas: () => scoreCanvas,
    issuesCanvas: () => issuesCanvas,
  };
  const module = composePullRequestDetail({
    httpClient: server.httpClient(),
    textStreamClient: stream,
    scheduler,
    translator,
    animationFrames,
    language,
    navigation,
    projectSelection,
    repositories,
    intents,
    explainingPullRequests,
    sessionActivity,
    notifier,
    clipboard,
    dialogs,
    icons,
    readCssVariable: (name) => (name === '--accent' ? ' #ffb347 ' : ''),
    pixelRatio: () => 2,
  });
  const unmount = module.mount({ sidePanel, emberChat: ember, mergeRequestSheet: sheet });
  const detail = (
    reason: 'select' | 'explain' | 'refresh',
    row: PullRequestRow = new PullRequestRowBuilder().build(),
    trackedMergeRequest: Readonly<Record<string, unknown>> | null = null,
  ): void =>
    intents.openPullRequestDetail.request({
      reason,
      projectPath: PROJECT_PATH,
      row,
      pageRowIds: [row.id],
      trackedMergeRequest,
    });
  return {
    server,
    stream,
    scheduler,
    translator,
    language,
    animationFrames,
    navigation,
    projectSelection,
    repositories,
    intents,
    commands,
    tribunalRequests,
    explainingPullRequests,
    explainingHistory,
    sessionActivity,
    notifier,
    clipboard,
    dialogs,
    icons,
    sidePanel,
    ember,
    sheet,
    tokenUsage,
    scoreCanvas,
    issuesCanvas,
    unmount,
    detail,
    clear: (): void => intents.openPullRequestDetail.request({ reason: 'clear' }),
    async openProject(
      config: ProjectConfig = new ProjectConfigBuilder().onGitlab().build(),
      path = PROJECT_PATH,
    ): Promise<void> {
      projectSelection.open(path, config);
      await flushPendingWork();
    },
    switchLanguage(next: Language): void {
      translator.setLanguage(next);
      language.set(next);
    },
  };
}
