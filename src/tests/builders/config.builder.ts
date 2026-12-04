import type { Config } from '@/config/loader.js';
import { EntityBuilder } from '@/tests/builders/entityBuilder.js';

export class ConfigBuilder extends EntityBuilder<Config, Config> {
  constructor() {
    super({
      server: { port: 3000 },
      user: {
        gitlabUsername: 'test-user',
        githubUsername: 'test-user-gh',
      },
      queue: {
        maxConcurrent: 2,
        deduplicationWindowMs: 60000,
        jobHistoryRetentionDays: 7,
      },
      repositories: [
        {
          name: 'test-repo',
          platform: 'gitlab',
          remoteUrl: 'https://gitlab.com/test/repo',
          localPath: '/tmp/test-repo',
          skill: 'review-code',
          enabled: true,
        },
      ],
      triggerMode: 'full-auto',
    });
  }

  withServer(server: Config['server']): this {
    this.props.server = structuredClone(server);
    return this;
  }

  build(): Config {
    return structuredClone(this.props);
  }
}
