import { describe, it, expect } from 'vitest';

import type { DeveloperInsight } from '@/modules/statistics-insights/entities/insight/developerInsight.js';
import { InsightsPresenter } from '@/modules/statistics-insights/interface-adapters/presenters/insights.presenter.js';
import { DeveloperInsightBuilder } from '@/tests/builders/developerInsight.builder.js';
import { TeamInsightBuilder } from '@/tests/builders/teamInsight.builder.js';

describe('InsightsPresenter', () => {
  const presenter = new InsightsPresenter();

  it('should present empty state when no developers', () => {
    const developerInsights: DeveloperInsight[] = [];
    const teamInsight = new TeamInsightBuilder()
      .withDeveloperCount(0)
      .withTotalReviewCount(0)
      .withStrengths([])
      .withWeaknesses([])
      .withTips([])
      .build();

    const viewModel = presenter.present({
      developerInsights,
      teamInsight,
    });

    expect(viewModel.isEmpty).toBe(true);
    expect(viewModel.developers).toEqual([]);
  });

  it('should present developer cards sorted by overall level descending', () => {
    const developerInsights: DeveloperInsight[] = [
      new DeveloperInsightBuilder().withDeveloperName('alice').withOverallLevel(5).build(),
      new DeveloperInsightBuilder().withDeveloperName('bob').withOverallLevel(8).build(),
      new DeveloperInsightBuilder().withDeveloperName('charlie').withOverallLevel(6).build(),
    ];
    const teamInsight = new TeamInsightBuilder().withDeveloperCount(3).build();

    const viewModel = presenter.present({
      developerInsights,
      teamInsight,
    });

    expect(viewModel.developers[0].developerName).toBe('bob');
    expect(viewModel.developers[1].developerName).toBe('charlie');
    expect(viewModel.developers[2].developerName).toBe('alice');
  });

  it('should include all category levels for each developer', () => {
    const developerInsights: DeveloperInsight[] = [
      new DeveloperInsightBuilder()
        .withDeveloperName('alice')
        .withCategoryLevels({
          quality: { level: 8, trend: 'improving' },
          responsiveness: { level: 6, trend: 'stable' },
          codeVolume: { level: 7, trend: 'stable' },
          iteration: { level: 5, trend: 'declining' },
        })
        .build(),
    ];
    const teamInsight = new TeamInsightBuilder().withDeveloperCount(1).build();

    const viewModel = presenter.present({
      developerInsights,
      teamInsight,
    });

    const alice = viewModel.developers[0];
    expect(alice.categoryLevels.quality.level).toBe(8);
    expect(alice.categoryLevels.quality.trend).toBe('improving');
    expect(alice.categoryLevels.responsiveness.level).toBe(6);
    expect(alice.categoryLevels.iteration.trend).toBe('declining');
  });

  it('should present team insights section', () => {
    const developerInsights: DeveloperInsight[] = [
      new DeveloperInsightBuilder().withDeveloperName('alice').build(),
    ];
    const teamInsight = new TeamInsightBuilder()
      .withDeveloperCount(1)
      .withStrengths(['quality'])
      .withWeaknesses(['responsiveness'])
      .withTips(['Improve response times'])
      .build();

    const viewModel = presenter.present({
      developerInsights,
      teamInsight,
    });

    expect(viewModel.team.strengths).toContain('quality');
    expect(viewModel.team.weaknesses).toContain('responsiveness');
    expect(viewModel.team.tips).toContain('Improve response times');
  });

  it('should include developer title in view model', () => {
    const developerInsights: DeveloperInsight[] = [
      new DeveloperInsightBuilder().withDeveloperName('alice').withTitle('architect').build(),
    ];
    const teamInsight = new TeamInsightBuilder().withDeveloperCount(1).build();

    const viewModel = presenter.present({
      developerInsights,
      teamInsight,
    });

    expect(viewModel.developers[0].title).toBe('architect');
  });

  it('should include review count and strengths/weaknesses', () => {
    const developerInsights: DeveloperInsight[] = [
      new DeveloperInsightBuilder()
        .withDeveloperName('alice')
        .withReviewCount(15)
        .withStrengths(['quality', 'responsiveness'])
        .withWeaknesses(['iteration'])
        .withTopPriority('iteration')
        .build(),
    ];
    const teamInsight = new TeamInsightBuilder().withDeveloperCount(1).build();

    const viewModel = presenter.present({
      developerInsights,
      teamInsight,
    });

    const alice = viewModel.developers[0];
    expect(alice.reviewCount).toBe(15);
    expect(alice.strengths).toEqual(['quality', 'responsiveness']);
    expect(alice.weaknesses).toEqual(['iteration']);
    expect(alice.topPriority).toBe('iteration');
  });

  it('should include metrics in developer view model', () => {
    const developerInsights: DeveloperInsight[] = [
      new DeveloperInsightBuilder()
        .withDeveloperName('alice')
        .withMetrics({
          averageBlocking: 0.1,
          averageWarnings: 1.4,
          averageDuration: 60000,
          totalFollowups: null,
          averageAdditions: 200,
          averageDeletions: 50,
          firstReviewQualityRate: 0.85,
        })
        .build(),
    ];
    const teamInsight = new TeamInsightBuilder().withDeveloperCount(1).build();

    const viewModel = presenter.present({
      developerInsights,
      teamInsight,
    });

    const alice = viewModel.developers[0];
    expect(alice.metrics).toBeDefined();
    expect(alice.metrics.averageBlocking).toBe(0.1);
    expect(alice.metrics.firstReviewQualityRate).toBe(0.85);
  });

  it('should include insight descriptions in developer view model', () => {
    const developerInsights: DeveloperInsight[] = [
      new DeveloperInsightBuilder()
        .withDeveloperName('alice')
        .withInsightDescriptions([
          {
            category: 'quality',
            type: 'strength',
            descriptionKey: 'insight.quality.highReadiness',
            params: { readyRate: 80, teamReadyRate: 72, percent: 11 },
          },
        ])
        .build(),
    ];
    const teamInsight = new TeamInsightBuilder().withDeveloperCount(1).build();

    const viewModel = presenter.present({
      developerInsights,
      teamInsight,
    });

    const alice = viewModel.developers[0];
    expect(alice.insightDescriptions).toHaveLength(1);
    expect(alice.insightDescriptions[0].descriptionKey).toBe('insight.quality.highReadiness');
  });

  it('should include team average levels', () => {
    const developerInsights: DeveloperInsight[] = [
      new DeveloperInsightBuilder().withDeveloperName('alice').build(),
    ];
    const teamInsight = new TeamInsightBuilder()
      .withDeveloperCount(1)
      .withAverageLevels({
        quality: 7,
        responsiveness: 5,
        codeVolume: 6,
        iteration: 4,
      })
      .build();

    const viewModel = presenter.present({
      developerInsights,
      teamInsight,
    });

    expect(viewModel.team.averageLevels.quality).toBe(7);
    expect(viewModel.team.averageLevels.iteration).toBe(4);
  });
});
