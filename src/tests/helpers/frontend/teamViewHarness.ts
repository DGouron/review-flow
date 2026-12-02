import { composeTeamIntelligence } from '@/frontend/modules/teamIntelligence/teamIntelligence.composition.js';
import { teamIntelligenceTranslations } from '@/frontend/modules/teamIntelligence/teamIntelligence.translations.js';
import type { Language } from '@/frontend/shared/foundation/translator.js';
import { DictionaryTranslator } from '@/frontend/shared/foundation/translator.js';
import type { ShellViewName } from '@/frontend/shared/shell/navigation.js';
import { IntentChannel, ObservableValue } from '@/frontend/shared/shell/observableValue.js';
import type { Repository } from '@/frontend/shared/shell/projectSelection.js';
import { ReviewQueueRowsChannel } from '@/frontend/shared/shell/reviewQueueRows.js';
import type { FocusReviewQueueRequest } from '@/frontend/shared/shell/viewSlot.js';
import { RepositoryBuilder } from '@/tests/builders/frontend/repository.builder.js';
import { TeamIntelligencePayloadBuilder } from '@/tests/builders/frontend/teamIntelligencePayload.builder.js';
import { flushPendingWork } from '@/tests/helpers/frontend/flushPendingWork.js';
import { FakeHttpServer } from '@/tests/stubs/frontend/fakeHttpServer.stub.js';
import { FakeRealtimeClient } from '@/tests/stubs/frontend/fakeRealtimeClient.stub.js';
import { FakeShellElement } from '@/tests/stubs/frontend/fakeShellElement.stub.js';
import { ManualScheduler } from '@/tests/stubs/frontend/manualScheduler.stub.js';
import {
  CountingIconRenderer,
  RecordingClipboard,
  RecordingLoadingTracker,
  RecordingNotifier,
} from '@/tests/stubs/frontend/shellPorts.stub.js';
import {
  FakeNavigation,
  FakeNavigationBadges,
  FakePatternDialog,
  FakeProjectSelection,
  RecordingTeamViewBrowser,
} from '@/tests/stubs/frontend/teamIntelligence.stub.js';

export const API_PROJECT_PATH = '/repos/api';
export const TEAM_INTELLIGENCE_URL = '/api/team-intelligence?path=%2Frepos%2Fapi';
export const PROJECT_STATS_URL = '/api/stats?path=%2Frepos%2Fapi';
export const PAIRINGS_URL = '/api/team-intelligence/pairings';
export const APPLY_ACTION_URL = '/api/team-intelligence/actions/apply';

export function teamServer(
  payload: unknown = new TeamIntelligencePayloadBuilder().build(),
): FakeHttpServer {
  return new FakeHttpServer()
    .answerJson('GET', TEAM_INTELLIGENCE_URL, payload)
    .answerJson('GET', PROJECT_STATS_URL, { stats: null, summary: null });
}

type TeamViewHarnessOptions = {
  readonly server?: FakeHttpServer;
  readonly language?: Language;
  readonly view?: ShellViewName;
};

/** The team view composed for real, every I/O boundary and shell port faked. */
export function teamViewHarness(options: TeamViewHarnessOptions = {}) {
  const server = options.server ?? teamServer();
  const initialLanguage = options.language ?? 'en';
  const translator = new DictionaryTranslator(initialLanguage, [teamIntelligenceTranslations]);
  const language = new ObservableValue<Language>(initialLanguage);
  const realtimeClient = new FakeRealtimeClient();
  const scheduler = new ManualScheduler();
  const projectSelection = new FakeProjectSelection();
  const repositories = new ObservableValue<readonly Repository[]>([
    new RepositoryBuilder().named('api').build(),
  ]);
  const navigation = new FakeNavigation(options.view ?? 'team');
  const navigationBadges = new FakeNavigationBadges();
  const reviewQueueRows = new ReviewQueueRowsChannel();
  const focusReviewQueue = new IntentChannel<FocusReviewQueueRequest>();
  const focusRequests: FocusReviewQueueRequest[] = [];
  focusReviewQueue.subscribe((request) => focusRequests.push(request));
  const notifier = new RecordingNotifier();
  const loading = new RecordingLoadingTracker();
  const icons = new CountingIconRenderer();
  const clipboard = new RecordingClipboard();
  const browser = new RecordingTeamViewBrowser();
  const statsButton = new FakeShellElement('view-header-button');
  statsButton.setAttribute('disabled', '');
  statsButton.setAttribute('aria-disabled', 'true');
  const regions = {
    section: new FakeShellElement('team-view'),
    title: new FakeShellElement(),
    subtitle: new FakeShellElement('view-header-subtitle'),
    statsLabel: new FakeShellElement(),
    statsButton,
    content: new FakeShellElement('section-content'),
    dialog: new FakePatternDialog(),
  };
  const controller = composeTeamIntelligence({
    httpClient: server.httpClient(),
    realtimeClient,
    scheduler,
    translator,
    language,
    projectSelection,
    repositories,
    navigation,
    navigationBadges,
    reviewQueueRows,
    focusReviewQueue,
    notifier,
    loading,
    icons,
    clipboard,
    browser,
  });
  const unmount = controller.mount(regions);

  return {
    server,
    translator,
    realtimeClient,
    scheduler,
    projectSelection,
    repositories,
    navigation,
    navigationBadges,
    reviewQueueRows,
    focusRequests,
    notifier,
    loading,
    icons,
    clipboard,
    browser,
    regions,
    unmount,
    async openProject(path = API_PROJECT_PATH): Promise<void> {
      projectSelection.loaded(path);
      await flushPendingWork();
    },
    switchLanguage(next: Language): void {
      translator.setLanguage(next);
      language.set(next);
    },
    content(): string {
      return regions.content.innerHTML;
    },
  };
}
