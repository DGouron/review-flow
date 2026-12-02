import type { TeamInsight } from '@/modules/statistics-insights/entities/insight/teamInsight.js';
import { EntityBuilder } from '@/tests/builders/entityBuilder.js';

export class TeamInsightBuilder extends EntityBuilder<TeamInsight, TeamInsight> {
  constructor() {
    super({
      developerCount: 3,
      totalReviewCount: 30,
      averageLevels: {
        quality: 6,
        responsiveness: 5,
        codeVolume: 7,
        iteration: 5,
      },
      strengths: ['codeVolume'],
      weaknesses: [],
      tips: ['Consider pair programming to share quality practices'],
    });
  }

  withDeveloperCount(developerCount: TeamInsight['developerCount']): this {
    this.props.developerCount = developerCount;
    return this;
  }

  withTotalReviewCount(totalReviewCount: TeamInsight['totalReviewCount']): this {
    this.props.totalReviewCount = totalReviewCount;
    return this;
  }

  withAverageLevels(averageLevels: TeamInsight['averageLevels']): this {
    this.props.averageLevels = structuredClone(averageLevels);
    return this;
  }

  withStrengths(strengths: TeamInsight['strengths']): this {
    this.props.strengths = structuredClone(strengths);
    return this;
  }

  withWeaknesses(weaknesses: TeamInsight['weaknesses']): this {
    this.props.weaknesses = structuredClone(weaknesses);
    return this;
  }

  withTips(tips: TeamInsight['tips']): this {
    this.props.tips = structuredClone(tips);
    return this;
  }

  build(): TeamInsight {
    return structuredClone(this.props);
  }
}
