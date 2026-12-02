import { composeProjectSelection } from '@/frontend/modules/projectSelection/projectSelection.composition.js';
import { projectSelectionTranslations } from '@/frontend/modules/projectSelection/projectSelection.translations.js';
import { DictionaryTranslator } from '@/frontend/shared/foundation/translator.js';
import { LanguageSwitch } from '@/frontend/shared/shell/languageSwitch.js';
import type { ProjectSelection } from '@/frontend/shared/shell/projectSelection.js';
import { ShellPopovers } from '@/frontend/shared/shell/shellPopovers.js';
import { ProjectConfigPayloadBuilder } from '@/tests/builders/frontend/projectConfigPayload.builder.js';
import { RepositoryBuilder } from '@/tests/builders/frontend/repository.builder.js';
import { RepositoryPayloadBuilder } from '@/tests/builders/frontend/repositoryPayload.builder.js';
import { flushPendingWork } from '@/tests/helpers/frontend/flushPendingWork.js';
import { FakeHttpServer } from '@/tests/stubs/frontend/fakeHttpServer.stub.js';
import { FakeShellElement } from '@/tests/stubs/frontend/fakeShellElement.stub.js';
import { InMemoryStorage } from '@/tests/stubs/frontend/inMemoryStorage.stub.js';
import { CountingIconRenderer } from '@/tests/stubs/frontend/shellPorts.stub.js';

const API_CONFIG_URL = '/api/project-config?path=%2Frepos%2Fapi';

function regions() {
  return {
    switcher: new FakeShellElement('project-switcher'),
    toggle: new FakeShellElement(),
    label: new FakeShellElement(),
    panel: new FakeShellElement(),
    tabs: new FakeShellElement(),
    setupLink: new FakeShellElement('setup-cta'),
    setupText: new FakeShellElement(),
    manageText: new FakeShellElement(),
    body: new FakeShellElement('shell'),
    overviewSection: new FakeShellElement('overview-section'),
    configStatus: new FakeShellElement('config-status hidden'),
    configInfo: new FakeShellElement('config-info hidden'),
    slaLabel: new FakeShellElement(),
  };
}

function mountedSwitcher(storedTab: string | null = null) {
  const server = new FakeHttpServer()
    .answerJson('GET', '/api/repositories', {
      repositories: [
        new RepositoryPayloadBuilder().named('api').build(),
        new RepositoryPayloadBuilder().named('web').build(),
      ],
    })
    .answerJson('GET', API_CONFIG_URL, {
      success: true,
      config: new ProjectConfigPayloadBuilder().onGitlab().withReviewSlaHours(12).build(),
    });
  const storage = new InMemoryStorage(storedTab ? { 'review-flow-active-tab': storedTab } : {});
  const translator = new DictionaryTranslator('en', [projectSelectionTranslations]);
  const popovers = new ShellPopovers();
  const module = composeProjectSelection({
    httpClient: server.httpClient(),
    storage,
    translator,
    language: new LanguageSwitch(translator),
    popovers,
    icons: new CountingIconRenderer(),
  });
  const page = regions();
  const published: ProjectSelection[] = [];
  module.projectSelection.subscribe((selection) => published.push(selection));
  const unmount = module.controller.mount(page);
  return { server, storage, popovers, module, page, published, unmount };
}

