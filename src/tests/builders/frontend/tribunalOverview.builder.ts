import type {
  TribunalHearingSummary,
  TribunalOverview,
} from '@/frontend/modules/tribunal/entities/tribunalHearing.js';
import type { Mutable } from '@/tests/builders/entityBuilder.js';
import { EntityBuilder } from '@/tests/builders/entityBuilder.js';

/** An orchestrated project with one live hearing (`!4918`), the default one. */
export class TribunalOverviewBuilder extends EntityBuilder<
  Mutable<TribunalOverview>,
  TribunalOverview
> {
  constructor() {
    super({
      reviewMode: 'orchestrated',
      hasActiveOrchestratedReview: true,
      defaultJobId: 'gitlab:acme/app:4918',
      hearings: [
        {
          jobId: 'gitlab:acme/app:4918',
          mergeRequestNumber: 4918,
          platform: 'gitlab',
          title: 'feat(checkout): resilient retry',
          isLive: true,
        },
      ],
    });
  }

  inSingleMode(): this {
    this.props.reviewMode = 'single';
    return this;
  }

  withoutActiveReview(): this {
    this.props.hasActiveOrchestratedReview = false;
    return this;
  }

  withNoHearings(): this {
    this.props.hearings = [];
    this.props.defaultJobId = null;
    return this;
  }

  withHearing(hearing: TribunalHearingSummary): this {
    this.props.hearings = [...this.props.hearings, { ...hearing }];
    return this;
  }

  withDefaultJobId(jobId: string | null): this {
    this.props.defaultJobId = jobId;
    return this;
  }

  build(): TribunalOverview {
    return structuredClone(this.props);
  }
}
