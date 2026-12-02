import { describe, it, expect } from 'vitest';

import { CheckFollowupNeededUseCase } from '@/modules/tracking/usecases/tracking/checkFollowupNeeded.usecase.js';
import { TrackedMrBuilder } from '@/tests/builders/trackedMr.builder.js';

import { InMemoryReviewRequestTrackingGateway } from '../../../stubs/reviewRequestTracking.stub.js';

describe('CheckFollowupNeededUseCase', () => {
  it('should return true when a push happened after the last review (pending-fix)', () => {
    const gateway = new InMemoryReviewRequestTrackingGateway();
    const mr = new TrackedMrBuilder()
      .withMrNumber(42)
      .withPlatform('gitlab')
      .withState('pending-fix')
      .withLastReviewAt('2024-01-15T10:00:00Z')
      .withLastPushAt('2024-01-15T12:00:00Z')
      .build();
    gateway.create('/project', mr);
    const useCase = new CheckFollowupNeededUseCase(gateway);

    const result = useCase.execute({
      projectPath: '/project',
      mrNumber: 42,
      platform: 'gitlab',
    });

    expect(result).toBe(true);
  });

  it('should return true on push after a clean review (pending-approval, no warnings)', () => {
    const gateway = new InMemoryReviewRequestTrackingGateway();
    const mr = new TrackedMrBuilder()
      .withMrNumber(42)
      .withPlatform('gitlab')
      .withState('pending-approval')
      .withTotalWarnings(0)
      .withLastReviewAt('2024-01-15T10:00:00Z')
      .withLastPushAt('2024-01-15T12:00:00Z')
      .build();
    gateway.create('/project', mr);
    const useCase = new CheckFollowupNeededUseCase(gateway);

    const result = useCase.execute({
      projectPath: '/project',
      mrNumber: 42,
      platform: 'gitlab',
    });

    expect(result).toBe(true);
  });

  it('should return true on push after approval (re-review of new commits)', () => {
    const gateway = new InMemoryReviewRequestTrackingGateway();
    const mr = new TrackedMrBuilder()
      .withMrNumber(42)
      .withPlatform('gitlab')
      .withState('approved')
      .withLastReviewAt('2024-01-15T10:00:00Z')
      .withLastPushAt('2024-01-15T12:00:00Z')
      .build();
    gateway.create('/project', mr);
    const useCase = new CheckFollowupNeededUseCase(gateway);

    const result = useCase.execute({
      projectPath: '/project',
      mrNumber: 42,
      platform: 'gitlab',
    });

    expect(result).toBe(true);
  });

  it('should return true when pending-approval MR has warnings and push after review', () => {
    const gateway = new InMemoryReviewRequestTrackingGateway();
    const mr = new TrackedMrBuilder()
      .withMrNumber(42)
      .withPlatform('gitlab')
      .withState('pending-approval')
      .withTotalWarnings(3)
      .withLastReviewAt('2024-01-15T10:00:00Z')
      .withLastPushAt('2024-01-15T12:00:00Z')
      .build();
    gateway.create('/project', mr);
    const useCase = new CheckFollowupNeededUseCase(gateway);

    const result = useCase.execute({
      projectPath: '/project',
      mrNumber: 42,
      platform: 'gitlab',
    });

    expect(result).toBe(true);
  });

  it('should return false on push to a merged MR', () => {
    const gateway = new InMemoryReviewRequestTrackingGateway();
    const mr = new TrackedMrBuilder()
      .withMrNumber(42)
      .withPlatform('gitlab')
      .withState('merged')
      .withLastReviewAt('2024-01-15T10:00:00Z')
      .withLastPushAt('2024-01-15T12:00:00Z')
      .build();
    gateway.create('/project', mr);
    const useCase = new CheckFollowupNeededUseCase(gateway);

    const result = useCase.execute({
      projectPath: '/project',
      mrNumber: 42,
      platform: 'gitlab',
    });

    expect(result).toBe(false);
  });

  it('should return false on push to a closed MR', () => {
    const gateway = new InMemoryReviewRequestTrackingGateway();
    const mr = new TrackedMrBuilder()
      .withMrNumber(42)
      .withPlatform('gitlab')
      .withState('closed')
      .withLastReviewAt('2024-01-15T10:00:00Z')
      .withLastPushAt('2024-01-15T12:00:00Z')
      .build();
    gateway.create('/project', mr);
    const useCase = new CheckFollowupNeededUseCase(gateway);

    const result = useCase.execute({
      projectPath: '/project',
      mrNumber: 42,
      platform: 'gitlab',
    });

    expect(result).toBe(false);
  });

  it('should return false when no review has happened yet', () => {
    const gateway = new InMemoryReviewRequestTrackingGateway();
    const mr = new TrackedMrBuilder()
      .withMrNumber(42)
      .withPlatform('gitlab')
      .withState('pending-review')
      .withLastReviewAt(null)
      .withLastPushAt('2024-01-15T12:00:00Z')
      .build();
    gateway.create('/project', mr);
    const useCase = new CheckFollowupNeededUseCase(gateway);

    const result = useCase.execute({
      projectPath: '/project',
      mrNumber: 42,
      platform: 'gitlab',
    });

    expect(result).toBe(false);
  });

  it('should return false when MR does not exist', () => {
    const gateway = new InMemoryReviewRequestTrackingGateway();
    const useCase = new CheckFollowupNeededUseCase(gateway);

    const result = useCase.execute({
      projectPath: '/project',
      mrNumber: 999,
      platform: 'gitlab',
    });

    expect(result).toBe(false);
  });

  it('should return false when no push happened after review', () => {
    const gateway = new InMemoryReviewRequestTrackingGateway();
    const mr = new TrackedMrBuilder()
      .withMrNumber(42)
      .withPlatform('gitlab')
      .withState('pending-fix')
      .withLastReviewAt('2024-01-15T12:00:00Z')
      .withLastPushAt('2024-01-15T10:00:00Z')
      .build();
    gateway.create('/project', mr);
    const useCase = new CheckFollowupNeededUseCase(gateway);

    const result = useCase.execute({
      projectPath: '/project',
      mrNumber: 42,
      platform: 'gitlab',
    });

    expect(result).toBe(false);
  });
});
