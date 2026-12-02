import type {
  PromptKind,
  PromptOption,
} from '@/modules/setup-wizard/entities/promptOption/promptOption.schema.js';
import type { StepId } from '@/modules/setup-wizard/entities/stepId/stepId.schema.js';
import type { StepOutcomeStatus } from '@/modules/setup-wizard/entities/stepOutcome/stepOutcome.schema.js';
import { EntityBuilder } from '@/tests/builders/entityBuilder.js';

type StepStartedEvent = { step: StepId; status: 'in_progress'; message: string };

type StepCompletedEvent = {
  step: StepId;
  status: StepOutcomeStatus;
  message: string;
  remediation: string | null;
};

type AwaitingInputEvent = {
  step: StepId;
  status: 'awaiting_input';
  prompt: string;
  kind: PromptKind;
  options: PromptOption[];
  defaultValue: string | null;
};

type WarningEvent = { step: 'warning'; status: 'warning'; message: string };

type ResumeEvent = {
  step: 'resume';
  status: 'resumed';
  resumeAt: StepId;
  position: number;
  total: number;
};

type DoneEvent = { step: 'done'; status: 'completed'; summary: Record<string, unknown> };

/** One `step started` line of the setup wizard stream, as JSON. */
export class WizardStepStartedEventBuilder extends EntityBuilder<StepStartedEvent, string> {
  constructor() {
    super({ step: 'dependencies', status: 'in_progress', message: 'Step in progress' });
  }

  withStep(step: StepStartedEvent['step']): this {
    this.props.step = step;
    return this;
  }

  build(): string {
    return JSON.stringify(this.props);
  }
}

/** One `step completed` line of the setup wizard stream, as JSON. */
export class WizardStepCompletedEventBuilder extends EntityBuilder<StepCompletedEvent, string> {
  constructor() {
    super({
      step: 'dependencies',
      status: 'succeeded',
      message: 'Step completed',
      remediation: null,
    });
  }

  withStep(step: StepCompletedEvent['step']): this {
    this.props.step = step;
    return this;
  }

  withStatus(status: StepCompletedEvent['status']): this {
    this.props.status = status;
    return this;
  }

  withMessage(message: StepCompletedEvent['message']): this {
    this.props.message = message;
    return this;
  }

  withRemediation(remediation: StepCompletedEvent['remediation']): this {
    this.props.remediation = remediation;
    return this;
  }

  build(): string {
    return JSON.stringify(this.props);
  }
}

/** One `awaiting input` line of the setup wizard stream, as JSON. */
export class WizardAwaitingInputEventBuilder extends EntityBuilder<AwaitingInputEvent, string> {
  constructor() {
    super({
      step: 'add-project',
      status: 'awaiting_input',
      prompt: 'Chemin du projet ?',
      kind: 'text',
      options: [],
      defaultValue: null,
    });
  }

  withStep(step: AwaitingInputEvent['step']): this {
    this.props.step = step;
    return this;
  }

  withKind(kind: AwaitingInputEvent['kind']): this {
    this.props.kind = kind;
    return this;
  }

  withOptions(options: AwaitingInputEvent['options']): this {
    this.props.options = structuredClone(options);
    return this;
  }

  withDefaultValue(defaultValue: AwaitingInputEvent['defaultValue']): this {
    this.props.defaultValue = defaultValue;
    return this;
  }

  build(): string {
    return JSON.stringify(this.props);
  }
}

/** One `warning` line of the setup wizard stream, as JSON. */
export class WizardWarningEventBuilder extends EntityBuilder<WarningEvent, string> {
  constructor() {
    super({ step: 'warning', status: 'warning', message: 'Daemon already running' });
  }

  withMessage(message: WarningEvent['message']): this {
    this.props.message = message;
    return this;
  }

  build(): string {
    return JSON.stringify(this.props);
  }
}

/** One `resume` line of the setup wizard stream, as JSON. */
export class WizardResumeEventBuilder extends EntityBuilder<ResumeEvent, string> {
  constructor() {
    super({ step: 'resume', status: 'resumed', resumeAt: 'add-project', position: 5, total: 10 });
  }

  withResumeAt(resumeAt: ResumeEvent['resumeAt']): this {
    this.props.resumeAt = resumeAt;
    return this;
  }

  withPosition(position: ResumeEvent['position']): this {
    this.props.position = position;
    return this;
  }

  withTotal(total: ResumeEvent['total']): this {
    this.props.total = total;
    return this;
  }

  build(): string {
    return JSON.stringify(this.props);
  }
}

/** The final `done` line of the setup wizard stream, as JSON. */
export class WizardDoneEventBuilder extends EntityBuilder<DoneEvent, string> {
  constructor() {
    super({ step: 'done', status: 'completed', summary: { project: 'owner/repo' } });
  }

  build(): string {
    return JSON.stringify(this.props);
  }
}
