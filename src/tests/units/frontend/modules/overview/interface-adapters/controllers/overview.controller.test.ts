import { OverviewController } from '@/frontend/modules/overview/interface-adapters/controllers/overview.controller.js';
import { OverviewPresenter } from '@/frontend/modules/overview/interface-adapters/presenters/overview.presenter.js';
import { overviewTranslations } from '@/frontend/modules/overview/overview.translations.js';
import { LoadOverviewUseCase } from '@/frontend/modules/overview/usecases/loadOverview.usecase.js';
import { DictionaryTranslator } from '@/frontend/shared/foundation/translator.js';
import { LanguageSwitch } from '@/frontend/shared/shell/languageSwitch.js';
import { ObservableValue } from '@/frontend/shared/shell/observableValue.js';
import type {
  ProjectSelection,
  ProjectSelectionPort,
} from '@/frontend/shared/shell/projectSelection.js';
import { OverviewBuilder } from '@/tests/builders/frontend/overview.builder.js';
import { flushPendingWork } from '@/tests/helpers/frontend/flushPendingWork.js';
import { FakeViewRoot } from '@/tests/stubs/frontend/fakeViewRoot.stub.js';
import { ManualOverviewEvents, StubOverviewGateway } from '@/tests/stubs/frontend/overview.stub.js';

class RecordingProjectSelection
  extends ObservableValue<ProjectSelection>
  implements ProjectSelectionPort
{
  constructor() {
    super({ kind: 'project', path: '/repos/web', status: 'loading' });
  }

  selectProject(path: string): void {
    this.set({ kind: 'project', path, status: 'loading' });
  }

  selectOverview(): void {
    this.set({ kind: 'overview' });
  }

  applySavedConfig(): void {}
}

function mountedOverview() {
  const translator = new DictionaryTranslator('en', [overviewTranslations]);
  const language = new LanguageSwitch(translator);
  const gateway = new StubOverviewGateway(new OverviewBuilder().withProjectCard().build());
  const events = new ManualOverviewEvents();
  const projectSelection = new RecordingProjectSelection();
  const root = new FakeViewRoot();
  const unmount = new OverviewController({
    loadOverview: new LoadOverviewUseCase(gateway),
    presenter: new OverviewPresenter(translator),
    serverEvents: events,
    projectSelection,
    language,
  }).mount(root);
  return { gateway, events, projectSelection, language, root, unmount };
}

describe('OverviewController', () => {
  it('loads nothing while a project is selected', async () => {
    const { gateway, events, root } = mountedOverview();

    events.emitServerState();
    await flushPendingWork();

    expect(gateway.requestCount).toBe(0);
    expect(root.innerHTML).toBe('');
  });

  it('renders the overview once selected, and again on a language change', async () => {
    const { gateway, projectSelection, language, root } = mountedOverview();

    projectSelection.selectOverview();
    await flushPendingWork();
    language.change('fr');
    await flushPendingWork();

    expect(gateway.requestCount).toBe(2);
    expect(root.innerHTML).toContain('>Projets</h2>');
  });

  it('keeps the rendered overview when a refresh fails', async () => {
    const { gateway, events, projectSelection, root } = mountedOverview();
    projectSelection.selectOverview();
    await flushPendingWork();
    const rendered = root.innerHTML;

    gateway.answer = new Error('Failed to fetch');
    events.emitServerState();
    await flushPendingWork();

    expect(root.innerHTML).toBe(rendered);
  });

  it('ignores a card without project path and stops listening once unmounted', async () => {
    const { gateway, events, projectSelection, root, unmount } = mountedOverview();
    projectSelection.selectOverview();
    await flushPendingWork();

    root.clickAction('open-project-card');
    unmount();
    events.emitServerState();
    await flushPendingWork();

    expect(projectSelection.current()).toEqual({ kind: 'overview' });
    expect(gateway.requestCount).toBe(1);
  });
});
