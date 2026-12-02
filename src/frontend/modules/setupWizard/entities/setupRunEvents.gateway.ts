import type { SetupRunEvent } from '@/frontend/modules/setupWizard/entities/setupRunEvent.js';

export type SetupRunEventsListener = {
  onEvent(event: SetupRunEvent): void;
  /** The stream ended or failed; it is not reopened. */
  onStreamLost(): void;
};

export interface SetupRunEventsGateway {
  /** Follows the run's live events; returns the function that stops following. */
  follow(runId: string, listener: SetupRunEventsListener): () => void;
}
