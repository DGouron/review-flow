import type { ReviewStats } from '@/modules/statistics-insights/entities/stats/projectStats.js';
import type { OverviewProjectStatsEntry } from '@/modules/statistics-insights/interface-adapters/presenters/overview.presenter.js';
import { EntityBuilder } from '@/tests/builders/entityBuilder.js';

type ProjectStatsApiResponseProps = {
  project: string;
  path: string;
  reviews: ReviewStats[];
  totalReviews: number | null;
  readyRate: number | null;
  averageDuration: number;
  totalBlocking: number;
  totalWarnings: number;
};

/** One project entry of the overview stats API; `totalReviews` defaults to the number of reviews. */
export class ProjectStatsApiResponseBuilder extends EntityBuilder<
  ProjectStatsApiResponseProps,
  OverviewProjectStatsEntry
> {
  constructor() {
    super({
      project: 'sample-project',
      path: '/repos/sample-project',
      reviews: [],
      totalReviews: null,
      readyRate: null,
      averageDuration: 0,
      totalBlocking: 0,
      totalWarnings: 0,
    });
  }

  withProject(project: string): this {
    this.props.project = project;
    return this;
  }

  withPath(path: string): this {
    this.props.path = path;
    return this;
  }

  withReviews(reviews: ReviewStats[]): this {
    this.props.reviews = structuredClone(reviews);
    return this;
  }

  withTotalReviews(totalReviews: number): this {
    this.props.totalReviews = totalReviews;
    return this;
  }

  withReadyRate(readyRate: number | null): this {
    this.props.readyRate = readyRate;
    return this;
  }

  build(): OverviewProjectStatsEntry {
    const { project, path, readyRate, averageDuration, totalBlocking, totalWarnings } = this.props;
    const reviews = structuredClone(this.props.reviews);
    const totalReviews = this.props.totalReviews ?? reviews.length;

    return {
      project,
      path,
      stats: {
        totalReviews,
        totalDuration: 0,
        averageDuration,
        totalBlocking,
        totalWarnings,
        totalAdditions: 0,
        totalDeletions: 0,
        averageAdditions: null,
        averageDeletions: null,
        reviews,
        lastUpdated: '2026-05-25T12:00:00.000Z',
      },
      summary: {
        totalReviews,
        readyRate,
        averageDuration,
        totalBlocking,
        totalWarnings,
      },
    };
  }
}
