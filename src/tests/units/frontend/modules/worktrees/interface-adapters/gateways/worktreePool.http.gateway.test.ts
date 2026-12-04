import type { WorktreeCleanupTarget } from '@/frontend/modules/worktrees/entities/worktreePool.js';
import { ReportRetentionHttpGateway } from '@/frontend/modules/worktrees/interface-adapters/gateways/reportRetention.http.gateway.js';
import { ReviewTitlesRealtimeGateway } from '@/frontend/modules/worktrees/interface-adapters/gateways/reviewTitles.realtime.gateway.js';
import { WorktreePoolHttpGateway } from '@/frontend/modules/worktrees/interface-adapters/gateways/worktreePool.http.gateway.js';
import type { ReviewJobsSnapshot } from '@/frontend/shared/shell/activityPorts.js';
import { ObservableValue } from '@/frontend/shared/shell/observableValue.js';
import { ReviewJobPayloadBuilder } from '@/tests/builders/frontend/reviewJobPayload.builder.js';
import { WorktreePoolBuilder } from '@/tests/builders/frontend/worktreePool.builder.js';
import { FakeHttpServer } from '@/tests/stubs/frontend/fakeHttpServer.stub.js';

const TARGET: WorktreeCleanupTarget = { platform: 'github', projectPath: 'acme/app', mrNumber: 7 };

function gatewayAnswering(server: FakeHttpServer): WorktreePoolHttpGateway {
  return new WorktreePoolHttpGateway(server.httpClient());
}

describe('WorktreePoolHttpGateway', () => {
  it('reads the pool and drops the fields the view does not use', async () => {
    const pool = new WorktreePoolBuilder().build();
    const server = new FakeHttpServer().answerJson('GET', '/api/worktrees', {
      ...pool,
      lastSweep: { ...pool.lastSweep, scanned: 12 },
    });

    expect(await gatewayAnswering(server).fetchPool()).toEqual(pool);
  });

  it('reads a pool without degraded rows as healthy', async () => {
    const payload: Record<string, unknown> = { ...new WorktreePoolBuilder().build() };
    delete payload.degraded;
    delete payload.degradedCount;
    const server = new FakeHttpServer().answerJson('GET', '/api/worktrees', payload);

    expect(await gatewayAnswering(server).fetchPool()).toMatchObject({
      degraded: [],
      degradedCount: 0,
    });
  });

  it('rejects an error answer or an unreadable pool', async () => {
    const unavailable = new FakeHttpServer().answerJson('GET', '/api/worktrees', {}, 503);
    const unreadable = new FakeHttpServer().answerJson('GET', '/api/worktrees', {
      totalCount: 'x',
    });

    await expect(gatewayAnswering(unavailable).fetchPool()).rejects.toThrow('503');
    await expect(gatewayAnswering(unreadable).fetchPool()).rejects.toThrow();
  });

  it('posts the sweep without body and reads its outcome from the status', async () => {
    const outcomeOf = async (status: number) =>
      gatewayAnswering(
        new FakeHttpServer().answerJson('POST', '/api/worktrees/sweep', {}, status),
      ).runSweep();
    const server = new FakeHttpServer().answerJson('POST', '/api/worktrees/sweep', {});

    await gatewayAnswering(server).runSweep();

    expect(server.requests).toEqual([{ method: 'POST', url: '/api/worktrees/sweep', body: null }]);
    expect([await outcomeOf(200), await outcomeOf(409), await outcomeOf(500)]).toEqual([
      'swept',
      'already-running',
      'failed',
    ]);
  });

  it('posts the cleanup identity and refuses on any error status', async () => {
    const server = new FakeHttpServer().answerJson('POST', '/api/worktrees/cleanup', {
      status: 'removed',
    });
    const refusing = new FakeHttpServer().answerJson('POST', '/api/worktrees/cleanup', {}, 404);

    const outcome = await gatewayAnswering(server).forceCleanup(TARGET);

    expect(outcome).toBe('cleaned');
    expect(server.requests[0].body).toEqual(TARGET);
    expect(await gatewayAnswering(refusing).forceCleanup(TARGET)).toBe('refused');
  });
});

describe('ReportRetentionHttpGateway', () => {
  const purgeAnswering = (body: unknown, status = 200) =>
    new ReportRetentionHttpGateway(
      new FakeHttpServer().answerJson('POST', '/api/reviews/cleanup', body, status).httpClient(),
    ).purgeExpiredReports();

  it('reads the deleted count of a successful purge', async () => {
    expect(await purgeAnswering({ success: true, deletedCount: 3 })).toEqual({
      kind: 'purged',
      deletedCount: 3,
    });
    expect(await purgeAnswering({ success: true })).toEqual({ kind: 'purged', deletedCount: 0 });
  });

  it('fails without success, whatever the status', async () => {
    expect(await purgeAnswering({ success: false, error: 'x' })).toEqual({ kind: 'failed' });
    expect(await purgeAnswering('Internal Server Error', 500)).toEqual({ kind: 'failed' });
  });
});

describe('ReviewTitlesRealtimeGateway', () => {
  it('reads the project, number and title of the active reviews of the feed', () => {
    const reviewJobs = new ObservableValue<ReviewJobsSnapshot>({
      activeReviews: [
        new ReviewJobPayloadBuilder().build(),
        { id: 'broken', mrNumber: '12', project: 'acme/api' },
        { id: 'untitled', mrNumber: 13, project: 'acme/api' },
      ],
      recentReviews: [],
    });

    expect(new ReviewTitlesRealtimeGateway(reviewJobs).current()).toEqual([
      { projectPath: 'acme/api', mrNumber: 42, title: 'feat(api): add rate limiting' },
      { projectPath: 'acme/api', mrNumber: 13, title: '' },
    ]);
  });
});
