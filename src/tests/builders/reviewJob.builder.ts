import type { ReviewJob } from '@/modules/review-execution/entities/job/reviewJob.js';
import { EntityBuilder } from '@/tests/builders/entityBuilder.js';

export class ReviewJobBuilder extends EntityBuilder<ReviewJob, ReviewJob> {
  constructor() {
    super({
      id: 'gitlab:test-org/test-project:42',
      platform: 'gitlab',
      projectPath: 'test-org/test-project',
      localPath: '/tmp/repos/test-project',
      mrNumber: 42,
      skill: 'code-review',
      mrUrl: 'https://gitlab.com/test-org/test-project/-/merge_requests/42',
      sourceBranch: 'feature/test',
      targetBranch: 'main',
      jobType: 'review',
      language: 'en',
    });
  }

  withId(id: ReviewJob['id']): this {
    this.props.id = id;
    return this;
  }

  withPlatform(platform: ReviewJob['platform']): this {
    this.props.platform = platform;
    return this;
  }

  withProjectPath(projectPath: ReviewJob['projectPath']): this {
    this.props.projectPath = projectPath;
    return this;
  }

  withLocalPath(localPath: ReviewJob['localPath']): this {
    this.props.localPath = localPath;
    return this;
  }

  withMrNumber(mrNumber: ReviewJob['mrNumber']): this {
    this.props.mrNumber = mrNumber;
    return this;
  }

  withMrUrl(mrUrl: ReviewJob['mrUrl']): this {
    this.props.mrUrl = mrUrl;
    return this;
  }

  withSourceBranch(sourceBranch: ReviewJob['sourceBranch']): this {
    this.props.sourceBranch = sourceBranch;
    return this;
  }

  withJobType(jobType: ReviewJob['jobType']): this {
    this.props.jobType = jobType;
    return this;
  }

  withTitle(title: ReviewJob['title']): this {
    this.props.title = title;
    return this;
  }

  withGitHubPullRequest(): this {
    this.props.id = 'github:test-owner/test-repo:123';
    this.props.platform = 'github';
    this.props.projectPath = 'test-owner/test-repo';
    this.props.mrUrl = 'https://github.com/test-owner/test-repo/pull/123';
    this.props.mrNumber = 123;
    return this;
  }

  build(): ReviewJob {
    return structuredClone(this.props);
  }
}
