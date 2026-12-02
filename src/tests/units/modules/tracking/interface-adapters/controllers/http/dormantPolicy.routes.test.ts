import Fastify from 'fastify';
import { describe, expect, it } from 'vitest';

import { dormantPolicyRoutes } from '@/modules/tracking/interface-adapters/controllers/http/dormantPolicy.routes.js';
import { CloseDormantMergeRequestsUseCase } from '@/modules/tracking/usecases/tracking/closeDormantMergeRequests.usecase.js';
import { ParkMergeRequestsUseCase } from '@/modules/tracking/usecases/tracking/parkMergeRequests.usecase.js';
import { UnparkMergeRequestsUseCase } from '@/modules/tracking/usecases/tracking/unparkMergeRequests.usecase.js';
import { TrackedMrBuilder } from '@/tests/builders/trackedMr.builder.js';
import { createStubLogger } from '@/tests/stubs/logger.stub.js';
import { StubNoteCommentPostGateway } from '@/tests/stubs/noteCommentPost.stub.js';
import { StubReviewRequestCloseGateway } from '@/tests/stubs/reviewRequestClose.stub.js';
import { InMemoryReviewRequestTrackingGateway } from '@/tests/stubs/reviewRequestTracking.stub.js';

const PROJECT_PATH = '/repo/app';

async function buildApp(
  gateway: InMemoryReviewRequestTrackingGateway,
  options: {
    commentGateway?: StubNoteCommentPostGateway;
    closeGateway?: StubReviewRequestCloseGateway;
  } = {},
) {
  const commentGateway = options.commentGateway ?? new StubNoteCommentPostGateway();
  const closeGateway = options.closeGateway ?? new StubReviewRequestCloseGateway();
  const app = Fastify();
  await app.register(dormantPolicyRoutes, {
    parkMergeRequests: new ParkMergeRequestsUseCase(gateway),
    unparkMergeRequests: new UnparkMergeRequestsUseCase(gateway),
    closeDormantMergeRequests: new CloseDormantMergeRequestsUseCase(
      gateway,
      () => commentGateway,
      () => closeGateway,
    ),
    logger: createStubLogger(),
  });
  return app;
}

describe('dormantPolicyRoutes', () => {
  it('POST /api/mr-tracking/park validates payload and parks matching MRs', async () => {
    const gateway = new InMemoryReviewRequestTrackingGateway();
    gateway.create(
      PROJECT_PATH,
      new TrackedMrBuilder().withId('github-acme/app-1').withState('pending-approval').build(),
    );
    const app = await buildApp(gateway);

    const invalidResponse = await app.inject({
      method: 'POST',
      url: '/api/mr-tracking/park',
      payload: { projectPath: 'relative', mrIds: [] },
    });
    expect(invalidResponse.statusCode).toBe(400);

    const response = await app.inject({
      method: 'POST',
      url: '/api/mr-tracking/park',
      payload: { projectPath: PROJECT_PATH, mrIds: ['github-acme/app-1', 'missing'] },
    });
    expect(response.statusCode).toBe(200);
    expect(response.json()).toEqual({
      success: true,
      parked: ['github-acme/app-1'],
      notFound: ['missing'],
    });
    expect(gateway.getById(PROJECT_PATH, 'github-acme/app-1')?.parkedAt).not.toBeNull();
    await app.close();
  });

  it('POST /api/mr-tracking/unpark validates payload and unparks matching MRs', async () => {
    const gateway = new InMemoryReviewRequestTrackingGateway();
    gateway.create(
      PROJECT_PATH,
      new TrackedMrBuilder()
        .withId('github-acme/app-1')
        .withState('pending-approval')
        .withParkedAt('2026-11-30T10:00:00Z')
        .build(),
    );
    const app = await buildApp(gateway);

    const invalidResponse = await app.inject({
      method: 'POST',
      url: '/api/mr-tracking/unpark',
      payload: { projectPath: '/repo/../etc', mrIds: ['github-acme/app-1'] },
    });
    expect(invalidResponse.statusCode).toBe(400);

    const response = await app.inject({
      method: 'POST',
      url: '/api/mr-tracking/unpark',
      payload: { projectPath: PROJECT_PATH, mrIds: ['github-acme/app-1'] },
    });
    expect(response.statusCode).toBe(200);
    expect(response.json()).toEqual({
      success: true,
      unparked: ['github-acme/app-1'],
      notFound: [],
    });
    expect(gateway.getById(PROJECT_PATH, 'github-acme/app-1')?.parkedAt).toBeNull();
    await app.close();
  });

  it('POST /api/mr-tracking/close-dormant validates payload, closes PRs, and reports partial failures', async () => {
    const gateway = new InMemoryReviewRequestTrackingGateway();
    gateway.create(
      PROJECT_PATH,
      new TrackedMrBuilder()
        .withId('github-acme/app-1')
        .withMrNumber(1)
        .withProject('acme/app')
        .withPlatform('github')
        .withState('pending-approval')
        .build(),
    );
    gateway.create(
      PROJECT_PATH,
      new TrackedMrBuilder()
        .withId('github-acme/app-2')
        .withMrNumber(2)
        .withProject('acme/app')
        .withPlatform('github')
        .withState('pending-fix')
        .build(),
    );
    const closeGateway = new StubReviewRequestCloseGateway().failFor(2, new Error('rejected'));
    const app = await buildApp(gateway, { closeGateway });

    const invalidResponse = await app.inject({
      method: 'POST',
      url: '/api/mr-tracking/close-dormant',
      payload: { projectPath: PROJECT_PATH, mrIds: ['github-acme/app-1'], comment: '   ' },
    });
    expect(invalidResponse.statusCode).toBe(400);

    const response = await app.inject({
      method: 'POST',
      url: '/api/mr-tracking/close-dormant',
      payload: {
        projectPath: PROJECT_PATH,
        mrIds: ['github-acme/app-1', 'github-acme/app-2'],
        comment: 'Fermée pour inactivité.',
      },
    });
    expect(response.statusCode).toBe(200);
    expect(response.json()).toEqual({
      success: false,
      closed: [1],
      failed: [2],
      error: 'Impossible de fermer certaines pull requests sur la plateforme',
    });
    await app.close();
  });
});
