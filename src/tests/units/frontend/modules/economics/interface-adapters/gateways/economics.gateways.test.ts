import { BudgetHttpGateway } from '@/frontend/modules/economics/interface-adapters/gateways/budget.http.gateway.js';
import { BudgetEventsRealtimeGateway } from '@/frontend/modules/economics/interface-adapters/gateways/budgetEvents.realtime.gateway.js';
import { TokenUsageHttpGateway } from '@/frontend/modules/economics/interface-adapters/gateways/tokenUsage.http.gateway.js';
import { BudgetStatusPayloadBuilder } from '@/tests/builders/frontend/budgetStatusPayload.builder.js';
import { TokenUsageSummaryPayloadBuilder } from '@/tests/builders/frontend/tokenUsageSummaryPayload.builder.js';
import { FakeHttpServer } from '@/tests/stubs/frontend/fakeHttpServer.stub.js';
import { FakeRealtimeClient } from '@/tests/stubs/frontend/fakeRealtimeClient.stub.js';

const SUMMARY_URL =
  '/api/token-usage/summary?projectPath=%2Frepos%2Fapi&since=2026-12-01T00%3A00%3A00.000Z';

describe('TokenUsageHttpGateway', () => {
  it('reads the summary of a project since a date', async () => {
    const server = new FakeHttpServer().answerJson(
      'GET',
      SUMMARY_URL,
      new TokenUsageSummaryPayloadBuilder().build(),
    );

    const summary = await new TokenUsageHttpGateway(server.httpClient()).fetchSummary(
      '/repos/api',
      '2026-12-01T00:00:00.000Z',
    );

    expect(summary).toMatchObject({
      recordCount: 3,
      totalTokens: 12_345,
      providers: [{ displayName: 'Anthropic', totalTokens: 12_345 }],
      medianMergeRequestCostUsd: '$1.40',
    });
  });

  it('reads a summary without providers, review split nor median', async () => {
    const {
      providers: _providers,
      jobTypes: _jobTypes,
      ...older
    } = new TokenUsageSummaryPayloadBuilder().build();
    const server = new FakeHttpServer().answerJson('GET', SUMMARY_URL, {
      ...older,
      medianMergeRequestCostUsd: undefined,
    });

    const summary = await new TokenUsageHttpGateway(server.httpClient()).fetchSummary(
      '/repos/api',
      '2026-12-01T00:00:00.000Z',
    );

    expect(summary).toMatchObject({ providers: [], jobTypes: [], medianMergeRequestCostUsd: null });
  });

  it('rejects a refused request', async () => {
    const server = new FakeHttpServer().answerJson('GET', SUMMARY_URL, { error: 'x' }, 400);

    await expect(
      new TokenUsageHttpGateway(server.httpClient()).fetchSummary(
        '/repos/api',
        '2026-12-01T00:00:00.000Z',
      ),
    ).rejects.toThrow('400');
  });
});

describe('BudgetHttpGateway', () => {
  it('reads the limit and the status', async () => {
    const server = new FakeHttpServer()
      .answerJson('GET', '/api/budget', { limitUsd: 450 })
      .answerJson('GET', '/api/budget/status', new BudgetStatusPayloadBuilder().build());
    const gateway = new BudgetHttpGateway(server.httpClient());

    expect(await gateway.fetchLimit()).toBe(450);
    expect(await gateway.fetchStatus()).toMatchObject({ consumedUsdFormatted: '$12.00' });
  });

  it('rejects a refused read', async () => {
    const server = new FakeHttpServer()
      .answerJson('GET', '/api/budget', {}, 500)
      .answerJson('GET', '/api/budget/status', {}, 500);
    const gateway = new BudgetHttpGateway(server.httpClient());

    await expect(gateway.fetchLimit()).rejects.toThrow('500');
    await expect(gateway.fetchStatus()).rejects.toThrow('500');
  });

  it('saves a limit and reads a refusal with or without message', async () => {
    const server = new FakeHttpServer().answerJson('POST', '/api/budget', { success: true });
    const gateway = new BudgetHttpGateway(server.httpClient());

    expect(await gateway.saveLimit(300)).toEqual({ saved: true });
    expect(server.requests[0].body).toEqual({ limitUsd: 300 });
    server.answerJson('POST', '/api/budget', { success: false, error: 'Too high' }, 400);
    expect(await gateway.saveLimit(9000)).toEqual({ saved: false, error: 'Too high' });
    server.answerJson('POST', '/api/budget', { success: false }, 400);
    expect(await gateway.saveLimit(9000)).toEqual({ saved: false, error: null });
  });

  it('rejects an unreadable save answer', async () => {
    const server = new FakeHttpServer().answer('POST', '/api/budget', () => new Response('<html>'));

    await expect(new BudgetHttpGateway(server.httpClient()).saveLimit(300)).rejects.toThrow();
  });
});

describe('BudgetEventsRealtimeGateway', () => {
  it('passes the valid budget messages and ignores the others', () => {
    const realtimeClient = new FakeRealtimeClient();
    const gateway = new BudgetEventsRealtimeGateway(realtimeClient);
    const received: string[] = [];
    gateway.onStatus((status) => received.push(`status ${status.consumedUsdFormatted}`));
    gateway.onExceeded((exceeded) => received.push(`exceeded !${exceeded.mrNumber}`));

    realtimeClient.emit({ type: 'budget-status', data: new BudgetStatusPayloadBuilder().build() });
    realtimeClient.emit({ type: 'budget-status' });
    realtimeClient.emit({
      type: 'budget-exceeded',
      data: { mrNumber: 42, limitUsd: 10, consumedUsd: 12 },
    });
    realtimeClient.emit({ type: 'budget-exceeded', data: { mrNumber: '42' } });

    expect(received).toEqual(['status $12.00', 'exceeded !42']);
  });
});
