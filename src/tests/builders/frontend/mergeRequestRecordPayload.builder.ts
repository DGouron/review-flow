import { EntityBuilder } from '@/tests/builders/entityBuilder.js';

export type ReviewEventRecordPayload = {
  type: string;
  timestamp: string;
  verdict?: string;
  grade?: string;
  blocking?: number;
  warnings?: number;
  diffStats?: { commitsCount: number; additions: number; deletions: number };
};

export type MergeRequestRecordPayload = {
  id: string;
  mrNumber: number;
  project: string;
  title: string;
  url: string;
  platform: string;
  assignment: { username: string; displayName?: string } | null;
  sourceBranch: string;
  targetBranch: string;
  totalReviews: number;
  totalFollowups: number;
  totalBlocking: number;
  totalWarnings: number;
  openThreads: number;
  autoFollowup: boolean;
  totalDurationMs: number;
  createdAt: string;
  lastReviewAt: string | null;
  reviews: ReviewEventRecordPayload[];
};

/**
 * A tracked merge request record of `/api/mr-tracking` with the fields the PR detail panel and the
 * merge request sheet read (assignment, branches, totals, reviews with diffs).
 */
export class MergeRequestRecordPayloadBuilder extends EntityBuilder<
  MergeRequestRecordPayload,
  MergeRequestRecordPayload
> {
  constructor() {
    super({
      id: 'gitlab-acme/api-42',
      mrNumber: 42,
      project: 'acme/api',
      title: 'feat(api): add login',
      url: 'https://gitlab.example.com/acme/api/-/merge_requests/42',
      platform: 'gitlab',
      assignment: { username: 'bob', displayName: 'Bob Stone' },
      sourceBranch: 'feat/login',
      targetBranch: 'main',
      totalReviews: 2,
      totalFollowups: 1,
      totalBlocking: 1,
      totalWarnings: 0,
      openThreads: 1,
      autoFollowup: true,
      totalDurationMs: 125_000,
      createdAt: '2026-11-20T08:00:00.000Z',
      lastReviewAt: '2026-12-02T09:30:00.000Z',
      reviews: [
        {
          type: 'review',
          timestamp: '2026-12-01T09:00:00.000Z',
          verdict: 'changes',
          grade: 'D',
          blocking: 1,
          diffStats: { commitsCount: 3, additions: 120, deletions: 15 },
        },
        {
          type: 'followup',
          timestamp: '2026-12-02T09:30:00.000Z',
          verdict: 'ready',
          grade: 'B',
          blocking: 0,
        },
      ],
    });
  }

  withNumber(mrNumber: number): this {
    this.props.mrNumber = mrNumber;
    this.props.id = `gitlab-acme/api-${mrNumber}`;
    return this;
  }

  withWarnings(count: number): this {
    this.props.totalWarnings = count;
    return this;
  }

  withBlocking(count: number): this {
    this.props.totalBlocking = count;
    return this;
  }

  withOpenThreads(count: number): this {
    this.props.openThreads = count;
    return this;
  }

  withoutAutoFollowup(): this {
    this.props.autoFollowup = false;
    return this;
  }

  withoutAssignment(): this {
    this.props.assignment = null;
    return this;
  }

  onGithub(): this {
    this.props.platform = 'github';
    return this;
  }

  withReviews(...reviews: ReviewEventRecordPayload[]): this {
    this.props.reviews = structuredClone(reviews);
    return this;
  }

  build(): MergeRequestRecordPayload {
    return structuredClone(this.props);
  }
}
