import { ProjectSwitcherPresenter } from '@/frontend/modules/projectSelection/interface-adapters/presenters/projectSwitcher.presenter.js';
import { projectSelectionTranslations } from '@/frontend/modules/projectSelection/projectSelection.translations.js';
import type { Language } from '@/frontend/shared/foundation/translator.js';
import { DictionaryTranslator } from '@/frontend/shared/foundation/translator.js';
import { RepositoryBuilder } from '@/tests/builders/frontend/repository.builder.js';

function presenter(language: Language = 'en') {
  return new ProjectSwitcherPresenter(
    new DictionaryTranslator(language, [projectSelectionTranslations]),
  );
}

describe('ProjectSwitcherPresenter', () => {
  it('lists the overview tab first, active on the overview, with the setup link shown without repository', () => {
    const viewModel = presenter().present({ repositories: [], activeProjectPath: null });

    expect(viewModel.label).toBe('All projects');
    expect(viewModel.tabs).toEqual([
      {
        id: 'overview',
        label: 'All projects',
        className: 'dashboard-tab is-active',
        enabled: 'true',
        ariaSelected: 'true',
        sla: null,
      },
    ]);
    expect(viewModel.setupHidden).toBe(false);
  });

  it('marks the active project, its SLA counts and the disabled projects', () => {
    const viewModel = presenter().present({
      repositories: [
        new RepositoryBuilder().named('api').withSlaSummary(4, 1).build(),
        new RepositoryBuilder().named('web').disabled().build(),
      ],
      activeProjectPath: '/repos/api',
    });

    expect(viewModel.label).toBe('api');
    expect(viewModel.setupHidden).toBe(true);
    expect(viewModel.tabs[0].ariaSelected).toBe('false');
    expect(viewModel.tabs[1]).toMatchObject({
      className: 'dashboard-tab is-active',
      sla: {
        activeCount: 4,
        breachCount: 1,
        breachClassName: 'dashboard-tab-breach mono is-breach',
      },
    });
    expect(viewModel.tabs[2]).toMatchObject({ enabled: 'false', ariaSelected: 'false' });
  });

  it('names an unknown project by its last path segment and keeps the overview tab active', () => {
    const viewModel = presenter().present({
      repositories: [new RepositoryBuilder().named('api').build()],
      activeProjectPath: '/srv/projects/legacy/',
    });

    expect(viewModel.label).toBe('legacy');
    expect(viewModel.tabs[0].className).toBe('dashboard-tab is-active');
  });

  it('translates the switcher in french', () => {
    const viewModel = presenter('fr').present({ repositories: [], activeProjectPath: null });

    expect(viewModel.label).toBe('Tous les projets');
    expect(viewModel.switchLabel).toBe('Changer de projet');
    expect(viewModel.manageLabel).toBe('Gérer les projets');
    expect(viewModel.setupLabel).toBe('Configurer un premier projet');
  });
});
