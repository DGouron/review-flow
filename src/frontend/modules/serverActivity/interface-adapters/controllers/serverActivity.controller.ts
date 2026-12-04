import type { ServerActivityEventsGateway } from '@/frontend/modules/serverActivity/entities/serverActivity.gateway.js';
import { applyReviewProgress } from '@/frontend/modules/serverActivity/entities/serverActivity.js';
import type { RefreshServerActivityUseCase } from '@/frontend/modules/serverActivity/usecases/refreshServerActivity.usecase.js';
import type { Scheduler } from '@/frontend/shared/foundation/scheduler.js';
import type { LoadingTracker, ReviewJobsSnapshot } from '@/frontend/shared/shell/activityPorts.js';
import type { ObservableValue } from '@/frontend/shared/shell/observableValue.js';
import type { ServerStatusReport } from '@/frontend/shared/shell/serverStatusFeed.js';

export const STATUS_POLL_INTERVAL_MILLISECONDS = 5000;

export type ServerActivityControllerDependencies = {
  refreshServerActivity: RefreshServerActivityUseCase;
  events: ServerActivityEventsGateway;
  scheduler: Scheduler;
  loading: LoadingTracker;
  reviewJobs: ObservableValue<ReviewJobsSnapshot>;
  serverStatus: ObservableValue<ServerStatusReport>;
};

/** No view: keeps the review jobs and the server status fresh for the whole page. */
export class ServerActivityController {
  constructor(private readonly dependencies: ServerActivityControllerDependencies) {}

  start(): () => void {
    const { scheduler, events, reviewJobs } = this.dependencies;
    const poll = (): void => void this.poll();
    const stops = [
      scheduler.every(STATUS_POLL_INTERVAL_MILLISECONDS, poll),
      events.onJobsSnapshot((jobs) => reviewJobs.set(jobs)),
      events.onReviewProgress((update) => {
        const updatedJobs = applyReviewProgress(reviewJobs.current(), update);
        if (updatedJobs) reviewJobs.set(updatedJobs);
      }),
    ];
    poll();
    return () => stops.forEach((stop) => stop());
  }

  private async poll(): Promise<void> {
    const { loading, reviewJobs, serverStatus } = this.dependencies;
    loading.start('status');
    try {
      const reading = await this.dependencies.refreshServerActivity.execute();
      if (reading.kind === 'unreachable') {
        serverStatus.set({ kind: 'unreachable' });
        return;
      }
      reviewJobs.set(reading.activity.jobs);
      serverStatus.set({ kind: 'reachable', version: reading.activity.version });
    } finally {
      loading.finish('status');
    }
  }
}
