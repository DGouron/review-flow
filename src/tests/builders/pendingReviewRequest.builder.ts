import type { PendingReviewRequest } from '@/modules/review-execution/entities/pendingReviewRequest/pendingReviewRequest.schema.js';
import { EntityBuilder } from '@/tests/builders/entityBuilder.js';

export class PendingReviewRequestBuilder extends EntityBuilder<
  PendingReviewRequest,
  PendingReviewRequest
> {
  constructor() {
    super({
      pendingReviewRequestId: 'pending-gitlab-group-project-42',
      job: {
        id: 'gitlab:group/project:42',
        platform: 'gitlab',
        projectPath: 'group/project',
        localPath: '/home/user/projects/test',
        mrNumber: 42,
        skill: 'review-code',
        mrUrl: 'https://gitlab.example.com/group/project/-/merge_requests/42',
        sourceBranch: 'feature/x',
        targetBranch: 'main',
        jobType: 'review',
      },
      jobType: 'review',
      platform: 'gitlab',
      triggerSource: 'webhook-initial',
      createdAt: '2026-05-23T10:00:00.000Z',
    });
  }

  withPendingReviewRequestId(
    pendingReviewRequestId: PendingReviewRequest['pendingReviewRequestId'],
  ): this {
    this.props.pendingReviewRequestId = pendingReviewRequestId;
    return this;
  }

  withJob(job: PendingReviewRequest['job']): this {
    this.props.job = structuredClone(job);
    return this;
  }

  withJobType(jobType: PendingReviewRequest['jobType']): this {
    this.props.jobType = jobType;
    return this;
  }

  withPlatform(platform: PendingReviewRequest['platform']): this {
    this.props.platform = platform;
    return this;
  }

  withTriggerSource(triggerSource: PendingReviewRequest['triggerSource']): this {
    this.props.triggerSource = triggerSource;
    return this;
  }

  withCreatedAt(createdAt: PendingReviewRequest['createdAt']): this {
    this.props.createdAt = createdAt;
    return this;
  }

  withGitHubPullRequest(): this {
    this.props.pendingReviewRequestId = 'pending-github-owner-repo-7';
    this.props.job = {
      id: 'github:owner/repo:7',
      platform: 'github',
      projectPath: 'owner/repo',
      localPath: '/home/user/projects/github-test',
      mrNumber: 7,
      skill: 'review-code',
      mrUrl: 'https://github.com/owner/repo/pull/7',
      sourceBranch: 'feature/y',
      targetBranch: 'main',
      jobType: 'review',
    };
    this.props.platform = 'github';
    return this;
  }

  build(): PendingReviewRequest {
    return structuredClone(this.props);
  }
}
