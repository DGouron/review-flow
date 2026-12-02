import { warningHours } from '@/frontend/modules/settings/entities/slaPolicy.js';
import type { UseCase } from '@/frontend/shared/foundation/useCase.js';
import type { SlaImpactPort } from '@/frontend/shared/shell/slaImpactPreview.js';

/** The SLA fields as the reader is setting them, before saving. */
export type SlaPolicyFields = {
  readonly targetHours: string;
  readonly warningPercent: string;
  readonly dormantThresholdDays: string;
};

export type SlaPolicyPreview = {
  readonly targetHours: string;
  readonly warningPercent: number;
  readonly warningHours: number;
  /** `null` when no review queue can tell (legacy: no impact line). */
  readonly breachCount: number | null;
};

/** Legacy `bindSlaPreview`: what the drafted policy means, live. */
export class PreviewSlaPolicyUseCase implements UseCase<SlaPolicyFields, SlaPolicyPreview> {
  constructor(private readonly slaImpact: SlaImpactPort) {}

  execute(fields: SlaPolicyFields): SlaPolicyPreview {
    const targetHours = Number(fields.targetHours);
    const warningPercent = Number(fields.warningPercent);
    return {
      targetHours: fields.targetHours,
      warningPercent,
      warningHours: warningHours(targetHours, warningPercent),
      breachCount: this.slaImpact.breachCount({
        targetHours,
        warningPercent,
        dormantThresholdDays: Number(fields.dormantThresholdDays),
      }),
    };
  }
}
