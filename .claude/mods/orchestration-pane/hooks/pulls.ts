import type { PullRequest } from '../types';

/** The fields asked of `gh pr list --json`, and the ones every pull request must carry. */
export const PULL_FIELDS = 'number,title,headRefName,baseRefName,state,mergeable,isDraft,url';

/** How many pull requests one `gh` read brings back: the newest, which hold every live stack. */
export const PULL_LIMIT = 100;

export const GH_PULL_LIST = [
  'gh',
  'pr',
  'list',
  '--state',
  'all',
  '--limit',
  String(PULL_LIMIT),
  '--json',
  PULL_FIELDS,
] as const;

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null;

function pullOf(value: unknown): PullRequest | null {
  if (!isRecord(value)) return null;
  const { number, title, headRefName, baseRefName, state, mergeable, isDraft, url } = value;
  if (typeof number !== 'number' || typeof headRefName !== 'string' || typeof baseRefName !== 'string') {
    return null;
  }
  if (typeof state !== 'string' || typeof url !== 'string') return null;
  return {
    number,
    title: typeof title === 'string' ? title : '',
    headRefName,
    baseRefName,
    state,
    mergeable: typeof mergeable === 'string' ? mergeable : 'UNKNOWN',
    isDraft: isDraft === true,
    url,
  };
}

/** The pull requests `gh` printed, entries of another shape left out; null when it printed no list. */
export function pullsFrom(stdout: string): PullRequest[] | null {
  try {
    const parsed: unknown = JSON.parse(stdout);
    if (!Array.isArray(parsed)) return null;
    return parsed.map(pullOf).filter((pull): pull is PullRequest => pull !== null);
  } catch {
    return null;
  }
}

/** Why a `gh` run gave no list, in one line: its first line of error, else its exit code. */
export function problemOf(exitCode: number, stderr: string): string {
  const firstLine = stderr
    .split('\n')
    .map((line) => line.trim())
    .find((line) => line !== '');
  return firstLine ?? `gh exited with ${exitCode}`;
}