describe('ProjectSwitcherController', () => {
  it('opens the overview when no project is remembered', async () => {
    const { module, page, storage } = mountedSwitcher();

    await module.controller.start();

    expect(module.projectSelection.current()).toEqual({ kind: 'overview' });
    expect(page.label.textContent).toBe('All projects');
    expect(page.body.classList.contains('overview-tab-active')).toBe(true);
    expect(page.overviewSection.classList.contains('hidden')).toBe(false);
    expect(page.setupLink.classList.contains('hidden')).toBe(true);
    expect(page.tabs.innerHTML).toContain('data-tab-id="/repos/web"');
    expect(storage.read('review-flow-active-tab')).toBe('overview');
  });

  it('reopens the remembered project and publishes loading then loaded', async () => {
    const { module, page, published, storage } = mountedSwitcher('/repos/api');

    await module.controller.start();

    expect(
      published.map((selection) => (selection.kind === 'project' ? selection.status : 'overview')),
    ).toEqual(['loading', 'loaded']);
    expect(page.label.textContent).toBe('api');
    expect(page.body.classList.contains('overview-tab-active')).toBe(false);
    expect(page.overviewSection.classList.contains('hidden')).toBe(true);
    expect(page.configStatus.className).toBe('config-status success');
    expect(page.configStatus.innerHTML).toBe('/repos/api');
    expect(page.configInfo.innerHTML).toContain('<span>GitLab</span>');
    expect(page.configInfo.classList.contains('hidden')).toBe(false);
    expect(page.slaLabel.textContent).toBe('12h');
    expect(storage.read('review-flow-current-project')).toBe('/repos/api');
  });

  it('shows the refusal of a project config and publishes a failed selection', async () => {
    const { module, page, server } = mountedSwitcher();
    server.answerJson('GET', API_CONFIG_URL, {
      success: false,
      error: 'Missing fields: reviewSkill',
    });

    await module.controller.selectProject('/repos/api');

    expect(module.projectSelection.current()).toEqual({
      kind: 'project',
      path: '/repos/api',
      status: 'failed',
    });
    expect(page.configStatus.className).toBe('config-status error');
    expect(page.configStatus.innerHTML).toContain('Missing fields: reviewSkill');
    expect(page.configInfo.classList.contains('hidden')).toBe(true);
  });

  it('toggles the switcher and closes it when a tab is chosen', async () => {
    const { module, page, popovers } = mountedSwitcher();
    await module.controller.start();

    page.switcher.clickAction('toggle-projects');
    const openedPanelHidden = page.panel.hidden;
    page.switcher.clickAction('select-project-tab', { tabId: '/repos/api' });
    await flushPendingWork();

    expect(openedPanelHidden).toBe(false);
    expect(page.toggle.getAttribute('aria-expanded')).toBe('false');
    expect(popovers.isOpen('projects')).toBe(false);
    expect(module.projectSelection.current()).toMatchObject({
      path: '/repos/api',
      status: 'loaded',
    });
  });

  it('goes back to the overview from its tab', async () => {
    const { module, page } = mountedSwitcher('/repos/api');
    await module.controller.start();

    page.switcher.clickAction('select-project-tab', { tabId: 'overview' });

    expect(module.projectSelection.current()).toEqual({ kind: 'overview' });
    expect(page.label.textContent).toBe('All projects');
  });

  it('lets project management replace the repositories and the overview open a project', async () => {
    const { module, page } = mountedSwitcher();
    await module.controller.start();

    module.repositories.replace([new RepositoryBuilder().named('mobile').build()]);
    module.projectSelection.selectProject('/repos/api');
    await flushPendingWork();

    expect(page.tabs.innerHTML).toContain('data-tab-id="/repos/mobile"');
    expect(page.tabs.innerHTML).not.toContain('data-tab-id="/repos/web"');
    expect(module.projectSelection.current()).toMatchObject({ status: 'loaded' });
  });

  it('labels the switcher toggle and the panel links', () => {
    const { page } = mountedSwitcher();

    expect(page.toggle.getAttribute('aria-label')).toBe('Change project');
    expect(page.manageText.textContent).toBe('Manage projects');
    expect(page.setupText.textContent).toBe('Set up a first project');
  });

  it('applies a saved config to the open project, and ignores it on the overview', async () => {
    const { module, page } = mountedSwitcher('/repos/api');
    await module.controller.start();

    module.projectSelection.applySavedConfig(
      new ProjectConfigPayloadBuilder()
        .withReviewSlaHours(48)
        .withEngine('openai', 'gpt-5')
        .build(),
    );
    const saved = module.projectSelection.current();
    module.projectSelection.selectOverview();
    module.projectSelection.applySavedConfig(new ProjectConfigPayloadBuilder().build());

    expect(saved).toMatchObject({ path: '/repos/api', status: 'loaded', origin: 'saved' });
    expect(page.slaLabel.textContent).toBe('48h');
    expect(page.configInfo.innerHTML).toContain('OpenAI / gpt-5');
    expect(module.projectSelection.current()).toEqual({ kind: 'overview' });
  });

  it('stops handling clicks once unmounted', async () => {
    const { page, unmount, popovers } = mountedSwitcher();

    unmount();
    page.switcher.clickAction('toggle-projects');

    expect(popovers.isOpen('projects')).toBe(false);
  });
});
