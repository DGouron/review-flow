import {
  GitLabMergeRequestEventBuilder,
  GitLabPushEventBuilder,
} from '@/tests/builders/gitLabEvent.builder.js';

describe('GitLab event builders', () => {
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
