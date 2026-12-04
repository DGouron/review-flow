import { describe, expect, it } from 'vitest';

import { RepositoriesListRuntimeConfigGateway } from '@/modules/cli-configuration/interface-adapters/gateways/repositoriesList.runtimeConfig.gateway.js';
import { RepositoryConfigBuilder } from '@/tests/builders/repositoryConfig.builder.js';

describe('RepositoriesListRuntimeConfigGateway', () => {
  it('maps RepositoryConfig entries to DeclaredRepository projections (name + localPath + enabled)', () => {
    const gateway = new RepositoriesListRuntimeConfigGateway(() => [
      new RepositoryConfigBuilder()
        .withName('A')
        .withLocalPath('/repos/A')
        .withEnabled(true)
        .build(),
      new RepositoryConfigBuilder()
        .withName('B')
        .withLocalPath('/repos/B')
        .withEnabled(false)
        .build(),
    ]);

    const declared = gateway.list();

    expect(declared).toEqual([
      { name: 'A', localPath: '/repos/A', enabled: true },
      { name: 'B', localPath: '/repos/B', enabled: false },
    ]);
  });

  it('returns the current list each call (no caching of the initial snapshot)', () => {
    let repositories = [
      new RepositoryConfigBuilder()
        .withName('A')
        .withLocalPath('/repos/A')
        .withEnabled(true)
        .build(),
    ];
    const gateway = new RepositoriesListRuntimeConfigGateway(() => repositories);

    expect(gateway.list()).toHaveLength(1);

    repositories = [
      new RepositoryConfigBuilder()
        .withName('A')
        .withLocalPath('/repos/A')
        .withEnabled(true)
        .build(),
      new RepositoryConfigBuilder()
        .withName('B')
        .withLocalPath('/repos/B')
        .withEnabled(true)
        .build(),
    ];

    expect(gateway.list()).toHaveLength(2);
  });
});
