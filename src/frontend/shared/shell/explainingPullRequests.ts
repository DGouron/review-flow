import type { ReadableValue } from '@/frontend/shared/shell/observableValue.js';
import { ObservableValue } from '@/frontend/shared/shell/observableValue.js';

/**
 * Shell port: the PR detail drawer (lot 249) publishes the ids of the pull requests whose brief is
 * loading; the review queue (lot 248) shows their Explain button busy (legacy `briefStatusById`).
 */
export interface ExplainingPullRequestsPort extends ReadableValue<readonly string[]> {
  publish(mrIds: readonly string[]): void;
}

export class ExplainingPullRequestsChannel
  extends ObservableValue<readonly string[]>
  implements ExplainingPullRequestsPort
{
  constructor() {
    super([]);
  }

  publish(mrIds: readonly string[]): void {
    this.set(mrIds);
  }
}
