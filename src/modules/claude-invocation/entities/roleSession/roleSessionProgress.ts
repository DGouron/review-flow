export type RoleSessionVerdict = 'done' | 'failed' | 'timeout';

export type RoleSessionProgress = RoleSessionVerdict | 'running';

/** A session just launched reads idle for a moment, before its first turn starts. */
const FIRST_TURN_START_WINDOW_MS = 60_000;

export type RoleSessionFacts = {
  /** False once `claude agents` no longer lists the session. */
  listed: boolean;
  status: string | null;
  state: string | null;
  launchedAt: Date;
  now: Date;
  timeoutMs: number;
};

/**
 * Where a role session stands for the clerk who waits on it. A session that ended its turn is
 * `done`, whatever it sent and whatever state the supervisor still gives it; one still working
 * past its timeout is `timeout`.
 */
export function roleSessionProgressOf(facts: RoleSessionFacts): RoleSessionProgress {
  if (!facts.listed) return 'failed';
  if (facts.state === 'done') return 'done';
  if (facts.state === 'failed') return 'failed';
  const runningFor = facts.now.getTime() - facts.launchedAt.getTime();
  if (facts.status === 'idle' && runningFor > FIRST_TURN_START_WINDOW_MS) return 'done';
  if (runningFor > facts.timeoutMs) return 'timeout';
  if (facts.state === 'stopped') return 'failed';
  return 'running';
}
