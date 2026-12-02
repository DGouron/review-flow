import { LoadServerStatusUseCase } from '@/frontend/modules/serverStatus/usecases/loadServerStatus.usecase.js';
import { ServerStatusBuilder } from '@/tests/builders/frontend/serverStatus.builder.js';
import { StubServerStatusGateway } from '@/tests/stubs/frontend/serverStatus.stub.js';

describe('LoadServerStatusUseCase', () => {
  it('reads the server status as available', async () => {
    const gateway = new StubServerStatusGateway();
    gateway.status = new ServerStatusBuilder()
      .withVersion('4.0.1')
      .withUpdateAvailable('4.1.0')
      .build();

    const reading = await new LoadServerStatusUseCase(gateway).execute();

    expect(reading).toEqual({
      kind: 'available',
      status: { version: '4.0.1', latestVersion: '4.1.0', updateAvailable: true },
    });
  });

  it('reads the server as unreachable when the gateway fails', async () => {
    const gateway = new StubServerStatusGateway();
    gateway.status = new Error('Failed to fetch');

    const reading = await new LoadServerStatusUseCase(gateway).execute();

    expect(reading).toEqual({ kind: 'unreachable' });
  });
});
