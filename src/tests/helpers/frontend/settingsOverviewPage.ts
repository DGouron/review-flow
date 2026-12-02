import { APP_SHELL_TRANSLATIONS, mountAppShell } from '@/frontend/main/appShell.main.js';
import { composeOverview } from '@/frontend/modules/overview/overview.composition.js';
import { overviewTranslations } from '@/frontend/modules/overview/overview.translations.js';
import type { Language } from '@/frontend/shared/foundation/translator.js';
import { DictionaryTranslator } from '@/frontend/shared/foundation/translator.js';
import type { ShellPorts } from '@/frontend/shared/shell/viewSlot.js';
import { OverviewPayloadBuilder } from '@/tests/builders/frontend/overviewPayload.builder.js';
import { ProjectConfigPayloadBuilder } from '@/tests/builders/frontend/projectConfigPayload.builder.js';
import { RepositoryPayloadBuilder } from '@/tests/builders/frontend/repositoryPayload.builder.js';
import { StatusPayloadBuilder } from '@/tests/builders/frontend/statusPayload.builder.js';
import { fakeAppShellPage } from '@/tests/helpers/frontend/fakeAppShellPage.js';
import { flushPendingWork } from '@/tests/helpers/frontend/flushPendingWork.js';
import { FakeHttpServer } from '@/tests/stubs/frontend/fakeHttpServer.stub.js';
import { FakeRealtimeClient } from '@/tests/stubs/frontend/fakeRealtimeClient.stub.js';
import { InMemoryStorage } from '@/tests/stubs/frontend/inMemoryStorage.stub.js';
import { ManualScheduler } from '@/tests/stubs/frontend/manualScheduler.stub.js';
import {
  CountingIconRenderer,
  RecordingClipboard,
  RecordingDesktopNotifier,
  RecordingPageControl,
  RecordingVisualEffects,
} from '@/tests/stubs/frontend/shellPorts.stub.js';

export const API_PROJECT_CONFIG = '/api/project-config?path=%2Frepos%2Fapi';

/** The answers the shell needs to start, with one repository `api` and an empty overview. */
export function settingsOverviewServer(): FakeHttpServer {
  return new FakeHttpServer()
    .answerJson('GET', '/api/status', new StatusPayloadBuilder().build())
    .answerJson('GET', '/api/repositories', {
      repositories: [new RepositoryPayloadBuilder().named('api').build()],
    })
    .answerJson('GET', API_PROJECT_CONFIG, {
      success: true,
      config: new ProjectConfigPayloadBuilder().onGitlab().build(),
    })
    .answerJson('GET', '/api/settings', { language: null })
    .answerJson('POST', '/api/settings/language', { success: true })
    .answerJson('GET', '/api/ai-engine/status', { available: true, statusLabel: 'Claude Code' })
    .answerJson('GET', '/api/ai-engine/status?projectPath=%2Frepos%2Fapi', {
      available: true,
      statusLabel: 'Claude Code',
    })
    .answerJson('GET', '/api/gitlab/status', { available: true, authenticated: true })
    .answerJson('GET', '/api/overview', new OverviewPayloadBuilder().build())
    .answerJson('GET', '/api/logs', { logs: [] });
}

export type SettingsOverviewPageOptions = {
  readonly server?: FakeHttpServer;
  readonly stored?: Record<string, string>;
  readonly language?: Language;
};

/**
 * The real shell (`mountAppShell`) on a fake page, with the lot-252 modules mounted like their
 * view slots, on the same legacy containers.
 */
export async function startedSettingsOverviewPage(options: SettingsOverviewPageOptions = {}) {
  const server = options.server ?? settingsOverviewServer();
  const realtimeClient = new FakeRealtimeClient();
  const scheduler = new ManualScheduler();
  const translator = new DictionaryTranslator(options.language ?? 'en', [
    ...APP_SHELL_TRANSLATIONS,
    overviewTranslations,
  ]);
  const shellPage = fakeAppShellPage();
  const shell = mountAppShell(
    {
      httpClient: server.httpClient(),
      realtimeClient,
      scheduler,
      translator,
      storage: new InMemoryStorage(options.stored ?? {}),
      icons: new CountingIconRenderer(),
      pageControl: new RecordingPageControl(),
      clipboard: new RecordingClipboard(),
      desktopNotifier: new RecordingDesktopNotifier(),
      effects: new RecordingVisualEffects(),
    },
    shellPage.regions,
  );
  const ports: ShellPorts = shell.ports;
  const overviewSection = shellPage.regions.projectSwitcher.overviewSection;
  composeOverview({ ...ports }).mount(overviewSection);
  shell.start();
  await flushPendingWork();
  return { server, realtimeClient, scheduler, ports, shellPage, overviewSection };
}
