/** The 10 setup steps, in execution order (server source of truth: `stepId.schema.ts`). */
export const STEP_IDS = [
  'dependencies',
  'claude-login',
  'daemon',
  'secrets',
  'add-project',
  'pipeline',
  'generate-files',
  'register-project',
  'validate',
  'next-actions',
] as const;

export type StepId = (typeof STEP_IDS)[number];

export type StepOutcomeStatus = 'succeeded' | 'skipped' | 'blocked' | 'warning';

export type StepStatus = 'pending' | 'in_progress' | 'awaiting_input' | StepOutcomeStatus;

export type InputKind = 'text' | 'confirm' | 'choice' | 'multiSelect';

export type InputOption = {
  readonly label: string;
  readonly value: string;
};

export type StepEvent = {
  readonly step: StepId;
  readonly status: 'in_progress' | StepOutcomeStatus;
  readonly message: string | null;
  readonly remediation: string | null;
};

export type AwaitingInputEvent = {
  readonly step: StepId;
  readonly status: 'awaiting_input';
  readonly prompt: string;
  readonly kind: InputKind;
  readonly options: readonly InputOption[];
  readonly defaultValue: string | null;
};

export type InstructionsEvent = {
  readonly step: 'instructions';
  readonly status: 'info';
  readonly lines: readonly string[];
};

export type WarningEvent = {
  readonly step: 'warning';
  readonly status: 'warning';
  readonly message: string;
};

export type ResumeEvent = {
  readonly step: 'resume';
  readonly status: 'resumed';
  readonly resumeAt: StepId;
  readonly position: number;
  readonly total: number;
};

export type DoneEvent = {
  readonly step: 'done';
  readonly status: 'completed';
};

export type BannerEvent = InstructionsEvent | WarningEvent | ResumeEvent | DoneEvent;

export type StepRowEvent = StepEvent | AwaitingInputEvent;

/** One event of a setup run, streamed live or rebuilt from the persisted setup state. */
export type SetupRunEvent = StepRowEvent | BannerEvent;

export function isStepId(candidate: string): candidate is StepId {
  return STEP_IDS.some((stepId) => stepId === candidate);
}
