import { describe, expect, it } from 'vitest';

import { shouldRecover } from '@/modules/review-execution/services/reviewRecovery.service.js';
import { ReviewContextBuilder } from '@/tests/builders/reviewContext.builder.js';

describe('shouldRecover', () => {
  it('returns true when Claude completed but post-actions never ran', () => {
    const context = new ReviewContextBuilder()
      .withProgress({ phase: 'completed', currentStep: null })
      .withActions([{ type: 'POST_COMMENT', body: 'global review' }])
      .build();

    expect(shouldRecover(context)).toBe(true);
  });

  it('returns false when result is already set (already finalized)', () => {
    const context = new ReviewContextBuilder()
      .withProgress({ phase: 'completed', currentStep: null })
      .withActions([{ type: 'POST_COMMENT', body: 'global review' }])
      .withResult({
        kind: 'measured',
        blocking: 0,
        warnings: 2,
        suggestions: 3,
        score: 8,
        verdict: 'needs_discussion',
      })
      .build();

    expect(shouldRecover(context)).toBe(false);
  });

  it('returns false when completed but no actions queued', () => {
    const context = new ReviewContextBuilder()
      .withProgress({ phase: 'completed', currentStep: null })
      .withActions([])
      .build();

    expect(shouldRecover(context)).toBe(false);
  });

  it('returns false while Claude is still running (phase=agents-running)', () => {
    const context = new ReviewContextBuilder()
      .withProgress({ phase: 'agents-running', currentStep: 'solid' })
      .withActions([{ type: 'POST_INLINE_COMMENT', filePath: 'a.ts', line: 1, body: 'x' }])
      .build();

    expect(shouldRecover(context)).toBe(false);
  });

  it('returns false for a freshly created pending context', () => {
    const context = new ReviewContextBuilder()
      .withProgress({ phase: 'pending', currentStep: null })
      .withActions([])
      .build();

    expect(shouldRecover(context)).toBe(false);
  });
});
