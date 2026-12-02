import { describe, expect, it } from 'vitest';

import { OverviewPresenter } from '@/modules/statistics-insights/interface-adapters/presenters/overview.presenter.js';
import { ReviewStatsBuilder } from '@/tests/builders/projectStats.builder.js';
import { ProjectStatsApiResponseBuilder } from '@/tests/builders/projectStatsApiResponse.builder.js';
import { RecentReviewFileBuilder } from '@/tests/builders/recentReviewFile.builder.js';
import { RepositoryConfigBuilder } from '@/tests/builders/repositoryConfig.builder.js';

const NOW = new Date('2026-05-25T12:00:00.000Z');

describe('OverviewPresenter', () => {
  describe('empty inputs', () => {
    it('marks every section as empty with French messages', () => {
      const presenter = new OverviewPresenter({ now: () => NOW });

      const viewModel = presenter.present({
        repositories: [],
        activeJobs: [],
        projectStats: [],
        recentReviews: [],
      });

      expect(viewModel.activeReviews.items).toEqual([]);
      expect(viewModel.activeReviews.isEmpty).toBe(true);
      expect(viewModel.activeReviews.emptyMessage).toBe('Aucune review en cours');
      expect(viewModel.projectCards.items).toEqual([]);
      expect(viewModel.projectCards.isEmpty).toBe(true);
      expect(viewModel.projectCards.emptyMessage).toBe('Aucun projet configuré');
      expect(viewModel.recentReviewsFeed.items).toEqual([]);
      expect(viewModel.recentReviewsFeed.isEmpty).toBe(true);
      expect(viewModel.recentReviewsFeed.emptyMessage).toBe('Aucune review récente');
    });
  });

  describe('active reviews', () => {
    it('formats one running review with elapsed time and resolves project name from localPath', () => {
      const presenter = new OverviewPresenter({ now: () => NOW });
      const startedFiveMinutesAgo = new Date(NOW.getTime() - 5 * 60_000).toISOString();

      const viewModel = presenter.present({
        repositories: [
          new RepositoryConfigBuilder()
            .withName('frontend')
            .withLocalPath('/repos/frontend')
            .withPlatform('gitlab')
            .build(),
        ],
        activeJobs: [
          {
            id: 'gitlab:frontend:142',
            mrNumber: 142,
            project: '/repos/frontend',
            mrUrl: 'https://gitlab.com/org/frontend/-/merge_requests/142',
            status: 'running',
            startedAt: startedFiveMinutesAgo,
            jobType: 'review',
          },
        ],
        projectStats: [],
        recentReviews: [],
      });

      expect(viewModel.activeReviews.items).toHaveLength(1);
      const entry = viewModel.activeReviews.items[0];
      expect(entry?.jobId).toBe('gitlab:frontend:142');
      expect(entry?.projectName).toBe('frontend');
      expect(entry?.mrNumber).toBe(142);
      expect(entry?.mrPrefix).toBe('MR');
      expect(entry?.mrUrl).toBe('https://gitlab.com/org/frontend/-/merge_requests/142');
      expect(entry?.elapsedLabel).toBe('5m');
    });

    it('orders active reviews by startedAt DESC (most recent first)', () => {
      const presenter = new OverviewPresenter({ now: () => NOW });
      const startedTenMinutesAgo = new Date(NOW.getTime() - 10 * 60_000).toISOString();
      const startedTwoMinutesAgo = new Date(NOW.getTime() - 2 * 60_000).toISOString();

      const viewModel = presenter.present({
        repositories: [
          new RepositoryConfigBuilder().withName('older').withLocalPath('/repos/older').build(),
          new RepositoryConfigBuilder().withName('newer').withLocalPath('/repos/newer').build(),
        ],
        activeJobs: [
          {
            id: 'older-job',
            mrNumber: 1,
            project: '/repos/older',
            mrUrl: 'https://example.com/1',
            status: 'running',
            startedAt: startedTenMinutesAgo,
          },
          {
            id: 'newer-job',
            mrNumber: 2,
            project: '/repos/newer',
            mrUrl: 'https://example.com/2',
            status: 'running',
            startedAt: startedTwoMinutesAgo,
          },
        ],
        projectStats: [],
        recentReviews: [],
      });

      expect(viewModel.activeReviews.items.map((item) => item.jobId)).toEqual([
        'newer-job',
        'older-job',
      ]);
    });

    it('uses PR prefix when the job runs on a GitHub project', () => {
      const presenter = new OverviewPresenter({ now: () => NOW });

      const viewModel = presenter.present({
        repositories: [
          new RepositoryConfigBuilder()
            .withName('api')
            .withLocalPath('/repos/api')
            .withPlatform('github')
            .build(),
        ],
        activeJobs: [
          {
            id: 'github:api:28',
            mrNumber: 28,
            project: '/repos/api',
            mrUrl: 'https://github.com/org/api/pull/28',
            status: 'running',
            startedAt: new Date(NOW.getTime() - 60_000).toISOString(),
          },
        ],
        projectStats: [],
        recentReviews: [],
      });

      expect(viewModel.activeReviews.items[0]?.mrPrefix).toBe('PR');
    });

    it('falls back to "—" elapsedLabel when startedAt is null', () => {
      const presenter = new OverviewPresenter({ now: () => NOW });

      const viewModel = presenter.present({
        repositories: [
          new RepositoryConfigBuilder()
            .withName('frontend')
            .withLocalPath('/repos/frontend')
            .build(),
        ],
        activeJobs: [
          {
            id: 'queued-job',
            mrNumber: 5,
            project: '/repos/frontend',
            mrUrl: 'https://example.com/5',
            status: 'queued',
            startedAt: null,
          },
        ],
        projectStats: [],
        recentReviews: [],
      });

      expect(viewModel.activeReviews.items[0]?.elapsedLabel).toBe('—');
    });

    it('falls back to "—" elapsedLabel when startedAt is an unparseable date string', () => {
      const presenter = new OverviewPresenter({ now: () => NOW });

      const viewModel = presenter.present({
        repositories: [
          new RepositoryConfigBuilder()
            .withName('frontend')
            .withLocalPath('/repos/frontend')
            .build(),
        ],
        activeJobs: [
          {
            id: 'broken-date-job',
            mrNumber: 9,
            project: '/repos/frontend',
            mrUrl: 'https://example.com/9',
            status: 'running',
            startedAt: 'not-a-date',
          },
        ],
        projectStats: [],
        recentReviews: [],
      });

      expect(viewModel.activeReviews.items[0]?.elapsedLabel).toBe('—');
    });

    it('falls back to "—" projectName when the job localPath matches no repository', () => {
      const presenter = new OverviewPresenter({ now: () => NOW });

      const viewModel = presenter.present({
        repositories: [],
        activeJobs: [
          {
            id: 'orphan-job',
            mrNumber: 7,
            project: '/repos/unknown',
            mrUrl: 'https://example.com/7',
            status: 'running',
            startedAt: new Date(NOW.getTime() - 60_000).toISOString(),
          },
        ],
        projectStats: [],
        recentReviews: [],
      });

      expect(viewModel.activeReviews.items[0]?.projectName).toBe('—');
      expect(viewModel.activeReviews.items[0]?.mrPrefix).toBe('MR');
    });
  });

  describe('project cards', () => {
    it('builds a card per repository with totals from projectStats and the last 10 scores as sparkline points', () => {
      const presenter = new OverviewPresenter({ now: () => NOW });
      const reviews = Array.from({ length: 12 }, (_, index) =>
        new ReviewStatsBuilder()
          .withId(`r-${index}`)
          .withTimestamp(new Date(NOW.getTime() - (12 - index) * 60_000).toISOString())
          .withMrNumber(index)
          .withVerdict(index % 2 === 0 ? 'ready' : 'changes')
          .withGrade(index % 2 === 0 ? 'B' : 'C')
          .build(),
      );

      const viewModel = presenter.present({
        repositories: [
          new RepositoryConfigBuilder()
            .withName('frontend')
            .withLocalPath('/repos/frontend')
            .build(),
        ],
        activeJobs: [],
        projectStats: [
          new ProjectStatsApiResponseBuilder()
            .withProject('frontend')
            .withPath('/repos/frontend')
            .withTotalReviews(12)
            .withReadyRate(50)
            .withReviews(reviews)
            .build(),
        ],
        recentReviews: [],
      });

      expect(viewModel.projectCards.items).toHaveLength(1);
      const card = viewModel.projectCards.items[0];
      expect(card?.projectName).toBe('frontend');
      expect(card?.projectPath).toBe('/repos/frontend');
      expect(card?.totalReviews).toBe(12);
      expect(card?.readyRateLabel).toBe('50%');
      expect(card?.sparklinePoints).toHaveLength(10);
      expect(card?.sparklinePoints[0]).toBe(3);
      expect(card?.sparklinePoints[9]).toBe(2);
      expect(card?.isEmptyHistory).toBe(false);
    });

    it('renders a card with 0 reviews, ready rate "-", and empty sparkline when a project has no history', () => {
      const presenter = new OverviewPresenter({ now: () => NOW });

      const viewModel = presenter.present({
        repositories: [
          new RepositoryConfigBuilder().withName('new-project').withLocalPath('/repos/new').build(),
        ],
        activeJobs: [],
        projectStats: [
          new ProjectStatsApiResponseBuilder()
            .withProject('new-project')
            .withPath('/repos/new')
            .withTotalReviews(0)
            .withReadyRate(null)
            .withReviews([])
            .build(),
        ],
        recentReviews: [],
      });

      const card = viewModel.projectCards.items[0];
      expect(card?.totalReviews).toBe(0);
      expect(card?.readyRateLabel).toBe('-');
      expect(card?.sparklinePoints).toEqual([]);
      expect(card?.isEmptyHistory).toBe(true);
    });

    it('still renders the card when the repository has no stats entry yet', () => {
      const presenter = new OverviewPresenter({ now: () => NOW });

      const viewModel = presenter.present({
        repositories: [
          new RepositoryConfigBuilder().withName('orphan').withLocalPath('/repos/orphan').build(),
        ],
        activeJobs: [],
        projectStats: [],
        recentReviews: [],
      });

      expect(viewModel.projectCards.items).toHaveLength(1);
      expect(viewModel.projectCards.items[0]?.totalReviews).toBe(0);
      expect(viewModel.projectCards.items[0]?.readyRateLabel).toBe('-');
    });

    it('plots the grade rank of judged reviews only in the sparkline', () => {
      const presenter = new OverviewPresenter({ now: () => NOW });

      const viewModel = presenter.present({
        repositories: [
          new RepositoryConfigBuilder()
            .withName('frontend')
            .withLocalPath('/repos/frontend')
            .build(),
        ],
        activeJobs: [],
        projectStats: [
          new ProjectStatsApiResponseBuilder()
            .withProject('frontend')
            .withPath('/repos/frontend')
            .withTotalReviews(3)
            .withReadyRate(50)
            .withReviews([
              new ReviewStatsBuilder()
                .withId('a')
                .withTimestamp('2026-05-25T11:58:00.000Z')
                .withVerdict('ready')
                .withGrade('A')
                .build(),
              new ReviewStatsBuilder()
                .withId('b')
                .withTimestamp('2026-05-25T11:59:00.000Z')
                .withScore(null)
                .build(),
              new ReviewStatsBuilder()
                .withId('c')
                .withTimestamp('2026-05-25T12:00:00.000Z')
                .withVerdict('changes')
                .withGrade('D')
                .build(),
            ])
            .build(),
        ],
        recentReviews: [],
      });

      expect(viewModel.projectCards.items[0]?.sparklinePoints).toEqual([4, 1]);
    });
  });

  describe('recent reviews feed', () => {
    it('orders entries by mtime DESC and caps the feed at 10 items', () => {
      const presenter = new OverviewPresenter({ now: () => NOW });
      const items = Array.from({ length: 12 }, (_, index) =>
        new RecentReviewFileBuilder()
          .withFilename(`2026-05-25-MR-${index}.md`)
          .withPath(`/repos/frontend/.claude/reviews/2026-05-25-MR-${index}.md`)
          .withMrNumber(String(index))
          .withMtime(new Date(NOW.getTime() - (12 - index) * 60_000).toISOString())
          .build(),
      );

      const viewModel = presenter.present({
        repositories: [
          new RepositoryConfigBuilder()
            .withName('frontend')
            .withLocalPath('/repos/frontend')
            .build(),
        ],
        activeJobs: [],
        projectStats: [],
        recentReviews: items,
      });

      expect(viewModel.recentReviewsFeed.items).toHaveLength(10);
      expect(viewModel.recentReviewsFeed.items[0]?.filename).toBe('2026-05-25-MR-11.md');
      expect(viewModel.recentReviewsFeed.items[9]?.filename).toBe('2026-05-25-MR-2.md');
    });

    it('resolves project name from the file path when it matches a configured repository localPath', () => {
      const presenter = new OverviewPresenter({ now: () => NOW });

      const viewModel = presenter.present({
        repositories: [
          new RepositoryConfigBuilder()
            .withName('frontend')
            .withLocalPath('/repos/frontend')
            .build(),
          new RepositoryConfigBuilder().withName('api').withLocalPath('/repos/api').build(),
        ],
        activeJobs: [],
        projectStats: [],
        recentReviews: [
          new RecentReviewFileBuilder()
            .withFilename('2026-05-25-MR-1.md')
            .withPath('/repos/frontend/.claude/reviews/2026-05-25-MR-1.md')
            .withMrNumber('1')
            .withMtime('2026-05-25T11:59:00.000Z')
            .build(),
          new RecentReviewFileBuilder()
            .withFilename('2026-05-25-PR-2.md')
            .withPath('/repos/api/.claude/reviews/2026-05-25-PR-2.md')
            .withMrNumber('2')
            .withType('PR')
            .withMtime('2026-05-25T11:58:00.000Z')
            .build(),
        ],
      });

      expect(viewModel.recentReviewsFeed.items[0]?.projectName).toBe('frontend');
      expect(viewModel.recentReviewsFeed.items[0]?.mrPrefix).toBe('MR');
      expect(viewModel.recentReviewsFeed.items[1]?.projectName).toBe('api');
      expect(viewModel.recentReviewsFeed.items[1]?.mrPrefix).toBe('PR');
    });

    it('falls back to "—" project name when no repository localPath matches the review file path', () => {
      const presenter = new OverviewPresenter({ now: () => NOW });

      const viewModel = presenter.present({
        repositories: [],
        activeJobs: [],
        projectStats: [],
        recentReviews: [
          new RecentReviewFileBuilder()
            .withPath('/unknown/.claude/reviews/2026-05-25-MR-1.md')
            .withMrNumber('1')
            .withMtime('2026-05-25T11:59:00.000Z')
            .build(),
        ],
        // empty repositories with one review means we still want to render
        // a row but cannot derive a project label
      });

      expect(viewModel.recentReviewsFeed.items[0]?.projectName).toBe('—');
    });
  });

  describe('headerCapacity (SPEC-186)', () => {
    it('formats label as "running / max" and marks saturation when running >= max', () => {
      const presenter = new OverviewPresenter({ now: () => NOW });

      const viewModel = presenter.present({
        repositories: [],
        activeJobs: [],
        projectStats: [],
        recentReviews: [],
        capacity: { running: 5, max: 5 },
      });

      expect(viewModel.headerCapacity.label).toBe('5 / 5');
      expect(viewModel.headerCapacity.runningCount).toBe(5);
      expect(viewModel.headerCapacity.totalCapacity).toBe(5);
      expect(viewModel.headerCapacity.isSaturated).toBe(true);
    });

    it('marks not saturated when running < max', () => {
      const presenter = new OverviewPresenter({ now: () => NOW });

      const viewModel = presenter.present({
        repositories: [],
        activeJobs: [],
        projectStats: [],
        recentReviews: [],
        capacity: { running: 3, max: 5 },
      });

      expect(viewModel.headerCapacity.label).toBe('3 / 5');
      expect(viewModel.headerCapacity.isSaturated).toBe(false);
    });

    it('defaults to "0 / 0" not saturated when capacity is not provided', () => {
      const presenter = new OverviewPresenter({ now: () => NOW });

      const viewModel = presenter.present({
        repositories: [],
        activeJobs: [],
        projectStats: [],
        recentReviews: [],
      });

      expect(viewModel.headerCapacity.label).toBe('0 / 0');
      expect(viewModel.headerCapacity.isSaturated).toBe(false);
    });
  });

  describe('externalLink propagation (SPEC-179)', () => {
    it('forwards externalLink from the input projectConfigs into the matching project card', () => {
      const presenter = new OverviewPresenter({ now: () => NOW });

      const viewModel = presenter.present({
        repositories: [
          new RepositoryConfigBuilder()
            .withName('frontend')
            .withLocalPath('/repos/frontend')
            .withPlatform('gitlab')
            .build(),
        ],
        activeJobs: [],
        projectStats: [],
        recentReviews: [],
        projectConfigs: {
          '/repos/frontend': { externalLink: 'https://notion.so/team/frontend' },
        },
      });

      expect(viewModel.projectCards.items[0]?.externalLink).toBe('https://notion.so/team/frontend');
    });

    it('omits externalLink when the projectConfigs map has no entry for the project', () => {
      const presenter = new OverviewPresenter({ now: () => NOW });

      const viewModel = presenter.present({
        repositories: [
          new RepositoryConfigBuilder()
            .withName('frontend')
            .withLocalPath('/repos/frontend')
            .withPlatform('gitlab')
            .build(),
        ],
        activeJobs: [],
        projectStats: [],
        recentReviews: [],
        projectConfigs: {},
      });

      expect(viewModel.projectCards.items[0]?.externalLink).toBeUndefined();
    });

    it('omits externalLink when projectConfigs is not provided (backward compat)', () => {
      const presenter = new OverviewPresenter({ now: () => NOW });

      const viewModel = presenter.present({
        repositories: [
          new RepositoryConfigBuilder()
            .withName('frontend')
            .withLocalPath('/repos/frontend')
            .withPlatform('gitlab')
            .build(),
        ],
        activeJobs: [],
        projectStats: [],
        recentReviews: [],
      });

      expect(viewModel.projectCards.items[0]?.externalLink).toBeUndefined();
    });

    it('forwards externalLink into a card that has a stats entry with history', () => {
      const presenter = new OverviewPresenter({ now: () => NOW });

      const viewModel = presenter.present({
        repositories: [
          new RepositoryConfigBuilder()
            .withName('frontend')
            .withLocalPath('/repos/frontend')
            .withPlatform('gitlab')
            .build(),
        ],
        activeJobs: [],
        projectStats: [
          new ProjectStatsApiResponseBuilder()
            .withProject('frontend')
            .withPath('/repos/frontend')
            .withTotalReviews(1)
            .withReadyRate(100)
            .withReviews([
              new ReviewStatsBuilder()
                .withId('r1')
                .withTimestamp('2026-05-25T11:59:00.000Z')
                .withScore(8)
                .build(),
            ])
            .build(),
        ],
        recentReviews: [],
        projectConfigs: {
          '/repos/frontend': { externalLink: 'https://notion.so/team/frontend' },
        },
      });

      const card = viewModel.projectCards.items[0];
      expect(card?.totalReviews).toBe(1);
      expect(card?.isEmptyHistory).toBe(false);
      expect(card?.externalLink).toBe('https://notion.so/team/frontend');
    });

    it('omits externalLink when the projectConfigs entry holds an empty string', () => {
      const presenter = new OverviewPresenter({ now: () => NOW });

      const viewModel = presenter.present({
        repositories: [
          new RepositoryConfigBuilder()
            .withName('frontend')
            .withLocalPath('/repos/frontend')
            .withPlatform('gitlab')
            .build(),
        ],
        activeJobs: [],
        projectStats: [],
        recentReviews: [],
        projectConfigs: {
          '/repos/frontend': { externalLink: '' },
        },
      });

      expect(viewModel.projectCards.items[0]?.externalLink).toBeUndefined();
    });
  });

  describe('recent review title fallback', () => {
    it('falls back to an empty title when the review file has no title', () => {
      const presenter = new OverviewPresenter({ now: () => NOW });

      const viewModel = presenter.present({
        repositories: [
          new RepositoryConfigBuilder()
            .withName('frontend')
            .withLocalPath('/repos/frontend')
            .build(),
        ],
        activeJobs: [],
        projectStats: [],
        recentReviews: [
          new RecentReviewFileBuilder()
            .withPath('/repos/frontend/.claude/reviews/2026-05-25-MR-1.md')
            .withMrNumber('1')
            .withMtime('2026-05-25T11:59:00.000Z')
            .withoutTitle()
            .build(),
        ],
      });

      expect(viewModel.recentReviewsFeed.items[0]?.title).toBe('');
    });
  });
});
