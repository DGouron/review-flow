import type { NotifiedReview } from '@/frontend/modules/notifications/entities/reviewNotification.js';
import type { Mutable } from '@/tests/builders/entityBuilder.js';
import { EntityBuilder } from '@/tests/builders/entityBuilder.js';

export class NotifiedReviewBuilder extends EntityBuilder<Mutable<NotifiedReview>, NotifiedReview> {
  constructor() {
    super({
      identifier: 'gitlab-acme/api-42',
      status: 'queued',
      jobType: 'review',
      typeMarker: 'review',
      timeMarker: '',
      mrNumber: 42,
      mrUrl: 'https://gitlab.example.com/acme/api/-/merge_requests/42',
      authorName: null,
      title: 'feat(api): add rate limiting',
      projectShortName: 'api',
      size: null,
      platform: 'gitlab',
    });
  }

  withIdentifier(identifier: string): this {
    this.props.identifier = identifier;
    return this;
  }

  running(): this {
    this.props.status = 'running';
    return this;
  }

  followup(): this {
    this.props.jobType = 'followup';
    this.props.typeMarker = 'followup';
    return this;
  }

  completedAt(timeMarker: string): this {
    this.props.status = 'completed';
    this.props.timeMarker = timeMarker;
    return this;
  }

  failed(): this {
    this.props.status = 'failed';
    this.props.timeMarker = '2026-12-02T10:05:00.000Z';
    return this;
  }

  onGithub(mrNumber: number): this {
    this.props.platform = 'github';
    this.props.mrNumber = mrNumber;
    this.props.identifier = `github-acme/web-${mrNumber}`;
    return this;
  }

  byAuthor(name: string): this {
    this.props.authorName = name;
    return this;
  }

  withSize(additions: number | null, deletions: number | null, filesChanged: number | null): this {
    this.props.size = { additions, deletions, filesChanged };
    return this;
  }

  withoutMergeRequestNumber(): this {
    this.props.mrNumber = null;
    return this;
  }

  build(): NotifiedReview {
    return structuredClone(this.props);
  }
}
