import { ReviewJobBuilder } from '@/tests/builders/reviewJob.builder.js';

describe('ReviewJobBuilder', () => {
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
