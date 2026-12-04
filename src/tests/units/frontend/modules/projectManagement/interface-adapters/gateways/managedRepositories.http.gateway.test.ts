import { ManagedRepositoriesHttpGateway } from '@/frontend/modules/projectManagement/interface-adapters/gateways/managedRepositories.http.gateway.js';
import { RepositoryPayloadBuilder } from '@/tests/builders/frontend/repositoryPayload.builder.js';
import { FakeHttpServer } from '@/tests/stubs/frontend/fakeHttpServer.stub.js';

const API_REPOSITORY = '/api/repositories?localPath=%2Frepos%2Fapi';
const ANSWER = { repositories: [new RepositoryPayloadBuilder().named('web').build()] };

describe('ManagedRepositoriesHttpGateway', () => {
  it('adds a project and reads the answered list', async () => {
    const server = new FakeHttpServer().answerJson('POST', '/api/repositories', ANSWER);

    const change = await new ManagedRepositoriesHttpGateway(server.httpClient()).add('/repos/web');

    expect(server.requests[0].body).toEqual({ localPath: '/repos/web' });
    expect(change).toEqual({
      kind: 'changed',
      repositories: [{ name: 'web', localPath: '/repos/web', enabled: true, slaSummary: null }],
    });
  });

  it('removes a project by its encoded path, without body', async () => {
    const server = new FakeHttpServer().answerJson('DELETE', API_REPOSITORY, ANSWER);

    await new ManagedRepositoriesHttpGateway(server.httpClient()).remove('/repos/api');

    expect(server.requests[0]).toEqual({ method: 'DELETE', url: API_REPOSITORY, body: null });
  });

  it('switches a project on or off', async () => {
    const server = new FakeHttpServer().answerJson('PATCH', API_REPOSITORY, ANSWER);

    await new ManagedRepositoriesHttpGateway(server.httpClient()).setEnabled('/repos/api', true);

    expect(server.requests[0].body).toEqual({ enabled: true });
  });

  it('reads a refusal with its message, or without one', async () => {
    const server = new FakeHttpServer()
      .answerJson('POST', '/api/repositories', { error: 'Dossier introuvable' }, 400)
      .answer('DELETE', API_REPOSITORY, () => new Response('oops', { status: 500 }));
    const gateway = new ManagedRepositoriesHttpGateway(server.httpClient());

    expect(await gateway.add('/nowhere')).toEqual({
      kind: 'refused',
      error: 'Dossier introuvable',
    });
    expect(await gateway.remove('/repos/api')).toEqual({ kind: 'refused', error: null });
  });

  it('rejects when the server cannot be reached', async () => {
    const gateway = new ManagedRepositoriesHttpGateway(new FakeHttpServer().httpClient());

    await expect(gateway.add('/repos/web')).rejects.toThrow('Failed to fetch');
  });
});
