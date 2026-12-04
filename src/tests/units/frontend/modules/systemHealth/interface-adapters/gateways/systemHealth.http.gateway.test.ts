import {
  AiEngineStatusHttpGateway,
  PlatformCliHttpGateway,
} from '@/frontend/modules/systemHealth/interface-adapters/gateways/systemHealth.http.gateway.js';
import { VersionUpdateHttpGateway } from '@/frontend/modules/systemHealth/interface-adapters/gateways/versionUpdate.http.gateway.js';
import { FakeHttpServer } from '@/tests/stubs/frontend/fakeHttpServer.stub.js';

describe('AiEngineStatusHttpGateway', () => {
  it('passes the project path and reads the engine health of any answer', async () => {
    const server = new FakeHttpServer().answerJson(
      'GET',
      '/api/ai-engine/status?projectPath=%2Frepos%2Fmy+api',
      { available: false, statusLabel: 'Not authenticated', remediation: 'claude login' },
      200,
    );

    const status = await new AiEngineStatusHttpGateway(server.httpClient()).fetchStatus(
      '/repos/my api',
    );

    expect(status).toEqual({
      available: false,
      statusLabel: 'Not authenticated',
      version: null,
      message: null,
      remediation: 'claude login',
    });
  });

  it('rejects an answer that is not a JSON object', async () => {
    const server = new FakeHttpServer().answer(
      'GET',
      '/api/ai-engine/status',
      () => new Response('down', { status: 502 }),
    );

    await expect(
      new AiEngineStatusHttpGateway(server.httpClient()).fetchStatus(null),
    ).rejects.toThrow();
  });
});

describe('PlatformCliHttpGateway', () => {
  it('asks the CLI of the project platform', async () => {
    const server = new FakeHttpServer().answerJson('GET', '/api/github/status', {
      available: true,
      authenticated: true,
      username: 'octocat',
    });

    const status = await new PlatformCliHttpGateway(server.httpClient()).fetchStatus('github');

    expect(status).toEqual({
      available: true,
      authenticated: true,
      username: 'octocat',
      message: null,
    });
  });
});

describe('VersionUpdateHttpGateway', () => {
  it('reads the version check with the legacy fallbacks', async () => {
    const server = new FakeHttpServer().answerJson('GET', '/api/version/check', {
      latestVersion: '',
    });

    expect(await new VersionUpdateHttpGateway(server.httpClient()).checkForUpdates()).toEqual({
      current: '?',
      latest: null,
      updateAvailable: false,
    });
  });

  it('reads every update outcome, whatever the HTTP status', async () => {
    const server = new FakeHttpServer();
    const gateway = new VersionUpdateHttpGateway(server.httpClient());
    const outcomeOf = async (body: unknown, status = 200) => {
      server.answerJson('POST', '/api/version/update', body, status);
      return gateway.requestUpdate();
    };

    expect(await outcomeOf({ status: 'started' })).toEqual({ kind: 'started' });
    expect(await outcomeOf({ status: 'permission-denied', command: 'sudo npm i' }, 403)).toEqual({
      kind: 'permission-denied',
      command: 'sudo npm i',
    });
    expect(await outcomeOf({ status: 'refused', motive: { kind: 'wrong-branch' } })).toEqual({
      kind: 'refused',
      motive: { kind: 'wrong-branch' },
    });
    expect(await outcomeOf({ status: 'refused', motive: { kind: 'new-motive' } })).toEqual({
      kind: 'refused',
      motive: { kind: 'unknown' },
    });
    expect(await outcomeOf({ status: 'updated' })).toEqual({ kind: 'failed', error: null });
  });

  it('tells whether the restarted server answers', async () => {
    const server = new FakeHttpServer().answerJson('GET', '/health', { status: 'degraded' }, 503);

    expect(await new VersionUpdateHttpGateway(server.httpClient()).isServerUp()).toBe(false);
  });
});
