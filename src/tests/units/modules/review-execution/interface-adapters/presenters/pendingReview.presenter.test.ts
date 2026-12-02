import { describe, it, expect } from 'vitest';

import { PendingReviewPresenter } from '@/modules/review-execution/interface-adapters/presenters/pendingReview.presenter.js';
import { PendingReviewRequestBuilder } from '@/tests/builders/pendingReviewRequest.builder.js';

describe('PendingReviewPresenter', () => {
  it('builds a view model for an initial review pending request', () => {
    const presenter = new PendingReviewPresenter({ now: () => new Date('2026-05-23T10:02:00Z') });
    const pending = new PendingReviewRequestBuilder()
      .withCreatedAt('2026-05-23T10:00:00.000Z')
      .build();

    const viewModel = presenter.present(pending);

    expect(viewModel.identifier).toBe(pending.pendingReviewRequestId);
    expect(viewModel.mrNumber).toBe(42);
    expect(viewModel.projectPath).toBe('group/project');
    expect(viewModel.mrUrl).toBe(pending.job.mrUrl);
    expect(viewModel.jobTypeLabel).toBe('Review');
    expect(viewModel.triggerSourceLabel).toBe('Webhook');
    expect(viewModel.displayTitle).toContain('!42');
    expect(viewModel.confirmActionUrl).toBe(
      `/api/pending-reviews/${pending.pendingReviewRequestId}/confirm`,
    );
    expect(viewModel.dismissActionUrl).toBe(
      `/api/pending-reviews/${pending.pendingReviewRequestId}`,
    );
    expect(viewModel.createdAtRelative).toMatch(/2/);
  });

  it('labels followup job type as "Followup"', () => {
    const presenter = new PendingReviewPresenter();
    const pending = new PendingReviewRequestBuilder()
      .withJobType('followup')
      .withTriggerSource('webhook-followup')
      .build();

    const viewModel = presenter.present(pending);

    expect(viewModel.jobTypeLabel).toBe('Followup');
  });

  it('labels the dashboard-manual trigger source as "Manuel"', () => {
    const presenter = new PendingReviewPresenter();
    const pending = new PendingReviewRequestBuilder().withTriggerSource('dashboard-manual').build();

    const viewModel = presenter.present(pending);

    expect(viewModel.triggerSourceLabel).toBe('Manuel');
  });

  it('exposes the raw title, platform and creation date so the queue can place the request', () => {
    const presenter = new PendingReviewPresenter();
    const base = new PendingReviewRequestBuilder().withGitHubPullRequest().build();
    const pending = new PendingReviewRequestBuilder()
      .withGitHubPullRequest()
      .withJob({ ...base.job, title: 'feat(cart): split basket' })
      .withCreatedAt('2026-05-22T08:00:00.000Z')
      .build();

    const viewModel = presenter.present(pending);

    expect(viewModel.title).toBe('feat(cart): split basket');
    expect(viewModel.platform).toBe('github');
    expect(viewModel.createdAt).toBe('2026-05-22T08:00:00.000Z');
  });

  it('exposes an empty title when the platform sent none', () => {
    const viewModel = new PendingReviewPresenter().present(
      new PendingReviewRequestBuilder().build(),
    );

    expect(viewModel.title).toBe('');
  });
});
