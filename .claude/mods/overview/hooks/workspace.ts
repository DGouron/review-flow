const WORKTREE = /\/\.claude\/worktrees\/([^/]+)/;

export const worktreeOf = (root: string): string | null => WORKTREE.exec(root)?.[1] ?? null;

const GITDIR = 'gitdir: ';

/** `dotGit` is the text of `<root>/.git`: a file only in a worktree, unreadable in a main checkout. */
export function headPathOf({ root, dotGit }: { root: string; dotGit: string | undefined }): string {
  const gitDirectory = dotGit?.startsWith(GITDIR) ? dotGit.trim().slice(GITDIR.length) : `${root}/.git`;
  return `${gitDirectory}/HEAD`;
}

const BRANCH_REF = 'ref: refs/heads/';
const SHORT_SHA = 9;

export function branchOf(head: string): string {
  const pointer = head.trim();
  if (pointer.startsWith(BRANCH_REF)) return pointer.slice(BRANCH_REF.length);
  return `${pointer.slice(0, SHORT_SHA)} (detached)`;
}

/** One branch carries many tasks there: what is kept per branch would follow the next task. */
export const isSharedBranch = (branch: string) => branch === 'master' || branch === 'main';
