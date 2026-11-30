import { describe, expect, it } from 'vitest';

import { GetTeamIntelligenceUseCase } from '@/modules/statistics-insights/usecases/teamIntelligence/getTeamIntelligence.usecase.js';
import { ProjectStatsFactory, ReviewStatsFactory } from '@/tests/factories/projectStats.factory.js';
import { MrTrackingDataFactory, TrackedMrFactory } from '@/tests/factories/trackedMr.factory.js';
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
      ProjectStatsFactory.withReviews([
        ReviewStatsFactory.create({
          id: 'rev-a',
          mrNumber: 1,
          timestamp: '2026-11-29T10:00:00Z',
          blocking: 2,
          assignedBy: 'claire',
        }),
      ]),
    );
    statsGateway.saveProjectStats(
      '/repos/project-b',
      ProjectStatsFactory.withReviews([
        ReviewStatsFactory.create({
          id: 'rev-b',
          mrNumber: 2,
          timestamp: '2026-11-29T10:00:00Z',
          blocking: 5,
          assignedBy: 'thomas',
        }),
      ]),
    );
    trackingGateway.saveTracking(
      '/repos/project-a',
      MrTrackingDataFactory.withMrs([
        TrackedMrFactory.create({ mrNumber: 1, title: 'feat(checkout): a' }),
      ]),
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
