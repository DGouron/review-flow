import { StatsHttpGateway } from '@/frontend/modules/stats/interface-adapters/gateways/stats.http.gateway.js';
import type { FetchFunction } from '@/frontend/shared/foundation/fetchHttpClient.js';
import { FetchHttpClient } from '@/frontend/shared/foundation/fetchHttpClient.js';
import { ApiStatsReportPayloadBuilder } from '@/tests/builders/frontend/apiStatsReportPayload.builder.js';

type RecordedCall = { url: string; init: RequestInit | undefined };

function gatewayAnswering(answer: () => Response) {
  const calls: RecordedCall[] = [];
  const fetchFunction: FetchFunction = async (url, init) => {
    calls.push({ url, init });
    return answer();
  };
  return { calls, gateway: new StatsHttpGateway(new FetchHttpClient(fetchFunction)) };
}

describe('StatsHttpGateway.fetchProjects', () => {
  it('lists the projects of /api/stats', async () => {
    const { calls, gateway } = gatewayAnswering(() =>
      Response.json({ projects: [{ project: 'alpha', path: '/repo/a', stats: {} }] }),
    );

    expect(await gateway.fetchProjects()).toEqual([{ name: 'alpha', path: '/repo/a' }]);
    expect(calls[0].url).toBe('/api/stats');
  });

  it('answers no project when the server lists none', async () => {
    const { gateway } = gatewayAnswering(() => Response.json({}));

    expect(await gateway.fetchProjects()).toEqual([]);
  });

  it('rejects an answer that is not JSON', async () => {
    const { gateway } = gatewayAnswering(() => new Response('Bad gateway', { status: 502 }));

    await expect(gateway.fetchProjects()).rejects.toThrow();
  });
});

describe('StatsHttpGateway.fetchReport', () => {
  it('asks for the encoded project path', async () => {
    const { calls, gateway } = gatewayAnswering(() =>
      Response.json(new ApiStatsReportPayloadBuilder().build()),
    );

    await gateway.fetchReport('/repo/a b');

    expect(calls[0].url).toBe('/api/stats?path=%2Frepo%2Fa%20b');
  });

  it('reads the summary, the reviews and the presented sections', async () => {
    const { gateway } = gatewayAnswering(() =>
      Response.json(new ApiStatsReportPayloadBuilder().build()),
    );

    const report = await gateway.fetchReport('/repo');

    expect(report?.summary.totalReviews).toBe(1200);
    expect(report?.reviews[0]).toEqual({
      timestamp: '2026-11-02T12:00:00.000Z',
      followup: false,
      assignedBy: 'alice',
      verdictRecorded: true,
      grade: 'B',
      score: 8,
      blocking: 0,
      warnings: 1,
      suggestions: 2,
    });
    expect(report?.bugsByCategory.bars[0]).toEqual({ categoryKey: 'logic', count: 20 });
    expect(report?.keyInsights[0].key).toBe('reviewVolume');
    expect(report?.reviewsPerMonth?.months).toHaveLength(12);
  });

  it('reads a review recorded before verdicts as such', async () => {
    const payload = new ApiStatsReportPayloadBuilder()
      .withReviews([
        {
          id: 'legacy',
          timestamp: '2025-01-02T12:00:00.000Z',
          mrNumber: 1,
          duration: 1000,
          score: 6,
          blocking: 1,
          warnings: 0,
        },
      ])
      .build();
    const { gateway } = gatewayAnswering(() => Response.json(payload));

    const report = await gateway.fetchReport('/repo');

    expect(report?.reviews[0]).toMatchObject({
      verdictRecorded: false,
      grade: null,
      score: 6,
      blocking: 1,
      suggestions: 0,
      assignedBy: null,
    });
  });

  it('fills the sections an older server does not send', async () => {
    const { gateway } = gatewayAnswering(() =>
      Response.json(new ApiStatsReportPayloadBuilder().withoutOptionalSections().build()),
    );

    const report = await gateway.fetchReport('/repo');

    expect(report?.bugsByCategory).toEqual({ isEmpty: true, bars: [] });
    expect(report?.keyInsights).toEqual([]);
    expect(report?.reviewsPerMonth).toBeNull();
  });

  it('answers no report when the server has no summary for the project', async () => {
    const noSummary = gatewayAnswering(() =>
      Response.json(new ApiStatsReportPayloadBuilder().withoutSummary().build()),
    );
    const invalidPath = gatewayAnswering(() => Response.json({ error: 'Invalid path' }));

    expect(await noSummary.gateway.fetchReport('/repo')).toBeNull();
    expect(await invalidPath.gateway.fetchReport('relative')).toBeNull();
  });

  it('rejects an empty or unexpected answer', async () => {
    const empty = gatewayAnswering(() => new Response(''));
    const malformed = gatewayAnswering(() => Response.json({ summary: { totalReviews: 'many' } }));

    await expect(empty.gateway.fetchReport('/repo')).rejects.toThrow();
    await expect(malformed.gateway.fetchReport('/repo')).rejects.toThrow();
  });
});

describe('StatsHttpGateway.requestRecalculation', () => {
  it('posts the project path with a backfill', async () => {
    const { calls, gateway } = gatewayAnswering(() => Response.json({ status: 'started' }));

    await gateway.requestRecalculation('/repo');

    expect(calls[0].url).toBe('/api/stats/recalculate');
    expect(calls[0].init?.method).toBe('POST');
    expect(calls[0].init?.body).toBe(JSON.stringify({ path: '/repo', backfill: true }));
  });

  it('rejects when the server refuses', async () => {
    const { gateway } = gatewayAnswering(() =>
      Response.json({ error: 'Plateforme du projet introuvable' }, { status: 422 }),
    );

    await expect(gateway.requestRecalculation('/repo')).rejects.toThrow('422');
  });
});
