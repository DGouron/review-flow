import type {
  GitHubPullRequestEvent,
  GitLabMergeRequestEvent,
} from '@/modules/platform-integration/interface-adapters/controllers/webhook/eventFilter.js';
import { EntityBuilder } from '@/tests/builders/entityBuilder.js';

/** A GitLab merge request webhook in which Claude is already a reviewer. */
export class WebhookMergeRequestEventBuilder extends EntityBuilder<
  GitLabMergeRequestEvent,
  GitLabMergeRequestEvent
> {
  constructor() {
    super({
      object_kind: 'merge_request',
      event_type: 'merge_request',
      user: {
        username: 'author',
        name: 'Author Name',
      },
      project: {
        id: 123,
        name: 'my-project',
        path_with_namespace: 'my-org/my-project',
        web_url: 'https://gitlab.com/my-org/my-project',
        git_http_url: 'https://gitlab.com/my-org/my-project.git',
      },
      object_attributes: {
        iid: 42,
        title: 'feat: add new feature',
        description: 'This is a description',
        state: 'opened',
        action: 'update',
        source_branch: 'feature/new-feature',
        target_branch: 'main',
        url: 'https://gitlab.com/my-org/my-project/-/merge_requests/42',
        draft: false,
      },
      reviewers: [{ username: 'claude', name: 'Claude' }],
      changes: undefined,
    });
  }

  withObjectAttributes(
    objectAttributes: Partial<GitLabMergeRequestEvent['object_attributes']>,
  ): this {
    this.props.object_attributes = {
      ...this.props.object_attributes,
      ...structuredClone(objectAttributes),
    };
    return this;
  }

  withReviewers(reviewers: GitLabMergeRequestEvent['reviewers']): this {
    this.props.reviewers = structuredClone(reviewers);
    return this;
  }

  build(): GitLabMergeRequestEvent {
    return structuredClone(this.props);
  }
}

/** A GitHub pull request webhook requesting a review from Claude. */
export class WebhookPullRequestEventBuilder extends EntityBuilder<
  GitHubPullRequestEvent,
  GitHubPullRequestEvent
> {
  constructor() {
    super({
      action: 'review_requested',
      number: 123,
      pull_request: {
        number: 123,
        title: 'fix: bug fix',
        body: 'Fixes the bug',
        state: 'open',
        draft: false,
        html_url: 'https://github.com/my-org/my-project/pull/123',
        head: {
          ref: 'fix/bug-fix',
        },
        base: {
          ref: 'main',
        },
        requested_reviewers: [{ login: 'claude' }],
      },
      requested_reviewer: undefined,
      repository: {
        full_name: 'my-org/my-project',
        html_url: 'https://github.com/my-org/my-project',
        clone_url: 'https://github.com/my-org/my-project.git',
      },
      sender: {
        login: 'author',
      },
    });
  }

  withPullRequest(pullRequest: GitHubPullRequestEvent['pull_request']): this {
    this.props.pull_request = structuredClone(pullRequest);
    return this;
  }

  withRequestedReviewer(requestedReviewer: GitHubPullRequestEvent['requested_reviewer']): this {
    this.props.requested_reviewer = structuredClone(requestedReviewer);
    return this;
  }

  build(): GitHubPullRequestEvent {
    return structuredClone(this.props);
  }
}
