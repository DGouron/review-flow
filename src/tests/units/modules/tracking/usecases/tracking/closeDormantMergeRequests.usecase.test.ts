import { describe, expect, it } from 'vitest';

import { DORMANT_CLOSE_PARTIAL_FAILURE_MESSAGE } from '@/modules/tracking/entities/tracking/dormantPolicy.js';
import { CloseDormantMergeRequestsUseCase } from '@/modules/tracking/usecases/tracking/closeDormantMergeRequests.usecase.js';
import { TrackedMrFactory } from '@/tests/factories/trackedMr.factory.js';
import { StubNoteCommentPostGateway } from '@/tests/stubs/noteCommentPost.stub.js';
import { StubReviewRequestCloseGateway } from '@/tests/stubs/reviewRequestClose.stub.js';
import { InMemoryReviewRequestTrackingGateway } from '@/tests/stubs/reviewRequestTracking.stub.js';

const PROJECT_PATH = '/repo/acme-app';

describe('CloseDormantMergeRequestsUseCase', () => {
  it('posts comment then closes each open MR sequentially and marks it closed with parkedAt cleared', async () => {
    const tracking = new InMemoryReviewRequestTrackingGateway();
    tracking.create(
      PROJECT_PATH,
      TrackedMrFactory.create({
        id: 'github-acme/app-10',
        mrNumber: 10,
        project: 'acme/app',
        platform: 'github',
        state: 'pending-approval',
        parkedAt: '2026-11-01T00:00:00Z',
      }),
    );
    tracking.create(
      PROJECT_PATH,
      TrackedMrFactory.create({
        id: 'gitlab-acme/app-11',
        mrNumber: 11,
        project: 'acme/app',
        platform: 'gitlab',
        state: 'pending-fix',
        parkedAt: null,
      }),
    );

    const sequence: string[] = [];
    const commentGateway = new StubNoteCommentPostGateway();
    const originalPost = commentGateway.postComment.bind(commentGateway);
    commentGateway.postComment = async (input) => {
      sequence.push(`comment:${input.mrNumber}`);
      await originalPost(input);
    };
    const closeGateway = new StubReviewRequestCloseGateway();
    const originalClose = closeGateway.close.bind(closeGateway);
    closeGateway.close = async (input) => {
      sequence.push(`close:${input.mrNumber}`);
      await originalClose(input);
    };

    const useCase = new CloseDormantMergeRequestsUseCase(
      tracking,
      () => commentGateway,
      () => closeGateway,
    );

    const result = await useCase.execute({
      projectPath: PROJECT_PATH,
      mrIds: ['github-acme/app-10', 'gitlab-acme/app-11'],
      comment: 'Closing due to inactivity, Git branch preserved.',
    });

    expect(result).toEqual({ closed: [10, 11], failed: [], error: null });
    expect(sequence).toEqual(['comment:10', 'close:10', 'comment:11', 'close:11']);
    expect(tracking.getById(PROJECT_PATH, 'github-acme/app-10')).toMatchObject({
      state: 'closed',
      parkedAt: null,
    });
    expect(tracking.getById(PROJECT_PATH, 'gitlab-acme/app-11')).toMatchObject({
      state: 'closed',
      parkedAt: null,
    });
  });

  it('skips missing and already closed or merged MRs without platform calls', async () => {
    const tracking = new InMemoryReviewRequestTrackingGateway();
    tracking.create(
      PROJECT_PATH,
      TrackedMrFactory.create({ id: 'mr-merged', mrNumber: 20, state: 'merged' }),
    );
    tracking.create(
      PROJECT_PATH,
      TrackedMrFactory.create({ id: 'mr-closed', mrNumber: 21, state: 'closed' }),
    );
    const commentGateway = new StubNoteCommentPostGateway();
    const closeGateway = new StubReviewRequestCloseGateway();
    const useCase = new CloseDormantMergeRequestsUseCase(
      tracking,
      () => commentGateway,
      () => closeGateway,
    );

    const result = await useCase.execute({
      projectPath: PROJECT_PATH,
      mrIds: ['mr-missing', 'mr-merged', 'mr-closed'],
      comment: 'Closing inactive PR.',
    });

    expect(result).toEqual({ closed: [], failed: [], error: null });
    expect(commentGateway.calls).toEqual([]);
    expect(closeGateway.calls).toEqual([]);
  });

  it('keeps failed MR untouched and returns exact French error message on partial close failure', async () => {
    const tracking = new InMemoryReviewRequestTrackingGateway();
    tracking.create(
      PROJECT_PATH,
      TrackedMrFactory.create({
        id: 'github-acme/app-30',
        mrNumber: 30,
        project: 'acme/app',
        platform: 'github',
        state: 'pending-approval',
      }),
    );
    tracking.create(
      PROJECT_PATH,
      TrackedMrFactory.create({
        id: 'github-acme/app-31',
        mrNumber: 31,
        project: 'acme/app',
        platform: 'github',
        state: 'pending-fix',
      }),
    );
    const commentGateway = new StubNoteCommentPostGateway();
    const closeGateway = new StubReviewRequestCloseGateway();
    closeGateway.failFor(31, new Error('gh failed'));

    const useCase = new CloseDormantMergeRequestsUseCase(
      tracking,
      () => commentGateway,
      () => closeGateway,
    );

    const result = await useCase.execute({
      projectPath: PROJECT_PATH,
      mrIds: ['github-acme/app-30', 'github-acme/app-31'],
      comment: 'Closing inactive PR.',
    });

    expect(result).toEqual({
      closed: [30],
      failed: [31],
      error: DORMANT_CLOSE_PARTIAL_FAILURE_MESSAGE,
    });
    expect(tracking.getById(PROJECT_PATH, 'github-acme/app-30')?.state).toBe('closed');
    expect(tracking.getById(PROJECT_PATH, 'github-acme/app-31')?.state).toBe('pending-fix');
  });

  it('does not close the PR when posting the comment fails', async () => {
    const tracking = new InMemoryReviewRequestTrackingGateway();
    tracking.create(
      PROJECT_PATH,
      TrackedMrFactory.create({
        id: 'github-acme/app-40',
        mrNumber: 40,
        project: 'acme/app',
        platform: 'github',
        state: 'pending-approval',
      }),
    );
    const commentGateway = new StubNoteCommentPostGateway();
    commentGateway.postComment = async () => {
      throw new Error('comment failed');
    };
    const closeGateway = new StubReviewRequestCloseGateway();

    const useCase = new CloseDormantMergeRequestsUseCase(
      tracking,
      () => commentGateway,
      () => closeGateway,
    );

    const result = await useCase.execute({
      projectPath: PROJECT_PATH,
      mrIds: ['github-acme/app-40'],
      comment: 'Closing inactive PR.',
    });

    expect(result).toEqual({
      closed: [],
      failed: [40],
      error: DORMANT_CLOSE_PARTIAL_FAILURE_MESSAGE,
    });
    expect(closeGateway.calls).toEqual([]);
    expect(tracking.getById(PROJECT_PATH, 'github-acme/app-40')?.state).toBe('pending-approval');
  });
});
