import type { SetupAnswer } from '@/frontend/modules/setupWizard/entities/setupAnswer.js';
import type { SetupRun } from '@/frontend/modules/setupWizard/entities/setupRun.js';
import type { SetupRunEvent } from '@/frontend/modules/setupWizard/entities/setupRunEvent.js';

export type AnswerDelivery = 'accepted' | 'sessionExpired' | 'refused';

export interface SetupRunGateway {
  /** Rejects when the server cannot start or report a run. */
  start(): Promise<SetupRun>;
  cancel(): Promise<void>;
  /** Rejects when the server cannot be reached. */
  submitAnswer(runId: string, answer: SetupAnswer): Promise<AnswerDelivery>;
  /** The persisted step outcomes as completion events; rejects on any failure. */
  loadPersistedProgress(): Promise<readonly SetupRunEvent[]>;
}
