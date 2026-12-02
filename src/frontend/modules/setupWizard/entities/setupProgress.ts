import type {
  AwaitingInputEvent,
  BannerEvent,
  ResumeEvent,
  SetupRunEvent,
  StepId,
  StepRowEvent,
  StepStatus,
} from '@/frontend/modules/setupWizard/entities/setupRunEvent.js';
import { isStepId, STEP_IDS } from '@/frontend/modules/setupWizard/entities/setupRunEvent.js';

export type StepProgress = {
  readonly id: StepId;
  readonly status: StepStatus;
  readonly message: string | null;
  readonly remediation: string | null;
  readonly position: number;
  readonly total: number;
};

function isStepRowEvent(event: SetupRunEvent): event is StepRowEvent {
  return isStepId(event.step);
}

function isBannerEvent(event: SetupRunEvent): event is BannerEvent {
  return !isStepRowEvent(event);
}

function progressFrom(row: StepProgress, event: StepRowEvent): StepProgress {
  if (event.status === 'awaiting_input') {
    return { ...row, status: event.status, message: event.prompt, remediation: null };
  }
  return { ...row, status: event.status, message: event.message, remediation: event.remediation };
}

/** The 10 steps in order, each carrying the state of its latest event (`pending` without one). */
export function stepProgressOf(events: readonly SetupRunEvent[]): StepProgress[] {
  const rows: StepProgress[] = STEP_IDS.map((id, index) => ({
    id,
    status: 'pending',
    message: null,
    remediation: null,
    position: index + 1,
    total: STEP_IDS.length,
  }));
  for (const event of events.filter(isStepRowEvent)) {
    const index = STEP_IDS.indexOf(event.step);
    rows[index] = progressFrom(rows[index], event);
  }
  return rows;
}

export function bannersOf(events: readonly SetupRunEvent[]): BannerEvent[] {
  return events.filter(isBannerEvent);
}

export function firstResumeOf(events: readonly SetupRunEvent[]): ResumeEvent | null {
  return events.find((event): event is ResumeEvent => event.step === 'resume') ?? null;
}

export function isRunComplete(events: readonly SetupRunEvent[]): boolean {
  return events.some((event) => event.step === 'done');
}

/** The prompt the run waits on: only when it is the very latest event. */
export function pendingPromptOf(events: readonly SetupRunEvent[]): AwaitingInputEvent | null {
  const latest = events.at(-1);
  return latest?.status === 'awaiting_input' ? latest : null;
}

function lastStartedStep(rows: readonly StepProgress[]): StepProgress | null {
  for (let index = rows.length - 1; index >= 0; index -= 1) {
    if (rows[index].status !== 'pending') return rows[index];
  }
  return null;
}

/** The step in progress, or else the last step that left `pending`. */
export function stepToAnnounce(rows: readonly StepProgress[]): StepProgress | null {
  return rows.find((row) => row.status === 'in_progress') ?? lastStartedStep(rows);
}
