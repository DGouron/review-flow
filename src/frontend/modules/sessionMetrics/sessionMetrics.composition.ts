import { SessionMetricsController } from '@/frontend/modules/sessionMetrics/interface-adapters/controllers/sessionMetrics.controller.js';
import { SessionMetricsPresenter } from '@/frontend/modules/sessionMetrics/interface-adapters/presenters/sessionMetrics.presenter.js';
import { TrackSessionActivityUseCase } from '@/frontend/modules/sessionMetrics/usecases/trackSessionActivity.usecase.js';
import type { Scheduler } from '@/frontend/shared/foundation/scheduler.js';
import type { Language, Translator } from '@/frontend/shared/foundation/translator.js';
import type { ReadableValue } from '@/frontend/shared/shell/observableValue.js';

export type SessionMetricsModuleDependencies = {
  scheduler: Scheduler;
  translator: Translator;
  language: ReadableValue<Language>;
};

/** The returned controller is also the page `SessionActivity`. */
export function composeSessionMetrics(
  dependencies: SessionMetricsModuleDependencies,
): SessionMetricsController {
  return new SessionMetricsController({
    trackSessionActivity: new TrackSessionActivityUseCase(dependencies.scheduler.now()),
    presenter: new SessionMetricsPresenter(dependencies.translator),
    scheduler: dependencies.scheduler,
    language: dependencies.language,
  });
}
