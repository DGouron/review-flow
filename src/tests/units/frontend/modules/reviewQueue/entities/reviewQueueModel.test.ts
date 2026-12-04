import {
  collectQueueRows,
  lastActivityOf,
} from '@/frontend/modules/reviewQueue/entities/queueRows.js';
import type {
  MergeRequestTracking,
  PendingReview,
  QueueJob,
  SizeBlock,
} from '@/frontend/modules/reviewQueue/entities/queueSources.js';
import { EMPTY_TRACKING } from '@/frontend/modules/reviewQueue/entities/queueSources.js';
import type { QueueFilters } from '@/frontend/modules/reviewQueue/entities/reviewQueueModel.js';
import {
  buildReviewQueueModel,
  matchesSearchQuery,
  parseQueueDensity,
  parseQueueSortOrder,
} from '@/frontend/modules/reviewQueue/entities/reviewQueueModel.js';
import { QueueJobBuilder } from '@/tests/builders/frontend/queueJob.builder.js';
import { TrackedMergeRequestBuilder } from '@/tests/builders/frontend/trackedMergeRequest.builder.js';

const NOW = Date.parse('2026-12-02T10:00:00.000Z');
const PROJECT = '/repos/api';

type Sources = {
  tracking?: Partial<MergeRequestTracking>;
  pendingReviews?: readonly PendingReview[];
  sizeBlocks?: readonly SizeBlock[];
  activeJobs?: readonly QueueJob[];
};

function rowsOf(sources: Sources) {
  return collectQueueRows({
    tracking: { ...EMPTY_TRACKING, ...sources.tracking },
    pendingReviews: sources.pendingReviews ?? [],
    sizeBlocks: sources.sizeBlocks ?? [],
    activeJobs: sources.activeJobs ?? [],
    projectPath: PROJECT,
    projectAliases: ['acme/api'],
    nowMilliseconds: NOW,
  });
}

function modelOf(sources: Sources, filters: Partial<QueueFilters> = {}) {
  return buildReviewQueueModel({
    rows: rowsOf(sources),
    filters: {
      activeLane: 'approve',
      authorFilter: null,
      sortBy: 'sla-urgency',
      slaBreachOnly: false,
      searchQuery: '',
      density: 'compact',
      page: 1,
      ...filters,
    },
    dormantThresholdDays: sources.tracking?.dormantThresholdDays ?? 30,
    reviewSla: { targetHours: 24, warningPercent: 75 },
    nowMilliseconds: NOW,
  });
}

const pending: PendingReview = {
  identifier: 'p-21',
  projectPath: 'acme/api',
  mrNumber: 21,
  platform: 'gitlab',
  title: 'fix(auth): refresh',
  url: 'https://gitlab.example.com/acme/api/-/merge_requests/21',
  createdAt: '2026-12-02T09:00:00.000Z',
};

const block: SizeBlock = {
  mrId: 'gitlab-acme/api-30',
  mrNumber: 30,
  platform: 'gitlab',
  title: 'refactor: split billing',
  url: null,
  author: null,
  projectPath: PROJECT,
  countedLines: 1800,
  budget: 600,
  blockedAt: '2026-12-02T09:30:00.000Z',
};

