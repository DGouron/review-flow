import { composeShellNavigation } from '@/frontend/modules/shellNavigation/shellNavigation.composition.js';
import { shellNavigationTranslations } from '@/frontend/modules/shellNavigation/shellNavigation.translations.js';
import { DictionaryTranslator } from '@/frontend/shared/foundation/translator.js';
import { LanguageSwitch } from '@/frontend/shared/shell/languageSwitch.js';
import { SHELL_VIEWS } from '@/frontend/shared/shell/navigation.js';
import { ObservableValue } from '@/frontend/shared/shell/observableValue.js';
import type { ProjectSelection } from '@/frontend/shared/shell/projectSelection.js';
import { FakeShellElement } from '@/tests/stubs/frontend/fakeShellElement.stub.js';
import { InMemoryStorage } from '@/tests/stubs/frontend/inMemoryStorage.stub.js';
import {
  CountingIconRenderer,
  RecordingPageControl,
} from '@/tests/stubs/frontend/shellPorts.stub.js';

function mountedNavigation(storedView: string | null = null) {
  const storage = new InMemoryStorage(
    storedView === null ? {} : { 'review-flow-active-view': storedView },
  );
  const translator = new DictionaryTranslator('en', [shellNavigationTranslations]);
  const language = new LanguageSwitch(translator);
  const projectSelection = new ObservableValue<ProjectSelection>({
    kind: 'project',
    path: '/repos/api',
    status: 'loading',
  });
  const pageControl = new RecordingPageControl();
  const icons = new CountingIconRenderer();
  const module = composeShellNavigation({
    storage,
    translator,
    language,
    projectSelection,
    pageControl,
    icons,
  });
  const regions = {
    page: new FakeShellElement(),
    nav: new FakeShellElement('view-nav'),
    views: SHELL_VIEWS.map((view) => ({ view, element: new FakeShellElement('view') })),
    projectCount: new FakeShellElement('count hidden'),
  };
  const unmount = module.controller.mount(regions);
  const isShown = (view: string) =>
    regions.views.find((container) => container.view === view)?.element.hidden === false;
  return {
    storage,
    language,
    projectSelection,
    pageControl,
    icons,
    module,
    regions,
    unmount,
    isShown,
  };
}

describe('ViewNavigationController', () => {
  it('opens the queue when no view is remembered', () => {
    const { regions, isShown, pageControl } = mountedNavigation();

    expect(isShown('queue')).toBe(true);
    expect(['tribunal', 'team', 'worktrees', 'monitoring'].some(isShown)).toBe(false);
    expect(regions.nav.innerHTML).toContain('data-view="queue" aria-current="page"');
    expect(regions.nav.getAttribute('aria-label')).toBe('Views');
    expect(pageControl.scrollToTopCount).toBe(1);
  });

  it('reopens the remembered view, and the queue for an unknown one', () => {
    expect(mountedNavigation('team').isShown('team')).toBe(true);
    expect(mountedNavigation('settings').isShown('queue')).toBe(true);
  });

  it('shows a clicked view, remembers it and scrolls to the top', () => {
    const { regions, isShown, storage, pageControl, module } = mountedNavigation();

    regions.page.clickAction('view', { view: 'worktrees' });

    expect(isShown('worktrees')).toBe(true);
    expect(isShown('queue')).toBe(false);
    expect(module.navigation.current()).toBe('worktrees');
    expect(storage.read('review-flow-active-view')).toBe('worktrees');
    expect(pageControl.scrollToTopCount).toBe(2);
  });

  it('falls back to the queue for an unknown clicked view', () => {
    const { regions, module } = mountedNavigation('team');

    regions.page.clickAction('view', { view: 'nowhere' });

    expect(module.navigation.current()).toBe('queue');
  });

  it('renders the badges published by the views and the project switcher count', () => {
    const { regions, module, icons } = mountedNavigation();
    const refreshesBefore = icons.refreshCount;

    module.navigationBadges.publish({ queue: 5 });
    module.navigationBadges.publish({ tribunalLive: true });

    expect(regions.nav.innerHTML).toContain('Reviews<span class="count">5</span>');
    expect(regions.nav.innerHTML).toContain('nav-live-pill');
    expect(regions.projectCount.textContent).toBe('5');
    expect(regions.projectCount.classList.contains('hidden')).toBe(false);
    expect(icons.refreshCount).toBe(refreshesBefore + 2);
  });

  it('hides the project switcher count on the overview', () => {
    const { regions, projectSelection } = mountedNavigation();

    projectSelection.set({ kind: 'overview' });

    expect(regions.projectCount.classList.contains('hidden')).toBe(true);
  });

  it('renders again in the new language', () => {
    const { regions, language } = mountedNavigation();

    language.change('fr');

    expect(regions.nav.innerHTML).toContain('Équipe');
    expect(regions.nav.getAttribute('aria-label')).toBe('Vues');
  });

  it('stops listening once unmounted', () => {
    const { regions, unmount, module } = mountedNavigation();

    unmount();
    regions.page.clickAction('view', { view: 'team' });

    expect(module.navigation.current()).toBe('queue');
    expect(regions.page.listenerCount('click')).toBe(0);
  });
});
