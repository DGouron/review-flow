import type { ConnectionMode } from '@/frontend/modules/systemHealth/entities/connectionState.js';
import type { ConnectionIndicatorViewModel } from '@/frontend/modules/systemHealth/interface-adapters/viewModels/systemHealth.viewModel.js';
import type { Presenter } from '@/frontend/shared/foundation/presenter.js';
import type { Translator } from '@/frontend/shared/foundation/translator.js';

const DOT_CLASS_BY_MODE: Readonly<Record<ConnectionMode, string>> = {
  websocket: 'dot dot-ok',
  polling: 'dot dot-warn',
  offline: 'dot dot-error',
};

export class ConnectionIndicatorPresenter implements Presenter<
  ConnectionMode,
  ConnectionIndicatorViewModel
> {
  constructor(private readonly translator: Translator) {}

  present(mode: ConnectionMode): ConnectionIndicatorViewModel {
    return {
      state: mode,
      label: this.translator.translate(`systemHealth.footer.${mode}`),
      dotClassName: DOT_CLASS_BY_MODE[mode],
    };
  }
}
