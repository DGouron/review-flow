import type { ConnectionState } from '@/frontend/modules/systemHealth/entities/connectionState.js';
import {
  INITIAL_CONNECTION_STATE,
  nextConnectionState,
} from '@/frontend/modules/systemHealth/entities/connectionState.js';
import type { HealthInput } from '@/frontend/modules/systemHealth/entities/systemHealth.js';
import { healthTones } from '@/frontend/modules/systemHealth/entities/systemHealth.js';

const HEALTHY: HealthInput = {
  aiEngine: { state: 'ok', detail: 'claude 2.1' },
  platform: { platform: 'gitlab', state: 'ok', user: 'damien', message: null },
  connection: 'websocket',
  worktrees: null,
  version: { current: '4.0.1', latest: '4.0.1', updateAvailable: false },
};

describe('nextConnectionState', () => {
  const open: ConnectionState = { mode: 'websocket', socketOpen: true };

  it('is live while the socket is open, whatever the status poll says', () => {
    expect(nextConnectionState(INITIAL_CONNECTION_STATE, 'socket-open')).toEqual(open);
    expect(nextConnectionState(open, 'status-failed')).toEqual(open);
    expect(nextConnectionState(open, 'status-loaded')).toEqual(open);
  });

  it('falls back to polling on a socket attempt or close, offline on a failed poll without socket', () => {
    expect(nextConnectionState(open, 'socket-closed').mode).toBe('polling');
    const offline = nextConnectionState(INITIAL_CONNECTION_STATE, 'status-failed');

    expect(offline.mode).toBe('offline');
    expect(nextConnectionState(offline, 'socket-connecting').mode).toBe('polling');
    expect(nextConnectionState(offline, 'status-loaded').mode).toBe('polling');
  });
});

describe('healthTones', () => {
  it('is ok when every service is ok', () => {
    expect(healthTones(HEALTHY)).toEqual({
      overall: 'ok',
      aiEngine: 'ok',
      platform: 'ok',
      updates: 'ok',
      worktrees: 'neutral',
      version: 'ok',
    });
  });

  it('puts error before checking before warn', () => {
    expect(
      healthTones({
        ...HEALTHY,
        aiEngine: { state: 'error', detail: 'down' },
        platform: { ...HEALTHY.platform, state: 'checking' },
      }).overall,
    ).toBe('error');
    expect(
      healthTones({
        ...HEALTHY,
        aiEngine: { state: 'checking', detail: null },
        version: { ...HEALTHY.version, updateAvailable: true },
      }).overall,
    ).toBe('checking');
    expect(
      healthTones({ ...HEALTHY, version: { ...HEALTHY.version, updateAvailable: true } }).overall,
    ).toBe('warn');
  });

  it('reads the worktree pool once published: ok, or a warning with a degraded worktree', () => {
    const pool = { activeCount: 1, totalSizeBytes: 2048, degradedCount: 0 };

    expect(healthTones({ ...HEALTHY, worktrees: pool }).worktrees).toBe('ok');
    expect(healthTones({ ...HEALTHY, worktrees: { ...pool, degradedCount: 1 } })).toMatchObject({
      overall: 'warn',
      worktrees: 'warn',
    });
  });

  it('never lets polling degrade the pill, but lets offline do it', () => {
    expect(healthTones({ ...HEALTHY, connection: 'polling' })).toMatchObject({
      overall: 'ok',
      updates: 'warn',
    });
    expect(healthTones({ ...HEALTHY, connection: 'offline' }).overall).toBe('error');
  });

  it('keeps the platform neutral without a project', () => {
    const tones = healthTones({
      ...HEALTHY,
      platform: { platform: null, state: 'checking', user: null, message: null },
    });

    expect(tones.platform).toBe('neutral');
    expect(tones.overall).toBe('ok');
  });
});
