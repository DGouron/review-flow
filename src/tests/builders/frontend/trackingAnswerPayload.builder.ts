import { EntityBuilder } from '@/tests/builders/entityBuilder.js';

export type TrackingAnswerPayload = {
  success: boolean;
  pendingFix: unknown[];
  pendingApproval: unknown[];
  parked: unknown[];
  merged: unknown[];
  closed: unknown[];
  dormantThresholdDays: number;
  reviewSla: { targetHours: number; warningPercent: number };
};

/** The `/api/mr-tracking?path=` answer of a project. */
export class TrackingAnswerPayloadBuilder extends EntityBuilder<
  TrackingAnswerPayload,
  TrackingAnswerPayload
> {
  constructor() {
    super({
      success: true,
      pendingFix: [],
      pendingApproval: [],
      parked: [],
      merged: [],
      closed: [],
      dormantThresholdDays: 30,
      reviewSla: { targetHours: 24, warningPercent: 75 },
    });
  }

  withPendingFix(...mergeRequests: unknown[]): this {
    this.props.pendingFix = structuredClone(mergeRequests);
    return this;
  }

  withPendingApproval(...mergeRequests: unknown[]): this {
    this.props.pendingApproval = structuredClone(mergeRequests);
    return this;
  }

  withParked(...mergeRequests: unknown[]): this {
    this.props.parked = structuredClone(mergeRequests);
    return this;
  }

  withMerged(...mergeRequests: unknown[]): this {
    this.props.merged = structuredClone(mergeRequests);
    return this;
  }

  withClosed(...mergeRequests: unknown[]): this {
    this.props.closed = structuredClone(mergeRequests);
    return this;
  }

  withDormantThreshold(days: number): this {
    this.props.dormantThresholdDays = days;
    return this;
  }

  withReviewSla(targetHours: number, warningPercent: number): this {
    this.props.reviewSla = { targetHours, warningPercent };
    return this;
  }

  refused(): this {
    this.props.success = false;
    return this;
  }

  build(): TrackingAnswerPayload {
    return structuredClone(this.props);
  }
}
