import type { SessionMetricsPresenter } from '@/frontend/modules/sessionMetrics/interface-adapters/presenters/sessionMetrics.presenter.js';
import { sessionMetricsView } from '@/frontend/modules/sessionMetrics/interface-adapters/views/sessionMetrics.view.js';
import type { TrackSessionActivityUseCase } from '@/frontend/modules/sessionMetrics/usecases/trackSessionActivity.usecase.js';
import { setHtmlIfChanged } from '@/frontend/shared/foundation/domPatch.js';
import type { Scheduler } from '@/frontend/shared/foundation/scheduler.js';
import type { Language } from '@/frontend/shared/foundation/translator.js';
import type {
  PriorityItems,
  SessionActionType,
  SessionActivity,
} from '@/frontend/shared/shell/activityPorts.js';
import type { ReadableValue } from '@/frontend/shared/shell/observableValue.js';
import type { ShellElement } from '@/frontend/shared/shell/shellElement.js';

export type SessionMetricsControllerDependencies = {
  trackSessionActivity: TrackSessionActivityUseCase;
  presenter: SessionMetricsPresenter;
  scheduler: Scheduler;
  language: ReadableValue<Language>;
};

/** The footer `#session-metrics`, and the page `SessionActivity` the views report to. */
export class SessionMetricsController implements SessionActivity {
  private root: ShellElement | null = null;

  constructor(private readonly dependencies: SessionMetricsControllerDependencies) {}

  mount(root: ShellElement): () => void {
    this.root = root;
    this.render();
    const stopLanguage = this.dependencies.language.subscribe(() => this.render());
    return () => {
      stopLanguage();
      this.root = null;
    };
  }

  trackAction(actionType: SessionActionType): void {
    this.dependencies.trackSessionActivity.execute({
      kind: 'action',
      actionType,
      at: this.dependencies.scheduler.now(),
    });
    this.render();
  }

  trackPriorityItems(items: PriorityItems): void {
    this.dependencies.trackSessionActivity.execute({
      kind: 'priority',
      items,
      at: this.dependencies.scheduler.now(),
    });
    this.render();
  }

  private render(): void {
    if (!this.root) return;
    const viewModel = this.dependencies.presenter.present(
      this.dependencies.trackSessionActivity.current(),
    );
    this.root.setAttribute('title', viewModel.title);
    setHtmlIfChanged(this.root, sessionMetricsView(viewModel));
  }
}
