import type { Lot, PullRequest } from '../types';

export type PullStanding = 'mergeable' | 'conflicts' | 'checking' | 'draft' | 'merged' | 'closed';

export type LotRow = {
  lot: Lot;
  pull: PullRequest | null;
  standing: PullStanding | null;
};

export type MergeRow = {
  lot: Lot;
  pull: PullRequest;
  /** The pull request it is stacked on, null when it is based on a branch no open lot owns. */
  parent: PullRequest | null;
};

export type Board = {
  rows: LotRow[];
  toMerge: MergeRow[];
};

const STATE_PREFERENCE = ['OPEN', 'MERGED', 'CLOSED'];

const escaped = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** A lot's branches are `<kind>/<spec>-<slug>`: `refactor/244-frontend-foundation`, `chore/255-…`. */
export const isBranchOfLot = (branch: string, lot: Lot): boolean =>
  new RegExp(`^[^/]+/${escaped(lot.spec)}-`).test(branch);

const preferenceOf = (pull: PullRequest) => {
  const index = STATE_PREFERENCE.indexOf(pull.state);
  return index < 0 ? STATE_PREFERENCE.length : index;
};

/** The lot's pull request that speaks for it now: an open one first, then merged, then closed; the newest of a kind. */
export function pullOfLot(lot: Lot, pulls: readonly PullRequest[]): PullRequest | null {
  const own = pulls.filter((pull) => isBranchOfLot(pull.headRefName, lot));
  const sorted = [...own].sort((first, second) => preferenceOf(first) - preferenceOf(second) || second.number - first.number);
  return sorted[0] ?? null;
}

export function standingOf(pull: PullRequest): PullStanding {
  if (pull.state === 'MERGED') return 'merged';
  if (pull.state !== 'OPEN') return 'closed';
  if (pull.isDraft) return 'draft';
  if (pull.mergeable === 'MERGEABLE') return 'mergeable';
  if (pull.mergeable === 'CONFLICTING') return 'conflicts';
  return 'checking';
}

const byWave = (first: Lot, second: Lot) =>
  first.wave.localeCompare(second.wave, 'en', { numeric: true }) ||
  first.spec.localeCompare(second.spec, 'en', { numeric: true });

/** How deep a pull request sits in its stack: 0 when its base is no open lot's branch (master, main, a merged one). */
function depthOf(pull: PullRequest, openByHead: ReadonlyMap<string, PullRequest>): number {
  const seen = new Set<number>([pull.number]);
  let depth = 0;
  let parent = openByHead.get(pull.baseRefName);
  while (parent !== undefined && !seen.has(parent.number)) {
    seen.add(parent.number);
    depth += 1;
    parent = openByHead.get(parent.baseRefName);
  }
  return depth;
}

/** Open, ready and mergeable pull requests of the lots, in the order they merge: the base of a stack first, then its children. */
export function toMergeOf(rows: readonly LotRow[]): MergeRow[] {
  const open = rows.filter((row) => row.pull?.state === 'OPEN');
  const openByHead = new Map(open.flatMap((row) => (row.pull === null ? [] : [[row.pull.headRefName, row.pull]])));
  return rows
    .flatMap((row) => (row.pull !== null && row.standing === 'mergeable' ? [{ lot: row.lot, pull: row.pull }] : []))
    .map((row) => ({
      ...row,
      parent: openByHead.get(row.pull.baseRefName) ?? null,
      depth: depthOf(row.pull, openByHead),
    }))
    .sort((first, second) => first.depth - second.depth || byWave(first.lot, second.lot))
    .map(({ lot, pull, parent }) => ({ lot, pull, parent }));
}

/** Each lot with the pull request that speaks for it; no pull request at all while `gh` has not answered. */
export function boardOf(lots: readonly Lot[], pulls: readonly PullRequest[] | null): Board {
  const rows = lots.map((lot) => {
    const pull = pulls === null ? null : pullOfLot(lot, pulls);
    return { lot, pull, standing: pull === null ? null : standingOf(pull) };
  });
  return { rows, toMerge: toMergeOf(rows) };
}

/** The lot the session's branch belongs to, null on any other branch. */
export const lotOfBranch = (lots: readonly Lot[], branch: string): Lot | null =>
  lots.find((lot) => isBranchOfLot(branch, lot)) ?? null;

/** The spec a branch is named after (`refactor/245-setup-wizard` → 245), null for any other branch. */
export const specOfBranch = (branch: string): string | null => /^[^/]+\/(\d+)-/.exec(branch)?.[1] ?? null;

const countOf = (board: Board, standing: PullStanding) => board.rows.filter((row) => row.standing === standing).length;

/** The board in one line: lots, merged, open, to merge. */
export function summaryOf(board: Board): string {
  const open = board.rows.filter((row) => row.pull?.state === 'OPEN').length;
  return [
    `${board.rows.length} lots`,
    `${countOf(board, 'merged')} merged`,
    `${open} open`,
    `${board.toMerge.length} to merge`,
  ].join(' · ');
}

export const statusLineOf = (planName: string, board: Board): string =>
  `Orchestration ${planName} · ${board.toMerge.length} to merge`;

/** What the "ask" control drafts in the prompt: a check before the person merges, never the merge itself. */
export const mergeCheckPrompt = (row: MergeRow): string =>
  [
    `Before I merge #${row.pull.number} (lot ${row.lot.spec} ${row.lot.name}, ${row.pull.headRefName} into ${row.pull.baseRefName}):`,
    'check its CI, its unresolved review threads and whether its base is up to date.',
    'Do not merge, push or comment.',
  ].join(' ');
