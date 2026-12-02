import type { TrackedMergeRequest } from '@/frontend/modules/reviewQueue/entities/queueSources.js';
import type { Mutable } from '@/tests/builders/entityBuilder.js';
import { EntityBuilder } from '@/tests/builders/entityBuilder.js';

/** A tracked merge request as the review queue reads it. */
export class TrackedMergeRequestBuilder extends EntityBuilder<
  Mutable<TrackedMergeRequest>,
  TrackedMergeRequest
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
      outcome: { verdict: null, grade: null },
      record: { id: 'gitlab-acme/api-12' },
    });
  }

  withMergeRequest(mrNumber: number): this {
    this.props.mrNumber = mrNumber;
    this.props.id = `gitlab-acme/api-${mrNumber}`;
    this.props.record = { id: this.props.id };
    return this;
  }

  titled(title: string): this {
    this.props.title = title;
    return this;
  }

  byAuthor(username: string, displayName: string | null = null): this {
    this.props.author = { username, displayName };
    return this;
  }

  withoutAuthor(): this {
    this.props.author = null;
    return this;
  }

  inProject(project: string | null): this {
    this.props.project = project;
    return this;
  }

  createdAt(createdAt: string): this {
    this.props.createdAt = createdAt;
    return this;
  }

  pushedAt(lastPushAt: string): this {
    this.props.lastPushAt = lastPushAt;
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

  graded(grade: 'A' | 'B' | 'C' | 'D' | 'E', verdict: 'ready' | 'changes'): this {
    this.props.outcome = { grade, verdict };
    return this;
  }

  build(): TrackedMergeRequest {
    return structuredClone(this.props);
  }
}
