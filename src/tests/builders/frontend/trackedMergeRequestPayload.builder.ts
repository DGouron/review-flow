import { EntityBuilder } from '@/tests/builders/entityBuilder.js';

type ReviewEventPayload = {
  verdict?: string | null;
  grade?: string | null;
  score?: number;
  blocking?: number;
  warnings?: number;
  suggestions?: number;
};

export type TrackedMergeRequestPayload = {
  id: string;
  mrNumber: number;
  project: string;
  title: string;
  url: string;
  platform: string;
  author: { username: string; displayName?: string } | null;
  openThreads: number;
  totalThreads: number;
  totalWarnings: number;
  createdAt: string;
  lastPushAt: string | null;
  lastReviewAt: string | null;
  approvedAt: string | null;
  parkedAt: string | null;
  reviews: ReviewEventPayload[];
};

/** One merge request of `/api/mr-tracking` (`pendingFix`, `pendingApproval` or `parked`). */
export class TrackedMergeRequestPayloadBuilder extends EntityBuilder<
  TrackedMergeRequestPayload,
  TrackedMergeRequestPayload
> {
  constructor() {
    super({
      id: 'gitlab-acme/api-12',
      mrNumber: 12,
      project: 'acme/api',
      title: 'feat(api): add rate limiting',
      url: 'https://gitlab.example.com/acme/api/-/merge_requests/12',
      platform: 'gitlab',
      author: { username: 'alice', displayName: 'Alice Martin' },
      openThreads: 0,
      totalThreads: 0,
      totalWarnings: 0,
      createdAt: '2026-12-02T08:00:00.000Z',
      lastPushAt: null,
      lastReviewAt: null,
      approvedAt: null,
      parkedAt: null,
      reviews: [],
    });
  }

  withMergeRequest(mrNumber: number): this {
    this.props.mrNumber = mrNumber;
    this.props.id = `gitlab-acme/api-${mrNumber}`;
    this.props.url = `https://gitlab.example.com/acme/api/-/merge_requests/${mrNumber}`;
    return this;
  }

  titled(title: string): this {
    this.props.title = title;
    return this;
  }

  byAuthor(username: string): this {
    this.props.author = { username };
    return this;
  }

  withoutAuthor(): this {
    this.props.author = null;
    return this;
  }

  createdAt(createdAt: string): this {
    this.props.createdAt = createdAt;
    return this;
  }

  withThreads(open: number, total: number): this {
    this.props.openThreads = open;
    this.props.totalThreads = total;
    return this;
  }

  withWarnings(count: number): this {
    this.props.totalWarnings = count;
    return this;
  }

  parkedAt(parkedAt: string): this {
    this.props.parkedAt = parkedAt;
    return this;
  }

  graded(grade: string, verdict: string): this {
    this.props.reviews = [{ grade, verdict }];
    return this;
  }

  build(): TrackedMergeRequestPayload {
    return structuredClone(this.props);
  }
}
