import { EntityBuilder } from '@/tests/builders/entityBuilder.js';

type GitHubCommentData = {
  author: string | null;
  body: string;
  createdAt: string;
};

type GitHubThreadData = {
  id: string;
  isResolved: boolean;
  path: string | null;
  line: number | null;
  body: string;
  comments?: GitHubCommentData[];
};

type GitHubPullRequestData = {
  base: { sha: string };
  head: { sha: string };
};

type GitHubPullRequestOverviewData = {
  number: number;
  title: string;
  body: string | null;
  state: string;
  head: { sha: string; ref: string };
};

function toCommentNodes(thread: GitHubThreadData): unknown[] {
  const comments = thread.comments ?? [
    { author: 'maintainer', body: thread.body, createdAt: '2026-08-01T10:00:00Z' },
  ];

  return comments.map((comment) => ({
    author: comment.author === null ? null : { login: comment.author },
    body: comment.body,
    createdAt: comment.createdAt,
  }));
}

/** Raw `gh api` JSON of a pull request's base and head commits. */
export class GitHubPullRequestResponseBuilder extends EntityBuilder<GitHubPullRequestData, string> {
  constructor() {
    super({ base: { sha: 'base111' }, head: { sha: 'head111' } });
  }

  withBase(base: GitHubPullRequestData['base']): this {
    this.props.base = { ...base };
    return this;
  }

  withHead(head: GitHubPullRequestData['head']): this {
    this.props.head = { ...head };
    return this;
  }

  build(): string {
    return JSON.stringify(this.props);
  }
}

/** Raw `gh api` JSON of a pull request's title, body and head. */
export class GitHubPullRequestOverviewResponseBuilder extends EntityBuilder<
  GitHubPullRequestOverviewData,
  string
> {
  constructor() {
    super({
      number: 42,
      title: 'Add VAT to invoices',
      body: 'Invoices must show VAT per line.',
      state: 'open',
      head: { sha: 'aaa111', ref: 'feature/vat' },
    });
  }

  withTitle(title: string): this {
    this.props.title = title;
    return this;
  }

  withBody(body: string | null): this {
    this.props.body = body;
    return this;
  }

  withHeadSha(headSha: string): this {
    this.props.head.sha = headSha;
    return this;
  }

  build(): string {
    return JSON.stringify(this.props);
  }
}

/** Raw GraphQL JSON of a pull request's review threads. */
export class GitHubReviewThreadsResponseBuilder extends EntityBuilder<
  { threads: GitHubThreadData[] },
  string
> {
  constructor() {
    super({ threads: [] });
  }

  withThreads(threads: GitHubThreadData[]): this {
    this.props.threads = structuredClone(threads);
    return this;
  }

  build(): string {
    return JSON.stringify({
      data: {
        repository: {
          pullRequest: {
            reviewThreads: {
              nodes: this.props.threads.map((thread) => ({
                id: thread.id,
                isResolved: thread.isResolved,
                path: thread.path,
                line: thread.line,
                comments: { nodes: toCommentNodes(thread) },
              })),
            },
          },
        },
      },
    });
  }
}
