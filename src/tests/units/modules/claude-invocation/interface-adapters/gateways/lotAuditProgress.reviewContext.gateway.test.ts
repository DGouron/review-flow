import { beforeEach, describe, expect, it } from 'vitest';

import { LotAuditProgressReviewContextGateway } from '@/modules/claude-invocation/interface-adapters/gateways/lotAuditProgress.reviewContext.gateway.js';
import { ReviewContextFactory } from '@/tests/factories/reviewContext.factory.js';
import { RoleSessionJobFactory } from '@/tests/factories/roleSessionJob.factory.js';
import { StubReviewContextGateway } from '@/tests/stubs/reviewContextGateway.stub.js';

const mergeRequestId = 'github-acme/app-2111';

describe('LotAuditProgressReviewContextGateway', () => {
  let reviewContextGateway: StubReviewContextGateway;
  let gateway: LotAuditProgressReviewContextGateway;

  beforeEach(() => {
    reviewContextGateway = new StubReviewContextGateway();
    gateway = new LotAuditProgressReviewContextGateway(reviewContextGateway);
  });

  it('adds the audits to the steps the dashboard shows completed, keeping the rest of the progress', () => {
    reviewContextGateway.setContext(
      mergeRequestId,
      ReviewContextFactory.createWithProgress({
        phase: 'agents-running',
        currentStep: 'testing',
        stepsCompleted: ['bug-detection'],
      }),
    );

    gateway.completeAudits(RoleSessionJobFactory.create({ mergeRequestId }), [
      'bug-detection',
      'security',
    ]);

    const progress = reviewContextGateway.read('/any', mergeRequestId)?.progress;
    expect(progress?.phase).toBe('agents-running');
    expect(progress?.currentStep).toBe('testing');
    expect(progress?.stepsCompleted).toEqual(['bug-detection', 'security']);
  });

  it('changes nothing for a job file older than the review context it would name', () => {
    reviewContextGateway.setContext(
      mergeRequestId,
      ReviewContextFactory.createInProgress('testing', ['bug-detection']),
    );

    gateway.completeAudits(RoleSessionJobFactory.create({ mergeRequestId: null }), ['security']);

    expect(reviewContextGateway.read('/any', mergeRequestId)?.progress.stepsCompleted).toEqual([
      'bug-detection',
    ]);
  });

  it('changes nothing when the review context is gone', () => {
    expect(() =>
      gateway.completeAudits(RoleSessionJobFactory.create({ mergeRequestId }), ['security']),
    ).not.toThrow();
  });
});
