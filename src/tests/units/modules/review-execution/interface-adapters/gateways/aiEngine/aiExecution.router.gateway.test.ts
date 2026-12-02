import { describe, expect, it, vi } from 'vitest';

import { RouterAiExecutionGateway } from '@/modules/review-execution/interface-adapters/gateways/aiEngine/aiExecution.router.gateway.js';
import { ReviewJobBuilder } from '@/tests/builders/reviewJob.builder.js';

describe('RouterAiExecutionGateway', () => {
  it('delegates anthropic jobs directly to ClaudeReviewInvoker', async () => {
    const invoke = vi.fn(async () => ({
      success: true,
      exitCode: 0,
      stdout: 'done',
      stderr: '',
      durationMs: 50,
    }));
    const gateway = new RouterAiExecutionGateway({
      anthropicInvoker: { invoke },
      probeProvider: async () => ({ available: true, detail: 'ok', remediation: null }),
    });

    const job = new ReviewJobBuilder().build();
    const result = await gateway.execute(
      job,
      { provider: 'anthropic', model: 'sonnet-4' },
      () => {},
      new AbortController().signal,
    );

    expect(invoke).toHaveBeenCalledTimes(1);
    expect(result.success).toBe(true);
  });

  it('returns explicit French unavailable error without calling Claude when non-Anthropic probe fails', async () => {
    const invoke = vi.fn();
    const gateway = new RouterAiExecutionGateway({
      anthropicInvoker: { invoke },
      probeProvider: async () => ({
        available: false,
        detail: 'OPENAI_API_KEY absente',
        remediation: 'export OPENAI_API_KEY=...',
      }),
    });

    const result = await gateway.execute(
      new ReviewJobBuilder().build(),
      { provider: 'openai', model: 'gpt-5' },
      () => {},
      new AbortController().signal,
    );

    expect(invoke).not.toHaveBeenCalled();
    expect(result.success).toBe(false);
    expect(result.stderr).toContain('Moteur IA indisponible pour OpenAI');
  });
});
