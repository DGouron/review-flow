import { ServerStatusHttpGateway } from '@/frontend/modules/serverStatus/interface-adapters/gateways/serverStatus.http.gateway.js';
import type { FetchFunction } from '@/frontend/shared/foundation/fetchHttpClient.js';
import { FetchHttpClient } from '@/frontend/shared/foundation/fetchHttpClient.js';
import { ApiStatusPayloadBuilder } from '@/tests/builders/frontend/apiStatusPayload.builder.js';

function gatewayAnswering(response: () => Response): {
  gateway: ServerStatusHttpGateway;
  urls: string[];
} {
  const urls: string[] = [];
  const fetch: FetchFunction = async (url) => {
    urls.push(url);
    return response();
  };
  return { gateway: new ServerStatusHttpGateway(new FetchHttpClient(fetch)), urls };
}

describe('ServerStatusHttpGateway', () => {
  it('reads the version and update availability from /api/status', async () => {
    const payload = new ApiStatusPayloadBuilder()
      .withVersion('4.0.1')
      .withUpdateAvailable('4.1.0')
      .build();
    const { gateway, urls } = gatewayAnswering(() => Response.json(payload));

    const status = await gateway.fetchStatus();

    expect(status).toEqual({ version: '4.0.1', latestVersion: '4.1.0', updateAvailable: true });
    expect(urls).toEqual(['/api/status']);
  });

  it('keeps an unknown latest version as null', async () => {
    const payload = new ApiStatusPayloadBuilder().withUnknownLatestVersion().build();
    const { gateway } = gatewayAnswering(() => Response.json(payload));

    expect((await gateway.fetchStatus()).latestVersion).toBeNull();
  });

  it('rejects an http error', async () => {
    const { gateway } = gatewayAnswering(() => new Response('Bad gateway', { status: 502 }));

    await expect(gateway.fetchStatus()).rejects.toThrow(
      'Server status request failed with status 502',
    );
  });

  it('rejects an unexpected payload', async () => {
    const { gateway } = gatewayAnswering(() => Response.json({ status: 'running' }));

    await expect(gateway.fetchStatus()).rejects.toThrow();
  });
});
