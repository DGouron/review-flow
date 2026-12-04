import { describe, it, expect, beforeEach } from 'vitest';

import { parseReviewOutput } from '@/modules/statistics-insights/entities/stats/reviewOutput.parser.js';
import { AddReviewStatsUseCase } from '@/modules/statistics-insights/usecases/stats/addReviewStats.usecase.js';
import { DiffStatsBuilder } from '@/tests/builders/diffStats.builder.js';
import { ProjectStatsBuilder, ReviewStatsBuilder } from '@/tests/builders/projectStats.builder.js';
import { InMemoryStatsGateway } from '@/tests/stubs/stats.stub.js';

const PROJECT = '/project';
const REVIEW_OUTPUT = '[REVIEW_STATS:blocking=1:warnings=2:suggestions=3:score=7.5]';

describe('AddReviewStatsUseCase', () => {
  let statsGateway: InMemoryStatsGateway;
  let useCase: AddReviewStatsUseCase;

  beforeEach(() => {
    statsGateway = new InMemoryStatsGateway();
    useCase = new AddReviewStatsUseCase(statsGateway);
  });

  it('records the verdict and the grade of the review', () => {
    const review = useCase.execute({
      projectPath: PROJECT,
      mrNumber: 42,
      duration: 60000,
      parsed: {
        score: null,
        blocking: 0,
        warnings: 1,
        suggestions: 0,
        categoryBreakdown: null,
        verdict: 'changes',
        grade: 'C',
        levels: null,
        lots: null,
      },
    });

    expect(review).toMatchObject({ verdict: 'changes', grade: 'C' });
    expect(statsGateway.loadProjectStats(PROJECT)?.reviews[0]).toMatchObject({
      verdict: 'changes',
      grade: 'C',
    });
  });

  it('keeps the tally of each lot with the review', () => {
    const lots = [{ lot: 'bugs', raised: 3, kept: 2, withdrawn: 1, lowered: 1 }];

    useCase.execute({
      projectPath: PROJECT,
      mrNumber: 42,
      duration: 60000,
      parsed: {
        score: null,
        blocking: 0,
        warnings: 2,
        suggestions: 0,
        categoryBreakdown: null,
        verdict: 'changes',
        grade: 'C',
        levels: null,
        lots,
      },
    });

    expect(statsGateway.loadProjectStats(PROJECT)?.reviews[0]?.lots).toEqual(lots);
  });

  it('records a new review on an empty project', () => {
    const review = useCase.execute({
      projectPath: PROJECT,
      mrNumber: 42,
      duration: 60000,
      parsed: {
        score: 8,
        blocking: 1,
        warnings: 2,
        suggestions: 3,
        categoryBreakdown: null,
        verdict: null,
        grade: null,
        levels: null,
        lots: null,
      },
    });

    expect(review.mrNumber).toBe(42);
    expect(review.score).toBe(8);

    const stats = statsGateway.loadProjectStats(PROJECT);
    expect(stats?.totalReviews).toBe(1);
    expect(stats?.totalBlocking).toBe(1);
    expect(stats?.totalWarnings).toBe(2);
  });

  it('enforces the 100-review cap while still counting the total', () => {
    const reviews = Array.from({ length: 100 }, (_, index) =>
      new ReviewStatsBuilder()
        .withId(`review-${index}`)
        .withMrNumber(index + 1)
        .withScore(7)
        .build(),
    );
    statsGateway.saveProjectStats(
      PROJECT,
      new ProjectStatsBuilder().withTotalReviews(100).withReviews(reviews).build(),
    );

    useCase.execute({
      projectPath: PROJECT,
      mrNumber: 101,
      duration: 60000,
      parsed: parseReviewOutput(REVIEW_OUTPUT),
    });

    const stats = statsGateway.loadProjectStats(PROJECT);
    expect(stats?.totalReviews).toBe(101);
    expect(stats?.reviews).toHaveLength(100);
    expect(stats?.reviews.at(-1)?.mrNumber).toBe(101);
  });

  it('excludes null scores from the average', () => {
    statsGateway.saveProjectStats(
      PROJECT,
      new ProjectStatsBuilder()
        .withTotalReviews(2)
        .withReviews([
          new ReviewStatsBuilder().withId('r1').withScore(6).build(),
          new ReviewStatsBuilder().withId('r2').withScore(8).build(),
        ])
        .build(),
    );

    useCase.execute({
      projectPath: PROJECT,
      mrNumber: 3,
      duration: 60000,
      parsed: {
        score: null,
        blocking: 0,
        warnings: 0,
        suggestions: 0,
        categoryBreakdown: null,
        verdict: null,
        grade: null,
        levels: null,
        lots: null,
      },
    });

    const stats = statsGateway.loadProjectStats(PROJECT);
    expect(stats?.totalReviews).toBe(3);
  });

  it('seeds an empty project from the gateway miss without throwing', () => {
    const review = useCase.execute({
      projectPath: PROJECT,
      mrNumber: 1,
      duration: 60000,
      parsed: {
        score: null,
        blocking: 0,
        warnings: 0,
        suggestions: 0,
        categoryBreakdown: null,
        verdict: null,
        grade: null,
        levels: null,
        lots: null,
      },
    });

    expect(review.score).toBeNull();

    const stats = statsGateway.loadProjectStats(PROJECT);
    expect(stats?.totalReviews).toBe(1);
  });

  it('aggregates diff stats and assignedBy when provided', () => {
    const review = useCase.execute({
      projectPath: PROJECT,
      mrNumber: 9,
      duration: 60000,
      parsed: {
        score: 9,
        blocking: 0,
        warnings: 0,
        suggestions: 0,
        categoryBreakdown: null,
        verdict: null,
        grade: null,
        levels: null,
        lots: null,
      },
      assignedBy: 'reviewer',
      diffStats: new DiffStatsBuilder().withAdditions(80).withDeletions(12).build(),
    });

    expect(review.assignedBy).toBe('reviewer');
    expect(review.diffStats).toEqual({ commitsCount: 3, additions: 80, deletions: 12 });

    const stats = statsGateway.loadProjectStats(PROJECT);
    expect(stats?.totalAdditions).toBe(80);
    expect(stats?.totalDeletions).toBe(12);
    expect(stats?.totalCommits).toBe(3);
    expect(stats?.averageAdditions).toBe(80);
    expect(stats?.averageCommits).toBe(3);
    expect(stats?.diffStatsReviewCount).toBe(1);
  });

  it('sums category breakdowns across reviews into the project aggregate', () => {
    useCase.execute({
      projectPath: PROJECT,
      mrNumber: 1,
      duration: 60000,
      parsed: parseReviewOutput(
        '[REVIEW_STATS:blocking=0:warnings=0:suggestions=0:score=8:categories=security=3]',
      ),
    });
    useCase.execute({
      projectPath: PROJECT,
      mrNumber: 2,
      duration: 60000,
      parsed: parseReviewOutput(
        '[REVIEW_STATS:blocking=0:warnings=0:suggestions=0:score=8:categories=security=2,logic=4]',
      ),
    });

    const stats = statsGateway.loadProjectStats(PROJECT);
    expect(stats?.categoryBreakdown).toEqual({
      security: 5,
      logic: 4,
      performance: 0,
      typeSafety: 0,
      style: 0,
      dependencies: 0,
    });
  });

  it('accumulates totalBlocking and totalWarnings beyond the truncation window', () => {
    const reviews = Array.from({ length: 100 }, (_, index) =>
      new ReviewStatsBuilder()
        .withId(`review-${index}`)
        .withMrNumber(index + 1)
        .withBlocking(2)
        .withWarnings(3)
        .build(),
    );
    statsGateway.saveProjectStats(
      PROJECT,
      new ProjectStatsBuilder()
        .withTotalReviews(100)
        .withTotalBlocking(200)
        .withTotalWarnings(300)
        .withReviews(reviews)
        .build(),
    );

    useCase.execute({
      projectPath: PROJECT,
      mrNumber: 101,
      duration: 60000,
      parsed: parseReviewOutput(REVIEW_OUTPUT),
    });

    const stats = statsGateway.loadProjectStats(PROJECT);
    expect(stats?.totalBlocking).toBe(201);
    expect(stats?.totalWarnings).toBe(302);
  });

  it('initializes cumulative counters from the reviews array on first use', () => {
    statsGateway.saveProjectStats(
      PROJECT,
      new ProjectStatsBuilder()
        .withTotalReviews(2)
        .withTotalBlocking(1)
        .withTotalWarnings(3)
        .withReviews([
          new ReviewStatsBuilder()
            .withId('r1')
            .withScore(6)
            .withBlocking(1)
            .withWarnings(2)
            .build(),
          new ReviewStatsBuilder()
            .withId('r2')
            .withScore(8)
            .withBlocking(0)
            .withWarnings(1)
            .build(),
        ])
        .build(),
    );

    useCase.execute({
      projectPath: PROJECT,
      mrNumber: 3,
      duration: 60000,
      parsed: parseReviewOutput(REVIEW_OUTPUT),
    });

    const stats = statsGateway.loadProjectStats(PROJECT);
    expect(stats?.totalReviews).toBe(3);
  });

  it('stores the captured category breakdown on the review', () => {
    const review = useCase.execute({
      projectPath: PROJECT,
      mrNumber: 1,
      duration: 60000,
      parsed: parseReviewOutput(
        '[REVIEW_STATS:blocking=0:warnings=0:suggestions=0:score=8:categories=logic=4]',
      ),
    });

    expect(review.categoryBreakdown).toEqual({
      security: 0,
      logic: 4,
      performance: 0,
      typeSafety: 0,
      style: 0,
      dependencies: 0,
    });
  });

  it('stores a null breakdown when the marker omits categories', () => {
    const review = useCase.execute({
      projectPath: PROJECT,
      mrNumber: 2,
      duration: 60000,
      parsed: parseReviewOutput('[REVIEW_STATS:blocking=1:warnings=0:suggestions=0:score=7]'),
    });

    expect(review.categoryBreakdown).toBeNull();
  });

  it('initializes the aggregate from legacy reviews lacking a breakdown', () => {
    const legacyReview = new ReviewStatsBuilder().withId('legacy').withMrNumber(9).build();
    const seeded = new ProjectStatsBuilder().withAggregatedReviews([legacyReview]).build();
    delete seeded.categoryBreakdown;
    statsGateway.saveProjectStats(PROJECT, seeded);

    useCase.execute({
      projectPath: PROJECT,
      mrNumber: 10,
      duration: 60000,
      parsed: parseReviewOutput(
        '[REVIEW_STATS:blocking=0:warnings=0:suggestions=0:score=8:categories=style=3]',
      ),
    });

    const stats = statsGateway.loadProjectStats(PROJECT);
    expect(stats?.categoryBreakdown).toEqual({
      security: 0,
      logic: 0,
      performance: 0,
      typeSafety: 0,
      style: 3,
      dependencies: 0,
    });
  });

  it('keeps averageScore null when the new review carries no score', () => {
    const review = useCase.execute({
      projectPath: PROJECT,
      mrNumber: 7,
      duration: 60000,
      parsed: {
        score: null,
        blocking: 0,
        warnings: 0,
        suggestions: 0,
        categoryBreakdown: null,
        verdict: null,
        grade: null,
        levels: null,
        lots: null,
      },
    });

    expect(review.score).toBeNull();

    const stats = statsGateway.loadProjectStats(PROJECT);
    expect(stats?.reviews.at(-1)?.score).toBeNull();
  });

  it('leaves assignedBy undefined when not supplied', () => {
    const review = useCase.execute({
      projectPath: PROJECT,
      mrNumber: 12,
      duration: 60000,
      parsed: {
        score: null,
        blocking: 0,
        warnings: 0,
        suggestions: 0,
        categoryBreakdown: null,
        verdict: null,
        grade: null,
        levels: null,
        lots: null,
      },
    });

    expect(review.assignedBy).toBeUndefined();
  });

  it('defaults diffStats aggregates to null when none is supplied', () => {
    useCase.execute({
      projectPath: PROJECT,
      mrNumber: 11,
      duration: 60000,
      parsed: {
        score: null,
        blocking: 0,
        warnings: 0,
        suggestions: 0,
        categoryBreakdown: null,
        verdict: null,
        grade: null,
        levels: null,
        lots: null,
      },
    });

    const stats = statsGateway.loadProjectStats(PROJECT);
    expect(stats?.totalAdditions).toBe(0);
    expect(stats?.totalDeletions).toBe(0);
    expect(stats?.totalCommits).toBe(0);
    expect(stats?.averageAdditions).toBeNull();
    expect(stats?.averageDeletions).toBeNull();
    expect(stats?.averageCommits).toBeNull();
  });
});
