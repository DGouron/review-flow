import { composeServerActivity } from '@/frontend/modules/serverActivity/serverActivity.composition.js';
import type { ReviewJobsSnapshot } from '@/frontend/shared/shell/activityPorts.js';
import { ReviewJobPayloadBuilder } from '@/tests/builders/frontend/reviewJobPayload.builder.js';
import { StatusPayloadBuilder } from '@/tests/builders/frontend/statusPayload.builder.js';
import { flushPendingWork } from '@/tests/helpers/frontend/flushPendingWork.js';
import { FakeHttpServer } from '@/tests/stubs/frontend/fakeHttpServer.stub.js';
import { FakeRealtimeClient } from '@/tests/stubs/frontend/fakeRealtimeClient.stub.js';
import { ManualScheduler } from '@/tests/stubs/frontend/manualScheduler.stub.js';
import { RecordingLoadingTracker } from '@/tests/stubs/frontend/shellPorts.stub.js';

function startedActivity(status = new StatusPayloadBuilder().build()) {
  const server = new FakeHttpServer().answerJson('GET', '/api/status', status);
  const realtimeClient = new FakeRealtimeClient();
  const scheduler = new ManualScheduler();
  const loading = new RecordingLoadingTracker();
  const module = composeServerActivity({
    httpClient: server.httpClient(),
    realtimeClient,
    scheduler,
    loading,
  });
  const snapshots: ReviewJobsSnapshot[] = [];
  module.reviewJobs.subscribe((jobs) => snapshots.push(jobs));
  const stop = module.controller.start();
  return { server, realtimeClient, scheduler, loading, module, snapshots, stop };
}

describe('ServerActivityController', () => {
  it('publishes the jobs and the version of the status, tracking the status load', async () => {
    const active = new ReviewJobPayloadBuilder().running().build();
    const { module, loading } = startedActivity(
      new StatusPayloadBuilder().withUpdateAvailable('4.1.0').withActiveJobs(active).build(),
    );
    await flushPendingWork();

    expect(module.reviewJobs.current().activeReviews).toEqual([active]);
    expect(module.serverStatus.current()).toEqual({
      kind: 'reachable',
      version: { current: '4.0.1', latest: '4.1.0', updateAvailable: true },
    });
    expect(loading.events).toEqual(['start:status', 'finish:status']);
  });

  it('polls the status every 5 s', async () => {
    const { server, scheduler } = startedActivity();
    await flushPendingWork();

    scheduler.advanceBy(10000);
    await flushPendingWork();

    expect(server.countOf('GET', '/api/status')).toBe(3);
  });

  it('reports an unreachable server and keeps the last jobs', async () => {
    const { server, scheduler, module, snapshots } = startedActivity();
    await flushPendingWork();
    server.fail('GET', '/api/status');

    scheduler.advanceBy(5000);
    await flushPendingWork();

    expect(module.serverStatus.current()).toEqual({ kind: 'unreachable' });
    expect(snapshots).toHaveLength(1);
  });

  it('replaces the jobs on realtime init and state messages', async () => {
    const { realtimeClient, module } = startedActivity();
    await flushPendingWork();
    const running = new ReviewJobPayloadBuilder().running().build();
    const done = new ReviewJobPayloadBuilder().withMergeRequest(7).completed().build();

    realtimeClient.emit({ type: 'init', activeReviews: [running], recentReviews: [] });
    realtimeClient.emit({ type: 'state', activeReviews: [], recentReviews: [done] });

    expect(module.reviewJobs.current()).toEqual({ activeReviews: [], recentReviews: [done] });
  });

  it('updates the progress of an active review, and ignores an unknown one', async () => {
    const { realtimeClient, module, snapshots } = startedActivity();
    await flushPendingWork();
    const running = new ReviewJobPayloadBuilder().running().build();
    realtimeClient.emit({ type: 'state', activeReviews: [running], recentReviews: [] });

    realtimeClient.emit({
      type: 'progress',
      jobId: running.id,
      progress: { phase: 'synthesizing' },
    });
    realtimeClient.emit({ type: 'progress', jobId: 'unknown', progress: { phase: 'publishing' } });

    expect(module.reviewJobs.current().activeReviews[0].progress).toEqual({
      phase: 'synthesizing',
    });
    expect(snapshots).toHaveLength(3);
  });

  it('reads missing status fields like the legacy fallbacks', async () => {
    const server = new FakeHttpServer().answerJson('GET', '/api/status', { status: 'running' });
    const module = composeServerActivity({
      httpClient: server.httpClient(),
      realtimeClient: new FakeRealtimeClient(),
      scheduler: new ManualScheduler(),
      loading: new RecordingLoadingTracker(),
    });

    module.controller.start();
    await flushPendingWork();

    expect(module.serverStatus.current()).toEqual({
      kind: 'reachable',
      version: { current: '?', latest: null, updateAvailable: false },
    });
    expect(module.reviewJobs.current()).toEqual({ activeReviews: [], recentReviews: [] });
  });

  it('stops polling and listening once stopped', async () => {
    const { server, scheduler, realtimeClient, stop } = startedActivity();
    await flushPendingWork();

    stop();
    scheduler.advanceBy(20000);
    await flushPendingWork();

    expect(server.countOf('GET', '/api/status')).toBe(1);
    expect(realtimeClient.subscriberCount('state')).toBe(0);
    expect(realtimeClient.subscriberCount('progress')).toBe(0);
  });
});
