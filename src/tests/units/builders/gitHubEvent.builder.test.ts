import { GitHubPullRequestEventBuilder } from '@/tests/builders/gitHubEvent.builder.js';

describe('GitHubPullRequestEventBuilder', () => {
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
