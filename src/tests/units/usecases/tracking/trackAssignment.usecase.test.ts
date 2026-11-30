import { describe, it, expect } from 'vitest';

import { TrackAssignmentUseCase } from '@/modules/tracking/usecases/tracking/trackAssignment.usecase.js';

import { TrackedMrFactory } from '../../../factories/trackedMr.factory.js';
import { InMemoryReviewRequestTrackingGateway } from '../../../stubs/reviewRequestTracking.stub.js';

describe('TrackAssignmentUseCase', () => {
  const mrInfo = {
    mrNumber: 42,
    title: 'Fix login bug',
    url: 'https://gitlab.com/project/-/merge_requests/42',
    project: 'my/project',
    platform: 'gitlab' as const,
    sourceBranch: 'fix-login',
    targetBranch: 'main',
  };

  const assignedBy = { username: 'alice', displayName: 'Alice' };

  it('should create a new tracked MR on first assignment', () => {
    const gateway = new InMemoryReviewRequestTrackingGateway();
    const useCase = new TrackAssignmentUseCase(gateway);

    const result = useCase.execute({
      projectPath: '/my/project',
      mrInfo,
      assignedBy,
      author: null,
    });

    expect(result.id).toBe('gitlab-my/project-42');
    expect(result.state).toBe('pending-review');
    expect(result.assignment.username).toBe('alice');
    expect(gateway.getById('/my/project', 'gitlab-my/project-42')).toBeDefined();
  });

  it('should update assignment info on re-assignment without resetting state', () => {
    const gateway = new InMemoryReviewRequestTrackingGateway();
    const existing = TrackedMrFactory.create({
      id: 'gitlab-my/project-42',
      mrNumber: 42,
      platform: 'gitlab',
      project: 'my/project',
      state: 'pending-fix',
      assignment: { username: 'bob', assignedAt: '2024-01-01T00:00:00Z' },
    });
    gateway.create('/my/project', existing);
    const useCase = new TrackAssignmentUseCase(gateway);

    const result = useCase.execute({
      projectPath: '/my/project',
      mrInfo,
      assignedBy,
      author: null,
    });

    expect(result.state).toBe('pending-fix');
    expect(result.assignment.username).toBe('alice');
  });

  it('should reset state to pending-review if MR was merged', () => {
    const gateway = new InMemoryReviewRequestTrackingGateway();
    const merged = TrackedMrFactory.create({
      id: 'gitlab-my/project-42',
      mrNumber: 42,
      platform: 'gitlab',
      project: 'my/project',
      state: 'merged',
    });
    gateway.create('/my/project', merged);
    const useCase = new TrackAssignmentUseCase(gateway);

    const result = useCase.execute({
      projectPath: '/my/project',
      mrInfo,
      assignedBy,
      author: null,
    });

    expect(result.state).toBe('pending-review');
  });

  it('should reset state to pending-review if MR was closed', () => {
    const gateway = new InMemoryReviewRequestTrackingGateway();
    const closed = TrackedMrFactory.create({
      id: 'gitlab-my/project-42',
      mrNumber: 42,
      platform: 'gitlab',
      project: 'my/project',
      state: 'closed',
    });
    gateway.create('/my/project', closed);
    const useCase = new TrackAssignmentUseCase(gateway);

    const result = useCase.execute({
      projectPath: '/my/project',
      mrInfo,
      assignedBy,
      author: null,
    });

    expect(result.state).toBe('pending-review');
  });

  it('records the merge request author, not the person who requested the review', () => {
    const gateway = new InMemoryReviewRequestTrackingGateway();
    const useCase = new TrackAssignmentUseCase(gateway);

    const result = useCase.execute({
      projectPath: '/my/project',
      mrInfo,
      assignedBy,
      author: { username: 'carol', displayName: 'Carol' },
    });

    expect(result.author).toEqual({ username: 'carol', displayName: 'Carol' });
    expect(result.assignment.username).toBe('alice');
  });

  it('records no author when the platform did not send one', () => {
    const gateway = new InMemoryReviewRequestTrackingGateway();
    const useCase = new TrackAssignmentUseCase(gateway);

    const result = useCase.execute({
      projectPath: '/my/project',
      mrInfo,
      assignedBy,
      author: null,
    });

    expect(result.author).toBeNull();
  });

  it('fills the author of an already tracked merge request and keeps it when none is sent', () => {
    const gateway = new InMemoryReviewRequestTrackingGateway();
    gateway.create(
      '/my/project',
      TrackedMrFactory.create({
        id: 'gitlab-my/project-42',
        mrNumber: 42,
        project: 'my/project',
        author: null,
      }),
    );
    const useCase = new TrackAssignmentUseCase(gateway);

    useCase.execute({
      projectPath: '/my/project',
      mrInfo,
      assignedBy,
      author: { username: 'carol', displayName: 'Carol' },
    });
    const result = useCase.execute({
      projectPath: '/my/project',
      mrInfo,
      assignedBy,
      author: null,
    });

    expect(result.author).toEqual({ username: 'carol', displayName: 'Carol' });
  });

  it('initializes parkedAt as null for new assignments and unparks existing parked MRs on reassignment', () => {
    const gateway = new InMemoryReviewRequestTrackingGateway();
    const useCase = new TrackAssignmentUseCase(gateway);

    const created = useCase.execute({
      projectPath: '/my/project',
      mrInfo,
      assignedBy,
      author: { username: 'carol', displayName: 'Carol' },
    });
    expect(created.parkedAt).toBeNull();

    gateway.update('/my/project', created.id, { parkedAt: '2026-11-10T10:00:00Z' });
    const reopened = useCase.execute({
      projectPath: '/my/project',
      mrInfo,
      assignedBy,
      author: { username: 'carol', displayName: 'Carol' },
    });
    expect(reopened.parkedAt).toBeNull();
  });
});
