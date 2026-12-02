import type { DeveloperInsight } from '@/modules/statistics-insights/entities/insight/developerInsight.js';
import { EntityBuilder } from '@/tests/builders/entityBuilder.js';

export class DeveloperInsightBuilder extends EntityBuilder<DeveloperInsight, DeveloperInsight> {
  constructor() {
    super({
      developerName: 'alice',
      title: 'architect',
      overallLevel: 7,
      categoryLevels: {
        quality: { level: 8, trend: 'improving' },
        responsiveness: { level: 6, trend: 'stable' },
        codeVolume: { level: 7, trend: 'stable' },
        iteration: { level: 6, trend: 'declining' },
      },
      strengths: ['quality'],
      weaknesses: ['iteration'],
      topPriority: 'iteration',
      reviewCount: 10,
      metrics: {
        averageBlocking: 0.5,
        averageWarnings: 1.0,
        averageDuration: 60000,
        totalFollowups: null,
        averageAdditions: 150,
        averageDeletions: 30,
        firstReviewQualityRate: 0.75,
      },
      insightDescriptions: [],
    });
  }

  withDeveloperName(developerName: DeveloperInsight['developerName']): this {
    this.props.developerName = developerName;
    return this;
  }

  withTitle(title: DeveloperInsight['title']): this {
    this.props.title = title;
    return this;
  }

  withOverallLevel(overallLevel: DeveloperInsight['overallLevel']): this {
    this.props.overallLevel = overallLevel;
    return this;
  }

  withCategoryLevels(categoryLevels: DeveloperInsight['categoryLevels']): this {
    this.props.categoryLevels = structuredClone(categoryLevels);
    return this;
  }

  withStrengths(strengths: DeveloperInsight['strengths']): this {
    this.props.strengths = structuredClone(strengths);
    return this;
  }

  withWeaknesses(weaknesses: DeveloperInsight['weaknesses']): this {
    this.props.weaknesses = structuredClone(weaknesses);
    return this;
  }

  withTopPriority(topPriority: DeveloperInsight['topPriority']): this {
    this.props.topPriority = topPriority;
    return this;
  }

  withReviewCount(reviewCount: DeveloperInsight['reviewCount']): this {
    this.props.reviewCount = reviewCount;
    return this;
  }

  withMetrics(metrics: DeveloperInsight['metrics']): this {
    this.props.metrics = structuredClone(metrics);
    return this;
  }

  withInsightDescriptions(insightDescriptions: DeveloperInsight['insightDescriptions']): this {
    this.props.insightDescriptions = structuredClone(insightDescriptions);
    return this;
  }

  build(): DeveloperInsight {
    return structuredClone(this.props);
  }
}
