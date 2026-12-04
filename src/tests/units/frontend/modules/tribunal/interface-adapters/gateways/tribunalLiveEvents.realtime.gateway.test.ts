import { describe, expect, it } from 'vitest';

import { TribunalLiveEventsRealtimeGateway } from '@/frontend/modules/tribunal/interface-adapters/gateways/tribunalLiveEvents.realtime.gateway.js';
import { FakeRealtimeClient } from '@/tests/stubs/frontend/fakeRealtimeClient.stub.js';

describe('Tribunal live events realtime gateway', () => {
  it('reports every `state` message until unsubscribed', () => {
    const realtimeClient = new FakeRealtimeClient();
    let changes = 0;
    const unsubscribe = new TribunalLiveEventsRealtimeGateway(realtimeClient).onStateChanged(() => {
      changes += 1;
    });

    realtimeClient.emit({ type: 'state' });
    realtimeClient.emit({ type: 'init' });
    unsubscribe();
    realtimeClient.emit({ type: 'state' });

    expect(changes).toBe(1);
  });
});
