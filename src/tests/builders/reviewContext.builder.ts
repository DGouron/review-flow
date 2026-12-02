import type {
  ReviewContext,
  ReviewContextThread,
} from '@/modules/review-execution/entities/reviewContext/reviewContext.js';
import { EntityBuilder } from '@/tests/builders/entityBuilder.js';

export class ReviewContextBuilder extends EntityBuilder<ReviewContext, ReviewContext> {
  constructor() {
    super({
      version: '1.0',
      mergeRequestId: 'github-owner-repo-42',
      platform: 'github',
      projectPath: 'owner/repo',
      mergeRequestNumber: 42,
      createdAt: '2026-02-02T10:00:00Z',
      threads: [],
      actions: [],
      progress: {
        phase: 'pending',
        currentStep: null,
      },
    });
  }

  withMergeRequestId(mergeRequestId: ReviewContext['mergeRequestId']): this {
    this.props.mergeRequestId = mergeRequestId;
    return this;
  }

  withPlatform(platform: ReviewContext['platform']): this {
    this.props.platform = platform;
    return this;
  }

  withProjectPath(projectPath: ReviewContext['projectPath']): this {
    this.props.projectPath = projectPath;
    return this;
  }

  withMergeRequestNumber(mergeRequestNumber: ReviewContext['mergeRequestNumber']): this {
    this.props.mergeRequestNumber = mergeRequestNumber;
    return this;
  }

  withCreatedAt(createdAt: ReviewContext['createdAt']): this {
    this.props.createdAt = createdAt;
    return this;
  }

  withThreads(threads: ReviewContext['threads']): this {
    this.props.threads = structuredClone(threads);
    return this;
  }

  withActions(actions: ReviewContext['actions']): this {
    this.props.actions = structuredClone(actions);
    return this;
  }

  withProgress(progress: ReviewContext['progress']): this {
    this.props.progress = structuredClone(progress);
    return this;
  }

  withDiffMetadata(diffMetadata: ReviewContext['diffMetadata']): this {
    this.props.diffMetadata = structuredClone(diffMetadata);
    return this;
  }

  withResult(result: ReviewContext['result']): this {
    this.props.result = structuredClone(result);
    return this;
  }

  withAgentsRunning(currentStep: string, stepsCompleted: string[] = []): this {
    this.props.progress = {
      phase: 'agents-running',
      currentStep,
      stepsCompleted: [...stepsCompleted],
      updatedAt: '2026-02-02T10:05:00.000Z',
    };
    return this;
  }

  build(): ReviewContext {
    return structuredClone(this.props);
  }
}

export class ReviewContextThreadBuilder extends EntityBuilder<
  ReviewContextThread,
  ReviewContextThread
> {
  constructor() {
    super({
      id: 'thread-1',
      file: 'src/index.ts',
      line: 42,
      status: 'open',
      body: 'Review comment',
    });
  }

  withFile(file: ReviewContextThread['file']): this {
    this.props.file = file;
    return this;
  }

  withLine(line: ReviewContextThread['line']): this {
    this.props.line = line;
    return this;
  }

  withStatus(status: ReviewContextThread['status']): this {
    this.props.status = status;
    return this;
  }

  withBody(body: ReviewContextThread['body']): this {
    this.props.body = body;
    return this;
  }

  withComments(comments: ReviewContextThread['comments']): this {
    this.props.comments = structuredClone(comments);
    return this;
  }

  withoutComments(): this {
    this.props.comments = undefined;
    return this;
  }

  build(): ReviewContextThread {
    return structuredClone(this.props);
  }
}
