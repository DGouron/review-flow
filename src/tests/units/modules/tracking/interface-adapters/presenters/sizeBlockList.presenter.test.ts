import { describe, expect, it } from 'vitest';

import { SizeBlockListPresenter } from '@/modules/tracking/interface-adapters/presenters/sizeBlockList.presenter.js';
import { TrackedMrBuilder } from '@/tests/builders/trackedMr.builder.js';

const presenter = new SizeBlockListPresenter();

describe('SizeBlockListPresenter', () => {
  it('reports an empty list when no entry has a size block', () => {
    const viewModel = presenter.present({ entries: [] });

    expect(viewModel.isEmpty).toBe(true);
    expect(viewModel.blocks).toEqual([]);
  });

  it('maps a blocked MR into a size block view model', () => {
    const mr = new TrackedMrBuilder()
      .withId('gitlab-group/a-1')
      .withMrNumber(1)
      .withTitle('MR A')
      .withUrl('https://gitlab.com/group/a/-/merge_requests/1')
      .withPlatform('gitlab')
      .withAuthor({ username: 'lucas.morel', displayName: 'Lucas Morel' })
      .withSizeBlock({
        countedLines: 2500,
        budget: 2000,
        message: 'trop gros',
        blockedAt: '2026-07-15T12:00:00.000Z',
      })
      .build();

    const viewModel = presenter.present({
      entries: [{ mr, projectName: 'Project A', projectPath: '/repo/a' }],
    });

    expect(viewModel.isEmpty).toBe(false);
    expect(viewModel.blocks).toEqual([
      {
        mrId: 'gitlab-group/a-1',
        mrNumber: 1,
        title: 'MR A',
        url: 'https://gitlab.com/group/a/-/merge_requests/1',
        platform: 'gitlab',
        author: { username: 'lucas.morel', displayName: 'Lucas Morel' },
        projectName: 'Project A',
        projectPath: '/repo/a',
        countedLines: 2500,
        budget: 2000,
        blockedAt: '2026-07-15T12:00:00.000Z',
      },
    ]);
  });

  it('skips entries whose sizeBlock is null', () => {
    const blocked = new TrackedMrBuilder()
      .withId('gitlab-group/a-1')
      .withSizeBlock({
        countedLines: 2500,
        budget: 2000,
        message: 'trop gros',
        blockedAt: '2026-07-15T12:00:00.000Z',
      })
      .build();
    const unblocked = new TrackedMrBuilder().withId('gitlab-group/a-2').withSizeBlock(null).build();

    const viewModel = presenter.present({
      entries: [
        { mr: blocked, projectName: 'Project A', projectPath: '/repo/a' },
        { mr: unblocked, projectName: 'Project A', projectPath: '/repo/a' },
      ],
    });

    expect(viewModel.blocks).toHaveLength(1);
    expect(viewModel.blocks[0]?.mrId).toBe('gitlab-group/a-1');
  });

  it('skips legacy entries whose sizeBlock field is missing', () => {
    const legacyMergeRequest = new TrackedMrBuilder().withId('gitlab-group/a-3').build();
    Reflect.deleteProperty(legacyMergeRequest, 'sizeBlock');

    const viewModel = presenter.present({
      entries: [{ mr: legacyMergeRequest, projectName: 'Project A', projectPath: '/repo/a' }],
    });

    expect(viewModel.isEmpty).toBe(true);
    expect(viewModel.blocks).toEqual([]);
  });
});
