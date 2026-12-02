import type { ProjectContext } from '@/modules/setup-wizard/entities/projectContext/projectContext.schema.js';
import { EntityBuilder } from '@/tests/builders/entityBuilder.js';

export class ProjectContextBuilder extends EntityBuilder<ProjectContext, ProjectContext> {
  constructor() {
    super({
      localPath: '/tmp/project',
      platform: 'github',
      preset: 'backend',
      language: 'en',
      remoteUrl: 'git@github.com:org/repo.git',
    });
  }

  build(): ProjectContext {
    return structuredClone(this.props);
  }
}
