import { RecalculateStatsUseCase } from '@/frontend/modules/stats/usecases/recalculateStats.usecase.js';
import { StubStatsGateway } from '@/tests/stubs/frontend/stats.stub.js';

describe('RecalculateStatsUseCase', () => {
  it('starts the recalculation of the project', async () => {
    const gateway = new StubStatsGateway();

    expect(await new RecalculateStatsUseCase(gateway).execute('/repo')).toBe('started');
    expect(gateway.recalculatedProjects).toEqual(['/repo']);
  });

  it('reports a failure when the server refuses', async () => {
    const gateway = new StubStatsGateway();
    gateway.recalculation = new Error('Recalculation failed');

    expect(await new RecalculateStatsUseCase(gateway).execute('/repo')).toBe('failed');
  });
});
