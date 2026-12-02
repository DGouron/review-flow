import { ServerStatusController } from '@/frontend/modules/serverStatus/interface-adapters/controllers/serverStatus.controller.js';
import { ServerStatusHttpGateway } from '@/frontend/modules/serverStatus/interface-adapters/gateways/serverStatus.http.gateway.js';
import { ServerStatusEventsRealtimeGateway } from '@/frontend/modules/serverStatus/interface-adapters/gateways/serverStatusEvents.realtime.gateway.js';
import { ServerStatusPresenter } from '@/frontend/modules/serverStatus/interface-adapters/presenters/serverStatus.presenter.js';
import { LoadServerStatusUseCase } from '@/frontend/modules/serverStatus/usecases/loadServerStatus.usecase.js';
import type { HttpClient } from '@/frontend/shared/foundation/httpClient.js';
import type { RealtimeClient } from '@/frontend/shared/foundation/realtimeClient.js';
import type { Scheduler } from '@/frontend/shared/foundation/scheduler.js';
import type { Translator } from '@/frontend/shared/foundation/translator.js';

export type ServerStatusModuleDependencies = {
  httpClient: HttpClient;
  realtimeClient: RealtimeClient;
  scheduler: Scheduler;
  translator: Translator;
};

export function composeServerStatus(
  dependencies: ServerStatusModuleDependencies,
): ServerStatusController {
  return new ServerStatusController({
    loadServerStatus: new LoadServerStatusUseCase(
      new ServerStatusHttpGateway(dependencies.httpClient),
    ),
    presenter: new ServerStatusPresenter(dependencies.translator),
    statusEvents: new ServerStatusEventsRealtimeGateway(dependencies.realtimeClient),
    scheduler: dependencies.scheduler,
  });
}
