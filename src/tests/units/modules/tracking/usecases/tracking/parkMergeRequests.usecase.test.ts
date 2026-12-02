import { describe, expect, it } from 'vitest';

import { ParkMergeRequestsUseCase } from '@/modules/tracking/usecases/tracking/parkMergeRequests.usecase.js';
import { TrackedMrBuilder } from '@/tests/builders/trackedMr.builder.js';
import { InMemoryReviewRequestTrackingGateway } from '@/tests/stubs/reviewRequestTracking.stub.js';

const PROJECT_PATH = '/repo/app';
const FIXED_NOW = () => new Date('2026-11-30T10:00:00.000Z');

describe('ParkMergeRequestsUseCase', () => {
  it('parks an open merge request with ISO timestamp without altering its review state', () => {
    const gateway = new InMemoryReviewRequestTrackingGateway();
    gateway.create(
      PROJECT_PATH,
      new TrackedMrBuilder()
        .withId('mr-1')
        .withState('pending-approval')
        .withParkedAt(null)
        .build(),
    );
    const useCase = new ParkMergeRequestsUseCase(gateway);

    const result = useCase.execute({
      projectPath: PROJECT_PATH,
      mrIds: ['mr-1'],
      now: FIXED_NOW,
    });

    expect(result).toEqual({ parked: ['mr-1'], notFound: [] });
    const updated = gateway.getById(PROJECT_PATH, 'mr-1');
    expect(updated?.parkedAt).toBe('2026-11-30T10:00:00.000Z');
    expect(updated?.state).toBe('pending-approval');
  });

  it('parks multiple open merge requests, skips closed/merged ones, and reports missing IDs', () => {
    const gateway = new InMemoryReviewRequestTrackingGateway();
    gateway.create(
      PROJECT_PATH,
      new TrackedMrBuilder().withId('mr-1').withState('pending-fix').build(),
    );
    gateway.create(
      PROJECT_PATH,
      new TrackedMrBuilder().withId('mr-2').withState('pending-review').build(),
    );
    gateway.create(
      PROJECT_PATH,
      new TrackedMrBuilder().withId('mr-merged').withState('merged').build(),
    );
    gateway.create(
      PROJECT_PATH,
      new TrackedMrBuilder().withId('mr-closed').withState('closed').build(),
    );
    const useCase = new ParkMergeRequestsUseCase(gateway);

    const result = useCase.execute({
      projectPath: PROJECT_PATH,
      mrIds: ['mr-1', 'mr-2', 'mr-merged', 'mr-closed', 'mr-missing'],
      now: FIXED_NOW,
    });

    expect(result).toEqual({
      parked: ['mr-1', 'mr-2'],
      notFound: ['mr-missing'],
    });
    expect(gateway.getById(PROJECT_PATH, 'mr-merged')?.parkedAt).toBeNull();
    expect(gateway.getById(PROJECT_PATH, 'mr-closed')?.parkedAt).toBeNull();
  });
});
