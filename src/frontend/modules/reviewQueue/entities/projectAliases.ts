import type { TrackedMergeRequest } from '@/frontend/modules/reviewQueue/entities/queueSources.js';

/** `namespace/project` of an https or ssh git remote; `null` without a remote. */
export function projectSlugOf(remoteUrl: string | null): string | null {
  if (remoteUrl === null || remoteUrl.trim() === '') return null;
  const withoutSuffix = remoteUrl
    .trim()
    .replace(/\.git$/, '')
    .replace(/\/$/, '');
  const sshMatch = withoutSuffix.match(/^[^@\s]+@[^:]+:(.+)$/);
  if (sshMatch) return sshMatch[1];
  const httpMatch = withoutSuffix.match(/^[a-z]+:\/\/[^/]+\/(.+)$/i);
  return httpMatch ? httpMatch[1] : null;
}

/** The names the server gives the project: the remote slug and the `project` of its tracked merge requests. */
export function projectAliasesOf(
  remoteUrl: string | null,
  tracked: readonly TrackedMergeRequest[],
): readonly string[] {
  const aliases = new Set<string>();
  const slug = projectSlugOf(remoteUrl);
  if (slug) aliases.add(slug);
  for (const mergeRequest of tracked) {
    if (mergeRequest.project !== null) aliases.add(mergeRequest.project);
  }
  return [...aliases];
}
