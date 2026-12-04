import { OpenOverviewTabUseCase } from '@/frontend/modules/projectSelection/usecases/openOverviewTab.usecase.js';
import { OpenProjectTabUseCase } from '@/frontend/modules/projectSelection/usecases/openProjectTab.usecase.js';
import {
  InMemoryProjectTabGateway,
  StubProjectConfigGateway,
} from '@/tests/stubs/frontend/projectSelection.stub.js';

function openProject() {
  const projectConfigGateway = new StubProjectConfigGateway();
  const projectTabGateway = new InMemoryProjectTabGateway();
  return {
    projectConfigGateway,
    projectTabGateway,
    useCase: new OpenProjectTabUseCase(projectConfigGateway, projectTabGateway),
  };
}

describe('OpenProjectTabUseCase', () => {
  it('remembers the tab and the current project once the config is loaded', async () => {
    const { projectTabGateway, projectConfigGateway, useCase } = openProject();

    const opened = await useCase.execute('/repos/api');

    expect(opened.kind).toBe('loaded');
    expect(projectConfigGateway.requestedPaths).toEqual(['/repos/api']);
    expect(projectTabGateway.activeTab).toBe('/repos/api');
    expect(projectTabGateway.currentProject).toBe('/repos/api');
  });

  it('keeps the previous current project when the config is refused', async () => {
    const { projectTabGateway, projectConfigGateway, useCase } = openProject();
    projectConfigGateway.answer = { kind: 'refused', error: 'config.json file not found' };

    expect(await useCase.execute('/repos/api')).toEqual({
      kind: 'refused',
      error: 'config.json file not found',
    });
    expect(projectTabGateway.activeTab).toBe('/repos/api');
    expect(projectTabGateway.currentProject).toBeNull();
  });

  it('answers unreachable when the server cannot be reached', async () => {
    const { projectConfigGateway, useCase } = openProject();
    projectConfigGateway.answer = new TypeError('Failed to fetch');

    expect(await useCase.execute('/repos/api')).toEqual({ kind: 'unreachable' });
  });
});

describe('OpenOverviewTabUseCase', () => {
  it('remembers the overview tab', () => {
    const projectTabGateway = new InMemoryProjectTabGateway();

    new OpenOverviewTabUseCase(projectTabGateway).execute();

    expect(projectTabGateway.activeTab).toBe('overview');
  });
});
