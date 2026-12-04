import { DataLoadingController } from '@/frontend/modules/dataLoading/interface-adapters/controllers/dataLoading.controller.js';
import { DataLoadingPresenter } from '@/frontend/modules/dataLoading/interface-adapters/presenters/dataLoading.presenter.js';
import { TrackDataLoadingUseCase } from '@/frontend/modules/dataLoading/usecases/trackDataLoading.usecase.js';
import type { Scheduler } from '@/frontend/shared/foundation/scheduler.js';
import type { Language, Translator } from '@/frontend/shared/foundation/translator.js';
import type { LoadingTracker } from '@/frontend/shared/shell/activityPorts.js';
import type { IconRenderer } from '@/frontend/shared/shell/browserPorts.js';
import type { ReadableValue } from '@/frontend/shared/shell/observableValue.js';

export type DataLoadingModuleDependencies = {
  scheduler: Scheduler;
  translator: Translator;
  language: ReadableValue<Language>;
  icons: IconRenderer;
};

export type DataLoadingModule = {
  readonly controller: DataLoadingController;
  readonly loading: LoadingTracker;
};

export function composeDataLoading(dependencies: DataLoadingModuleDependencies): DataLoadingModule {
  const controller = new DataLoadingController({
    trackDataLoading: new TrackDataLoadingUseCase(),
    presenter: new DataLoadingPresenter(dependencies.translator),
    scheduler: dependencies.scheduler,
    language: dependencies.language,
    icons: dependencies.icons,
  });
  return {
    controller,
    loading: {
      start: (source) => controller.track({ source, phase: 'start' }),
      finish: (source) => controller.track({ source, phase: 'finish' }),
    },
  };
}
