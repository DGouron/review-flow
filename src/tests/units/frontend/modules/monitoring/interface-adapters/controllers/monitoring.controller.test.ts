import { composeMonitoring } from '@/frontend/modules/monitoring/monitoring.composition.js';
import { monitoringTranslations } from '@/frontend/modules/monitoring/monitoring.translations.js';
import { DictionaryTranslator } from '@/frontend/shared/foundation/translator.js';
import { LanguageSwitch } from '@/frontend/shared/shell/languageSwitch.js';
import type { ShellViewName } from '@/frontend/shared/shell/navigation.js';
import { ObservableValue } from '@/frontend/shared/shell/observableValue.js';
import type { ProjectSelection } from '@/frontend/shared/shell/projectSelection.js';
import { MonitoringSnapshotBuilder } from '@/tests/builders/frontend/monitoringSnapshot.builder.js';
import { ProjectConfigBuilder } from '@/tests/builders/frontend/projectConfig.builder.js';
import { flushPendingWork } from '@/tests/helpers/frontend/flushPendingWork.js';
import { FakeHttpServer } from '@/tests/stubs/frontend/fakeHttpServer.stub.js';
import { FakeShellElement } from '@/tests/stubs/frontend/fakeShellElement.stub.js';
import { FakeViewRoot } from '@/tests/stubs/frontend/fakeViewRoot.stub.js';
import { ManualScheduler } from '@/tests/stubs/frontend/manualScheduler.stub.js';

function mountedMonitoring(initialView: ShellViewName = 'queue') {
  const server = new FakeHttpServer().answerJson(
    'GET',
    '/api/monitoring',
    new MonitoringSnapshotBuilder().withSession().build(),
  );
  const scheduler = new ManualScheduler();
  const translator = new DictionaryTranslator('en', [monitoringTranslations]);
  const language = new LanguageSwitch(translator);
  const navigation = new ObservableValue<ShellViewName>(initialView);
  const projectSelection = new ObservableValue<ProjectSelection>({ kind: 'overview' });
  const reviewCapacity = new ObservableValue<number>(2);
  const regions = {
    view: new FakeShellElement('view'),
    title: new FakeShellElement(),
    subtitle: new FakeShellElement(),
    refreshLabel: new FakeShellElement(),
    section: new FakeViewRoot(),
  };
  const unmount = composeMonitoring({
    httpClient: server.httpClient(),
    scheduler,
    translator,
    language,
    navigation,
    projectSelection,
    reviewCapacity,
  }).mount(regions);
  return {
    server,
    scheduler,
    language,
    navigation,
    projectSelection,
    reviewCapacity,
    regions,
    unmount,
  };
}

function loadedProject(provider: string | null, model: string | null): ProjectSelection {
  return {
    kind: 'project',
    path: '/repos/api',
    status: 'loaded',
    origin: 'opened',
    config: new ProjectConfigBuilder().withEngine(provider, model).build(),
  };
}

describe('MonitoringController', () => {
  it('renders the header and Measuring… at mount', () => {
    const { regions } = mountedMonitoring();

    expect(regions.title.textContent).toBe('Monitoring');
    expect(regions.refreshLabel.textContent).toBe('Refresh');
    expect(regions.section.innerHTML).toBe('<div class="queue-empty">Measuring…</div>');
  });

  it('polls from mount when the monitoring view is already shown', async () => {
    const { server, scheduler } = mountedMonitoring('monitoring');
    await flushPendingWork();

    scheduler.advanceBy(5000);
    await flushPendingWork();

    expect(server.countOf('GET', '/api/monitoring')).toBe(2);
  });

  it('skips a tick while the previous load still runs, and does not start twice', async () => {
    const { server, scheduler, navigation } = mountedMonitoring();
    server.answer('GET', '/api/monitoring', () => new Promise<Response>(() => {}));

    navigation.set('monitoring');
    navigation.set('monitoring');
    scheduler.advanceBy(10_000);
    await flushPendingWork();

    expect(server.countOf('GET', '/api/monitoring')).toBe(1);
  });

  it('names the engine of the last loaded project, kept on the overview', async () => {
    const { regions, projectSelection, navigation } = mountedMonitoring();
    projectSelection.set(loadedProject('openai', null));
    projectSelection.set({ kind: 'overview' });

    navigation.set('monitoring');
    await flushPendingWork();

    expect(regions.section.innerHTML).toContain('Active AI sessions (1 · OpenAI / ');
  });

  it('omits the concurrency limit while the capacity is zero', async () => {
    const { regions, reviewCapacity, navigation } = mountedMonitoring();
    reviewCapacity.set(0);

    navigation.set('monitoring');
    await flushPendingWork();

    expect(regions.section.innerHTML).not.toContain('Concurrency limit');
  });

  it('re-renders the header and the last snapshot in French without reloading', async () => {
    const { server, regions, language, navigation } = mountedMonitoring();
    navigation.set('monitoring');
    await flushPendingWork();
    navigation.set('queue');

    language.change('fr');

    expect(regions.subtitle.textContent).toContain('Ressources en direct');
    expect(regions.section.innerHTML).toContain('Serveur');
    expect(server.countOf('GET', '/api/monitoring')).toBe(1);
  });

  it('stops polling and listening once unmounted', async () => {
    const { server, scheduler, regions, unmount } = mountedMonitoring('monitoring');
    await flushPendingWork();

    unmount();
    scheduler.advanceBy(10_000);
    await flushPendingWork();
    regions.view.clickAction('refresh-monitoring');

    expect(server.countOf('GET', '/api/monitoring')).toBe(1);
  });
});
