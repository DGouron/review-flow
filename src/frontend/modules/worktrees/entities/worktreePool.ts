export type WorktreePlatform = 'gitlab' | 'github';

export type WorktreeStatus = 'active' | 'idle' | 'stale';

export type Worktree = {
  readonly mrNumber: number;
  readonly path: string;
  readonly ageSeconds: number;
  readonly sizeBytes: number | null;
  readonly status: WorktreeStatus;
};

export type WorktreeGroup = {
  readonly platform: WorktreePlatform;
  readonly projectPath: string;
  readonly worktrees: readonly Worktree[];
};

export type LastSweep = {
  readonly ranAt: string;
  readonly removed: number;
  readonly failures: number;
};

/** A worktree the server flagged as degraded; its labels come already worded by the server presenter. */
export type DegradedWorktree = {
  readonly platform: WorktreePlatform;
  readonly projectPath: string;
  readonly mrNumber: number;
  readonly reasonLabel: string;
  readonly recommendedAction: string;
};

/** The pool as `GET /api/worktrees` shapes it (counts and statuses computed server side). */
export type WorktreePool = {
  readonly totalCount: number;
  readonly totalSizeBytes: number;
  readonly activeCount: number;
  readonly idleCount: number;
  readonly staleCount: number;
  readonly nextSweepAt: string;
  readonly lastSweep: LastSweep | null;
  readonly groups: readonly WorktreeGroup[];
  readonly degradedCount: number;
  readonly degraded: readonly DegradedWorktree[];
};

export type WorktreeMetricKey = 'total' | 'active' | 'idle' | 'stale';

export type WorktreeTotals = Readonly<Record<WorktreeMetricKey, number>>;

const METRIC_KEYS: readonly WorktreeMetricKey[] = ['total', 'active', 'idle', 'stale'];

export function worktreeTotals(pool: WorktreePool): WorktreeTotals {
  return {
    total: pool.totalCount,
    active: pool.activeCount,
    idle: pool.idleCount,
    stale: pool.staleCount,
  };
}

/** Legacy `computeChangedMetricKeys`: nothing changes against an unknown previous pool. */
export function changedMetricKeys(
  previous: WorktreeTotals | null,
  next: WorktreeTotals,
): WorktreeMetricKey[] {
  if (previous === null) return [];
  return METRIC_KEYS.filter((key) => previous[key] !== next[key]);
}

export type WorktreeCleanupTarget = {
  readonly platform: WorktreePlatform;
  readonly projectPath: string;
  readonly mrNumber: number;
};

export function cleanupKey(target: WorktreeCleanupTarget): string {
  return `${target.platform}:${target.projectPath}:${target.mrNumber}`;
}

export function parseWorktreePlatform(value: string | null): WorktreePlatform | null {
  return value === 'gitlab' || value === 'github' ? value : null;
}

/** The `data-*` of a forced cleanup button; `null` when one is missing (legacy then did nothing). */
export function parseCleanupTarget(
  platform: string | null,
  projectPath: string | null,
  mrNumberText: string | null,
): WorktreeCleanupTarget | null {
  const parsedPlatform = parseWorktreePlatform(platform);
  const mrNumber = mrNumberText === null ? Number.NaN : Number(mrNumberText);
  if (parsedPlatform === null || !projectPath || Number.isNaN(mrNumber)) return null;
  return { platform: parsedPlatform, projectPath, mrNumber };
}
