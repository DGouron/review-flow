import type { GitHubPullRequestEvent } from '@/modules/platform-integration/interface-adapters/controllers/webhook/eventFilter.js';
import { EntityBuilder } from '@/tests/builders/entityBuilder.js';

export class GitHubPullRequestEventBuilder extends EntityBuilder<
  GitHubPullRequestEvent,
  GitHubPullRequestEvent
> {
  constructor() {
    super({
      action: 'opened',
      number: 123,
      pull_request: {
        number: 123,
        title: 'Test PR',
        body: 'Test description',
        state: 'open',
        draft: false,
        html_url: 'https://github.com/test-owner/test-repo/pull/123',
        head: {
          ref: 'feature/test',
        },
        base: {
          ref: 'main',
        },
        requested_reviewers: [],
        assignees: [],
      },
      repository: {
        full_name: 'test-owner/test-repo',
        html_url: 'https://github.com/test-owner/test-repo',
        clone_url: 'https://github.com/test-owner/test-repo.git',
      },
      sender: {
        login: 'developer',
      },
    });
  }

  withAction(action: GitHubPullRequestEvent['action']): this {
    this.props.action = action;
    return this;
  }

  withNumber(number: number): this {
    this.props.number = number;
    return this;
  }

  withPullRequest(pullRequest: Partial<GitHubPullRequestEvent['pull_request']>): this {
    this.props.pull_request = { ...this.props.pull_request, ...structuredClone(pullRequest) };
    return this;
  }

  withRequestedReviewer(requestedReviewer: GitHubPullRequestEvent['requested_reviewer']): this {
    this.props.requested_reviewer = structuredClone(requestedReviewer);
    return this;
  }

  withReviewRequestedFrom(reviewerLogin: string): this {
    this.props.action = 'review_requested';
    this.props.requested_reviewer = { login: reviewerLogin };
    this.props.pull_request.requested_reviewers = [{ login: reviewerLogin }];
    return this;
  }

  withDraftPullRequest(): this {
    this.props.pull_request.draft = true;
    return this;
  }

  withClosedPullRequest(): this {
    this.props.action = 'closed';
    this.props.pull_request.state = 'closed';
    return this;
  }

  withMergedPullRequest(): this {
    this.withClosedPullRequest();
    this.props.pull_request.merged = true;
    return this;
  }

  withLabel(labelName: string): this {
    this.props.action = 'labeled';
    this.props.label = { name: labelName };
    return this;
  }

  withSynchronizeAction(): this {
    this.props.action = 'synchronize';
    this.props.pull_request.state = 'open';
    this.props.pull_request.draft = false;
    return this;
  }

  build(): GitHubPullRequestEvent {
    return structuredClone(this.props);
  }
}
