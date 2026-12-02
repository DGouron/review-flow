import type {
  PersistedDeveloperMetrics,
  PersistedInsightsData,
} from '@/modules/statistics-insights/entities/insight/persistedInsightsData.js';
import { EntityBuilder } from '@/tests/builders/entityBuilder.js';

export class PersistedDeveloperMetricsBuilder extends EntityBuilder<
  PersistedDeveloperMetrics,
  PersistedDeveloperMetrics
> {
  constructor() {
    super({
      developerName: 'alice',
      totalReviews: 10,
      judgedReviewCount: 9,
      readyReviewCount: 6,
      totalBlocking: 5,
      totalWarnings: 12,
      totalSuggestions: 20,
      totalDuration: 600000,
      totalAdditions: 1500,
      totalDeletions: 300,
      diffStatsReviewCount: 8,
      recentReviews: [],
    });
  }

  withDeveloperName(developerName: PersistedDeveloperMetrics['developerName']): this {
    this.props.developerName = developerName;
    return this;
  }

  withTotalReviews(totalReviews: PersistedDeveloperMetrics['totalReviews']): this {
    this.props.totalReviews = totalReviews;
    return this;
  }

  withJudgedReviewCount(judgedReviewCount: PersistedDeveloperMetrics['judgedReviewCount']): this {
    this.props.judgedReviewCount = judgedReviewCount;
    return this;
  }

  withoutJudgedReviewCount(): this {
    this.props.judgedReviewCount = undefined;
    return this;
  }

  withReadyReviewCount(readyReviewCount: PersistedDeveloperMetrics['readyReviewCount']): this {
    this.props.readyReviewCount = readyReviewCount;
    return this;
  }

  withoutReadyReviewCount(): this {
    this.props.readyReviewCount = undefined;
    return this;
  }

  withTotalBlocking(totalBlocking: PersistedDeveloperMetrics['totalBlocking']): this {
    this.props.totalBlocking = totalBlocking;
    return this;
  }

  withTotalWarnings(totalWarnings: PersistedDeveloperMetrics['totalWarnings']): this {
    this.props.totalWarnings = totalWarnings;
    return this;
  }

  withTotalSuggestions(totalSuggestions: PersistedDeveloperMetrics['totalSuggestions']): this {
    this.props.totalSuggestions = totalSuggestions;
    return this;
  }

  withTotalDuration(totalDuration: PersistedDeveloperMetrics['totalDuration']): this {
    this.props.totalDuration = totalDuration;
    return this;
  }

  withTotalAdditions(totalAdditions: PersistedDeveloperMetrics['totalAdditions']): this {
    this.props.totalAdditions = totalAdditions;
    return this;
  }

  withTotalDeletions(totalDeletions: PersistedDeveloperMetrics['totalDeletions']): this {
    this.props.totalDeletions = totalDeletions;
    return this;
  }

  withDiffStatsReviewCount(
    diffStatsReviewCount: PersistedDeveloperMetrics['diffStatsReviewCount'],
  ): this {
    this.props.diffStatsReviewCount = diffStatsReviewCount;
    return this;
  }

  withRecentReviews(recentReviews: PersistedDeveloperMetrics['recentReviews']): this {
    this.props.recentReviews = structuredClone(recentReviews);
    return this;
  }

  withTotalScore(totalScore: PersistedDeveloperMetrics['totalScore']): this {
    this.props.totalScore = totalScore;
    return this;
  }

  withScoredReviewCount(scoredReviewCount: PersistedDeveloperMetrics['scoredReviewCount']): this {
    this.props.scoredReviewCount = scoredReviewCount;
    return this;
  }

  build(): PersistedDeveloperMetrics {
    return structuredClone(this.props);
  }
}

export class PersistedInsightsDataBuilder extends EntityBuilder<
  PersistedInsightsData,
  PersistedInsightsData
> {
  constructor() {
    super({
      developers: [],
      processedReviewIds: [],
      lastUpdated: '2024-01-15T10:00:00Z',
      aiInsights: null,
      reviewCountAtAiGeneration: 0,
    });
  }

  withDevelopers(developers: PersistedInsightsData['developers']): this {
    this.props.developers = structuredClone(developers);
    return this;
  }

  withProcessedReviewIds(processedReviewIds: PersistedInsightsData['processedReviewIds']): this {
    this.props.processedReviewIds = structuredClone(processedReviewIds);
    return this;
  }

  withAiInsights(aiInsights: PersistedInsightsData['aiInsights']): this {
    this.props.aiInsights = structuredClone(aiInsights);
    return this;
  }

  withReviewCountAtAiGeneration(
    reviewCountAtAiGeneration: PersistedInsightsData['reviewCountAtAiGeneration'],
  ): this {
    this.props.reviewCountAtAiGeneration = reviewCountAtAiGeneration;
    return this;
  }

  build(): PersistedInsightsData {
    return structuredClone(this.props);
  }
}
