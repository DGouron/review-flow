import { MergeRequestTrackingHttpGateway } from '@/frontend/modules/reviewQueue/interface-adapters/gateways/mergeRequestTracking.http.gateway.js';
import {
  QUEUE_DENSITY_STORAGE_KEY,
  QueueDensityStorageGateway,
} from '@/frontend/modules/reviewQueue/interface-adapters/gateways/queueDensity.storage.gateway.js';
import {
  ActiveJobsRealtimeGateway,
  QueueEventsRealtimeGateway,
} from '@/frontend/modules/reviewQueue/interface-adapters/gateways/queueEvents.realtime.gateway.js';
import {
  PendingReviewsHttpGateway,
  ProjectRemotesHttpGateway,
  ReviewCancellationHttpGateway,
  SizeBlocksHttpGateway,
} from '@/frontend/modules/reviewQueue/interface-adapters/gateways/queueWorkload.http.gateway.js';
import { ReviewFilesHttpGateway } from '@/frontend/modules/reviewQueue/interface-adapters/gateways/reviewFiles.http.gateway.js';
import type { ReviewJobsSnapshot } from '@/frontend/shared/shell/activityPorts.js';
import { ObservableValue } from '@/frontend/shared/shell/observableValue.js';
import { PendingReviewPayloadBuilder } from '@/tests/builders/frontend/pendingReviewPayload.builder.js';
import { ReviewFilePayloadBuilder } from '@/tests/builders/frontend/reviewFilePayload.builder.js';
import { ReviewJobPayloadBuilder } from '@/tests/builders/frontend/reviewJobPayload.builder.js';
import { SizeBlockPayloadBuilder } from '@/tests/builders/frontend/sizeBlockPayload.builder.js';
import { TrackedMergeRequestPayloadBuilder } from '@/tests/builders/frontend/trackedMergeRequestPayload.builder.js';
import { TrackingAnswerPayloadBuilder } from '@/tests/builders/frontend/trackingAnswerPayload.builder.js';
import { FakeHttpServer } from '@/tests/stubs/frontend/fakeHttpServer.stub.js';
import { FakeRealtimeClient } from '@/tests/stubs/frontend/fakeRealtimeClient.stub.js';
import { InMemoryStorage } from '@/tests/stubs/frontend/inMemoryStorage.stub.js';

const TRACKING_URL = '/api/mr-tracking?path=%2Frepos%2Fapi';

function bodyOf(server: FakeHttpServer, url: string): unknown {
  return server.requests.find((request) => request.url === url)?.body;
}

