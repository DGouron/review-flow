import type { PullRequestRow, QueueLane } from '@/frontend/shared/pullRequest/pullRequestRow.js';
import type { ReviewSlaStatus } from '@/frontend/shared/reviewSla/reviewSla.js';
import type { Mutable } from '@/tests/builders/entityBuilder.js';
import { EntityBuilder } from '@/tests/builders/entityBuilder.js';

/** A review queue row as the queue hands it to the PR detail panel. */
export class PullRequestRowBuilder extends EntityBuilder<Mutable<PullRequestRow>, PullRequestRow> {
  constructor() {
    super({
      id: 'gitlab-acme/api-42',
      lane: 'approve',
      sourceLane: 'approve',
      mrNumber: 42,
      platform: 'gitlab',
      prefix: '!',
      rawTitle: 'feat(api): add login',
      subject: 'add login',
      scope: 'api',
      breaking: false,
      url: 'https://gitlab.example.com/acme/api/-/merge_requests/42',
      author: { username: 'alice', label: 'Alice Martin', initials: 'AM' },
      reason: { kind: 'noFinding' },
      threads: { open: 1, total: 3 },
      lastActivity: '2026-11-30T10:00:00.000Z',
      idleDays: 2,
      sla: null,
      parkedAt: null,
      outcome: { verdict: 'ready', grade: 'A' },
      jobId: null,
      jobStatus: null,
      pendingId: null,
    });
  }

  withNumber(mrNumber: number): this {
    this.props.mrNumber = mrNumber;
    this.props.id = `gitlab-acme/api-${mrNumber}`;
    return this;
  }

  inLane(lane: QueueLane): this {
    this.props.lane = lane;
    this.props.sourceLane = lane;
    return this;
  }

  onGithub(): this {
    this.props.platform = 'github';
    this.props.prefix = '#';
    return this;
  }

  withoutScope(): this {
    this.props.scope = null;
    return this;
  }

  withoutAuthor(): this {
    this.props.author = null;
    return this;
  }

  withoutVerdict(): this {
    this.props.outcome = { verdict: null, grade: null };
    return this;
  }

  idleFor(days: number): this {
    this.props.idleDays = days;
    return this;
  }

  withSla(sla: ReviewSlaStatus): this {
    this.props.sla = { ...sla };
    return this;
  }

  withJob(jobId: string): this {
    this.props.jobId = jobId;
    return this;
  }

  build(): PullRequestRow {
    return structuredClone(this.props);
  }
}
