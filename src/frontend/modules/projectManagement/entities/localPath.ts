/** Why a typed project path cannot be added (legacy `validateLocalPathInput`). */
export type LocalPathProblem = 'empty' | 'relative';

export function localPathProblem(rawInput: string): LocalPathProblem | null {
  const trimmed = rawInput.trim();
  if (trimmed.length === 0) return 'empty';
  if (!trimmed.startsWith('/')) return 'relative';
  return null;
}

/** The last two segments of a project path, enough to tell projects apart in the panel. */
export function shortPath(localPath: string): string {
  const segments = localPath.split('/').filter(Boolean);
  return segments.slice(-2).join('/');
}
