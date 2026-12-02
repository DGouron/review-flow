import type { ServerStatusReading } from '@/frontend/modules/serverStatus/entities/serverStatus.js';
import type { ServerStatusEventsGateway } from '@/frontend/modules/serverStatus/entities/serverStatusEvents.gateway.js';
import type { ServerStatusPresenter } from '@/frontend/modules/serverStatus/interface-adapters/presenters/serverStatus.presenter.js';
import { serverStatusView } from '@/frontend/modules/serverStatus/interface-adapters/views/serverStatus.view.js';
import type { LoadServerStatusUseCase } from '@/frontend/modules/serverStatus/usecases/loadServerStatus.usecase.js';
import { delegateActions } from '@/frontend/shared/foundation/actionDelegation.js';
import { setHtmlIfChanged } from '@/frontend/shared/foundation/domPatch.js';
import type { ViewRoot } from '@/frontend/shared/foundation/domSeam.js';
import type { Scheduler } from '@/frontend/shared/foundation/scheduler.js';

export const SERVER_STATUS_POLL_INTERVAL_MILLISECONDS = 5000;

export type ServerStatusControllerDependencies = {
  loadServerStatus: LoadServerStatusUseCase;
  presenter: ServerStatusPresenter;
  statusEvents: ServerStatusEventsGateway;
  scheduler: Scheduler;
};

export class ServerStatusController {
  constructor(private readonly dependencies: ServerStatusControllerDependencies) {}

  /** Renders into `root` and keeps it fresh; returns the unmount function. */
  mount(root: ViewRoot): () => void {
    const refresh = (): void => void this.refresh(root);
    this.render(root, { kind: 'loading' });
    const stops = [
      this.dependencies.scheduler.every(SERVER_STATUS_POLL_INTERVAL_MILLISECONDS, refresh),
      this.dependencies.statusEvents.onStatusChanged(refresh),
      delegateActions(root, 'click', { 'refresh-server-status': refresh }),
    ];
    refresh();
    return () => stops.forEach((stop) => stop());
  }

  private async refresh(root: ViewRoot): Promise<void> {
    this.render(root, await this.dependencies.loadServerStatus.execute());
  }

  private render(root: ViewRoot, reading: ServerStatusReading): void {
    setHtmlIfChanged(root, serverStatusView(this.dependencies.presenter.present(reading)));
  }
}
