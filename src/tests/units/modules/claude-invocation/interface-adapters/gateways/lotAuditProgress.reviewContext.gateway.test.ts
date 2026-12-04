import { beforeEach, describe, expect, it } from 'vitest';

import { LotAuditProgressReviewContextGateway } from '@/modules/claude-invocation/interface-adapters/gateways/lotAuditProgress.reviewContext.gateway.js';
import { ReviewContextBuilder } from '@/tests/builders/reviewContext.builder.js';
import { RoleSessionJobBuilder } from '@/tests/builders/roleSessionJob.builder.js';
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
      new ReviewContextBuilder()
        .withProgress({
          phase: 'agents-running',
          currentStep: 'testing',
          stepsCompleted: ['bug-detection'],
        })
        .build(),
    );

    gateway.completeAudits(new RoleSessionJobBuilder().withMergeRequestId(mergeRequestId).build(), [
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
      new ReviewContextBuilder().withAgentsRunning('testing', ['bug-detection']).build(),
    );

    gateway.completeAudits(new RoleSessionJobBuilder().withMergeRequestId(null).build(), [
      'security',
    ]);

    expect(reviewContextGateway.read('/any', mergeRequestId)?.progress.stepsCompleted).toEqual([
      'bug-detection',
    ]);
  });

  it('changes nothing when the review context is gone', () => {
    expect(() =>
      gateway.completeAudits(
        new RoleSessionJobBuilder().withMergeRequestId(mergeRequestId).build(),
        ['security'],
      ),
    ).not.toThrow();
  });
});
