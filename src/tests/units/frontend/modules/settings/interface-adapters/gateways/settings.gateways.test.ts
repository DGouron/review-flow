import { GlobalReviewSettingsHttpGateway } from '@/frontend/modules/settings/interface-adapters/gateways/globalReviewSettings.http.gateway.js';
import { ProjectSettingsHttpGateway } from '@/frontend/modules/settings/interface-adapters/gateways/projectSettings.http.gateway.js';
import { RepositoryListHttpGateway } from '@/frontend/modules/settings/interface-adapters/gateways/repositoryList.http.gateway.js';
import { RepositoryPayloadBuilder } from '@/tests/builders/frontend/repositoryPayload.builder.js';
import { FakeHttpServer } from '@/tests/stubs/frontend/fakeHttpServer.stub.js';

const CONFIG_URL = '/api/project-config?path=%2Frepos%2Fapi';

describe('ProjectSettingsHttpGateway', () => {
  it('reads a loaded config or a refusal', async () => {
    const server = new FakeHttpServer().answerJson('GET', CONFIG_URL, {
      success: true,
      config: { reviewSlaHours: 48 },
    });
    const gateway = new ProjectSettingsHttpGateway(server.httpClient());

    expect(await gateway.fetchProjectConfig('/repos/api')).toEqual({
      kind: 'loaded',
      rawConfig: { reviewSlaHours: 48 },
    });
    server.answerJson('GET', CONFIG_URL, { success: false, error: 'Projet introuvable' }, 400);
    expect(await gateway.fetchProjectConfig('/repos/api')).toEqual({
      kind: 'refused',
      error: 'Projet introuvable',
    });
    server.answerJson('GET', CONFIG_URL, { success: false, error: '' });
    expect(await gateway.fetchProjectConfig('/repos/api')).toEqual({
      kind: 'refused',
      error: null,
    });
  });

  it('rejects an answer that is not JSON or carries no config', async () => {
    const server = new FakeHttpServer().answer('GET', CONFIG_URL, () => new Response('<html>'));
    const gateway = new ProjectSettingsHttpGateway(server.httpClient());

    await expect(gateway.fetchProjectConfig('/repos/api')).rejects.toThrow();
    server.answerJson('GET', CONFIG_URL, { success: true });
    await expect(gateway.fetchProjectConfig('/repos/api')).rejects.toThrow('without config');
  });

  it('patches a config and reads the saved one, a missing one or a refusal', async () => {
    const server = new FakeHttpServer().answerJson('PATCH', CONFIG_URL, {
      success: true,
      config: { reviewSlaHours: 12 },
    });
    const gateway = new ProjectSettingsHttpGateway(server.httpClient());

    expect(await gateway.saveProjectConfig('/repos/api', { reviewSlaHours: 12 })).toEqual({
      kind: 'saved',
      rawConfig: { reviewSlaHours: 12 },
    });
    expect(server.requests[0].body).toEqual({ reviewSlaHours: 12 });
    server.answerJson('PATCH', CONFIG_URL, { success: true });
    expect(await gateway.saveProjectConfig('/repos/api', {})).toEqual({
      kind: 'saved',
      rawConfig: null,
    });
    server.answer('PATCH', CONFIG_URL, () => new Response('oops', { status: 500 }));
    expect(await gateway.saveProjectConfig('/repos/api', {})).toEqual({
      kind: 'refused',
      error: null,
    });
  });
});

describe('RepositoryListHttpGateway', () => {
  it('reads the repositories', async () => {
    const server = new FakeHttpServer().answerJson('GET', '/api/repositories', {
      repositories: [new RepositoryPayloadBuilder().named('web').build()],
    });

    const repositories = await new RepositoryListHttpGateway(
      server.httpClient(),
    ).fetchRepositories();

    expect(repositories.map((repository) => repository.localPath)).toEqual(['/repos/web']);
  });
});

describe('GlobalReviewSettingsHttpGateway', () => {
  it('reads the stored model, trigger mode and timeout', async () => {
    const server = new FakeHttpServer()
      .answerJson('GET', '/api/settings/model', { model: 'sonnet' })
      .answerJson('GET', '/api/settings/triggerMode', { triggerMode: '' })
      .answerJson('GET', '/api/settings/reviewTimeout', {
        reviewTimeoutMinutes: 45,
        minMinutes: 5,
      });
    const gateway = new GlobalReviewSettingsHttpGateway(server.httpClient());

    expect(await gateway.fetchModel()).toBe('sonnet');
    expect(await gateway.fetchTriggerMode()).toBeNull();
    expect(await gateway.fetchReviewTimeout()).toEqual({ minutes: 45, min: 5, max: null });
    server.answerJson('GET', '/api/settings/reviewTimeout', {});
    expect(await gateway.fetchReviewTimeout()).toBeNull();
  });

  it('posts each setting and reads whether it was stored', async () => {
    const server = new FakeHttpServer()
      .answerJson('POST', '/api/settings/model', { success: true, model: 'opus' })
      .answerJson('POST', '/api/settings/triggerMode', { success: false }, 400)
      .answerJson('POST', '/api/settings/reviewTimeout', {
        success: true,
        reviewTimeoutMinutes: 60,
      })
      .answerJson('POST', '/api/settings/language', { success: true });
    const gateway = new GlobalReviewSettingsHttpGateway(server.httpClient());

    expect(await gateway.saveModel('opus')).toBe(true);
    expect(await gateway.saveTriggerMode('semi-auto')).toBe(false);
    expect(await gateway.saveReviewTimeout(60)).toBe(60);
    await gateway.saveInterfaceLanguage('fr');
    server.answerJson('POST', '/api/settings/reviewTimeout', { success: false }, 400);
    expect(await gateway.saveReviewTimeout(1)).toBeNull();
    expect(server.requests.map((request) => request.body)).toEqual([
      { model: 'opus' },
      { triggerMode: 'semi-auto' },
      { reviewTimeoutMinutes: 60 },
      { language: 'fr' },
      { reviewTimeoutMinutes: 1 },
    ]);
  });
});
