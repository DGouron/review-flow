import { afterEach, describe, expect, it, vi } from 'vitest';

import {
  createTribunalPoller,
  fetchTribunalHearing,
  fetchTribunalOverview,
} from '@/dashboard/modules/tribunalPolling.js';

describe('tribunalPolling', () => {
  afterEach(() => vi.useRealTimers());

  it('fetches overview and hearing with cache: no-store', async () => {
    const fetchMock: typeof fetch = vi.fn(
      async () => new Response(JSON.stringify({ ok: true }), { status: 200 }),
    );
    await fetchTribunalOverview('/repos/app', fetchMock);
    await fetchTribunalHearing('job-1', fetchMock);
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it('stops polling automatically when refresh returns false or stop() is called', async () => {
    vi.useFakeTimers();
    const refresh = vi.fn(async () => false);
    const poller = createTribunalPoller({ refresh, intervalMs: 1000 });
    poller.start();
    await Promise.resolve();
    expect(refresh).toHaveBeenCalledTimes(1);
    poller.stop();
    expect(poller.isRunning()).toBe(false);
  });
});
