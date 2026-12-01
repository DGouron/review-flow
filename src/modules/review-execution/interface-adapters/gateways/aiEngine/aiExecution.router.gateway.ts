import type {
  AiExecutionConfig,
  AiExecutionGateway,
  AiExecutionResult,
} from '@/modules/review-execution/entities/aiEngine/aiExecution.gateway.js';
import type { ReviewJob } from '@/modules/review-execution/entities/job/reviewJob.js';
import type {
  ClaudeReviewInvoker,
  ReviewProgressCallback,
} from '@/modules/review-execution/entities/review/claudeReviewInvoker.gateway.js';
import {
  getAiProviderDescriptor,
  type AiProviderId,
} from '@/modules/shared-kernel/entities/aiProvider/aiProvider.js';

export type AiProviderAvailabilityProbe = (
  provider: AiProviderId,
) => Promise<{ available: boolean; detail: string; remediation: string | null }>;

export type NonAnthropicProviderRunner = (
  job: ReviewJob,
  config: AiExecutionConfig,
  onProgress: ReviewProgressCallback,
  signal: AbortSignal,
) => Promise<AiExecutionResult>;

export interface RouterAiExecutionDependencies {
  anthropicInvoker: ClaudeReviewInvoker;
  probeProvider: AiProviderAvailabilityProbe;
  providerRunners?: Partial<Record<Exclude<AiProviderId, 'anthropic'>, NonAnthropicProviderRunner>>;
}

export class RouterAiExecutionGateway implements AiExecutionGateway {
  constructor(private readonly deps: RouterAiExecutionDependencies) {}

  async execute(
    job: ReviewJob,
    config: AiExecutionConfig,
    onProgress: ReviewProgressCallback,
    signal: AbortSignal,
  ): Promise<AiExecutionResult> {
    if (config.provider === 'anthropic') {
      return this.deps.anthropicInvoker.invoke(job, onProgress, signal);
    }

    const descriptor = getAiProviderDescriptor(config.provider);
    const probe = await this.deps.probeProvider(config.provider);
    if (!probe.available) {
      return {
        success: false,
        exitCode: 1,
        stdout: '',
        stderr: `Moteur IA indisponible pour ${descriptor.displayName}: ${probe.detail}`,
        durationMs: 0,
      };
    }

    const runner = this.deps.providerRunners?.[config.provider];
    if (runner) {
      return runner(job, config, onProgress, signal);
    }

    return {
      success: false,
      exitCode: 1,
      stdout: '',
      stderr: `Adaptateur d'exécution non configuré pour ${descriptor.displayName} (${config.model})`,
      durationMs: 0,
    };
  }
}
