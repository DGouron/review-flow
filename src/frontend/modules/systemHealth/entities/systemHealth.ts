import type { ConnectionMode } from '@/frontend/modules/systemHealth/entities/connectionState.js';
import type { ProjectPlatform } from '@/frontend/shared/shell/projectSelection.js';
import type { ServerVersion } from '@/frontend/shared/shell/serverStatusFeed.js';
import type { WorktreeHealth } from '@/frontend/shared/shell/worktreeHealth.js';

export type CheckState = 'checking' | 'ok' | 'error';

/** `detail: null` in the `error` state means the check itself failed (server unreachable). */
export type AiEngineHealth = {
  readonly state: CheckState;
  readonly detail: string | null;
};

/** Without platform (no project open) the platform line is neutral. */
export type PlatformHealth = {
  readonly platform: ProjectPlatform | null;
  readonly state: CheckState;
  readonly user: string | null;
  /** `null` in the `error` state means the check itself failed. */
  readonly message: string | null;
};

export type HealthTone = 'ok' | 'warn' | 'error' | 'checking' | 'neutral';

export type HealthInput = {
  readonly aiEngine: AiEngineHealth;
  readonly platform: PlatformHealth;
  readonly connection: ConnectionMode;
  /** Published by the worktrees view; `null` before its first pool. */
  readonly worktrees: WorktreeHealth | null;
  readonly version: ServerVersion;
};

export type HealthTones = {
  readonly overall: Exclude<HealthTone, 'neutral'>;
  readonly aiEngine: HealthTone;
  readonly platform: HealthTone;
  readonly updates: HealthTone;
  readonly worktrees: HealthTone;
  readonly version: HealthTone;
};

function serviceTone(state: CheckState): HealthTone {
  return state === 'ok' ? 'ok' : state === 'error' ? 'error' : 'checking';
}

function worktreesTone(worktrees: WorktreeHealth | null): HealthTone {
  if (worktrees === null) return 'neutral';
  return worktrees.degradedCount > 0 ? 'warn' : 'ok';
}

function updatesTone(connection: ConnectionMode): HealthTone {
  return connection === 'websocket' ? 'ok' : connection === 'polling' ? 'warn' : 'error';
}

/**
 * Legacy `buildHealthModel` (SPEC-230): error first, then checking, then warn; a polling real-time
 * link never degrades the pill, an offline one does. A degraded worktree warns.
 */
export function healthTones(input: HealthInput): HealthTones {
  const aiEngine = serviceTone(input.aiEngine.state);
  const platform = input.platform.platform === null ? 'neutral' : serviceTone(input.platform.state);
  const updates = updatesTone(input.connection);
  const version: HealthTone = input.version.updateAvailable ? 'warn' : 'ok';
  const worktrees = worktreesTone(input.worktrees);
  const coreTones = [
    aiEngine,
    platform,
    worktrees,
    version,
    ...(updates === 'error' ? [updates] : []),
  ];
  const overall = coreTones.includes('error')
    ? 'error'
    : coreTones.includes('checking')
      ? 'checking'
      : coreTones.includes('warn')
        ? 'warn'
        : 'ok';
  return { overall, aiEngine, platform, updates, worktrees, version };
}
