import { GitHubPullRequestEventBuilder } from '@/tests/builders/gitHubEvent.builder.js';
import {
  GitLabMergeRequestEventBuilder,
  GitLabPushEventBuilder,
} from '@/tests/builders/gitLabEvent.builder.js';
import { ReviewJobBuilder } from '@/tests/builders/reviewJob.builder.js';

describe('ReviewJobFactory', () => {
  it('should create a valid ReviewJob with defaults', () => {
    const job = new ReviewJobBuilder().build();

    expect(job.id).toBe('gitlab:test-org/test-project:42');
    expect(job.platform).toBe('gitlab');
    expect(job.mrNumber).toBe(42);
    expect(job.jobType).toBe('review');
  });

  it('should allow overriding specific fields', () => {
    const job = new ReviewJobBuilder().withMrNumber(99).withSourceBranch('hotfix/urgent').build();

    expect(job.mrNumber).toBe(99);
    expect(job.sourceBranch).toBe('hotfix/urgent');
    expect(job.platform).toBe('gitlab');
  });

  it('should create a GitHub job', () => {
    const job = new ReviewJobBuilder().withGitHubPullRequest().build();

    expect(job.platform).toBe('github');
    expect(job.mrUrl).toContain('github.com');
  });

  it('should create a followup job', () => {
    const job = new ReviewJobBuilder().withJobType('followup').build();

    expect(job.jobType).toBe('followup');
  });
});

describe('GitLabEventFactory', () => {
  it('should create a valid MR event with defaults', () => {
    const event = new GitLabMergeRequestEventBuilder().build();

    expect(event.object_kind).toBe('merge_request');
    expect(event.object_attributes.state).toBe('opened');
    expect(event.object_attributes.draft).toBe(false);
  });

  it('should allow deep overrides', () => {
    const event = new GitLabMergeRequestEventBuilder()
      .withObjectAttributes({
        iid: 99,
        title: 'Custom MR',
      })
      .build();

    expect(event.object_attributes.iid).toBe(99);
    expect(event.object_attributes.title).toBe('Custom MR');
    expect(event.object_attributes.state).toBe('opened');
  });

  it('should create a draft MR', () => {
    const event = new GitLabMergeRequestEventBuilder().withDraftMergeRequest().build();

    expect(event.object_attributes.draft).toBe(true);
  });

  it('should create an MR with reviewer added', () => {
    const event = new GitLabMergeRequestEventBuilder().withReviewerAdded('claude-reviewer').build();

    expect(event.reviewers).toContainEqual(
      expect.objectContaining({ username: 'claude-reviewer' }),
    );
    expect(event.changes?.reviewers?.current).toContainEqual({ username: 'claude-reviewer' });
    expect(event.changes?.reviewers?.previous).toEqual([]);
  });

  it('should create a closed MR', () => {
    const event = new GitLabMergeRequestEventBuilder().withClosedMergeRequest().build();

    expect(event.object_attributes.state).toBe('closed');
    expect(event.object_attributes.action).toBe('close');
  });

  it('should create a push event', () => {
    const event = new GitLabPushEventBuilder().build();

    expect(event.object_kind).toBe('push');
    expect(event.commits.length).toBeGreaterThan(0);
  });
});

describe('GitHubEventFactory', () => {
  it('should create a valid PR event with defaults', () => {
    const event = new GitHubPullRequestEventBuilder().build();

    expect(event.action).toBe('opened');
    expect(event.pull_request.state).toBe('open');
    expect(event.pull_request.draft).toBe(false);
  });

  it('should allow deep overrides', () => {
    const event = new GitHubPullRequestEventBuilder()
      .withNumber(456)
      .withPullRequest({
        title: 'Custom PR',
      })
      .build();

    expect(event.number).toBe(456);
    expect(event.pull_request.title).toBe('Custom PR');
    expect(event.pull_request.state).toBe('open');
  });

  it('should create a draft PR', () => {
    const event = new GitHubPullRequestEventBuilder().withDraftPullRequest().build();

    expect(event.pull_request.draft).toBe(true);
  });

  it('should create a PR with review requested', () => {
    const event = new GitHubPullRequestEventBuilder()
      .withReviewRequestedFrom('claude-reviewer')
      .build();

    expect(event.action).toBe('review_requested');
    expect(event.requested_reviewer?.login).toBe('claude-reviewer');
  });

  it('should create a closed PR', () => {
    const event = new GitHubPullRequestEventBuilder().withClosedPullRequest().build();

    expect(event.action).toBe('closed');
    expect(event.pull_request.state).toBe('closed');
  });
});
