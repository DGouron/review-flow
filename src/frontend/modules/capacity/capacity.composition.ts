import { CapacityController } from '@/frontend/modules/capacity/interface-adapters/controllers/capacity.controller.js';
import { CapacityHttpGateway } from '@/frontend/modules/capacity/interface-adapters/gateways/capacity.http.gateway.js';
import {
  ActiveJobsRealtimeGateway,
  OverviewRefreshRealtimeGateway,
} from '@/frontend/modules/capacity/interface-adapters/gateways/capacityEvents.realtime.gateway.js';
import { CapacityPresenter } from '@/frontend/modules/capacity/interface-adapters/presenters/capacity.presenter.js';
import { LoadCapacityUseCase } from '@/frontend/modules/capacity/usecases/loadCapacity.usecase.js';
import type { HttpClient } from '@/frontend/shared/foundation/httpClient.js';
import type { RealtimeClient } from '@/frontend/shared/foundation/realtimeClient.js';
import type { Language, Translator } from '@/frontend/shared/foundation/translator.js';
import type { ReviewJobsFeed } from '@/frontend/shared/shell/activityPorts.js';
import type { VisualEffects } from '@/frontend/shared/shell/browserPorts.js';
import type { ObservableValue, ReadableValue } from '@/frontend/shared/shell/observableValue.js';
import type { ProjectSelection } from '@/frontend/shared/shell/projectSelection.js';
import type { ShellPopovers } from '@/frontend/shared/shell/shellPopovers.js';

export type CapacityModuleDependencies = {
  httpClient: HttpClient;
  realtimeClient: RealtimeClient;
  translator: Translator;
  language: ReadableValue<Language>;
  reviewJobs: ReviewJobsFeed;
  projectSelection: ReadableValue<ProjectSelection>;
  popovers: ShellPopovers;
  effects: VisualEffects;
  totalCapacity: ObservableValue<number>;
};

export function composeCapacity(dependencies: CapacityModuleDependencies): CapacityController {
  return new CapacityController({
    loadCapacity: new LoadCapacityUseCase(new CapacityHttpGateway(dependencies.httpClient)),
    activeJobs: new ActiveJobsRealtimeGateway(dependencies.reviewJobs),
    overviewRefresh: new OverviewRefreshRealtimeGateway(dependencies.realtimeClient),
    presenter: new CapacityPresenter(dependencies.translator),
    projectSelection: dependencies.projectSelection,
    popovers: dependencies.popovers,
    language: dependencies.language,
    effects: dependencies.effects,
    totalCapacity: dependencies.totalCapacity,
  });
}