describe('merge request tracking http gateway', () => {
  it('reads the tracked merge requests, their latest outcome and the project policies', async () => {
    const parked = new TrackedMergeRequestPayloadBuilder()
      .withMergeRequest(3)
      .parkedAt('2026-12-01T00:00:00Z');
    const server = new FakeHttpServer().answerJson(
      'GET',
      TRACKING_URL,
      new TrackingAnswerPayloadBuilder()
        .withPendingFix(
          new TrackedMergeRequestPayloadBuilder().graded('C', 'changes').withThreads(1, 2).build(),
        )
        .withParked(parked.build(), { ...parked.build(), id: 'x', parkedAt: '' })
        .withMerged({ mrNumber: 9, state: 'merged', title: 'Done' })
        .withDormantThreshold(14)
        .withReviewSla(48, 60)
        .build(),
    );

    const tracking = await new MergeRequestTrackingHttpGateway(server.httpClient()).fetchTracking(
      '/repos/api',
    );

    expect(tracking?.pendingFix[0]).toMatchObject({
      id: 'gitlab-acme/api-12',
      mrNumber: 12,
      author: { username: 'alice', displayName: 'Alice Martin' },
      openThreads: 1,
      totalThreads: 2,
      outcome: { verdict: 'changes', grade: 'C' },
    });
    expect(tracking?.parked.map((mergeRequest) => mergeRequest.parkedAt)).toEqual([
      '2026-12-01T00:00:00Z',
      null,
    ]);
    expect(tracking?.merged).toEqual([
      { mrNumber: 9, platform: null, state: 'merged', url: null, title: 'Done' },
    ]);
    expect(tracking).toMatchObject({
      dormantThresholdDays: 14,
      reviewSla: { targetHours: 48, warningPercent: 60 },
    });
  });

  it('keeps the defaults for invalid policies and answers null when refused', async () => {
    const server = new FakeHttpServer().answerJson('GET', TRACKING_URL, {
      ...new TrackingAnswerPayloadBuilder().build(),
      dormantThresholdDays: -1,
      reviewSla: null,
    });
    const gateway = new MergeRequestTrackingHttpGateway(server.httpClient());

    expect(await gateway.fetchTracking('/repos/api')).toMatchObject({
      dormantThresholdDays: 30,
      reviewSla: { targetHours: 24, warningPercent: 75 },
    });
    server.answerJson('GET', TRACKING_URL, new TrackingAnswerPayloadBuilder().refused().build());
    expect(await gateway.fetchTracking('/repos/api')).toBeNull();
  });

  it('sends the legacy bodies of the actions and reads their answers', async () => {
    const server = new FakeHttpServer()
      .answerJson('POST', '/api/mr-tracking/followup', { success: true, mrNumber: 12 })
      .answerJson('POST', '/api/mr-tracking/nudge', {
        success: true,
        nudged: ['a'],
        failed: [{ id: 'b' }],
      })
      .answerJson('POST', '/api/mr-tracking/park', { success: true, parked: ['a'] })
      .answerJson('POST', '/api/mr-tracking/unpark', { success: false, error: 'nope' })
      .answerJson('POST', '/api/mr-tracking/sync', { success: true })
      .answerJson('POST', '/api/mr-tracking/mark-as-merged', { success: true })
      .answerJson('POST', '/api/mr-tracking/close-dormant', {
        success: true,
        closed: ['a'],
        failed: [],
      })
      .answerJson('POST', '/api/mr-tracking/force-start', { success: true }, 409);
    const gateway = new MergeRequestTrackingHttpGateway(server.httpClient());

    expect(await gateway.requestFollowup('a', '/repos/api')).toEqual({
      success: true,
      error: null,
      mrNumber: '12',
    });
    expect(await gateway.nudge('/repos/api', ['a', 'b'], 'fr')).toEqual({
      success: true,
      doneIds: ['a'],
      failedCount: 1,
      error: null,
    });
    expect((await gateway.park('/repos/api', ['a'])).doneIds).toEqual(['a']);
    expect(await gateway.unpark('/repos/api', ['a'])).toMatchObject({
      success: false,
      error: 'nope',
    });
    expect((await gateway.syncThreads('/repos/api')).success).toBe(true);
    expect((await gateway.markAsMerged('a', null)).success).toBe(true);
    expect((await gateway.closeDormant('/repos/api', ['a'], 'Bye')).doneIds).toEqual(['a']);
    expect((await gateway.forceStart('a', '/repos/api')).success).toBe(false);
    expect(bodyOf(server, '/api/mr-tracking/nudge')).toEqual({
      projectPath: '/repos/api',
      mrIds: ['a', 'b'],
      language: 'fr',
    });
    expect(bodyOf(server, '/api/mr-tracking/mark-as-merged')).toEqual({ mrId: 'a' });
    expect(bodyOf(server, '/api/mr-tracking/close-dormant')).toEqual({
      projectPath: '/repos/api',
      mrIds: ['a'],
      comment: 'Bye',
    });
  });

  it('fails like an unreachable server on an answer without JSON', async () => {
    const server = new FakeHttpServer().answer(
      'POST',
      '/api/mr-tracking/followup',
      () => new Response(''),
    );

    await expect(
      new MergeRequestTrackingHttpGateway(server.httpClient()).requestFollowup('a', '/repos/api'),
    ).rejects.toThrow('without JSON');
  });
});

