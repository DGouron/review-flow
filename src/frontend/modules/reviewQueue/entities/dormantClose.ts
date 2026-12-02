import type {
  PullRequestPlatform,
  PullRequestRow,
} from '@/frontend/shared/pullRequest/pullRequestRow.js';

/** What the polite close confirmation lists (legacy `buildDormantCloseModalModel`). */
export type DormantCloseRequest = {
  readonly author: string | null;
  readonly count: number;
  readonly repository: string;
  readonly platform: PullRequestPlatform;
  readonly mrIds: readonly string[];
};

/**
 * `null` when none of `mrIds` is a known row. The author is the override, else the single author
 * of the rows; the repository is the `project` of the first row's tracked merge request.
 */
export function buildDormantCloseRequest(
  rows: readonly PullRequestRow[],
  mrIds: readonly string[],
  authorOverride: string | null,
  repositoryOf: (rowId: string) => string,
): DormantCloseRequest | null {
  const targets = rows.filter((row) => mrIds.includes(row.id));
  if (targets.length === 0) return null;
  const authors = [...new Set(targets.flatMap((row) => (row.author ? [row.author.username] : [])))];
  return {
    author: authorOverride ?? (authors.length === 1 ? authors[0] : null),
    count: targets.length,
    repository: repositoryOf(targets[0].id),
    platform: targets[0].platform,
    mrIds: targets.map((row) => row.id),
  };
}

export function isCloseCommentValid(comment: string): boolean {
  return comment.trim().length > 0;
}

/** The legacy repository fallback: the repository name, else the last segment of the path. */
export function projectNameOf(projectPath: string, repositoryName: string | null): string {
  if (repositoryName) return repositoryName;
  return projectPath.split('/').filter(Boolean).pop() ?? projectPath;
}
