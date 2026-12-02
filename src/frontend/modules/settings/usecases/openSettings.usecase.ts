import type { ProjectSettings } from '@/frontend/modules/settings/entities/projectSettings.js';
import { projectSettingsFrom } from '@/frontend/modules/settings/entities/projectSettings.js';
import type { ProjectSettingsGateway } from '@/frontend/modules/settings/entities/settings.gateway.js';
import type { UseCase } from '@/frontend/shared/foundation/useCase.js';
import type { ProjectSelection, Repository } from '@/frontend/shared/shell/projectSelection.js';

export type SettingsOpeningRequest = {
  readonly selection: ProjectSelection;
  readonly repositories: readonly Repository[];
};

export type SettingsOpening =
  | { readonly kind: 'noProject' }
  | { readonly kind: 'refused'; readonly error: string | null }
  | { readonly kind: 'unreachable' }
  | {
      readonly kind: 'editable';
      readonly projectPath: string;
      readonly projectName: string;
      readonly settings: ProjectSettings;
    };

/** The repository name, else the last path segment (legacy `resolveActiveProjectName`). */
function projectNameOf(projectPath: string, repositories: readonly Repository[]): string {
  const repository = repositories.find((candidate) => candidate.localPath === projectPath);
  if (repository?.name) return repository.name;
  return projectPath.split('/').filter(Boolean).pop() ?? projectPath;
}

/** Legacy `openSettingsModal`: the open project's config, read again from the server. */
export class OpenSettingsUseCase implements UseCase<
  SettingsOpeningRequest,
  Promise<SettingsOpening>
> {
  constructor(private readonly projectSettingsGateway: ProjectSettingsGateway) {}

  async execute(request: SettingsOpeningRequest): Promise<SettingsOpening> {
    if (request.selection.kind === 'overview') return { kind: 'noProject' };
    const projectPath = request.selection.path;
    try {
      const read = await this.projectSettingsGateway.fetchProjectConfig(projectPath);
      if (read.kind === 'refused') return read;
      return {
        kind: 'editable',
        projectPath,
        projectName: projectNameOf(projectPath, request.repositories),
        settings: projectSettingsFrom(read.rawConfig),
      };
    } catch {
      return { kind: 'unreachable' };
    }
  }
}