describe('review queue rows', () => {
  it('puts each merge request in the lane of the actor who must act', () => {
    const rows = rowsOf({
      tracking: {
        pendingFix: [
          new TrackedMergeRequestBuilder().withMergeRequest(1).withThreads(2, 3).build(),
        ],
        pendingApproval: [new TrackedMergeRequestBuilder().withMergeRequest(2).build()],
        parked: [
          new TrackedMergeRequestBuilder()
            .withMergeRequest(3)
            .parkedAt('2026-12-01T00:00:00Z')
            .build(),
        ],
      },
      pendingReviews: [pending],
      sizeBlocks: [block],
      activeJobs: [new QueueJobBuilder().build()],
    });

    expect(rows.map((row) => [row.mrNumber, row.lane])).toEqual([
      [2, 'approve'],
      [1, 'fix'],
      [3, 'parked'],
      [21, 'pending'],
      [30, 'oversized'],
      [14, 'review'],
    ]);
    expect(rows.find((row) => row.lane === 'fix')?.reason).toEqual({
      kind: 'openThreads',
      count: 2,
    });
    expect(rows.find((row) => row.lane === 'oversized')?.reason).toEqual({
      kind: 'sizeBlocked',
      lines: 1800,
      budget: 600,
    });
  });

  it('shows a merge request handled by a job, a pending review or a size block only there', () => {
    const tracked = [12, 21, 30].map((mrNumber) =>
      new TrackedMergeRequestBuilder().withMergeRequest(mrNumber).build(),
    );
    const rows = rowsOf({
      tracking: { pendingFix: tracked },
      pendingReviews: [pending],
      sizeBlocks: [block],
      activeJobs: [new QueueJobBuilder().withMergeRequest(12).running().build()],
    });

    expect(rows.map((row) => row.lane).sort()).toEqual(['oversized', 'pending', 'review']);
    expect(rows.find((row) => row.lane === 'review')).toMatchObject({
      id: 'gitlab-acme/api-12',
      sourceLane: 'fix',
      jobStatus: 'running',
      reason: { kind: 'reviewRunning' },
    });
  });

  it('moves a merge request idle beyond the threshold to the dormant lane, out of the SLA', () => {
    const rows = rowsOf({
      tracking: {
        dormantThresholdDays: 10,
        pendingFix: [
          new TrackedMergeRequestBuilder().createdAt('2026-11-20T10:00:00.000Z').build(),
        ],
      },
    });

    expect(rows[0]).toMatchObject({
      lane: 'dormant',
      idleDays: 12,
      sla: null,
      reason: { kind: 'dormantChanges' },
    });
  });

  it('ignores the jobs and pending reviews of another project', () => {
    const rows = rowsOf({
      pendingReviews: [{ ...pending, projectPath: 'acme/web' }],
      activeJobs: [new QueueJobBuilder().inProject('acme/web').build()],
      sizeBlocks: [{ ...block, projectPath: '/repos/web' }],
    });

    expect(rows).toEqual([]);
  });

  it('shows the GitHub pull request author of an untracked job, never a GitLab one', () => {
    const rows = rowsOf({
      activeJobs: [
        new QueueJobBuilder().withMergeRequest(5).onGithub('carol').build(),
        new QueueJobBuilder().withMergeRequest(6).build(),
      ],
    });

    expect(rows.map((row) => row.author?.username ?? null)).toEqual(['carol', null]);
    expect(rows[0].prefix).toBe('#');
  });

  it('measures the activity from the latest of creation, push, review and approval', () => {
    const mergeRequest = new TrackedMergeRequestBuilder()
      .createdAt('2026-11-01T00:00:00.000Z')
      .pushedAt('2026-12-01T00:00:00.000Z')
      .build();

    expect(lastActivityOf(mergeRequest)).toBe('2026-12-01T00:00:00.000Z');
    expect(lastActivityOf({ ...mergeRequest, createdAt: null, lastPushAt: null })).toBeNull();
  });

  it('says why a pull request waits for approval', () => {
    const rows = rowsOf({
      tracking: {
        pendingApproval: [
          new TrackedMergeRequestBuilder().withMergeRequest(1).withWarnings(2).build(),
          new TrackedMergeRequestBuilder().withMergeRequest(2).withThreads(0, 4).build(),
          new TrackedMergeRequestBuilder().withMergeRequest(3).build(),
        ],
        pendingFix: [new TrackedMergeRequestBuilder().withMergeRequest(4).build()],
      },
    });

    expect(rows.map((row) => row.reason)).toEqual([
      { kind: 'warningsLeft', count: 2 },
      { kind: 'allResolved' },
      { kind: 'noFinding' },
      { kind: 'changesRequested' },
    ]);
  });
});

