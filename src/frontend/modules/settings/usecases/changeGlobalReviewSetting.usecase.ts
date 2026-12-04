import type { GlobalReviewSettingsStore } from '@/frontend/modules/settings/entities/globalReviewSettings.js';
import type { GlobalReviewSettingsGateway } from '@/frontend/modules/settings/entities/settings.gateway.js';
import type { LoadGlobalReviewSettingsUseCase } from '@/frontend/modules/settings/usecases/loadGlobalReviewSettings.usecase.js';
import type { UseCase } from '@/frontend/shared/foundation/useCase.js';

export type GlobalReviewSettingChange =
  | { readonly setting: 'model'; readonly value: string }
  | { readonly setting: 'triggerMode'; readonly value: string }
  | { readonly setting: 'reviewTimeout'; readonly value: string };

/**
 * Posts one shared review setting and keeps it once stored (legacy `changeModel`,
 * `changeTriggerMode`, `changeReviewTimeout`). Answers the minutes the timeout field must show
 * after a refused or failed timeout (the stored value, reloaded), `null` otherwise.
 */
export class ChangeGlobalReviewSettingUseCase implements UseCase<
  GlobalReviewSettingChange,
  Promise<number | null>
> {
  constructor(
    private readonly settingsGateway: GlobalReviewSettingsGateway,
    private readonly settings: GlobalReviewSettingsStore,
    private readonly loadGlobalReviewSettings: LoadGlobalReviewSettingsUseCase,
  ) {}

  async execute(change: GlobalReviewSettingChange): Promise<number | null> {
    try {
      return await this.save(change);
    } catch {
      return change.setting === 'reviewTimeout'
        ? this.loadGlobalReviewSettings.reloadReviewTimeout()
        : null;
    }
  }

  private async save(change: GlobalReviewSettingChange): Promise<number | null> {
    const current = this.settings.current();
    if (change.setting === 'model') {
      if (await this.settingsGateway.saveModel(change.value)) {
        this.settings.set({ ...current, model: change.value });
      }
      return null;
    }
    if (change.setting === 'triggerMode') {
      if (await this.settingsGateway.saveTriggerMode(change.value)) {
        this.settings.set({ ...current, triggerMode: change.value });
      }
      return null;
    }
    const minutes = await this.settingsGateway.saveReviewTimeout(Number(change.value));
    if (minutes === null) return this.loadGlobalReviewSettings.reloadReviewTimeout();
    this.settings.set({ ...current, reviewTimeout: { ...current.reviewTimeout, minutes } });
    return null;
  }
}
