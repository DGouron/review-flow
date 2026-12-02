import { LoadStatsReportUseCase } from '@/frontend/modules/stats/usecases/loadStatsReport.usecase.js';
import { StatsReportBuilder } from '@/tests/builders/frontend/statsReport.builder.js';
import { StubStatsGateway } from '@/tests/stubs/frontend/stats.stub.js';

describe('LoadStatsReportUseCase', () => {
  it('asks for a project when the page has none', async () => {
    const gateway = new StubStatsGateway();

    expect(await new LoadStatsReportUseCase(gateway).execute(null)).toEqual({ kind: 'noProject' });
    expect(gateway.requestedReports).toEqual([]);
  });

  it('loads the report of the project', async () => {
    const gateway = new StubStatsGateway();
    const report = new StatsReportBuilder().build();
    gateway.report = report;

    expect(await new LoadStatsReportUseCase(gateway).execute('/repo')).toEqual({
      kind: 'loaded',
      report,
    });
    expect(gateway.requestedReports).toEqual(['/repo']);
  });

  it('reports no data when the server has no summary for the project', async () => {
    const gateway = new StubStatsGateway();
    gateway.report = null;

    expect(await new LoadStatsReportUseCase(gateway).execute('/repo')).toEqual({ kind: 'noData' });
  });

  it('reports a failure when the report cannot be loaded', async () => {
    const gateway = new StubStatsGateway();
    gateway.report = new TypeError('Failed to fetch');

    expect(await new LoadStatsReportUseCase(gateway).execute('/repo')).toEqual({ kind: 'failed' });
  });
});
