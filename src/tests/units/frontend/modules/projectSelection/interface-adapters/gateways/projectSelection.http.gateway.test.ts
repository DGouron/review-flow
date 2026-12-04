import { ProjectConfigHttpGateway } from '@/frontend/modules/projectSelection/interface-adapters/gateways/projectConfig.http.gateway.js';
import { RepositoriesHttpGateway } from '@/frontend/modules/projectSelection/interface-adapters/gateways/repositories.http.gateway.js';
import { ProjectConfigPayloadBuilder } from '@/tests/builders/frontend/projectConfigPayload.builder.js';
import { RepositoryPayloadBuilder } from '@/tests/builders/frontend/repositoryPayload.builder.js';
import { FakeHttpServer } from '@/tests/stubs/frontend/fakeHttpServer.stub.js';

describe('RepositoriesHttpGateway', () => {
  it('reads the repositories with their SLA summary, enabled unless explicitly disabled', async () => {
    const server = new FakeHttpServer().answerJson('GET', '/api/repositories', {
      repositories: [
        new RepositoryPayloadBuilder().named('api').withSlaSummary(3, 1).build(),
        new RepositoryPayloadBuilder().named('web').disabled().build(),
      ],
    });

    const repositories = await new RepositoriesHttpGateway(server.httpClient()).fetchRepositories();

    expect(repositories).toEqual([
      {
        name: 'api',
        localPath: '/repos/api',
        enabled: true,
        slaSummary: { activeCount: 3, breachCount: 1 },
      },
      { name: 'web', localPath: '/repos/web', enabled: false, slaSummary: null },
    ]);
  });

  it('knows no repository when the body has none', async () => {
    const server = new FakeHttpServer().answerJson(
      'GET',
      '/api/repositories',
      { error: 'boom' },
      500,
    );

    expect(await new RepositoriesHttpGateway(server.httpClient()).fetchRepositories()).toEqual([]);
  });
});

describe('ProjectConfigHttpGateway', () => {
  const url = '/api/project-config?path=%2Frepos%2Fapi';

  it('maps a loaded config and keeps the raw config for the views', async () => {
    const payload = new ProjectConfigPayloadBuilder()
      .onGitlab()
      .withEngine('openai', 'gpt-5')
      .withReviewSlaHours(8)
      .withQualityThreshold('A')
      .build();
    const server = new FakeHttpServer().answerJson('GET', url, { success: true, config: payload });

    const answer = await new ProjectConfigHttpGateway(server.httpClient()).fetchProjectConfig(
      '/repos/api',
    );

    expect(answer).toEqual({
      kind: 'loaded',
      config: {
        platform: 'gitlab',
        provider: 'openai',
        model: 'gpt-5',
        defaultModel: 'sonnet-4',
        reviewSkill: 'review-front',
        reviewFollowupSkill: 'review-followup',
        reviewSlaHours: 8,
        qualityThreshold: 'A',
        rawConfig: payload,
      },
    });
  });

  it('reads the GitHub platform and a refusal, even on a 400 answer', async () => {
    const server = new FakeHttpServer()
      .answerJson('GET', url, { success: true, config: new ProjectConfigPayloadBuilder().build() })
      .answerJson(
        'GET',
        '/api/project-config?path=bad',
        { success: false, error: 'Invalid path' },
        400,
      );
    const gateway = new ProjectConfigHttpGateway(server.httpClient());

    const loaded = await gateway.fetchProjectConfig('/repos/api');

    expect(loaded.kind === 'loaded' && loaded.config.platform).toBe('github');
    expect(await gateway.fetchProjectConfig('bad')).toEqual({
      kind: 'refused',
      error: 'Invalid path',
    });
  });

  it('rejects a body that is not a JSON object', async () => {
    const server = new FakeHttpServer().answer(
      'GET',
      url,
      () => new Response('Bad gateway', { status: 502 }),
    );

    await expect(
      new ProjectConfigHttpGateway(server.httpClient()).fetchProjectConfig('/repos/api'),
    ).rejects.toThrow();
  });
});
