import { describe, expect, it } from 'vitest';

import type { PreventiveActionApplication } from '@/frontend/modules/teamIntelligence/entities/teamIntelligence.gateway.js';
import { BackfillEventsRealtimeGateway } from '@/frontend/modules/teamIntelligence/interface-adapters/gateways/backfillEvents.realtime.gateway.js';
import { ProjectStatsHttpGateway } from '@/frontend/modules/teamIntelligence/interface-adapters/gateways/projectStats.http.gateway.js';
import { TeamActionsHttpGateway } from '@/frontend/modules/teamIntelligence/interface-adapters/gateways/teamActions.http.gateway.js';
import { FakeHttpServer } from '@/tests/stubs/frontend/fakeHttpServer.stub.js';
import { FakeRealtimeClient } from '@/tests/stubs/frontend/fakeRealtimeClient.stub.js';

const PAIRINGS = '/api/team-intelligence/pairings';
const APPLY = '/api/team-intelligence/actions/apply';

describe('TeamActionsHttpGateway', () => {
  it('sends the pairing and tells whether the server accepted it', async () => {
    const server = new FakeHttpServer().answerJson('PUT', PAIRINGS, { success: true });
    const gateway = new TeamActionsHttpGateway(server.httpClient());

    const accepted = await gateway.toggleCoReviewer({
      projectPath: '/repos/api',
      scope: 'checkout',
      coReviewer: null,
    });
    server.answerJson('PUT', PAIRINGS, { error: 'Scope requis' }, 400);
    const refused = await gateway.toggleCoReviewer({
      projectPath: '/repos/api',
      scope: 'checkout',
      coReviewer: 'hugo',
    });

    expect(server.requests[0]?.body).toEqual({
      path: '/repos/api',
      scope: 'checkout',
      coReviewer: null,
    });
    expect([accepted, refused]).toEqual([true, false]);
  });

  it('applies a snippet action and reads the outcome', async () => {
    const server = new FakeHttpServer().answerJson('POST', APPLY, { success: true });
    const gateway = new TeamActionsHttpGateway(server.httpClient());

    const outcome = await gateway.applyPreventiveAction({
      kind: 'snippet',
      projectPath: '/repos/api',
      patternId: 'security',
      targetRelativePath: '.claude/rules/a.md',
      content: '# A',
    });

    expect(server.requests[0]?.body).toEqual({
      path: '/repos/api',
      patternId: 'security',
      actionType: 'snippet',
      targetRelativePath: '.claude/rules/a.md',
      content: '# A',
    });
    expect(outcome).toEqual({ kind: 'applied' });
  });

  it('reads a refusal with or without its reason, and rejects a non-JSON answer', async () => {
    const server = new FakeHttpServer().answerJson('POST', APPLY, { error: 'Refusé' }, 422);
    const gateway = new TeamActionsHttpGateway(server.httpClient());
    const budget: PreventiveActionApplication = {
      kind: 'config-budget',
      projectPath: '/repos/api',
      patternId: 'oversized-pr',
      maxDiffLines: 600,
    };

    const withReason = await gateway.applyPreventiveAction(budget);
    server.answerJson('POST', APPLY, { success: false });
    const withoutReason = await gateway.applyPreventiveAction(budget);
    server.answer('POST', APPLY, () => new Response('<html>', { status: 500 }));

    expect(withReason).toEqual({ kind: 'refused', reason: 'Refusé' });
    expect(withoutReason).toEqual({ kind: 'refused', reason: null });
    await expect(gateway.applyPreventiveAction(budget)).rejects.toThrow();
  });
});

describe('ProjectStatsHttpGateway', () => {
  it('requests the project stats', async () => {
    const server = new FakeHttpServer().answerJson('GET', '/api/stats?path=%2Frepos%2Fapi', {});

    await new ProjectStatsHttpGateway(server.httpClient()).reloadProjectStats('/repos/api');

    expect(server.countOf('GET', '/api/stats?path=%2Frepos%2Fapi')).toBe(1);
  });
});

describe('BackfillEventsRealtimeGateway', () => {
  it('notifies each backfill-complete message until unsubscribed', () => {
    const realtimeClient = new FakeRealtimeClient();
    let completions = 0;
    const unsubscribe = new BackfillEventsRealtimeGateway(realtimeClient).onBackfillComplete(() => {
      completions += 1;
    });

    realtimeClient.emit({ type: 'backfill-complete' });
    unsubscribe();
    realtimeClient.emit({ type: 'backfill-complete' });

    expect(completions).toBe(1);
  });
});
