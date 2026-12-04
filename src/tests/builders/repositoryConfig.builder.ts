import type { RepositoryConfig } from '@/modules/shared-kernel/entities/repositoryConfig/repositoryConfig.js';
import { EntityBuilder } from '@/tests/builders/entityBuilder.js';

export class RepositoryConfigBuilder extends EntityBuilder<RepositoryConfig, RepositoryConfig> {
  constructor() {
    super({
      name: 'sample-project',
      platform: 'gitlab',
      remoteUrl: 'https://gitlab.com/org/sample-project',
      localPath: '/repos/sample-project',
      skill: 'review-code',
      enabled: true,
    });
  }

  withName(name: RepositoryConfig['name']): this {
    this.props.name = name;
    return this;
  }

  withPlatform(platform: RepositoryConfig['platform']): this {
    this.props.platform = platform;
    return this;
  }

  withRemoteUrl(remoteUrl: RepositoryConfig['remoteUrl']): this {
    this.props.remoteUrl = remoteUrl;
    return this;
  }

  withLocalPath(localPath: RepositoryConfig['localPath']): this {
    this.props.localPath = localPath;
    return this;
  }

  withEnabled(enabled: RepositoryConfig['enabled']): this {
    this.props.enabled = enabled;
    return this;
  }

  build(): RepositoryConfig {
    return structuredClone(this.props);
  }
}