describe('queue workload http gateways', () => {
  it('reads the pending reviews and the answers of their confirmation', async () => {
    const server = new FakeHttpServer()
      .answerJson('GET', '/api/pending-reviews', {
        pendingReviews: [new PendingReviewPayloadBuilder().build()],
      })
      .answerJson(
        'POST',
        '/api/pending-reviews/p%201/confirm',
        { status: 'already-running', message: 'Déjà lancée' },
        409,
      )
      .answerJson('DELETE', '/api/pending-reviews/p%201', { status: 'dismissed' });
    const gateway = new PendingReviewsHttpGateway(server.httpClient());

    expect(await gateway.fetchPendingReviews()).toEqual([
      {
        identifier: 'pending-21',
        projectPath: 'acme/api',
        mrNumber: 21,
        platform: 'gitlab',
        title: 'fix(auth): refresh tokens',
        url: 'https://gitlab.example.com/acme/api/-/merge_requests/21',
        createdAt: '2026-12-02T09:00:00.000Z',
      },
    ]);
    expect(await gateway.confirm('p 1')).toEqual({ ok: false, message: 'Déjà lancée' });
    expect(await gateway.dismiss('p 1')).toEqual({ ok: true, message: null });
  });

  it('reads the size blocks and rejects a refused answer', async () => {
    const server = new FakeHttpServer().answerJson('GET', '/api/size-blocks', {
      blocks: [new SizeBlockPayloadBuilder().build()],
    });
    const gateway = new SizeBlocksHttpGateway(server.httpClient());

    expect((await gateway.fetchSizeBlocks())[0]).toMatchObject({
      mrId: 'gitlab-acme/api-30',
      countedLines: 1800,
      budget: 600,
    });
    server.answerJson('GET', '/api/size-blocks', { error: 'down' }, 500);
    await expect(gateway.fetchSizeBlocks()).rejects.toThrow('500');
  });

  it('cancels a review job, with or without a project', async () => {
    const server = new FakeHttpServer().answerJson('POST', '/api/reviews/cancel/job-1', {
      success: false,
      status: 'already-completed',
    });
    const gateway = new ReviewCancellationHttpGateway(server.httpClient());

    expect(await gateway.cancel('job-1', null)).toEqual({ kind: 'already-completed' });
    server.answerJson('POST', '/api/reviews/cancel/job-1', {
      success: false,
      error: 'Unknown job',
    });
    expect(await gateway.cancel('job-1', '/repos/api')).toEqual({
      kind: 'refused',
      error: 'Unknown job',
    });
    server.answerJson('POST', '/api/reviews/cancel/job-1', { success: true });
    expect(await gateway.cancel('job-1', null)).toEqual({ kind: 'cancelled' });
    expect(server.requests.map((request) => request.body)).toEqual([
      { mrId: 'job-1' },
      { projectPath: '/repos/api', mrId: 'job-1' },
      { mrId: 'job-1' },
    ]);
  });

  it('reads the remote of a known project', async () => {
    const server = new FakeHttpServer().answerJson('GET', '/api/repositories', {
      repositories: [{ name: 'api', localPath: '/repos/api', remoteUrl: 'git@x:acme/api.git' }],
    });
    const gateway = new ProjectRemotesHttpGateway(server.httpClient());

    expect(await gateway.remoteUrlOf('/repos/api')).toBe('git@x:acme/api.git');
    expect(await gateway.remoteUrlOf('/repos/other')).toBeNull();
  });
});

describe('review files http gateway', () => {
  it('lists, reads and deletes the review reports', async () => {
    const server = new FakeHttpServer()
      .answerJson('GET', '/api/reviews', {
        reviews: [new ReviewFilePayloadBuilder().followup().build()],
      })
      .answerJson('GET', '/api/reviews/a.md', { filename: 'a.md', content: '# A' })
      .answerJson('DELETE', '/api/reviews/a.md', { success: false, error: 'locked' });
    const gateway = new ReviewFilesHttpGateway(server.httpClient());

    expect(await gateway.fetchReviewFiles(null)).toEqual([
      {
        filename: '2026-12-01-MR-12-review.md',
        mrNumber: '12',
        title: 'Add rate limiting',
        type: 'followup',
        sizeBytes: 2048,
        date: '2026-12-01 10:00',
      },
    ]);
    expect(await gateway.readReviewFile('a.md')).toBe('# A');
    expect(await gateway.deleteReviewFile('a.md')).toEqual({ success: false, error: 'locked' });
  });
});

describe('queue storage and realtime gateways', () => {
  it('remembers the queue density, compact by default', () => {
    const storage = new InMemoryStorage();
    const gateway = new QueueDensityStorageGateway(storage);

    expect(gateway.read()).toBe('compact');
    gateway.write('comfortable');
    expect(storage.read(QUEUE_DENSITY_STORAGE_KEY)).toBe('comfortable');
    expect(gateway.read()).toBe('comfortable');
  });

  it('reads the active jobs of the shell feed with their agent steps', () => {
    const feed = new ObservableValue<ReviewJobsSnapshot>({
      activeReviews: [
        new ReviewJobPayloadBuilder()
          .running()
          .followup()
          .withAgents([
            { name: 'security', status: 'completed' },
            { name: 'tests', status: 'running' },
            { name: 'docs', status: 'waiting' },
          ])
          .build(),
      ],
      recentReviews: [],
    });
    const gateway = new ActiveJobsRealtimeGateway(feed);
    let changes = 0;
    gateway.onChange(() => (changes += 1));

    expect(gateway.current()[0]).toMatchObject({
      id: 'gitlab-acme/api-42',
      isRunning: true,
      isQueued: false,
      isFollowup: true,
      steps: [
        { label: 'security', status: 'completed' },
        { label: 'tests', status: 'running' },
        { label: 'docs', status: 'pending' },
      ],
    });
    feed.set(feed.current());
    expect(changes).toBe(1);
  });

  it('forwards the realtime state and pending-changed messages', () => {
    const realtimeClient = new FakeRealtimeClient();
    const gateway = new QueueEventsRealtimeGateway(realtimeClient);
    const received: string[] = [];
    gateway.onServerState(() => received.push('state'));
    gateway.onPendingReviewsChanged(() => received.push('pending'));

    realtimeClient.emit({ type: 'state' });
    realtimeClient.emit({ type: 'pending-changed' });

    expect(received).toEqual(['state', 'pending']);
  });
});
