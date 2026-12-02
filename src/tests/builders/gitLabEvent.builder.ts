import type { GitLabMergeRequestEvent } from '@/modules/platform-integration/entities/gitlab/gitlabMergeRequestEvent.guard.js';
import type { GitLabPushEvent } from '@/modules/platform-integration/interface-adapters/controllers/webhook/eventFilter.js';
import { EntityBuilder } from '@/tests/builders/entityBuilder.js';

export class GitLabMergeRequestEventBuilder extends EntityBuilder<
  GitLabMergeRequestEvent,
  GitLabMergeRequestEvent
> {
  constructor() {
    super({
      object_kind: 'merge_request',
      event_type: 'merge_request',
      user: {
        username: 'developer',
        name: 'Dev User',
      },
      project: {
        id: 1,
        name: 'test-project',
        path_with_namespace: 'test-org/test-project',
        web_url: 'https://gitlab.com/test-org/test-project',
        git_http_url: 'https://gitlab.com/test-org/test-project.git',
      },
      object_attributes: {
        iid: 42,
        title: 'Test MR',
        description: 'Test description',
        state: 'opened',
        action: 'open',
        source_branch: 'feature/test',
        target_branch: 'main',
        url: 'https://gitlab.com/test-org/test-project/-/merge_requests/42',
        draft: false,
      },
      reviewers: [],
      assignees: [],
    });
  }

  withObjectKind(objectKind: GitLabMergeRequestEvent['object_kind']): this {
    this.props.object_kind = objectKind;
    return this;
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

  withChanges(changes: GitLabMergeRequestEvent['changes']): this {
    this.props.changes = structuredClone(changes);
    return this;
  }

  withReviewerAdded(reviewerUsername: string): this {
    this.props.object_attributes.action = 'update';
    this.props.reviewers = [{ username: reviewerUsername, name: 'Claude Reviewer' }];
    this.props.changes = {
      reviewers: {
        previous: [],
        current: [{ username: reviewerUsername }],
      },
    };
    return this;
  }

  withDraftMergeRequest(): this {
    this.props.object_attributes.draft = true;
    return this;
  }

  withClosedMergeRequest(): this {
    this.props.object_attributes.state = 'closed';
    this.props.object_attributes.action = 'close';
    return this;
  }

  withMergedMergeRequest(): this {
    this.props.object_attributes.state = 'merged';
    this.props.object_attributes.action = 'merge';
    return this;
  }

  withApprovedAction(): this {
    this.props.object_attributes.state = 'opened';
    this.props.object_attributes.action = 'approved';
    return this;
  }

  withUpdateAction(): this {
    this.props.object_attributes.action = 'update';
    return this;
  }

  build(): GitLabMergeRequestEvent {
    return structuredClone(this.props);
  }
}

export class GitLabPushEventBuilder extends EntityBuilder<GitLabPushEvent, GitLabPushEvent> {
  constructor() {
    super({
      object_kind: 'push',
      ref: 'refs/heads/feature/test',
      project: {
        id: 1,
        path_with_namespace: 'test-org/test-project',
        web_url: 'https://gitlab.com/test-org/test-project',
      },
      commits: [
        {
          id: 'abc123',
          message: 'Test commit',
        },
      ],
    });
  }

  build(): GitLabPushEvent {
    return structuredClone(this.props);
  }
}
