import { describe, expect, it } from 'vitest';

import { GetTeamIntelligenceUseCase } from '@/modules/statistics-insights/usecases/teamIntelligence/getTeamIntelligence.usecase.js';
import { ProjectStatsBuilder, ReviewStatsBuilder } from '@/tests/builders/projectStats.builder.js';
import { MrTrackingDataBuilder, TrackedMrBuilder } from '@/tests/builders/trackedMr.builder.js';
import { InMemoryReviewRequestTrackingGateway } from '@/tests/stubs/reviewRequestTracking.stub.js';
import { InMemoryStatsGateway } from '@/tests/stubs/stats.stub.js';
import { InMemoryTeamIntelligenceStateGateway } from '@/tests/stubs/teamIntelligenceState.stub.js';

const NOW = new Date('2026-11-30T12:00:00Z');

describe('GetTeamIntelligenceUseCase', () => {
  it('strictly isolates data to the requested projectPath', () => {
    const statsGateway = new InMemoryStatsGateway();
    const trackingGateway = new InMemoryReviewRequestTrackingGateway();
    const stateGateway = new InMemoryTeamIntelligenceStateGateway();

    statsGateway.saveProjectStats(
      '/repos/project-a',
      new ProjectStatsBuilder()
        .withAggregatedReviews([
          new ReviewStatsBuilder()
            .withId('rev-a')
            .withMrNumber(1)
            .withTimestamp('2026-11-29T10:00:00Z')
            .withBlocking(2)
            .withAssignedBy('claire')
            .build(),
        ])
        .build(),
    );
    statsGateway.saveProjectStats(
      '/repos/project-b',
      new ProjectStatsBuilder()
        .withAggregatedReviews([
          new ReviewStatsBuilder()
            .withId('rev-b')
            .withMrNumber(2)
            .withTimestamp('2026-11-29T10:00:00Z')
            .withBlocking(5)
            .withAssignedBy('thomas')
            .build(),
        ])
        .build(),
    );
    trackingGateway.saveTracking(
      '/repos/project-a',
      new MrTrackingDataBuilder()
        .withMrs([new TrackedMrBuilder().withMrNumber(1).withTitle('feat(checkout): a').build()])
        .build(),
    );

    const useCase = new GetTeamIntelligenceUseCase({
      statsGateway,
      trackingGateway,
      stateGateway,
      getReviewSla: () => ({ targetHours: 24, warningPercent: 75 }),
      getMaxDiffLines: () => 800,
      now: () => NOW,
    });

    const resultA = useCase.execute({ projectPath: '/repos/project-a' });
    expect(resultA.totalReviews).toBe(1);
    expect(resultA.reviewLoad.reviewers.map((entry) => entry.username)).toEqual(['claire']);
    expect(resultA.maxDiffLines).toBe(800);
  });
});