describe('review queue model', () => {
  const approvals = [
    new TrackedMergeRequestBuilder()
      .withMergeRequest(1)
      .createdAt('2026-12-02T08:00:00.000Z')
      .build(),
    new TrackedMergeRequestBuilder()
      .withMergeRequest(2)
      .byAuthor('bob')
      .titled('docs(readme): rewrite')
      .createdAt('2026-12-01T06:00:00.000Z')
      .build(),
  ];

  it('counts every lane after the author filter and lists every author with their count', () => {
    const model = modelOf({ tracking: { pendingApproval: approvals } }, { authorFilter: 'bob' });

    expect(model.lanes.find((lane) => lane.lane === 'approve')?.count).toBe(1);
    expect(model.visibleCount).toBe(1);
    expect(model.authors).toEqual([
      { username: 'alice', label: 'Alice Martin', count: 1 },
      { username: 'bob', label: 'bob', count: 1 },
    ]);
  });

  it('orders the active lanes by SLA urgency, oldest or newest', () => {
    const tracking = { pendingApproval: approvals };

    expect(modelOf({ tracking }).rows.map((row) => row.mrNumber)).toEqual([2, 1]);
    expect(modelOf({ tracking }, { sortBy: 'newest' }).rows.map((row) => row.mrNumber)).toEqual([
      1, 2,
    ]);
    expect(modelOf({ tracking }, { sortBy: 'oldest' }).rows.map((row) => row.mrNumber)).toEqual([
      2, 1,
    ]);
  });

  it('counts the breached rows of the lane and filters them on demand', () => {
    const tracking = { pendingApproval: approvals };

    expect(modelOf({ tracking }).laneSlaBreachCount).toBe(1);
    expect(modelOf({ tracking }, { slaBreachOnly: true }).rows.map((row) => row.mrNumber)).toEqual([
      2,
    ]);
  });

  it('counts the breached rows of every active lane whatever the filters', () => {
    const lateFix = new TrackedMergeRequestBuilder()
      .withMergeRequest(3)
      .createdAt('2026-12-01T04:00:00.000Z')
      .build();
    const tracking = { pendingApproval: approvals, pendingFix: [lateFix] };

    const model = modelOf({ tracking }, { activeLane: 'dormant', authorFilter: 'alice' });

    expect(model.totalSlaBreachCount).toBe(2);
  });

  it('pages the rows by density and clamps the page', () => {
    const many = Array.from({ length: 20 }, (_, index) =>
      new TrackedMergeRequestBuilder().withMergeRequest(100 + index).build(),
    );

    const model = modelOf({ tracking: { pendingApproval: many } }, { page: 9 });
    const comfortable = modelOf(
      { tracking: { pendingApproval: many } },
      { density: 'comfortable' },
    );

    expect(model).toMatchObject({ totalPages: 2, pageStart: 19, pageEnd: 20 });
    expect(model.filters.page).toBe(2);
    expect(comfortable.pageRows).toHaveLength(11);
  });

  it('flags authors with five dormant pull requests or more, most first', () => {
    const dormant = (author: string, count: number) =>
      Array.from({ length: count }, (_, index) =>
        new TrackedMergeRequestBuilder()
          .withMergeRequest(author.length * 100 + index)
          .byAuthor(author)
          .createdAt('2026-09-01T00:00:00.000Z')
          .build(),
      );
    const model = modelOf(
      {
        tracking: {
          pendingApproval: [...dormant('bob', 5), ...dormant('carol', 6), ...dormant('dan', 2)],
        },
      },
      { activeLane: 'dormant' },
    );

    expect(model.dormantConcentrations.map((entry) => [entry.author, entry.count])).toEqual([
      ['carol', 6],
      ['bob', 5],
    ]);
    expect(model.dormantIds).toHaveLength(13);
    expect(model.rows[0].idleDays).toBeGreaterThan(30);
  });

  it('searches the number, its prefix, the subject, the title and the scope', () => {
    const [row] = rowsOf({ tracking: { pendingApproval: [approvals[1]] } });

    expect(matchesSearchQuery(row, '!2')).toBe(true);
    expect(matchesSearchQuery(row, 'readme')).toBe(true);
    expect(matchesSearchQuery(row, 'billing')).toBe(false);
  });

  it('parses the sort order and the density', () => {
    expect(parseQueueSortOrder('oldest')).toBe('oldest');
    expect(parseQueueSortOrder('random')).toBeNull();
    expect(parseQueueDensity('comfortable')).toBe('comfortable');
    expect(parseQueueDensity('huge')).toBe('compact');
  });
});
