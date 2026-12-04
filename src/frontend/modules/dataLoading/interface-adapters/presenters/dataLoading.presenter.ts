import type { LoadingState } from '@/frontend/modules/dataLoading/entities/loadingState.js';
import {
  firstLoadingSource,
  isLoading,
  isQuietRefresh,
  quietRefreshSectionIds,
} from '@/frontend/modules/dataLoading/entities/loadingState.js';
import type { DataLoadingViewModel } from '@/frontend/modules/dataLoading/interface-adapters/viewModels/dataLoading.viewModel.js';
import type { Presenter } from '@/frontend/shared/foundation/presenter.js';
import type { Translator } from '@/frontend/shared/foundation/translator.js';

export class DataLoadingPresenter implements Presenter<LoadingState, DataLoadingViewModel> {
  constructor(private readonly translator: Translator) {}

  present(state: LoadingState): DataLoadingViewModel {
    const quiet = isQuietRefresh(state);
    const loading = isLoading(state);
    return {
      isLoading: loading,
      showsIndicator: loading && !quiet,
      isQuietRefresh: quiet,
      refreshingSectionIds: quietRefreshSectionIds(state),
      label: this.translator.translate(`dataLoading.${firstLoadingSource(state) ?? 'data'}`),
    };
  }
}
