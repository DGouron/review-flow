import type {
  Overview,
  OverviewProjectCard,
} from '@/frontend/modules/overview/entities/overview.js';
import type { Mutable } from '@/tests/builders/entityBuilder.js';
import { EntityBuilder } from '@/tests/builders/entityBuilder.js';

/** The overview as the module reads it, empty by default. */
export class OverviewBuilder extends EntityBuilder<Mutable<Overview>, Overview> {
  constructor() {
    super({
      activeReviews: { items: [], emptyMessage: 'Aucune review en cours' },
      projectCards: { items: [], emptyMessage: 'Aucun projet configuré' },
      recentReviews: { items: [], emptyMessage: 'Aucune review récente' },
    });
  }

  withActiveReview(mrUrl = 'https://gitlab.example.com/api/-/merge_requests/12'): this {
    this.props.activeReviews = {
      ...this.props.activeReviews,
      items: [
        ...this.props.activeReviews.items,
        {
          jobId: 'gitlab:api:12',
          projectName: 'api',
          mrPrefix: 'MR',
          mrNumber: '12',
          mrUrl,
          elapsedLabel: '2m 5s',
        },
      ],
    };
    return this;
  }

  withProjectCard(overrides: Partial<OverviewProjectCard> = {}): this {
    this.props.projectCards = {
      ...this.props.projectCards,
      items: [
        ...this.props.projectCards.items,
        {
          projectName: 'api',
          projectPath: '/repos/api',
          platform: 'gitlab',
          totalReviews: 12,
          readyRateLabel: '75%',
          sparklinePoints: [0, 4],
          externalLink: null,
          ...overrides,
        },
      ],
    };
    return this;
  }

  withRecentReview(): this {
    this.props.recentReviews = {
      ...this.props.recentReviews,
      items: [
        ...this.props.recentReviews.items,
        {
          filename: 'review-7.md',
          projectName: 'web',
          mrPrefix: 'PR',
          mrNumber: '7',
          title: 'Add rate limiting',
        },
      ],
    };
    return this;
  }

  build(): Overview {
    return structuredClone(this.props);
  }
}
