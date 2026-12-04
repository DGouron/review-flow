import type { AvatarCapabilities } from '@/frontend/modules/setupWizard/entities/avatarState.js';
import { shouldUseAvatar } from '@/frontend/modules/setupWizard/entities/avatarState.js';
import type { AnswerRejection } from '@/frontend/modules/setupWizard/entities/setupAnswer.js';
import {
  isRunComplete,
  pendingPromptOf,
} from '@/frontend/modules/setupWizard/entities/setupProgress.js';
import type { SetupRun } from '@/frontend/modules/setupWizard/entities/setupRun.js';
import type {
  AwaitingInputEvent,
  SetupRunEvent,
} from '@/frontend/modules/setupWizard/entities/setupRunEvent.js';

export const COMPLETION_REDIRECT_DELAY_MILLISECONDS = 3000;

export type SetupWizardEnvironment = AvatarCapabilities;

export type AnswerFailure = AnswerRejection | 'sessionExpired' | 'refused' | 'unreachable';

/** Why the last answer failed, and what the user had typed or checked so the form keeps it. */
export type AnswerFeedback = {
  readonly failure: AnswerFailure;
  readonly draft: readonly string[];
};

export type SetupWizardSnapshot = {
  readonly display: 'avatar' | 'steps';
  readonly reducedMotion: boolean;
  readonly run: SetupRun | null;
  readonly events: readonly SetupRunEvent[];
  readonly prompt: AwaitingInputEvent | null;
  readonly disconnected: boolean;
  readonly relaunchRequested: boolean;
  readonly answerFeedback: AnswerFeedback | null;
};

/** State of the setup page, owned by the composition and changed only by the use cases. */
export class SetupWizardSession {
  private run: SetupRun | null = null;
  private streamedEvents: readonly SetupRunEvent[] = [];
  private displayedEvents: readonly SetupRunEvent[] = [];
  private disconnected = false;
  private relaunchRequested = false;
  private answerFeedback: AnswerFeedback | null = null;

  constructor(private readonly environment: SetupWizardEnvironment) {}

  attach(run: SetupRun): void {
    this.run = run;
  }

  attachedRun(): SetupRun | null {
    return this.run;
  }

  receive(event: SetupRunEvent): void {
    this.streamedEvents = [...this.streamedEvents, event];
    this.displayedEvents = this.streamedEvents;
    this.answerFeedback = null;
  }

  isComplete(): boolean {
    return isRunComplete(this.streamedEvents);
  }

  /** The persisted outcomes replace the displayed steps (stream lost). */
  showPersistedProgress(events: readonly SetupRunEvent[]): void {
    this.displayedEvents = events;
    this.answerFeedback = null;
  }

  markDisconnected(): void {
    this.disconnected = true;
  }

  requestRelaunch(): void {
    this.relaunchRequested = true;
  }

  /** The prompt this tab may answer: only an owned run's pending prompt. */
  interactivePrompt(): AwaitingInputEvent | null {
    if (this.run?.ownership !== 'owner') return null;
    return pendingPromptOf(this.displayedEvents);
  }

  recordAnswerFailure(failure: AnswerFailure, draft: readonly string[]): void {
    this.answerFeedback = { failure, draft };
  }

  redirectDelayMilliseconds(): number {
    return this.environment.reducedMotion ? 0 : COMPLETION_REDIRECT_DELAY_MILLISECONDS;
  }

  snapshot(): SetupWizardSnapshot {
    return {
      display: shouldUseAvatar(this.environment) ? 'avatar' : 'steps',
      reducedMotion: this.environment.reducedMotion,
      run: this.run,
      events: this.displayedEvents,
      prompt: this.interactivePrompt(),
      disconnected: this.disconnected,
      relaunchRequested: this.relaunchRequested,
      answerFeedback: this.answerFeedback,
    };
  }
}
