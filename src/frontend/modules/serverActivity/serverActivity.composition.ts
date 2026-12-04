import { ServerActivityController } from '@/frontend/modules/serverActivity/interface-adapters/controllers/serverActivity.controller.js';
import { ServerActivityHttpGateway } from '@/frontend/modules/serverActivity/interface-adapters/gateways/serverActivity.http.gateway.js';
import { ServerActivityEventsRealtimeGateway } from '@/frontend/modules/serverActivity/interface-adapters/gateways/serverActivityEvents.realtime.gateway.js';
import { RefreshServerActivityUseCase } from '@/frontend/modules/serverActivity/usecases/refreshServerActivity.usecase.js';
import type { HttpClient } from '@/frontend/shared/foundation/httpClient.js';
import type { RealtimeClient } from '@/frontend/shared/foundation/realtimeClient.js';
import type { Scheduler } from '@/frontend/shared/foundation/scheduler.js';
import type {
  LoadingTracker,
  ReviewJobsFeed,
  ReviewJobsSnapshot,
} from '@/frontend/shared/shell/activityPorts.js';
import { ObservableValue } from '@/frontend/shared/shell/observableValue.js';
import type {
  ServerStatusFeed,
  ServerStatusReport,
} from '@/frontend/shared/shell/serverStatusFeed.js';

export type ServerActivityModuleDependencies = {
  httpClient: HttpClient;
  realtimeClient: RealtimeClient;
  scheduler: Scheduler;
  loading: LoadingTracker;
};

export type ServerActivityModule = {
  readonly controller: ServerActivityController;
  readonly reviewJobs: ReviewJobsFeed;
  readonly serverStatus: ServerStatusFeed;
};

export function composeServerActivity(
  dependencies: ServerActivityModuleDependencies,
): ServerActivityModule {
  const reviewJobs = new ObservableValue<ReviewJobsSnapshot>({
    activeReviews: [],
    recentReviews: [],
  });
  const serverStatus = new ObservableValue<ServerStatusReport>({ kind: 'pending' });
  const controller = new ServerActivityController({
    refreshServerActivity: new RefreshServerActivityUseCase(
      new ServerActivityHttpGateway(dependencies.httpClient),
    ),
    events: new ServerActivityEventsRealtimeGateway(dependencies.realtimeClient),
    scheduler: dependencies.scheduler,
    loading: dependencies.loading,
    reviewJobs,
    serverStatus,
  });
  return { controller, reviewJobs, serverStatus };
}
