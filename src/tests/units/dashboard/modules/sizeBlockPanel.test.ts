import { describe, expect, it, vi } from 'vitest';

import { fetchSizeBlocks, triggerForceLaunch } from '@/dashboard/modules/sizeBlockPanel.js';
import type { SizeBlockViewModel } from '@/modules/tracking/interface-adapters/presenters/sizeBlockList.presenter.js';

function block(overrides: Partial<SizeBlockViewModel> = {}): SizeBlockViewModel {
  return {
    mrId: 'gitlab-group/a-1',
    mrNumber: 1,
    title: 'MR A',
    url: 'https://gitlab.com/group/a/-/merge_requests/1',
    platform: 'gitlab',
    author: null,
    projectName: 'Project A',
    projectPath: '/repo/a',
    countedLines: 2500,
    budget: 2000,
    blockedAt: '2026-07-15T12:00:00.000Z',
    ...overrides,
  };
}

describe('sizeBlockPanel — fetch helpers', () => {
  it('fetches the size-blocks payload', async () => {
    const fetchImpl = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ blocks: [block()], isEmpty: false }),
    });

    const payload = await fetchSizeBlocks(fetchImpl);

    expect(fetchImpl).toHaveBeenCalledWith('/api/size-blocks');
    expect(payload.blocks).toHaveLength(1);
  });

  it('posts a force-launch request', async () => {
    const fetchImpl = vi
      .fn()
      .mockResolvedValue({ ok: true, json: async () => ({ success: true }) });

    const result = await triggerForceLaunch(
      { mrId: 'gitlab-group/a-1', projectPath: '/repo/a' },
      fetchImpl,
    );

    expect(fetchImpl).toHaveBeenCalledWith(
      '/api/mr-tracking/force-start',
      expect.objectContaining({ method: 'POST' }),
    );
    expect(result.success).toBe(true);
  });
});
