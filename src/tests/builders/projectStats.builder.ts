import type {
  ProjectStats,
  ReviewStats,
} from '@/modules/statistics-insights/entities/stats/projectStats.js';
import { EntityBuilder } from '@/tests/builders/entityBuilder.js';

const sumOf = (reviews: ReviewStats[], valueOf: (review: ReviewStats) => number): number =>
  reviews.reduce((sum, review) => sum + valueOf(review), 0);

export class ReviewStatsBuilder extends EntityBuilder<ReviewStats, ReviewStats> {
  constructor() {
    super({
      id: 'review-1',
      timestamp: '2024-01-15T10:00:00Z',
      mrNumber: 42,
      duration: 60000,
      score: 8,
      blocking: 1,
      warnings: 2,
      suggestions: 3,
      assignedBy: 'developer',
    });
  }

  withId(id: ReviewStats['id']): this {
    this.props.id = id;
    return this;
  }

  withTimestamp(timestamp: ReviewStats['timestamp']): this {
    this.props.timestamp = timestamp;
    return this;
  }

  withMrNumber(mrNumber: ReviewStats['mrNumber']): this {
    this.props.mrNumber = mrNumber;
    return this;
  }

  withDuration(duration: ReviewStats['duration']): this {
    this.props.duration = duration;
    return this;
  }

  withScore(score: ReviewStats['score']): this {
    this.props.score = score;
    return this;
  }

  withBlocking(blocking: ReviewStats['blocking']): this {
    this.props.blocking = blocking;
    return this;
  }

  withWarnings(warnings: ReviewStats['warnings']): this {
    this.props.warnings = warnings;
    return this;
  }

  withSuggestions(suggestions: ReviewStats['suggestions']): this {
    this.props.suggestions = suggestions;
    return this;
  }

  withoutSuggestions(): this {
    this.props.suggestions = undefined;
    return this;
  }

  withAssignedBy(assignedBy: ReviewStats['assignedBy']): this {
    this.props.assignedBy = assignedBy;
    return this;
  }

  withoutAssignedBy(): this {
    this.props.assignedBy = undefined;
    return this;
  }

  withDiffStats(diffStats: ReviewStats['diffStats']): this {
    this.props.diffStats = structuredClone(diffStats);
    return this;
  }

  withoutDiffStats(): this {
    this.props.diffStats = undefined;
    return this;
  }

  withCategoryBreakdown(categoryBreakdown: ReviewStats['categoryBreakdown']): this {
    this.props.categoryBreakdown = structuredClone(categoryBreakdown);
    return this;
  }

  withVerdict(verdict: ReviewStats['verdict']): this {
    this.props.verdict = verdict;
    return this;
  }

  withGrade(grade: ReviewStats['grade']): this {
    this.props.grade = grade;
    return this;
  }

  withLots(lots: ReviewStats['lots']): this {
    this.props.lots = structuredClone(lots);
    return this;
  }

  build(): ReviewStats {
    return structuredClone(this.props);
  }
}

export class ProjectStatsBuilder extends EntityBuilder<ProjectStats, ProjectStats> {
  constructor() {
    super({
      totalReviews: 0,
      totalDuration: 0,
      averageDuration: 0,
      totalBlocking: 0,
      totalWarnings: 0,
      totalAdditions: 0,
      totalDeletions: 0,
      averageAdditions: null,
      averageDeletions: null,
      reviews: [],
      lastUpdated: '2024-01-15T10:00:00Z',
    });
  }

  withTotalReviews(totalReviews: ProjectStats['totalReviews']): this {
    this.props.totalReviews = totalReviews;
    return this;
  }

  withTotalDuration(totalDuration: ProjectStats['totalDuration']): this {
    this.props.totalDuration = totalDuration;
    return this;
  }

  withAverageDuration(averageDuration: ProjectStats['averageDuration']): this {
    this.props.averageDuration = averageDuration;
    return this;
  }

  withTotalBlocking(totalBlocking: ProjectStats['totalBlocking']): this {
    this.props.totalBlocking = totalBlocking;
    return this;
  }

  withTotalWarnings(totalWarnings: ProjectStats['totalWarnings']): this {
    this.props.totalWarnings = totalWarnings;
    return this;
  }

  withReviews(reviews: ProjectStats['reviews']): this {
    this.props.reviews = structuredClone(reviews);
    return this;
  }

  withLastUpdated(lastUpdated: ProjectStats['lastUpdated']): this {
    this.props.lastUpdated = lastUpdated;
    return this;
  }

  withCategoryBreakdown(categoryBreakdown: ProjectStats['categoryBreakdown']): this {
    this.props.categoryBreakdown = structuredClone(categoryBreakdown);
    return this;
  }

  /** Sets the reviews and every total and average derived from them. */
  withAggregatedReviews(reviews: ReviewStats[]): this {
    const totalDuration = sumOf(reviews, (review) => review.duration);
    const reviewsWithDiffStats = reviews.filter((review) => review.diffStats != null);
    const totalAdditions = sumOf(
      reviewsWithDiffStats,
      (review) => review.diffStats?.additions ?? 0,
    );
    const totalDeletions = sumOf(
      reviewsWithDiffStats,
      (review) => review.diffStats?.deletions ?? 0,
    );
    const totalCommits = sumOf(
      reviewsWithDiffStats,
      (review) => review.diffStats?.commitsCount ?? 0,
    );
    const diffStatsCount = reviewsWithDiffStats.length;

    this.props.totalReviews = reviews.length;
    this.props.totalDuration = totalDuration;
    this.props.averageDuration = reviews.length > 0 ? totalDuration / reviews.length : 0;
    this.props.totalBlocking = sumOf(reviews, (review) => review.blocking);
    this.props.totalWarnings = sumOf(reviews, (review) => review.warnings);
    this.props.totalAdditions = totalAdditions;
    this.props.totalDeletions = totalDeletions;
    this.props.totalCommits = totalCommits;
    this.props.averageAdditions = diffStatsCount > 0 ? totalAdditions / diffStatsCount : null;
    this.props.averageDeletions = diffStatsCount > 0 ? totalDeletions / diffStatsCount : null;
    this.props.averageCommits = diffStatsCount > 0 ? totalCommits / diffStatsCount : null;
    this.props.reviews = structuredClone(reviews);
    return this;
  }

  build(): ProjectStats {
    return structuredClone(this.props);
  }
}
