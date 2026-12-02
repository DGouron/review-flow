import { describe, it, expect, beforeEach } from 'vitest';

import { ListPendingReviewsUseCase } from '@/modules/review-execution/usecases/listPendingReviews.usecase.js';
import { PendingReviewRequestBuilder } from '@/tests/builders/pendingReviewRequest.builder.js';
import { StubPendingReviewRequestGateway } from '@/tests/stubs/pendingReviewRequest.stub.js';

describe('ListPendingReviewsUseCase', () => {
  let gateway: StubPendingReviewRequestGateway;

  beforeEach(() => {
    gateway = new StubPendingReviewRequestGateway();
  });

  it('returns an empty list when nothing is pending', async () => {
    const useCase = new ListPendingReviewsUseCase({ pendingReviewRequestGateway: gateway });

    const result = await useCase.execute();

    expect(result).toEqual([]);
  });

  it('returns every pending request currently stored', async () => {
    gateway.prepopulate(
      new PendingReviewRequestBuilder().withPendingReviewRequestId('pending-1').build(),
    );
    gateway.prepopulate(
      new PendingReviewRequestBuilder().withPendingReviewRequestId('pending-2').build(),
    );
    const useCase = new ListPendingReviewsUseCase({ pendingReviewRequestGateway: gateway });

    const result = await useCase.execute();

    expect(result).toHaveLength(2);
    expect(result.map((entry) => entry.pendingReviewRequestId).toSorted()).toEqual([
      'pending-1',
      'pending-2',
    ]);
  });
});
