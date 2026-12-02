import type { Repository } from '@/frontend/shared/shell/projectSelection.js';

/** Legacy `resolveActiveProjectName`: the repository name, else the last segment of the path. */
export function projectNameOf(projectPath: string, repositories: readonly Repository[]): string {
  const repository = repositories.find((candidate) => candidate.localPath === projectPath);
  if (repository?.name) return repository.name;
  return projectPath.split('/').filter(Boolean).pop() ?? projectPath;
}
