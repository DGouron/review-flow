import { EntityBuilder } from '@/tests/builders/entityBuilder.js';

type ActiveReviewPayload = {
  jobId: string;
  projectName: string;
  projectPath: string;
  mrPrefix: string;
  mrNumber: number;
  mrUrl: string;
  elapsedLabel: string;
  jobType: string;
};

type ProjectCardPayload = {
  projectName: string;
  projectPath: string;
  platform: string;
  totalReviews: number;
  readyRateLabel: string;
  sparklinePoints: number[];
  isEmptyHistory: boolean;
  externalLink?: string;
};

type RecentReviewPayload = {
  filename: string;
  projectName: string;
  mrPrefix: string;
  mrNumber: string;
  title: string;
  mtime: string;
};

type Section<Item> = { items: Item[]; isEmpty: boolean; emptyMessage: string };

type OverviewPayload = {
  activeReviews: Section<ActiveReviewPayload>;
  projectCards: Section<ProjectCardPayload>;
  recentReviewsFeed: Section<RecentReviewPayload>;
  headerCapacity: {
    runningCount: number;
    totalCapacity: number;
    label: string;
    isSaturated: boolean;
  };
};

function section<Item>(items: Item[], emptyMessage: string): Section<Item> {
  return { items, isEmpty: items.length === 0, emptyMessage };
}

/** The body of `/api/overview` (`OverviewPresenter`, server side), empty by default. */
export class OverviewPayloadBuilder extends EntityBuilder<OverviewPayload, OverviewPayload> {
  constructor() {
    super({
      activeReviews: section([], 'Aucune review en cours'),
      projectCards: section([], 'Aucun projet configuré'),
      recentReviewsFeed: section([], 'Aucune review récente'),
      headerCapacity: { runningCount: 0, totalCapacity: 2, label: '0 / 2', isSaturated: false },
    });
  }

  withActiveReview(projectName: string, mrNumber: number): this {
    this.props.activeReviews = section(
      [
        ...this.props.activeReviews.items,
        {
          jobId: `gitlab:${projectName}:${mrNumber}`,
          projectName,
          projectPath: `/repos/${projectName}`,
          mrPrefix: 'MR',
          mrNumber,
          mrUrl: `https://gitlab.example.com/${projectName}/-/merge_requests/${mrNumber}`,
          elapsedLabel: '2m 5s',
          jobType: 'review',
        },
      ],
      this.props.activeReviews.emptyMessage,
    );
    return this;
  }

  withProjectCard(projectName: string, sparklinePoints: number[] = [2, 4]): this {
    this.props.projectCards = section(
      [
        ...this.props.projectCards.items,
        {
          projectName,
          projectPath: `/repos/${projectName}`,
          platform: 'gitlab',
          totalReviews: 12,
          readyRateLabel: '75%',
          sparklinePoints: [...sparklinePoints],
          isEmptyHistory: false,
        },
      ],
      this.props.projectCards.emptyMessage,
    );
    return this;
  }

  withExternalLinkOnLastCard(externalLink: string): this {
    const cards = this.props.projectCards.items;
    const last = cards.at(-1);
    if (last) last.externalLink = externalLink;
    return this;
  }

  withRecentReview(projectName: string, title: string): this {
    this.props.recentReviewsFeed = section(
      [
        ...this.props.recentReviewsFeed.items,
        {
          filename: `review-${projectName}.md`,
          projectName,
          mrPrefix: 'PR',
          mrNumber: '7',
          title,
          mtime: '2026-12-01T10:00:00.000Z',
        },
      ],
      this.props.recentReviewsFeed.emptyMessage,
    );
    return this;
  }

  build(): OverviewPayload {
    return structuredClone(this.props);
  }
}
