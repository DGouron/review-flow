import type {
  AiExecutionConfig,
  AiExecutionGateway,
  AiExecutionResult,
} from '@/modules/review-execution/entities/aiEngine/aiExecution.gateway.js';
import type { ReviewJob } from '@/modules/review-execution/entities/job/reviewJob.js';
import type { ReviewProgressCallback } from '@/modules/review-execution/entities/review/claudeReviewInvoker.gateway.js';

export class StubAiExecutionGateway implements AiExecutionGateway {
  readonly calls: { job: ReviewJob; config: AiExecutionConfig }[] = [];
  nextResult: AiExecutionResult = {
    success: true,
    exitCode: 0,
    stdout: 'ok',
    stderr: '',
    durationMs: 100,
  };

  async execute(
    job: ReviewJob,
    config: AiExecutionConfig,
    _onProgress: ReviewProgressCallback,
    _signal: AbortSignal,
  ): Promise<AiExecutionResult> {
    this.calls.push({ job, config });
    return this.nextResult;
  }
}
