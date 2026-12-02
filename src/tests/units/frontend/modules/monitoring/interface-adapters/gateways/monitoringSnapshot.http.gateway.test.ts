import { MonitoringSnapshotHttpGateway } from '@/frontend/modules/monitoring/interface-adapters/gateways/monitoringSnapshot.http.gateway.js';
import { MonitoringSnapshotBuilder } from '@/tests/builders/frontend/monitoringSnapshot.builder.js';
import { FakeHttpServer } from '@/tests/stubs/frontend/fakeHttpServer.stub.js';

function gatewayAnswering(body: unknown, status = 200): MonitoringSnapshotHttpGateway {
  return new MonitoringSnapshotHttpGateway(
    new FakeHttpServer().answerJson('GET', '/api/monitoring', body, status).httpClient(),
  );
}

describe('MonitoringSnapshotHttpGateway', () => {
  it('reads the snapshot of the server', async () => {
    const snapshot = new MonitoringSnapshotBuilder().withSession().build();

    expect(await gatewayAnswering(snapshot).fetchSnapshot()).toEqual(snapshot);
  });

  it('rejects an error answer or an unreadable snapshot', async () => {
    await expect(gatewayAnswering({}, 502).fetchSnapshot()).rejects.toThrow('502');
    await expect(gatewayAnswering({ sampledAt: 1 }).fetchSnapshot()).rejects.toThrow();
  });
});
