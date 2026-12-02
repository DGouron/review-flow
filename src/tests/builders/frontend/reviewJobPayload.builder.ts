import { EntityBuilder } from '@/tests/builders/entityBuilder.js';

type ReviewJobPayload = {
  id: string;
  status: string;
  jobType: string;
  mrNumber: number;
  title: string;
  project: string;
  mrUrl: string;
  startedAt?: string;
  completedAt?: string;
  type?: string;
  author?: { username: string; displayName?: string };
  sizeMetrics?: { additions?: number; deletions?: number; filesChanged?: number };
  progress?: unknown;
};

/** One review job of `/api/status` (`jobs.active` / `jobs.recent`) or of a realtime `state`. */
export class ReviewJobPayloadBuilder extends EntityBuilder<ReviewJobPayload, ReviewJobPayload> {
  constructor() {
    super({
      id: 'gitlab-acme/api-42',
      status: 'queued',
      jobType: 'review',
      mrNumber: 42,
      title: 'feat(api): add rate limiting',
      project: 'acme/api',
      mrUrl: 'https://gitlab.example.com/acme/api/-/merge_requests/42',
    });
  }

  withMergeRequest(mrNumber: number): this {
    this.props.mrNumber = mrNumber;
    this.props.id = `gitlab-acme/api-${mrNumber}`;
    this.props.mrUrl = `https://gitlab.example.com/acme/api/-/merge_requests/${mrNumber}`;
    return this;
  }

  onGithub(): this {
    this.props.id = `github-acme/api-${this.props.mrNumber}`;
    return this;
  }

  running(): this {
    this.props.status = 'running';
    this.props.startedAt = '2026-12-02T09:58:00.000Z';
    return this;
  }

  followup(): this {
    this.props.jobType = 'followup';
    return this;
  }

  completed(completedAt = '2026-12-02T10:05:00.000Z'): this {
    this.props.status = 'completed';
    this.props.completedAt = completedAt;
    this.props.type = this.props.jobType;
    return this;
  }

  failed(): this {
    this.completed();
    this.props.status = 'failed';
    return this;
  }

  byAuthor(username: string, displayName?: string): this {
    this.props.author = displayName ? { username, displayName } : { username };
    return this;
  }

  withSize(additions: number, deletions: number, filesChanged: number): this {
    this.props.sizeMetrics = { additions, deletions, filesChanged };
    return this;
  }

  withAgents(agents: { name: string; status: string }[]): this {
    this.props.progress = { agents: agents.map((agent) => ({ ...agent })) };
    return this;
  }

  withTitle(title: string): this {
    this.props.title = title;
    return this;
  }

  build(): ReviewJobPayload {
    return structuredClone(this.props);
  }
}
