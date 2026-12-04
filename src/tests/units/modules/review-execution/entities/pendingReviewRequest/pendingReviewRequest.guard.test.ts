import { describe, it, expect } from 'vitest';

import { pendingReviewRequestGuard } from '@/modules/review-execution/entities/pendingReviewRequest/pendingReviewRequest.guard.js';
import { PendingReviewRequestBuilder } from '@/tests/builders/pendingReviewRequest.builder.js';

describe('pendingReviewRequestGuard', () => {
  it('accepts a valid pending review request', () => {
    const valid = new PendingReviewRequestBuilder().build();

    const result = pendingReviewRequestGuard.safeParse(valid);

    expect(result.success).toBe(true);
  });

  it('rejects a request with a missing identifier', () => {
    const invalid = { ...new PendingReviewRequestBuilder().build(), pendingReviewRequestId: '' };

    const result = pendingReviewRequestGuard.safeParse(invalid);

    expect(result.success).toBe(false);
  });

  it('rejects a request with an unknown trigger source', () => {
    const invalid = {
      ...new PendingReviewRequestBuilder().build(),
      triggerSource: 'cron-job',
    };

    const result = pendingReviewRequestGuard.safeParse(invalid);

    expect(result.success).toBe(false);
  });

  it('accepts a followup pending request', () => {
    const followup = new PendingReviewRequestBuilder()
      .withJobType('followup')
      .withTriggerSource('webhook-followup')
      .build();

    const result = pendingReviewRequestGuard.safeParse(followup);

    expect(result.success).toBe(true);
  });
});
