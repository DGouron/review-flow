import { SetupRunHttpGateway } from '@/frontend/modules/setupWizard/interface-adapters/gateways/setupRun.http.gateway.js';
import type { FetchFunction } from '@/frontend/shared/foundation/fetchHttpClient.js';
import { FetchHttpClient } from '@/frontend/shared/foundation/fetchHttpClient.js';
import { SetupStatePayloadBuilder } from '@/tests/builders/frontend/setupStatePayload.builder.js';

type Call = { readonly url: string; readonly init: RequestInit | undefined };

function gatewayAnswering(answer: () => Response) {
  const calls: Call[] = [];
  const fetchFunction: FetchFunction = async (url, init) => {
    calls.push({ url, init });
    return answer();
  };
  return { calls, gateway: new SetupRunHttpGateway(new FetchHttpClient(fetchFunction)) };
}

describe('SetupRunHttpGateway', () => {
  describe('start', () => {
    it('owns the run it started', async () => {
      const { calls, gateway } = gatewayAnswering(() => Response.json({ runId: 'run-1' }));

      const run = await gateway.start();

      expect(run).toEqual({ runId: 'run-1', ownership: 'owner' });
      expect(calls).toEqual([{ url: '/api/setup/start', init: { method: 'POST' } }]);
    });

    it('observes the run already active in another tab', async () => {
      const { gateway } = gatewayAnswering(() =>
        Response.json({ error: 'setup-already-active', runId: 'run-9' }, { status: 409 }),
      );

      expect(await gateway.start()).toEqual({ runId: 'run-9', ownership: 'observer' });
    });

    it('rejects a server error or a body without run', async () => {
      const failing = gatewayAnswering(() => Response.json({ error: 'boom' }, { status: 500 }));
      const malformed = gatewayAnswering(() => Response.json({ status: 'started' }));

      await expect(failing.gateway.start()).rejects.toThrow('status 500');
      await expect(malformed.gateway.start()).rejects.toThrow();
    });
  });

  it('cancel: posts without body', async () => {
    const { calls, gateway } = gatewayAnswering(() => Response.json({ status: 'cancelled' }));

    await gateway.cancel();

    expect(calls).toEqual([{ url: '/api/setup/cancel', init: { method: 'POST' } }]);
  });

  describe('submitAnswer', () => {
    it('posts { runId, kind, value } as JSON', async () => {
      const { calls, gateway } = gatewayAnswering(() => Response.json({ status: 'written' }));

      const delivery = await gateway.submitAnswer('run-1', {
        kind: 'multiSelect',
        value: ['solid', 'testing'],
      });

      expect(delivery).toBe('accepted');
      expect(calls[0]?.url).toBe('/api/setup/input');
      expect(calls[0]?.init?.method).toBe('POST');
      expect(calls[0]?.init?.body).toBe(
        '{"runId":"run-1","kind":"multiSelect","value":["solid","testing"]}',
      );
    });

    it('tells an expired session from any other refusal', async () => {
      const expired = gatewayAnswering(() =>
        Response.json({ error: 'no-active-run' }, { status: 409 }),
      );
      const invalid = gatewayAnswering(() =>
        Response.json({ error: 'invalid-input' }, { status: 400 }),
      );
      const broken = gatewayAnswering(() => new Response('Bad gateway', { status: 502 }));

      expect(await expired.gateway.submitAnswer('run-1', { kind: 'confirm', value: true })).toBe(
        'sessionExpired',
      );
      expect(await invalid.gateway.submitAnswer('run-1', { kind: 'text', value: '' })).toBe(
        'refused',
      );
      expect(await broken.gateway.submitAnswer('run-1', { kind: 'text', value: '' })).toBe(
        'refused',
      );
    });
  });

  describe('loadPersistedProgress', () => {
    it('turns each persisted outcome into a step completion event', async () => {
      const { calls, gateway } = gatewayAnswering(() =>
        Response.json(
          new SetupStatePayloadBuilder()
            .withStepOutcome('pipeline', { status: 'blocked', remediation: 'Add a git remote' })
            .withStepOutcome('not-a-step', { status: 'succeeded' })
            .build(),
        ),
      );

      const events = await gateway.loadPersistedProgress();

      expect(calls[0]?.url).toBe('/api/setup/state');
      expect(events).toEqual([
        {
          step: 'dependencies',
          status: 'succeeded',
          message: 'Dépendances présentes',
          remediation: null,
        },
        { step: 'pipeline', status: 'blocked', message: null, remediation: 'Add a git remote' },
      ]);
    });

    it('answers no event when nothing is persisted yet', async () => {
      const { gateway } = gatewayAnswering(() =>
        Response.json(new SetupStatePayloadBuilder().withoutState().build()),
      );

      expect(await gateway.loadPersistedProgress()).toEqual([]);
    });

    it('rejects a failed or unexpected answer', async () => {
      const failing = gatewayAnswering(() => new Response('Bad gateway', { status: 502 }));
      const unexpected = gatewayAnswering(() => Response.json({ steps: [] }));

      await expect(failing.gateway.loadPersistedProgress()).rejects.toThrow('status 502');
      await expect(unexpected.gateway.loadPersistedProgress()).rejects.toThrow();
    });
  });
});
