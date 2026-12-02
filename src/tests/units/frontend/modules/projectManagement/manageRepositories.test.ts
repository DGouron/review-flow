import { ManagePanelPresenter } from '@/frontend/modules/projectManagement/interface-adapters/presenters/managePanel.presenter.js';
import { projectManagementTranslations } from '@/frontend/modules/projectManagement/projectManagement.translations.js';
import { AddRepositoryUseCase } from '@/frontend/modules/projectManagement/usecases/addRepository.usecase.js';
import { RemoveRepositoryUseCase } from '@/frontend/modules/projectManagement/usecases/removeRepository.usecase.js';
import { ToggleRepositoryUseCase } from '@/frontend/modules/projectManagement/usecases/toggleRepository.usecase.js';
import { DictionaryTranslator } from '@/frontend/shared/foundation/translator.js';
import { RepositoryBuilder } from '@/tests/builders/frontend/repository.builder.js';
import { StubManagedRepositoriesGateway } from '@/tests/stubs/frontend/managedRepositories.stub.js';

const presenter = new ManagePanelPresenter(
  new DictionaryTranslator('fr', [projectManagementTranslations]),
);

describe('manage the repositories', () => {
  it('lists each repository with its short path, its state and its labels', () => {
    const viewModel = presenter.present({
      repositories: [
        new RepositoryBuilder().build(),
        { ...new RepositoryBuilder().disabled().build(), name: 'web', localPath: '/web' },
      ],
      isOpen: true,
    });

    expect(viewModel.open).toBe('true');
    expect(viewModel.addLabel).toBe('Add');
    expect(viewModel.pathPlaceholder).toBe('/absolute/path/to/project');
    expect(viewModel.rows).toEqual([
      expect.objectContaining({
        shortPath: 'repos/api',
        enabled: 'true',
        toggleClassName: 'manage-row-toggle is-on',
        toggleLabel: 'Toggle api',
        removeLabel: 'Remove api',
      }),
      expect.objectContaining({
        shortPath: 'web',
        enabled: 'false',
        toggleClassName: 'manage-row-toggle is-off',
      }),
    ]);
  });

  it('refuses an empty or relative path before any request', async () => {
    const gateway = new StubManagedRepositoriesGateway();
    const addRepository = new AddRepositoryUseCase(gateway);

    const empty = await addRepository.execute('   ');
    const relative = await addRepository.execute('repos/api');

    expect(presenter.presentOutcome(empty)).toBe('Chemin du projet requis');
    expect(presenter.presentOutcome(relative)).toBe('Le chemin doit être absolu');
    expect(gateway.requests).toEqual([]);
  });

  it('adds the trimmed path and clears the message', async () => {
    const gateway = new StubManagedRepositoriesGateway();

    const outcome = await new AddRepositoryUseCase(gateway).execute('  /repos/web ');

    expect(gateway.requests).toEqual(['add /repos/web']);
    expect(presenter.presentOutcome(outcome)).toBeNull();
  });

  it('shows the server refusal, or a generic one without message', async () => {
    const gateway = new StubManagedRepositoriesGateway({
      kind: 'refused',
      error: 'Projet introuvable',
    });
    const removed = await new RemoveRepositoryUseCase(gateway).execute('/repos/api');
    gateway.answer = { kind: 'refused', error: null };
    const toggled = await new ToggleRepositoryUseCase(gateway).execute({
      localPath: '/repos/api',
      enabled: false,
    });

    expect(presenter.presentOutcome(removed)).toBe('Projet introuvable');
    expect(presenter.presentOutcome(toggled)).toBe('Erreur inconnue');
    expect(gateway.requests).toEqual(['remove /repos/api', 'disable /repos/api']);
  });

  it('reports an unreachable server for every change', async () => {
    const gateway = new StubManagedRepositoriesGateway(new Error('Failed to fetch'));

    const outcomes = [
      await new AddRepositoryUseCase(gateway).execute('/repos/web'),
      await new RemoveRepositoryUseCase(gateway).execute('/repos/api'),
      await new ToggleRepositoryUseCase(gateway).execute({
        localPath: '/repos/api',
        enabled: true,
      }),
    ];

    expect(outcomes.map((outcome) => presenter.presentOutcome(outcome))).toEqual([
      'Erreur réseau',
      'Erreur réseau',
      'Erreur réseau',
    ]);
  });
});
