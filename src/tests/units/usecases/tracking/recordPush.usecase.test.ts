import { describe, it, expect } from 'vitest';

import { RecordPushUseCase } from '@/modules/tracking/usecases/tracking/recordPush.usecase.js';
import { TrackedMrBuilder } from '@/tests/builders/trackedMr.builder.js';

import { InMemoryReviewRequestTrackingGateway } from '../../../stubs/reviewRequestTracking.stub.js';

describe('RecordPushUseCase', () => {
  it('should record push timestamp on matching MR', () => {
    const gateway = new InMemoryReviewRequestTrackingGateway();
    const mr = new TrackedMrBuilder()
      .withMrNumber(42)
      .withPlatform('gitlab')
      .withLastPushAt(null)
      .build();
    gateway.create('/project', mr);
    const useCase = new RecordPushUseCase(gateway);

    const result = useCase.execute({ projectPath: '/project', mrNumber: 42, platform: 'gitlab' });

    expect(result).not.toBeNull();
    expect(result?.lastPushAt).not.toBeNull();
  });

  it('should return null for unknown MR', () => {
    const gateway = new InMemoryReviewRequestTrackingGateway();
    const useCase = new RecordPushUseCase(gateway);

    const result = useCase.execute({ projectPath: '/project', mrNumber: 999, platform: 'gitlab' });

    expect(result).toBeNull();
  });

  it('should automatically unpark a parked MR when a new push arrives', () => {
    const gateway = new InMemoryReviewRequestTrackingGateway();
    const mr = new TrackedMrBuilder()
      .withId('gitlab-my/project-42')
      .withMrNumber(42)
      .withPlatform('gitlab')
      .withParkedAt('2026-11-10T10:00:00Z')
      .build();
    gateway.create('/project', mr);
    const useCase = new RecordPushUseCase(gateway);

    const result = useCase.execute({ projectPath: '/project', mrNumber: 42, platform: 'gitlab' });

    expect(result?.parkedAt).toBeNull();
    expect(gateway.getById('/project', 'gitlab-my/project-42')?.parkedAt).toBeNull();
  });
});
