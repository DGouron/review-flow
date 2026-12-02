import { describe, it, expect } from 'vitest';

import { startGitHubWebhookAllowlistScheduler } from '@/frameworks/scheduler/githubWebhookAllowlistScheduler.js';
import type { GitHubHookRangesGateway } from '@/modules/platform-integration/entities/transport/githubHookRanges.gateway.js';
import { transportGuardMiddleware } from '@/modules/platform-integration/interface-adapters/controllers/webhook/transportGuard.middleware.js';
import { TransportRejectionLog } from '@/modules/platform-integration/interface-adapters/controllers/webhook/transportRejectionLog.js';
import { ForwardedForClientIpResolver } from '@/modules/platform-integration/interface-adapters/gateways/transport/clientIpResolver.forwardedFor.gateway.js';
import { GitHubHookRangesHttpGateway } from '@/modules/platform-integration/interface-adapters/gateways/transport/hookRanges.github.http.gateway.js';
import { RefreshGitHubWebhookAllowlistUseCase } from '@/modules/platform-integration/usecases/transport/refreshGitHubWebhookAllowlist.usecase.js';
import { HookRangesSnapshotBuilder } from '@/tests/builders/hookRangesSnapshot.builder.js';
import { createCapturingLogger } from '@/tests/stubs/capturingLogger.stub.js';
import { StubGitHubHookRangesGateway } from '@/tests/stubs/githubHookRanges.stub.js';
import { StubHookRangesCacheGateway } from '@/tests/stubs/hookRangesCache.stub.js';

const TRUSTED_HOP = '127.0.0.1';
const STALE_MANUAL_RANGES = ['192.30.252.0/22', '140.82.112.0/20'];
const NEW_GITHUB_SENDER = '9.234.106.50';
const NEW_GITHUB_IPV6_SENDER = '2606:50c0:8000::154';

async function deliverGitHubWebhook(options: {
  hookRangesGateway: GitHubHookRangesGateway;
  hookRangesCacheGateway?: StubHookRangesCacheGateway;
  senderAddress: string;
}) {
  const capturing = createCapturingLogger();
  const scheduler = await startGitHubWebhookAllowlistScheduler({
    refreshAllowlist: new RefreshGitHubWebhookAllowlistUseCase({
      hookRangesGateway: options.hookRangesGateway,
      hookRangesCacheGateway: options.hookRangesCacheGateway ?? new StubHookRangesCacheGateway(),
      manualRanges: STALE_MANUAL_RANGES,
      logger: capturing.logger,
      now: () => new Date('2026-11-16T10:00:00.000Z'),
    }),
    initialRanges: STALE_MANUAL_RANGES,
    intervalMs: 86_400_000,
    logger: capturing.logger,
  });

  let accepted = false;
  let status: number | null = null;
  transportGuardMiddleware(
    {
      request: {
        socket: { remoteAddress: TRUSTED_HOP },
        headers: { 'x-forwarded-proto': 'https', 'x-forwarded-for': options.senderAddress },
      },
      reply: {
        code: (code: number) => {
          status = code;
        },
        send: () => {},
      },
      next: () => {
        accepted = true;
      },
      resolver: new ForwardedForClientIpResolver(),
      rejectionLog: new TransportRejectionLog({ logger: capturing.logger, now: () => 0 }),
    },
    { trustedHopAddress: TRUSTED_HOP, allowedCidrRanges: scheduler.currentRanges() },
  );
  scheduler.stop();

  return { accepted, status, capturing };
}

describe('GitHub webhook allowlist read from GitHub meta (acceptance)', () => {
  it('accepts a webhook from a newly published GitHub range missing from WEBHOOK_ALLOWED_CIDR_RANGES', async () => {
    const outcome = await deliverGitHubWebhook({
      hookRangesGateway: StubGitHubHookRangesGateway.returning(['9.234.106.48/28']),
      senderAddress: NEW_GITHUB_SENDER,
    });

    expect(outcome.accepted).toBe(true);
  });

  it('accepts a webhook from a GitHub ipv6 range', async () => {
    const outcome = await deliverGitHubWebhook({
      hookRangesGateway: StubGitHubHookRangesGateway.returning(['2606:50c0::/32']),
      senderAddress: NEW_GITHUB_IPV6_SENDER,
    });

    expect(outcome.accepted).toBe(true);
  });

  it('keeps accepting from the cached ranges when GitHub meta is unreachable', async () => {
    const outcome = await deliverGitHubWebhook({
      hookRangesGateway: StubGitHubHookRangesGateway.failing('getaddrinfo ENOTFOUND'),
      hookRangesCacheGateway: new StubHookRangesCacheGateway(
        new HookRangesSnapshotBuilder().build(),
      ),
      senderAddress: NEW_GITHUB_SENDER,
    });

    expect(outcome.accepted).toBe(true);
  });

  it('falls back to the variable alone without cache, and the refusal is visible in the logs', async () => {
    const outcome = await deliverGitHubWebhook({
      hookRangesGateway: StubGitHubHookRangesGateway.failing('getaddrinfo ENOTFOUND'),
      senderAddress: NEW_GITHUB_SENDER,
    });

    expect(outcome.accepted).toBe(false);
    expect(outcome.status).toBe(403);
    expect(outcome.capturing.errorMessages.join('\n')).toContain('WEBHOOK_ALLOWED_CIDR_RANGES');
    expect(outcome.capturing.warnMessages.join('\n')).toContain(NEW_GITHUB_SENDER);
    expect(outcome.capturing.warnMessages.join('\n')).toContain('off-allowlist');
  });

  it('ignores a poisoned GitHub meta answer: the cache is kept and the reason is logged', async () => {
    const goodSnapshot = new HookRangesSnapshotBuilder().build();
    const hookRangesCacheGateway = new StubHookRangesCacheGateway(goodSnapshot);
    const poisonedMeta = new GitHubHookRangesHttpGateway({
      fetchFunction: async () =>
        new Response(JSON.stringify({ hooks: ['192.30.252.0/22', '0.0.0.0/0'] }), { status: 200 }),
    });

    const fromAnywhere = await deliverGitHubWebhook({
      hookRangesGateway: poisonedMeta,
      hookRangesCacheGateway,
      senderAddress: '203.0.113.7',
    });
    const fromGitHub = await deliverGitHubWebhook({
      hookRangesGateway: poisonedMeta,
      hookRangesCacheGateway,
      senderAddress: NEW_GITHUB_SENDER,
    });

    expect(fromAnywhere.accepted).toBe(false);
    expect(fromGitHub.accepted).toBe(true);
    expect(hookRangesCacheGateway.stored).toEqual(goodSnapshot);
    expect(fromAnywhere.capturing.warnMessages.join('\n')).toContain('too broad');
  });
});
