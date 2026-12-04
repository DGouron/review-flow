import { OverviewHttpGateway } from '@/frontend/modules/overview/interface-adapters/gateways/overview.http.gateway.js';
import { OverviewPayloadBuilder } from '@/tests/builders/frontend/overviewPayload.builder.js';
import { FakeHttpServer } from '@/tests/stubs/frontend/fakeHttpServer.stub.js';

function gatewayAnswering(responder: () => Response): OverviewHttpGateway {
  return new OverviewHttpGateway(
    new FakeHttpServer().answer('GET', '/api/overview', responder).httpClient(),
  );
}

describe('OverviewHttpGateway', () => {
  it('reads the three sections of /api/overview', async () => {
    const overview = await gatewayAnswering(() =>
      Response.json(
        new OverviewPayloadBuilder()
          .withActiveReview('api', 12)
          .withProjectCard('api')
          .withExternalLinkOnLastCard('https://docs.example.com')
          .withRecentReview('web', 'Add rate limiting')
          .build(),
      ),
    ).fetchOverview();

    expect(overview.activeReviews.items[0]).toMatchObject({ mrPrefix: 'MR', mrNumber: '12' });
    expect(overview.projectCards.items[0]).toMatchObject({
      projectPath: '/repos/api',
      sparklinePoints: [2, 4],
      externalLink: 'https://docs.example.com',
    });
    expect(overview.recentReviews).toEqual({
      items: [
        {
          filename: 'review-web.md',
          projectName: 'web',
          mrPrefix: 'PR',
          mrNumber: '7',
          title: 'Add rate limiting',
        },
      ],
      emptyMessage: 'Aucune review récente',
    });
  });

  it('reads a card without external link as having none', async () => {
    const overview = await gatewayAnswering(() =>
      Response.json(new OverviewPayloadBuilder().withProjectCard('api').build()),
    ).fetchOverview();

    expect(overview.projectCards.items[0].externalLink).toBeNull();
  });

  it('reads a missing or malformed section as empty, with the French default message', async () => {
    const overview = await gatewayAnswering(() =>
      Response.json({ activeReviews: 'broken', projectCards: { items: 'none' } }),
    ).fetchOverview();

    expect(overview.activeReviews).toEqual({ items: [], emptyMessage: 'Aucune review en cours' });
    expect(overview.projectCards).toEqual({ items: [], emptyMessage: 'Aucun projet configuré' });
    expect(overview.recentReviews).toEqual({ items: [], emptyMessage: 'Aucune review récente' });
  });

  it('reads an empty answer as an empty overview', async () => {
    const overview = await gatewayAnswering(() => new Response('')).fetchOverview();

    expect(overview.projectCards.items).toEqual([]);
  });

  it('rejects an answer that is not JSON', async () => {
    await expect(gatewayAnswering(() => new Response('<html>')).fetchOverview()).rejects.toThrow();
  });
});
