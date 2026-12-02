import { describe, it, expect, beforeEach } from 'vitest';

import { parseReviewOutput } from '@/modules/statistics-insights/entities/stats/reviewOutput.parser.js';
import { AddReviewStatsUseCase } from '@/modules/statistics-insights/usecases/stats/addReviewStats.usecase.js';
import { ProjectStatsBuilder, ReviewStatsBuilder } from '@/tests/builders/projectStats.builder.js';
import { InMemoryStatsGateway } from '@/tests/stubs/stats.stub.js';

const PROJECT = '/project';
const SCORED_REVIEW = '[REVIEW_STATS:blocking=1:warnings=2:suggestions=3:score=7.5]';

describe('AddReviewStatsUseCase cumulative counters', () => {
  let statsGateway: InMemoryStatsGateway;
  let useCase: AddReviewStatsUseCase;

  beforeEach(() => {
    statsGateway = new InMemoryStatsGateway();
    useCase = new AddReviewStatsUseCase(statsGateway);
  });

  it('adds the counts of each recorded review exactly once', () => {
    useCase.execute({
      projectPath: PROJECT,
      mrNumber: 1,
      duration: 60000,
      parsed: parseReviewOutput(SCORED_REVIEW),
    });
    useCase.execute({
      projectPath: PROJECT,
      mrNumber: 2,
      duration: 60000,
      parsed: parseReviewOutput(SCORED_REVIEW),
    });

    const stats = statsGateway.loadProjectStats(PROJECT);
    expect(stats?.totalBlocking).toBe(2);
    expect(stats?.totalWarnings).toBe(4);
  });

  it('counts a re-review of an already-recorded mrNumber once, not twice', () => {
    statsGateway.saveProjectStats(
      PROJECT,
      new ProjectStatsBuilder()
        .withTotalReviews(1)
        .withTotalBlocking(1)
        .withTotalWarnings(2)
        .withReviews([new ReviewStatsBuilder().withId('r1').withMrNumber(7).withScore(6).build()])
        .build(),
    );

    useCase.execute({
      projectPath: PROJECT,
      mrNumber: 7,
      duration: 60000,
      parsed: parseReviewOutput(SCORED_REVIEW),
    });

    const stats = statsGateway.loadProjectStats(PROJECT);
    expect(stats?.totalBlocking).toBe(2);
    expect(stats?.totalWarnings).toBe(4);
  });

  it('keeps counting reviews past the 100-review trim window', () => {
    const reviews = Array.from({ length: 100 }, (_, index) =>
      new ReviewStatsBuilder()
        .withId(`review-${index}`)
        .withMrNumber(index + 1)
        .withScore(7)
        .build(),
    );
    statsGateway.saveProjectStats(
      PROJECT,
      new ProjectStatsBuilder().withTotalReviews(300).withReviews(reviews).build(),
    );

    useCase.execute({
      projectPath: PROJECT,
      mrNumber: 301,
      duration: 60000,
      parsed: parseReviewOutput(SCORED_REVIEW),
    });

    const stats = statsGateway.loadProjectStats(PROJECT);
    expect(stats?.reviews).toHaveLength(100);
    expect(stats?.totalReviews).toBe(301);
  });
});
