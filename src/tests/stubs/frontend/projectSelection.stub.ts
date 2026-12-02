import type {
  ProjectConfigAnswer,
  ProjectConfigGateway,
  ProjectTabGateway,
  RepositoriesGateway,
} from '@/frontend/modules/projectSelection/entities/projectSelection.gateway.js';
import type { Repository } from '@/frontend/shared/shell/projectSelection.js';
import { ProjectConfigBuilder } from '@/tests/builders/frontend/projectConfig.builder.js';

export class StubRepositoriesGateway implements RepositoriesGateway {
  repositories: readonly Repository[] | Error = [];

  async fetchRepositories(): Promise<readonly Repository[]> {
    if (this.repositories instanceof Error) throw this.repositories;
    return this.repositories;
  }
}

export class StubProjectConfigGateway implements ProjectConfigGateway {
  requestedPaths: string[] = [];
  answer: ProjectConfigAnswer | Error = {
    kind: 'loaded',
    config: new ProjectConfigBuilder().build(),
  };

  async fetchProjectConfig(projectPath: string): Promise<ProjectConfigAnswer> {
    this.requestedPaths.push(projectPath);
    if (this.answer instanceof Error) throw this.answer;
    return this.answer;
  }
}

export class InMemoryProjectTabGateway implements ProjectTabGateway {
  activeTab: string | null = null;
  currentProject: string | null = null;

  readActiveTab(): string | null {
    return this.activeTab;
  }

  writeActiveTab(tabId: string): void {
    this.activeTab = tabId;
  }

  writeCurrentProject(projectPath: string): void {
    this.currentProject = projectPath;
  }
}
