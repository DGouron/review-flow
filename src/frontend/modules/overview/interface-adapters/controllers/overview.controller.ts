import type { OverviewEventsGateway } from '@/frontend/modules/overview/entities/overview.gateway.js';
import type { OverviewPresenter } from '@/frontend/modules/overview/interface-adapters/presenters/overview.presenter.js';
import { overviewView } from '@/frontend/modules/overview/interface-adapters/views/overview.view.js';
import type { LoadOverviewUseCase } from '@/frontend/modules/overview/usecases/loadOverview.usecase.js';
import { delegateActions } from '@/frontend/shared/foundation/actionDelegation.js';
import { setHtmlIfChanged } from '@/frontend/shared/foundation/domPatch.js';
import type { ViewRoot } from '@/frontend/shared/foundation/domSeam.js';
import type { Language } from '@/frontend/shared/foundation/translator.js';
import type { ReadableValue } from '@/frontend/shared/shell/observableValue.js';
import type { ProjectSelectionPort } from '@/frontend/shared/shell/projectSelection.js';

export type OverviewControllerDependencies = {
  loadOverview: LoadOverviewUseCase;
  presenter: OverviewPresenter;
  serverEvents: OverviewEventsGateway;
  projectSelection: ProjectSelectionPort;
  language: ReadableValue<Language>;
};

/** Legacy `refreshOverviewSection`: renders `#overview-section` while the overview is selected. */
export class OverviewController {
  private root: ViewRoot | null = null;

  constructor(private readonly dependencies: OverviewControllerDependencies) {}

  mount(root: ViewRoot): () => void {
    this.root = root;
    const { projectSelection } = this.dependencies;
    const refreshOnOverview = (): void => {
      if (this.isOverviewSelected()) void this.refresh();
    };
    const stops = [
      projectSelection.subscribe(refreshOnOverview),
      this.dependencies.serverEvents.onServerState(refreshOnOverview),
      this.dependencies.language.subscribe(refreshOnOverview),
      delegateActions(root, 'click', {
        'open-project-card': (element) => {
          const projectPath = element.dataset.projectPath;
          if (projectPath) projectSelection.selectProject(projectPath);
        },
        'open-project-docs': () => {},
      }),
    ];
    return () => {
      stops.forEach((stop) => stop());
      this.root = null;
    };
  }

  private isOverviewSelected(): boolean {
    return this.dependencies.projectSelection.current().kind === 'overview';
  }

  private async refresh(): Promise<void> {
    const overview = await this.dependencies.loadOverview.execute();
    if (overview === null || !this.isOverviewSelected()) return;
    setHtmlIfChanged(this.root, overviewView(this.dependencies.presenter.present(overview)));
  }
}
