import type { Unsubscribe } from '@/frontend/shared/foundation/realtimeClient.js';

/** The SLA policy a reader is drafting in the settings dialog, before saving it. */
export type SlaPolicyDraft = {
  readonly targetHours: number;
  readonly warningPercent: number;
  readonly dormantThresholdDays: number;
};

/** How many pull requests of the loaded queue the draft would put past SLA; `null` without a queue. */
export type SlaBreachCounter = (draft: SlaPolicyDraft) => number | null;

/** What the settings dialog reads: the immediate impact of a draft (legacy `previewSlaBreachCount`). */
export interface SlaImpactPort {
  breachCount(draft: SlaPolicyDraft): number | null;
}

/**
 * Shell port between the review queue (lot 248), which `provide`s the breach counter of its loaded
 * queue, and the settings dialog (lot 252), which asks it. Without a provider there is no impact.
 */
export class SlaImpactPreview implements SlaImpactPort {
  private counter: SlaBreachCounter | null = null;

  provide(counter: SlaBreachCounter): Unsubscribe {
    this.counter = counter;
    return () => {
      if (this.counter === counter) this.counter = null;
    };
  }

  breachCount(draft: SlaPolicyDraft): number | null {
    return this.counter === null ? null : this.counter(draft);
  }
}
