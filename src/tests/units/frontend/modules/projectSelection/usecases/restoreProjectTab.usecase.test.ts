import { RestoreProjectTabUseCase } from '@/frontend/modules/projectSelection/usecases/restoreProjectTab.usecase.js';
import { RepositoryBuilder } from '@/tests/builders/frontend/repository.builder.js';
import {
  InMemoryProjectTabGateway,
  StubRepositoriesGateway,
} from '@/tests/stubs/frontend/projectSelection.stub.js';

function restore(rememberedTab: string | null) {
  const repositoriesGateway = new StubRepositoriesGateway();
  repositoriesGateway.repositories = [new RepositoryBuilder().named('api').build()];
  const projectTabGateway = new InMemoryProjectTabGateway();
  projectTabGateway.activeTab = rememberedTab;
  return {
    repositoriesGateway,
    useCase: new RestoreProjectTabUseCase(repositoriesGateway, projectTabGateway),
  };
}

describe('RestoreProjectTabUseCase', () => {
  it('reopens the remembered project when it is still a known repository', async () => {
    const restored = await restore('/repos/api').useCase.execute();

    expect(restored.projectPath).toBe('/repos/api');
    expect(restored.repositories).toHaveLength(1);
  });

  it('opens the overview when the remembered tab is the overview, unknown or missing', async () => {
    expect((await restore('overview').useCase.execute()).projectPath).toBeNull();
    expect((await restore('/repos/gone').useCase.execute()).projectPath).toBeNull();
    expect((await restore(null).useCase.execute()).projectPath).toBeNull();
  });

  it('knows no repository when the server cannot be reached', async () => {
    const { repositoriesGateway, useCase } = restore('/repos/api');
    repositoriesGateway.repositories = new TypeError('Failed to fetch');

    expect(await useCase.execute()).toEqual({ repositories: [], projectPath: null });
  });
});
