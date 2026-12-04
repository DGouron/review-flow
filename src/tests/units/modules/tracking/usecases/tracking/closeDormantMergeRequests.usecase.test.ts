import { describe, expect, it } from 'vitest';

import { DORMANT_CLOSE_PARTIAL_FAILURE_MESSAGE } from '@/modules/tracking/entities/tracking/dormantPolicy.js';
import { CloseDormantMergeRequestsUseCase } from '@/modules/tracking/usecases/tracking/closeDormantMergeRequests.usecase.js';
import { TrackedMrBuilder } from '@/tests/builders/trackedMr.builder.js';
import { StubNoteCommentPostGateway } from '@/tests/stubs/noteCommentPost.stub.js';
import { StubReviewRequestCloseGateway } from '@/tests/stubs/reviewRequestClose.stub.js';
import { InMemoryReviewRequestTrackingGateway } from '@/tests/stubs/reviewRequestTracking.stub.js';

const PROJECT_PATH = '/repo/acme-app';

describe('CloseDormantMergeRequestsUseCase', () => {
  it('posts comment then closes each open MR sequentially and marks it closed with parkedAt cleared', async () => {
    const tracking = new InMemoryReviewRequestTrackingGateway();
    tracking.create(
      PROJECT_PATH,
      new TrackedMrBuilder()
        .withId('github-acme/app-10')
        .withMrNumber(10)
        .withProject('acme/app')
        .withPlatform('github')
        .withState('pending-approval')
        .withParkedAt('2026-11-01T00:00:00Z')
        .build(),
    );
    tracking.create(
      PROJECT_PATH,
      new TrackedMrBuilder()
        .withId('gitlab-acme/app-11')
        .withMrNumber(11)
        .withProject('acme/app')
        .withPlatform('gitlab')
        .withState('pending-fix')
        .withParkedAt(null)
        .build(),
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
      new TrackedMrBuilder().withId('mr-merged').withMrNumber(20).withState('merged').build(),
    );
    tracking.create(
      PROJECT_PATH,
      new TrackedMrBuilder().withId('mr-closed').withMrNumber(21).withState('closed').build(),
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
      new TrackedMrBuilder()
        .withId('github-acme/app-30')
        .withMrNumber(30)
        .withProject('acme/app')
        .withPlatform('github')
        .withState('pending-approval')
        .build(),
    );
    tracking.create(
      PROJECT_PATH,
      new TrackedMrBuilder()
        .withId('github-acme/app-31')
        .withMrNumber(31)
        .withProject('acme/app')
        .withPlatform('github')
        .withState('pending-fix')
        .build(),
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
      new TrackedMrBuilder()
        .withId('github-acme/app-40')
        .withMrNumber(40)
        .withProject('acme/app')
        .withPlatform('github')
        .withState('pending-approval')
        .build(),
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
