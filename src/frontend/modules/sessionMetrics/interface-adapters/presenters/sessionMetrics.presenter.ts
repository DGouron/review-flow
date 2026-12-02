import type {
  ActionBreakdown,
  SessionMetricsSnapshot,
} from '@/frontend/modules/sessionMetrics/entities/sessionMetrics.js';
import type { SessionMetricsViewModel } from '@/frontend/modules/sessionMetrics/interface-adapters/viewModels/sessionMetrics.viewModel.js';
import type { Presenter } from '@/frontend/shared/foundation/presenter.js';
import type { Translator } from '@/frontend/shared/foundation/translator.js';
import type { SessionActionType } from '@/frontend/shared/shell/activityPorts.js';

const BREAKDOWN_ACTION_TYPES: readonly SessionActionType[] = [
  'followup',
  'open',
  'approve',
  'cancelReview',
  'syncThreads',
];

function formatSessionDuration(milliseconds: number): string {
  const seconds = Math.max(0, Math.floor(milliseconds / 1000));
  if (seconds < 60) return `${seconds}s`;
  return `${Math.floor(seconds / 60)}m ${seconds % 60}s`;
}

/** Legacy `updateSessionMetricsUI`: approvals and parks in the footer, the details in its title. */
export class SessionMetricsPresenter implements Presenter<
  SessionMetricsSnapshot,
  SessionMetricsViewModel
> {
  constructor(private readonly translator: Translator) {}

  present(snapshot: SessionMetricsSnapshot): SessionMetricsViewModel {
    const translate = (key: string): string => this.translator.translate(`sessionMetrics.${key}`);
    const durationOrPending = (milliseconds: number | null): string =>
      milliseconds === null ? translate('pending') : formatSessionDuration(milliseconds);
    return {
      sessionLabel: translate('session'),
      approvedCount: snapshot.actionBreakdown.approve,
      approvedLabel: translate('approved'),
      parkedCount: snapshot.actionBreakdown.park,
      parkedLabel: translate('parked'),
      title: [
        `${translate('firstAction')} ${durationOrPending(snapshot.firstUsefulActionDelay)}`,
        `${snapshot.actionCount} ${translate('actions')}`,
        `${translate('priorityResolution')} ${durationOrPending(snapshot.averagePriorityResolution)}`,
        `${translate('breakdown')} ${this.breakdown(snapshot.actionBreakdown)}`,
      ].join(' • '),
    };
  }

  private breakdown(actionBreakdown: ActionBreakdown): string {
    return BREAKDOWN_ACTION_TYPES.map(
      (type) =>
        `${this.translator.translate(`sessionMetrics.action.${type}`)} ${actionBreakdown[type]}`,
    ).join(', ');
  }
}
