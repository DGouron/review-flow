import { LoadStatsProjectsUseCase } from '@/frontend/modules/stats/usecases/loadStatsProjects.usecase.js';
import { StubStatsGateway } from '@/tests/stubs/frontend/stats.stub.js';

describe('LoadStatsProjectsUseCase', () => {
  it('lists the projects that have stats', async () => {
    const gateway = new StubStatsGateway();
    gateway.projects = [{ name: 'alpha', path: '/repo/a' }];

    expect(await new LoadStatsProjectsUseCase(gateway).execute()).toEqual([
      { name: 'alpha', path: '/repo/a' },
    ]);
  });

  it('answers no project when they cannot be loaded', async () => {
    const gateway = new StubStatsGateway();
    gateway.projects = new TypeError('Failed to fetch');

    expect(await new LoadStatsProjectsUseCase(gateway).execute()).toEqual([]);
  });
});
