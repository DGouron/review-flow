import { describe, it, expect } from 'vitest';

import { RecordReviewCompletionUseCase } from '@/modules/tracking/usecases/tracking/recordReviewCompletion.usecase.js';
import { DiffStatsBuilder } from '@/tests/builders/diffStats.builder.js';
import { TrackedMrBuilder } from '@/tests/builders/trackedMr.builder.js';

import { InMemoryReviewRequestTrackingGateway } from '../../../stubs/reviewRequestTracking.stub.js';

describe('RecordReviewCompletionUseCase', () => {
  const reviewData = {
    type: 'review' as const,
    durationMs: 60000,
    score: 8,
    blocking: 2,
    warnings: 3,
    suggestions: 1,
    threadsOpened: 2,
    threadsClosed: 0,
    verdict: 'changes' as const,
    grade: 'D' as const,
  };

  it('should record review event and update aggregates', () => {
    const gateway = new InMemoryReviewRequestTrackingGateway();
    const mr = new TrackedMrBuilder().withId('mr-1').build();
    gateway.create('/project', mr);
    const useCase = new RecordReviewCompletionUseCase(gateway);

    const result = useCase.execute({ projectPath: '/project', mrId: 'mr-1', reviewData });

    expect(result).not.toBeNull();
    expect(result?.reviews).toHaveLength(1);
    expect(result?.totalReviews).toBe(1);
    expect(result?.totalBlocking).toBe(2);
    expect(result?.totalWarnings).toBe(3);
    expect(result?.totalSuggestions).toBe(1);
    expect(result?.totalDurationMs).toBe(60000);
  });

  it('should transition to pending-fix when blocking issues exist', () => {
    const gateway = new InMemoryReviewRequestTrackingGateway();
    const mr = new TrackedMrBuilder().withId('mr-1').withState('pending-review').build();
    gateway.create('/project', mr);
    const useCase = new RecordReviewCompletionUseCase(gateway);

    const result = useCase.execute({
      projectPath: '/project',
      mrId: 'mr-1',
      reviewData: { ...reviewData, blocking: 1 },
    });

    expect(result?.state).toBe('pending-fix');
  });

  it('should transition to pending-approval when no blocking issues', () => {
    const gateway = new InMemoryReviewRequestTrackingGateway();
    const mr = new TrackedMrBuilder()
      .withId('mr-1')
      .withState('pending-review')
      .withOpenThreads(0)
      .build();
    gateway.create('/project', mr);
    const useCase = new RecordReviewCompletionUseCase(gateway);

    const result = useCase.execute({
      projectPath: '/project',
      mrId: 'mr-1',
      reviewData: { ...reviewData, blocking: 0, threadsOpened: 0 },
    });

    expect(result?.state).toBe('pending-approval');
  });

  it('should track open threads from review', () => {
    const gateway = new InMemoryReviewRequestTrackingGateway();
    const mr = new TrackedMrBuilder().withId('mr-1').withOpenThreads(1).build();
    gateway.create('/project', mr);
    const useCase = new RecordReviewCompletionUseCase(gateway);

    const result = useCase.execute({
      projectPath: '/project',
      mrId: 'mr-1',
      reviewData: { ...reviewData, threadsOpened: 3, threadsClosed: 1 },
    });

    expect(result?.openThreads).toBe(3);
    expect(result?.totalThreads).toBe(3);
  });

  it('should record followup type separately', () => {
    const gateway = new InMemoryReviewRequestTrackingGateway();
    const mr = new TrackedMrBuilder().withId('mr-1').build();
    gateway.create('/project', mr);
    const useCase = new RecordReviewCompletionUseCase(gateway);

    const result = useCase.execute({
      projectPath: '/project',
      mrId: 'mr-1',
      reviewData: { ...reviewData, type: 'followup' },
    });

    expect(result?.totalFollowups).toBe(1);
    expect(result?.totalReviews).toBe(0);
  });

  it('should let a followup that fixed everything ask for approval', () => {
    const gateway = new InMemoryReviewRequestTrackingGateway();
    const mr = new TrackedMrBuilder()
      .withId('mr-1')
      .withReviews([
        {
          type: 'review',
          timestamp: '2024-01-01T00:00:00Z',
          durationMs: 1000,
          score: 5,
          blocking: 1,
          warnings: 0,
          suggestions: 0,
          threadsClosed: 0,
          threadsOpened: 1,
          diffStats: null,
        },
      ])
      .withTotalReviews(1)
      .withOpenThreads(1)
      .withTotalThreads(1)
      .build();
    gateway.create('/project', mr);
    const useCase = new RecordReviewCompletionUseCase(gateway);

    const result = useCase.execute({
      projectPath: '/project',
      mrId: 'mr-1',
      reviewData: {
        type: 'followup',
        durationMs: 30000,
        score: 8,
        blocking: 0,
        warnings: 0,
        suggestions: 0,
        threadsClosed: 1,
        verdict: 'ready',
        grade: 'A',
      },
    });

    expect(result?.reviews.at(-1)).toMatchObject({ type: 'followup', verdict: 'ready' });
    expect(result?.state).toBe('pending-approval');
  });

  it('should record diffStats in review event when provided', () => {
    const gateway = new InMemoryReviewRequestTrackingGateway();
    const mr = new TrackedMrBuilder().withId('mr-1').build();
    gateway.create('/project', mr);
    const useCase = new RecordReviewCompletionUseCase(gateway);

    const diffStats = new DiffStatsBuilder()
      .withCommitsCount(5)
      .withAdditions(200)
      .withDeletions(50)
      .build();
    const result = useCase.execute({
      projectPath: '/project',
      mrId: 'mr-1',
      reviewData: { ...reviewData, diffStats },
    });

    expect(result).not.toBeNull();
    expect(result?.reviews).toHaveLength(1);
    expect(result?.reviews[0].diffStats).toEqual({
      commitsCount: 5,
      additions: 200,
      deletions: 50,
    });
  });

  it('should set diffStats to null when not provided', () => {
    const gateway = new InMemoryReviewRequestTrackingGateway();
    const mr = new TrackedMrBuilder().withId('mr-1').build();
    gateway.create('/project', mr);
    const useCase = new RecordReviewCompletionUseCase(gateway);

    const result = useCase.execute({ projectPath: '/project', mrId: 'mr-1', reviewData });

    expect(result).not.toBeNull();
    expect(result?.reviews[0].diffStats).toBeNull();
  });

  it('should return null for unknown MR', () => {
    const gateway = new InMemoryReviewRequestTrackingGateway();
    const useCase = new RecordReviewCompletionUseCase(gateway);

    const result = useCase.execute({ projectPath: '/project', mrId: 'unknown-mr', reviewData });

    expect(result).toBeNull();
  });

  it('should stay in pending-fix when the grade is below threshold even without blockers', () => {
    const gateway = new InMemoryReviewRequestTrackingGateway();
    const mr = new TrackedMrBuilder()
      .withId('mr-1')
      .withState('pending-review')
      .withOpenThreads(0)
      .build();
    gateway.create('/project', mr);
    const useCase = new RecordReviewCompletionUseCase(gateway);

    const result = useCase.execute({
      projectPath: '/project',
      mrId: 'mr-1',
      reviewData: {
        ...reviewData,
        blocking: 0,
        warnings: 0,
        threadsOpened: 0,
        verdict: 'ready',
        grade: 'B',
      },
      qualityThreshold: 'A',
    });

    expect(result?.state).toBe('pending-fix');
  });

  it('should transition to pending-approval when a ready review meets the threshold', () => {
    const gateway = new InMemoryReviewRequestTrackingGateway();
    const mr = new TrackedMrBuilder()
      .withId('mr-1')
      .withState('pending-review')
      .withOpenThreads(0)
      .build();
    gateway.create('/project', mr);
    const useCase = new RecordReviewCompletionUseCase(gateway);

    const result = useCase.execute({
      projectPath: '/project',
      mrId: 'mr-1',
      reviewData: {
        ...reviewData,
        blocking: 0,
        warnings: 0,
        threadsOpened: 0,
        verdict: 'ready',
        grade: 'B',
      },
      qualityThreshold: 'B',
    });

    expect(result?.state).toBe('pending-approval');
  });

  it('should stay in pending-fix when the review gave no verdict', () => {
    const gateway = new InMemoryReviewRequestTrackingGateway();
    const mr = new TrackedMrBuilder()
      .withId('mr-1')
      .withState('pending-review')
      .withOpenThreads(0)
      .build();
    gateway.create('/project', mr);
    const useCase = new RecordReviewCompletionUseCase(gateway);

    const result = useCase.execute({
      projectPath: '/project',
      mrId: 'mr-1',
      reviewData: {
        ...reviewData,
        blocking: 0,
        warnings: 0,
        threadsOpened: 0,
        verdict: null,
        grade: null,
      },
      qualityThreshold: 'B',
    });

    expect(result?.state).toBe('pending-fix');
  });

  it('should record the verdict and the grade on the review event', () => {
    const gateway = new InMemoryReviewRequestTrackingGateway();
    gateway.create('/project', new TrackedMrBuilder().withId('mr-1').build());
    const useCase = new RecordReviewCompletionUseCase(gateway);

    const result = useCase.execute({ projectPath: '/project', mrId: 'mr-1', reviewData });

    expect(result?.reviews.at(-1)).toMatchObject({ verdict: 'changes', grade: 'D' });
  });

  it('should stay in pending-fix when blockers are present', () => {
    const gateway = new InMemoryReviewRequestTrackingGateway();
    const mr = new TrackedMrBuilder()
      .withId('mr-1')
      .withState('pending-review')
      .withOpenThreads(0)
      .build();
    gateway.create('/project', mr);
    const useCase = new RecordReviewCompletionUseCase(gateway);

    const result = useCase.execute({
      projectPath: '/project',
      mrId: 'mr-1',
      reviewData: { ...reviewData, blocking: 1, threadsOpened: 1 },
      qualityThreshold: 'B',
    });

    expect(result?.state).toBe('pending-fix');
  });

  it('should clear an active bypass when a new completed review arrives', () => {
    const gateway = new InMemoryReviewRequestTrackingGateway();
    const mr = new TrackedMrBuilder()
      .withId('mr-1')
      .withState('pending-approval')
      .withBypass({ author: 'alice', reason: 'hotfix', recordedAt: '2026-05-25T08:00:00.000Z' })
      .build();
    gateway.create('/project', mr);
    const useCase = new RecordReviewCompletionUseCase(gateway);

    const result = useCase.execute({
      projectPath: '/project',
      mrId: 'mr-1',
      reviewData: {
        ...reviewData,
        blocking: 0,
        warnings: 0,
        threadsOpened: 0,
        verdict: 'ready',
        grade: 'A',
      },
      qualityThreshold: 'B',
    });

    expect(result?.bypass).toBeNull();
    expect(result?.state).toBe('pending-approval');
  });

  it('should preserve legacy behavior when qualityThreshold is null', () => {
    const gateway = new InMemoryReviewRequestTrackingGateway();
    const mr = new TrackedMrBuilder()
      .withId('mr-1')
      .withState('pending-review')
      .withOpenThreads(0)
      .build();
    gateway.create('/project', mr);
    const useCase = new RecordReviewCompletionUseCase(gateway);

    const result = useCase.execute({
      projectPath: '/project',
      mrId: 'mr-1',
      reviewData: { ...reviewData, score: 3, blocking: 0, threadsOpened: 0 },
      qualityThreshold: null,
    });

    expect(result?.state).toBe('pending-approval');
  });

  it('should automatically unpark a parked MR when a review or followup completes', () => {
    const gateway = new InMemoryReviewRequestTrackingGateway();
    const mr = new TrackedMrBuilder()
      .withId('mr-1')
      .withState('pending-fix')
      .withParkedAt('2026-11-10T10:00:00Z')
      .build();
    gateway.create('/project', mr);
    const useCase = new RecordReviewCompletionUseCase(gateway);

    const result = useCase.execute({
      projectPath: '/project',
      mrId: 'mr-1',
      reviewData: { ...reviewData, blocking: 0, threadsOpened: 0, verdict: 'ready', grade: 'A' },
    });

    expect(result?.parkedAt).toBeNull();
  });
});
