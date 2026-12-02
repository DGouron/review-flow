import { ServerStatusEventsRealtimeGateway } from '@/frontend/modules/serverStatus/interface-adapters/gateways/serverStatusEvents.realtime.gateway.js';
import { FakeRealtimeClient } from '@/tests/stubs/frontend/fakeRealtimeClient.stub.js';

describe('ServerStatusEventsRealtimeGateway', () => {
  it('reports a status change on each realtime state message only', () => {
    const realtimeClient = new FakeRealtimeClient();
    let changes = 0;
    new ServerStatusEventsRealtimeGateway(realtimeClient).onStatusChanged(() => (changes += 1));

    realtimeClient.emit({ type: 'state', activeReviews: [] });
    realtimeClient.emit({ type: 'log', log: {} });

    expect(changes).toBe(1);
  });

  it('stops listening once unsubscribed', () => {
    const realtimeClient = new FakeRealtimeClient();
    const stop = new ServerStatusEventsRealtimeGateway(realtimeClient).onStatusChanged(
      () => undefined,
    );

    stop();

    expect(realtimeClient.subscriberCount('state')).toBe(0);
  });
});
