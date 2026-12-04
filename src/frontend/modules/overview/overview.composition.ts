import { OverviewController } from '@/frontend/modules/overview/interface-adapters/controllers/overview.controller.js';
import { OverviewHttpGateway } from '@/frontend/modules/overview/interface-adapters/gateways/overview.http.gateway.js';
import { OverviewEventsRealtimeGateway } from '@/frontend/modules/overview/interface-adapters/gateways/overviewEvents.realtime.gateway.js';
import { OverviewPresenter } from '@/frontend/modules/overview/interface-adapters/presenters/overview.presenter.js';
import { LoadOverviewUseCase } from '@/frontend/modules/overview/usecases/loadOverview.usecase.js';
import type { HttpClient } from '@/frontend/shared/foundation/httpClient.js';
import type { RealtimeClient } from '@/frontend/shared/foundation/realtimeClient.js';
import type { Language, Translator } from '@/frontend/shared/foundation/translator.js';
import type { ReadableValue } from '@/frontend/shared/shell/observableValue.js';
import type { ProjectSelectionPort } from '@/frontend/shared/shell/projectSelection.js';

export type OverviewModuleDependencies = {
  httpClient: HttpClient;
  realtimeClient: RealtimeClient;
  translator: Translator;
  language: ReadableValue<Language>;
  projectSelection: ProjectSelectionPort;
};

export function composeOverview(dependencies: OverviewModuleDependencies): OverviewController {
  return new OverviewController({
    loadOverview: new LoadOverviewUseCase(new OverviewHttpGateway(dependencies.httpClient)),
    presenter: new OverviewPresenter(dependencies.translator),
    serverEvents: new OverviewEventsRealtimeGateway(dependencies.realtimeClient),
    projectSelection: dependencies.projectSelection,
    language: dependencies.language,
  });
}
