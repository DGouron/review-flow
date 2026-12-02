import {
  FIVE_DAYS_PRESET,
  SLA_PRESET_HOURS,
} from '@/frontend/modules/settings/entities/slaPolicy.js';
import type { SlaPreviewViewModel } from '@/frontend/modules/settings/interface-adapters/viewModels/settingsDialog.viewModel.js';
import type { SlaPolicyPreview } from '@/frontend/modules/settings/usecases/previewSlaPolicy.usecase.js';
import type { Presenter } from '@/frontend/shared/foundation/presenter.js';
import type { Translator } from '@/frontend/shared/foundation/translator.js';

/** Legacy `renderSlaPanel` live parts: the active preset, `75% (18h)` and the immediate impact. */
export class SlaPreviewPresenter implements Presenter<SlaPolicyPreview, SlaPreviewViewModel> {
  constructor(private readonly translator: Translator) {}

  present(preview: SlaPolicyPreview): SlaPreviewViewModel {
    return {
      presets: SLA_PRESET_HOURS.map((hours) => ({
        hours,
        label:
          hours === FIVE_DAYS_PRESET
            ? this.translator.translate('settings.slaPresetFiveDays')
            : `${hours}h`,
        className:
          preview.targetHours === hours
            ? 'settings-modal__preset is-active'
            : 'settings-modal__preset',
      })),
      warningOutput: `${preview.warningPercent}% (${preview.warningHours}h)`,
      impact:
        preview.breachCount === null
          ? null
          : {
              label: this.translator.translate('settings.slaImpactValue', {
                count: preview.breachCount,
              }),
              className: `settings-modal__impact-value mono is-${preview.breachCount > 0 ? 'breach' : 'ok'}`,
            },
    };
  }
}
