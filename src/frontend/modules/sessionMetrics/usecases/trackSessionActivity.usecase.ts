import type {
  SessionMetrics,
  SessionMetricsSnapshot,
} from '@/frontend/modules/sessionMetrics/entities/sessionMetrics.js';
import {
  snapshotSessionMetrics,
  startSessionMetrics,
  trackPriorityItems,
  trackSessionAction,
} from '@/frontend/modules/sessionMetrics/entities/sessionMetrics.js';
import type { UseCase } from '@/frontend/shared/foundation/useCase.js';
import type { PriorityItems, SessionActionType } from '@/frontend/shared/shell/activityPorts.js';

export type SessionActivityEvent =
  | { readonly kind: 'action'; readonly actionType: SessionActionType; readonly at: number }
  | { readonly kind: 'priority'; readonly items: PriorityItems; readonly at: number };

export class TrackSessionActivityUseCase implements UseCase<
  SessionActivityEvent,
  SessionMetricsSnapshot
> {
  private metrics: SessionMetrics;

  constructor(sessionStartedAt: number) {
    this.metrics = startSessionMetrics(sessionStartedAt);
  }

  current(): SessionMetricsSnapshot {
    return snapshotSessionMetrics(this.metrics);
  }

  execute(event: SessionActivityEvent): SessionMetricsSnapshot {
    this.metrics =
      event.kind === 'action'
        ? trackSessionAction(this.metrics, event.actionType, event.at)
        : trackPriorityItems(this.metrics, event.items, event.at);
    return snapshotSessionMetrics(this.metrics);
  }
}
