import type { ReadableValue } from '@/frontend/shared/shell/observableValue.js';

export type ProjectPlatform = 'gitlab' | 'github';

export type RepositorySlaSummary = {
  readonly activeCount: number;
  readonly breachCount: number;
};

/** A project known to the server (`/api/repositories`). */
export type Repository = {
  readonly name: string;
  readonly localPath: string;
  readonly enabled: boolean;
  readonly slaSummary: RepositorySlaSummary | null;
};

/** The fields of `/api/project-config` the shell reads; `rawConfig` is the whole config for the views. */
export type ProjectConfig = {
  readonly platform: ProjectPlatform | null;
  readonly provider: string | null;
  readonly model: string | null;
  readonly defaultModel: string | null;
  readonly reviewSkill: string | null;
  readonly reviewFollowupSkill: string | null;
  readonly reviewSlaHours: number | null;
  readonly qualityThreshold: string | null;
  /** Unvalidated server object: a view validates the fields it needs at its own boundary. */
  readonly rawConfig: Readonly<Record<string, unknown>>;
};

/**
 * `loading`: the tab is chosen, its config is being read. `failed`: the config was refused or
 * unreachable (legacy then kept fetching the previously loaded project; views decide).
 * `loaded` with `origin: 'opened'` follows a tab choice (views fetch the project data);
 * `origin: 'saved'` follows a settings save (legacy only refreshed the config, not the data).
 */
export type ProjectSelection =
  | { readonly kind: 'overview' }
  | { readonly kind: 'project'; readonly path: string; readonly status: 'loading' }
  | {
      readonly kind: 'project';
      readonly path: string;
      readonly status: 'loaded';
      readonly origin: 'opened' | 'saved';
      readonly config: ProjectConfig;
    }
  | { readonly kind: 'project'; readonly path: string; readonly status: 'failed' };

/** Shell port: the overview or the selected project. Views react to `loaded` to fetch project data. */
export interface ProjectSelectionPort extends ReadableValue<ProjectSelection> {
  selectProject(path: string): void;
  selectOverview(): void;
  /** After a settings save: the `config` answered by `PATCH /api/project-config`, unvalidated. */
  applySavedConfig(rawConfig: Readonly<Record<string, unknown>>): void;
}

/** Shell port: the known repositories; project management replaces them after each change. */
export interface RepositoriesPort extends ReadableValue<readonly Repository[]> {
  replace(repositories: readonly Repository[]): void;
}

export function selectedProjectPath(selection: ProjectSelection): string | null {
  return selection.kind === 'project' ? selection.path : null;
}

export function loadedProjectConfig(selection: ProjectSelection): ProjectConfig | null {
  return selection.kind === 'project' && selection.status === 'loaded' ? selection.config : null;
}
