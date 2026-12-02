import type { QueueJob } from '@/frontend/modules/reviewQueue/entities/queueSources.js';
import type { Mutable } from '@/tests/builders/entityBuilder.js';
import { EntityBuilder } from '@/tests/builders/entityBuilder.js';

/** An active review job as the review queue reads it. */
export class QueueJobBuilder extends EntityBuilder<Mutable<QueueJob>, QueueJob> {
  constructor() {
    super({
      id: 'gitlab-acme/api-14',
      mrNumber: 14,
      project: 'acme/api',
      platform: null,
      title: 'feat(queue): live banners',
      url: 'https://gitlab.example.com/acme/api/-/merge_requests/14',
      isQueued: true,
      isRunning: false,
      isFollowup: false,
      startedAt: null,
      author: null,
      steps: [],
    });
  }

  withMergeRequest(mrNumber: number): this {
    this.props.mrNumber = mrNumber;
    this.props.id = `gitlab-acme/api-${mrNumber}`;
    return this;
  }

  onGithub(author: string | null = null): this {
    this.props.id = `github-acme/api-${this.props.mrNumber}`;
    this.props.author = author ? { username: author, displayName: null } : null;
    return this;
  }

  inProject(project: string): this {
    this.props.project = project;
    return this;
  }

  running(startedAt = '2026-12-02T09:58:00.000Z'): this {
    this.props.isQueued = false;
    this.props.isRunning = true;
    this.props.startedAt = startedAt;
    return this;
  }

  followup(): this {
    this.props.isFollowup = true;
    return this;
  }

  withSteps(steps: QueueJob['steps']): this {
    this.props.steps = steps.map((step) => ({ ...step }));
    return this;
  }

  build(): QueueJob {
    return structuredClone(this.props);
  }
}
