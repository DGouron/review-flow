import { parseRepositoriesPayload } from '@/frontend/shared/shell/repositoriesPayload.js';
import { RepositoryPayloadBuilder } from '@/tests/builders/frontend/repositoryPayload.builder.js';

describe('parseRepositoriesPayload', () => {
  it('reads each repository with its enabled flag and SLA summary', () => {
    const repositories = parseRepositoriesPayload({
      repositories: [
        new RepositoryPayloadBuilder().named('api').withSlaSummary(4, 1).build(),
        new RepositoryPayloadBuilder().named('web').disabled().build(),
      ],
    });

    expect(repositories).toEqual([
      {
        name: 'api',
        localPath: '/repos/api',
        enabled: true,
        slaSummary: { activeCount: 4, breachCount: 1 },
      },
      { name: 'web', localPath: '/repos/web', enabled: false, slaSummary: null },
    ]);
  });

  it('reads an answer without a valid list as no repository', () => {
    expect(parseRepositoriesPayload({ error: 'Projet introuvable' })).toEqual([]);
    expect(parseRepositoriesPayload('<html>')).toEqual([]);
  });
});
