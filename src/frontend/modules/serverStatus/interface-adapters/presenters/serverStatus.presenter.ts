import type {
  ServerStatus,
  ServerStatusReading,
} from '@/frontend/modules/serverStatus/entities/serverStatus.js';
import type { ServerStatusViewModel } from '@/frontend/modules/serverStatus/interface-adapters/viewModels/serverStatus.viewModel.js';
import type { Presenter } from '@/frontend/shared/foundation/presenter.js';
import type { Translator } from '@/frontend/shared/foundation/translator.js';

export class ServerStatusPresenter implements Presenter<
  ServerStatusReading,
  ServerStatusViewModel
> {
  constructor(private readonly translator: Translator) {}

  present(reading: ServerStatusReading): ServerStatusViewModel {
    const refreshLabel = this.translator.translate('serverStatus.refresh');
    switch (reading.kind) {
      case 'loading':
        return {
          tone: 'loading',
          headline: this.translator.translate('serverStatus.loading'),
          details: [],
          refreshLabel,
        };
      case 'unreachable':
        return {
          tone: 'error',
          headline: this.translator.translate('serverStatus.unreachable'),
          details: [],
          refreshLabel,
        };
      case 'available':
        return this.presentAvailable(reading.status, refreshLabel);
    }
  }

  private presentAvailable(status: ServerStatus, refreshLabel: string): ServerStatusViewModel {
    const headline = this.translator.translate('serverStatus.version', { version: status.version });
    if (!status.updateAvailable || status.latestVersion === null) {
      return { tone: 'ok', headline, details: [], refreshLabel };
    }
    const updateNotice = this.translator.translate('serverStatus.updateAvailable', {
      version: status.latestVersion,
    });
    return { tone: 'warning', headline, details: [updateNotice], refreshLabel };
  }
}
