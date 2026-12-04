import type { ProjectConfig, Repository } from '@/frontend/shared/shell/projectSelection.js';

export interface RepositoriesGateway {
  /** Rejects when the server cannot be reached. */
  fetchRepositories(): Promise<readonly Repository[]>;
}

export type ProjectConfigAnswer =
  | { readonly kind: 'loaded'; readonly config: ProjectConfig }
  | { readonly kind: 'refused'; readonly error: string };

export interface ProjectConfigGateway {
  /** Rejects when the server cannot be reached or answers no JSON object. */
  fetchProjectConfig(projectPath: string): Promise<ProjectConfigAnswer>;
}

export const OVERVIEW_TAB_ID = 'overview';

export interface ProjectTabGateway {
  readActiveTab(): string | null;
  writeActiveTab(tabId: string): void;
  writeCurrentProject(projectPath: string): void;
}
