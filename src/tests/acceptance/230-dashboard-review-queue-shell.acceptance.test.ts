/**
 * SPEC-230 — Dashboard shell: three views, a review queue by actor and a side panel.
 *
 * Outer-loop acceptance test. Source of truth: docs/specs/230-dashboard-review-queue-shell.md.
 * The dashboard side is covered by the frontend acceptance tests of SPEC-247, 248 and 249.
 */

import Fastify from 'fastify';
import { describe, expect, it } from 'vitest';

import { nudgeAuthorsRoutes } from '@/modules/tracking/interface-adapters/controllers/http/nudgeAuthors.routes.js';
import { NudgeAuthorsUseCase } from '@/modules/tracking/usecases/tracking/nudgeAuthors.usecase.js';
import { TrackAssignmentUseCase } from '@/modules/tracking/usecases/tracking/trackAssignment.usecase.js';
import { TrackedMrBuilder } from '@/tests/builders/trackedMr.builder.js';
import { createStubLogger } from '@/tests/stubs/logger.stub.js';
import { StubNoteCommentPostGateway } from '@/tests/stubs/noteCommentPost.stub.js';
import { InMemoryReviewRequestTrackingGateway } from '@/tests/stubs/reviewRequestTracking.stub.js';

describe('SPEC-230 — dashboard review queue shell', () => {
  it('tracks the pull request author, not who requested the review', () => {
    const tracking = new InMemoryReviewRequestTrackingGateway();
    const tracked = new TrackAssignmentUseCase(tracking).execute({
      projectPath: '/repo/app',
      mrInfo: {
        mrNumber: 7,
        title: 'fix: keep the drawer closed',
        url: 'https://github.com/acme/app/pull/7',
        project: 'acme/app',
        platform: 'github',
        sourceBranch: 'fix/drawer',
        targetBranch: 'master',
      },
      assignedBy: { username: 'requester' },
      author: { username: 'carol', displayName: null },
    });

    expect(tracked.author?.username).toBe('carol');
    expect(tracked.assignment.username).toBe('requester');
  });

  it('grouped nudge posts one reminder per dormant pull request, in the dashboard language', async () => {
    const tracking = new InMemoryReviewRequestTrackingGateway();
    tracking.create(
      '/repo/app',
      new TrackedMrBuilder()
        .withId('github-acme/app-9')
        .withMrNumber(9)
        .withProject('acme/app')
        .withPlatform('github')
        .withAuthor({ username: 'carol', displayName: null })
        .build(),
    );
    tracking.create(
      '/repo/app',
      new TrackedMrBuilder()
        .withId('github-acme/app-10')
        .withMrNumber(10)
        .withProject('acme/app')
        .withPlatform('github')
        .withAuthor(null)
        .build(),
    );
    const posts = new StubNoteCommentPostGateway();
    const app = Fastify();
    await app.register(nudgeAuthorsRoutes, {
      nudgeAuthors: new NudgeAuthorsUseCase(tracking, () => posts),
      logger: createStubLogger(),
    });

    const response = await app.inject({
      method: 'POST',
      url: '/api/mr-tracking/nudge',
      payload: {
        projectPath: '/repo/app',
        mrIds: ['github-acme/app-9', 'github-acme/app-10'],
        language: 'fr',
      },
    });

    expect(response.json()).toEqual({ success: true, nudged: [9, 10], failed: [] });
    expect(posts.calls.map((call) => call.body.slice(0, 7))).toEqual(['@carol,', 'Cette P']);
  });
});
