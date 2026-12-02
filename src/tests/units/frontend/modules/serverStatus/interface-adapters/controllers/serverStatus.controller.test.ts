import { ServerStatusController } from '@/frontend/modules/serverStatus/interface-adapters/controllers/serverStatus.controller.js';
import { ServerStatusPresenter } from '@/frontend/modules/serverStatus/interface-adapters/presenters/serverStatus.presenter.js';
import { serverStatusTranslations } from '@/frontend/modules/serverStatus/serverStatus.translations.js';
import { LoadServerStatusUseCase } from '@/frontend/modules/serverStatus/usecases/loadServerStatus.usecase.js';
import { DictionaryTranslator } from '@/frontend/shared/foundation/translator.js';
import { ServerStatusBuilder } from '@/tests/builders/frontend/serverStatus.builder.js';
import { flushPendingWork } from '@/tests/helpers/frontend/flushPendingWork.js';
import { FakeViewRoot } from '@/tests/stubs/frontend/fakeViewRoot.stub.js';
import { ManualScheduler } from '@/tests/stubs/frontend/manualScheduler.stub.js';
import {
  StubServerStatusEventsGateway,
  StubServerStatusGateway,
} from '@/tests/stubs/frontend/serverStatus.stub.js';

function mountedController() {
  const serverStatusGateway = new StubServerStatusGateway();
  const statusEvents = new StubServerStatusEventsGateway();
  const scheduler = new ManualScheduler();
  const root = new FakeViewRoot();
  const controller = new ServerStatusController({
    loadServerStatus: new LoadServerStatusUseCase(serverStatusGateway),
    presenter: new ServerStatusPresenter(
      new DictionaryTranslator('en', [serverStatusTranslations]),
    ),
    statusEvents,
    scheduler,
  });
  return { serverStatusGateway, statusEvents, scheduler, root, controller };
}

describe('ServerStatusController', () => {
  it('renders the loading state synchronously, then the loaded status', async () => {
    const { serverStatusGateway, root, controller } = mountedController();
    serverStatusGateway.status = new ServerStatusBuilder().withVersion('4.0.1').build();

    controller.mount(root);
    const markupWhileLoading = root.innerHTML;
    await flushPendingWork();

    expect(markupWhileLoading).toContain('Checking server…');
    expect(root.innerHTML).toContain('v4.0.1');
  });

  it('refreshes on every 5 s tick, on each status change and on the refresh action', async () => {
    const { serverStatusGateway, statusEvents, scheduler, root, controller } = mountedController();
    controller.mount(root);
    await flushPendingWork();

    scheduler.advanceBy(5000);
    statusEvents.emitStatusChanged();
    root.clickAction('refresh-server-status');
    await flushPendingWork();

    expect(serverStatusGateway.fetchCount).toBe(4);
  });

  it('stops polling, listening and handling actions once unmounted', async () => {
    const { serverStatusGateway, statusEvents, scheduler, root, controller } = mountedController();
    const unmount = controller.mount(root);
    await flushPendingWork();

    unmount();
    scheduler.advanceBy(20000);
    root.clickAction('refresh-server-status');
    await flushPendingWork();

    expect(serverStatusGateway.fetchCount).toBe(1);
    expect(statusEvents.listenerCount()).toBe(0);
    expect(scheduler.pendingTaskCount()).toBe(0);
  });
});
