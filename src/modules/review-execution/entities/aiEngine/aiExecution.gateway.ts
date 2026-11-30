import type { ReviewJob } from '@/modules/review-execution/entities/job/reviewJob.js';
import type {
  ClaudeReviewResult,
  ReviewProgressCallback,
} from '@/modules/review-execution/entities/review/claudeReviewInvoker.gateway.js';
import type { AiProviderId } from '@/modules/shared-kernel/entities/aiProvider/aiProvider.js';

export type AiExecutionResult = ClaudeReviewResult;

export interface AiExecutionConfig {
  provider: AiProviderId;
  model: string;
}

export interface AiExecutionGateway {
  execute(
    job: ReviewJob,
    config: AiExecutionConfig,
    onProgress: ReviewProgressCallback,
    signal: AbortSignal,
  ): Promise<AiExecutionResult>;
}
