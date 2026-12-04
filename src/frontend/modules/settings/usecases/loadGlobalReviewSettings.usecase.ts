import type {
  GlobalReviewSettingsStore,
  ReviewTimeoutAnswer,
} from '@/frontend/modules/settings/entities/globalReviewSettings.js';
import type { GlobalReviewSettingsGateway } from '@/frontend/modules/settings/entities/settings.gateway.js';
import type { UseCase } from '@/frontend/shared/foundation/useCase.js';

async function answerOf<Answer>(read: () => Promise<Answer>): Promise<Answer | null> {
  try {
    return await read();
  } catch {
    return null;
  }
}

/** Legacy `loadModelSetting`, `loadTriggerModeSetting`, `loadReviewTimeoutSetting`: each failure is ignored. */
export class LoadGlobalReviewSettingsUseCase implements UseCase<void, Promise<void>> {
  constructor(
    private readonly settingsGateway: GlobalReviewSettingsGateway,
    private readonly settings: GlobalReviewSettingsStore,
  ) {}

  async execute(): Promise<void> {
    const [model, triggerMode] = await Promise.all([
      answerOf(() => this.settingsGateway.fetchModel()),
      answerOf(() => this.settingsGateway.fetchTriggerMode()),
      this.reloadReviewTimeout(),
    ]);
    const current = this.settings.current();
    this.settings.set({
      ...current,
      model: model ?? current.model,
      triggerMode: triggerMode ?? current.triggerMode,
    });
  }

  /** The stored timeout, kept with its bounds; `null` when none could be read. */
  async reloadReviewTimeout(): Promise<number | null> {
    const timeout: ReviewTimeoutAnswer | null = await answerOf(() =>
      this.settingsGateway.fetchReviewTimeout(),
    );
    if (timeout === null) return null;
    const current = this.settings.current();
    this.settings.set({
      ...current,
      reviewTimeout: {
        minutes: timeout.minutes,
        min: timeout.min ?? current.reviewTimeout.min,
        max: timeout.max ?? current.reviewTimeout.max,
      },
    });
    return timeout.minutes;
  }
}
