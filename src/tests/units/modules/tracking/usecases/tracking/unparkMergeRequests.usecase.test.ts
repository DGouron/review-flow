import { describe, expect, it } from 'vitest';

import { UnparkMergeRequestsUseCase } from '@/modules/tracking/usecases/tracking/unparkMergeRequests.usecase.js';
import { TrackedMrFactory } from '@/tests/factories/trackedMr.factory.js';
import { InMemoryReviewRequestTrackingGateway } from '@/tests/stubs/reviewRequestTracking.stub.js';

const PROJECT_PATH = '/repo/app';

describe('UnparkMergeRequestsUseCase', () => {
  it('clears parkedAt on matching merge requests and preserves their state', () => {
    const gateway = new InMemoryReviewRequestTrackingGateway();
    gateway.create(
      PROJECT_PATH,
      TrackedMrFactory.create({
        id: 'mr-1',
        state: 'pending-fix',
        parkedAt: '2026-11-30T10:00:00.000Z',
      }),
    );
    gateway.create(
      PROJECT_PATH,
      TrackedMrFactory.create({
        id: 'mr-2',
        state: 'pending-approval',
        parkedAt: '2026-11-30T10:00:00.000Z',
      }),
    );
    const useCase = new UnparkMergeRequestsUseCase(gateway);

    const result = useCase.execute({
      projectPath: PROJECT_PATH,
      mrIds: ['mr-1', 'mr-2', 'mr-unknown'],
    });

    expect(result).toEqual({
      unparked: ['mr-1', 'mr-2'],
      notFound: ['mr-unknown'],
    });
    expect(gateway.getById(PROJECT_PATH, 'mr-1')?.parkedAt).toBeNull();
    expect(gateway.getById(PROJECT_PATH, 'mr-1')?.state).toBe('pending-fix');
    expect(gateway.getById(PROJECT_PATH, 'mr-2')?.parkedAt).toBeNull();
    expect(gateway.getById(PROJECT_PATH, 'mr-2')?.state).toBe('pending-approval');
  });
});
