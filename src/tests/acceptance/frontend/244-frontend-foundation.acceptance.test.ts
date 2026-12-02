import { composeServerStatus } from '@/frontend/modules/serverStatus/serverStatus.composition.js';
import { serverStatusTranslations } from '@/frontend/modules/serverStatus/serverStatus.translations.js';
import type { FetchFunction } from '@/frontend/shared/foundation/fetchHttpClient.js';
import { FetchHttpClient } from '@/frontend/shared/foundation/fetchHttpClient.js';
import type { Language } from '@/frontend/shared/foundation/translator.js';
import { DictionaryTranslator } from '@/frontend/shared/foundation/translator.js';
import { ApiStatusPayloadBuilder } from '@/tests/builders/frontend/apiStatusPayload.builder.js';
import { flushPendingWork } from '@/tests/helpers/frontend/flushPendingWork.js';
import { FakeRealtimeClient } from '@/tests/stubs/frontend/fakeRealtimeClient.stub.js';
import { FakeViewRoot } from '@/tests/stubs/frontend/fakeViewRoot.stub.js';
import { ManualScheduler } from '@/tests/stubs/frontend/manualScheduler.stub.js';

class FakeStatusServer {
  requestedUrls: string[] = [];
  answer: () => Response = () => Response.json(new ApiStatusPayloadBuilder().build());

  readonly fetch: FetchFunction = async (url) => {
    this.requestedUrls.push(url);
    return this.answer();
  };
}

function mountReadout(language: Language = 'en') {
  const server = new FakeStatusServer();
  const realtimeClient = new FakeRealtimeClient();
  const scheduler = new ManualScheduler();
  const root = new FakeViewRoot();
  const controller = composeServerStatus({
    httpClient: new FetchHttpClient(server.fetch),
    realtimeClient,
    scheduler,
    translator: new DictionaryTranslator(language, [serverStatusTranslations]),
  });
  return { server, realtimeClient, scheduler, root, controller };
}

describe('SPEC-244 frontend foundation — server status readout', () => {
  it('status loaded: shows the running version', async () => {
    const { server, root, controller } = mountReadout();
    server.answer = () => Response.json(new ApiStatusPayloadBuilder().withVersion('4.0.1').build());

    controller.mount(root);
    await flushPendingWork();

    expect(root.innerHTML).toContain('v4.0.1');
    expect(root.innerHTML).not.toContain('Update available');
    expect(server.requestedUrls).toEqual(['/api/status']);
  });

  it('update available: shows the running version and the update notice', async () => {
    const { server, root, controller } = mountReadout();
    server.answer = () =>
      Response.json(
        new ApiStatusPayloadBuilder().withVersion('4.0.1').withUpdateAvailable('4.1.0').build(),
      );

    controller.mount(root);
    await flushPendingWork();

    expect(root.innerHTML).toContain('v4.0.1');
    expect(root.innerHTML).toContain('Update available: v4.1.0');
  });

  it('server unreachable: shows the unreachable notice', async () => {
    const { server, root, controller } = mountReadout();
    server.answer = () => {
      throw new TypeError('Failed to fetch');
    };

    controller.mount(root);
    await flushPendingWork();

    expect(root.innerHTML).toContain('Server unreachable');
  });

  it('polling: fetches the status again every 5 s', async () => {
    const { server, scheduler, root, controller } = mountReadout();
    controller.mount(root);
    await flushPendingWork();

    scheduler.advanceBy(5000);
    await flushPendingWork();

    expect(server.requestedUrls).toHaveLength(2);
  });

  it('realtime refresh: fetches the status again on a realtime state message', async () => {
    const { server, realtimeClient, root, controller } = mountReadout();
    controller.mount(root);
    await flushPendingWork();

    realtimeClient.emit({ type: 'state', activeReviews: [] });
    await flushPendingWork();

    expect(server.requestedUrls).toHaveLength(2);
  });

  it('manual refresh: fetches the status again on the refresh button', async () => {
    const { server, root, controller } = mountReadout();
    controller.mount(root);
    await flushPendingWork();
    server.answer = () => Response.json(new ApiStatusPayloadBuilder().withVersion('4.0.2').build());

    root.clickAction('refresh-server-status');
    await flushPendingWork();

    expect(server.requestedUrls).toHaveLength(2);
    expect(root.innerHTML).toContain('v4.0.2');
  });

  it('french: shows the unreachable notice in french', async () => {
    const { server, root, controller } = mountReadout('fr');
    server.answer = () => new Response('Bad gateway', { status: 502 });

    controller.mount(root);
    await flushPendingWork();

    expect(root.innerHTML).toContain('Serveur injoignable');
  });
});
