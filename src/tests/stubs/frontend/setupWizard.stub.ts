import type { SetupAnswer } from '@/frontend/modules/setupWizard/entities/setupAnswer.js';
import type { SetupCompletionGateway } from '@/frontend/modules/setupWizard/entities/setupCompletion.gateway.js';
import type {
  AnswerDelivery,
  SetupRunGateway,
} from '@/frontend/modules/setupWizard/entities/setupRun.gateway.js';
import type { SetupRun } from '@/frontend/modules/setupWizard/entities/setupRun.js';
import type { SetupRunEvent } from '@/frontend/modules/setupWizard/entities/setupRunEvent.js';
import type {
  SetupRunEventsGateway,
  SetupRunEventsListener,
} from '@/frontend/modules/setupWizard/entities/setupRunEvents.gateway.js';
import { SetupRunBuilder } from '@/tests/builders/frontend/setupRun.builder.js';

export class StubSetupRunGateway implements SetupRunGateway {
  startResult: SetupRun | Error = new SetupRunBuilder().build();
  cancelResult: Error | null = null;
  delivery: AnswerDelivery | Error = 'accepted';
  persistedProgress: readonly SetupRunEvent[] | Error = [];
  readonly submittedAnswers: Array<{ runId: string; answer: SetupAnswer }> = [];
  startCount = 0;
  cancelCount = 0;
  loadCount = 0;

  async start(): Promise<SetupRun> {
    this.startCount += 1;
    if (this.startResult instanceof Error) throw this.startResult;
    return this.startResult;
  }

  async cancel(): Promise<void> {
    this.cancelCount += 1;
    if (this.cancelResult) throw this.cancelResult;
  }

  async submitAnswer(runId: string, answer: SetupAnswer): Promise<AnswerDelivery> {
    this.submittedAnswers.push({ runId, answer });
    if (this.delivery instanceof Error) throw this.delivery;
    return this.delivery;
  }

  async loadPersistedProgress(): Promise<readonly SetupRunEvent[]> {
    this.loadCount += 1;
    if (this.persistedProgress instanceof Error) throw this.persistedProgress;
    return this.persistedProgress;
  }
}

export class StubSetupRunEventsGateway implements SetupRunEventsGateway {
  readonly followedRunIds: string[] = [];
  stopCount = 0;
  private listener: SetupRunEventsListener | null = null;

  follow(runId: string, listener: SetupRunEventsListener): () => void {
    this.followedRunIds.push(runId);
    this.listener = listener;
    return () => {
      this.stopCount += 1;
      this.listener = null;
    };
  }

  emit(event: SetupRunEvent): void {
    this.listener?.onEvent(event);
  }

  loseStream(): void {
    this.listener?.onStreamLost();
  }
}

export class StubSetupCompletionGateway implements SetupCompletionGateway {
  readonly announcements: number[] = [];
  private readonly listeners = new Set<() => void>();

  announceCompletion(completedAt: number): void {
    this.announcements.push(completedAt);
  }

  onCompletedInAnotherTab(listener: () => void): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  completeInAnotherTab(): void {
    for (const listener of this.listeners) listener();
  }

  listenerCount(): number {
    return this.listeners.size;
  }
}
