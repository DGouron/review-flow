import { MonitoringController } from '@/frontend/modules/monitoring/interface-adapters/controllers/monitoring.controller.js';
import { MonitoringSnapshotHttpGateway } from '@/frontend/modules/monitoring/interface-adapters/gateways/monitoringSnapshot.http.gateway.js';
import { MonitoringPresenter } from '@/frontend/modules/monitoring/interface-adapters/presenters/monitoring.presenter.js';
import { RefreshMonitoringUseCase } from '@/frontend/modules/monitoring/usecases/refreshMonitoring.usecase.js';
import type { HttpClient } from '@/frontend/shared/foundation/httpClient.js';
import type { Scheduler } from '@/frontend/shared/foundation/scheduler.js';
import type { Language, Translator } from '@/frontend/shared/foundation/translator.js';
import type { ShellViewName } from '@/frontend/shared/shell/navigation.js';
import type { ReadableValue } from '@/frontend/shared/shell/observableValue.js';
import type { ProjectSelection } from '@/frontend/shared/shell/projectSelection.js';

export type MonitoringModuleDependencies = {
  httpClient: HttpClient;
  scheduler: Scheduler;
  translator: Translator;
  language: ReadableValue<Language>;
  navigation: ReadableValue<ShellViewName>;
  projectSelection: ReadableValue<ProjectSelection>;
  reviewCapacity: ReadableValue<number>;
};

export function composeMonitoring(
  dependencies: MonitoringModuleDependencies,
): MonitoringController {
  return new MonitoringController({
    refreshMonitoring: new RefreshMonitoringUseCase(
      new MonitoringSnapshotHttpGateway(dependencies.httpClient),
    ),
    presenter: new MonitoringPresenter(dependencies.translator),
    scheduler: dependencies.scheduler,
    navigation: dependencies.navigation,
    language: dependencies.language,
    projectSelection: dependencies.projectSelection,
    reviewCapacity: dependencies.reviewCapacity,
  });
}
