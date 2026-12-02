import type {
  AwaitingInputEvent,
  InputOption,
  StepId,
} from '@/frontend/modules/setupWizard/entities/setupRunEvent.js';
import type { Mutable } from '@/tests/builders/entityBuilder.js';
import { EntityBuilder } from '@/tests/builders/entityBuilder.js';

/** An `awaiting_input` event: the CLI waits for an answer typed in the dashboard. */
export class AwaitingInputEventBuilder extends EntityBuilder<
  Mutable<AwaitingInputEvent>,
  AwaitingInputEvent
> {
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

  withStep(step: StepId): this {
    this.props.step = step;
    return this;
  }

  withPrompt(prompt: string): this {
    this.props.prompt = prompt;
    return this;
  }

  withDefaultValue(defaultValue: string): this {
    this.props.defaultValue = defaultValue;
    return this;
  }

  asConfirm(): this {
    this.props.kind = 'confirm';
    this.props.options = [];
    return this;
  }

  asChoice(options: readonly InputOption[]): this {
    this.props.kind = 'choice';
    this.props.options = [...options];
    return this;
  }

  asMultiSelect(options: readonly InputOption[]): this {
    this.props.kind = 'multiSelect';
    this.props.options = [...options];
    return this;
  }

  build(): AwaitingInputEvent {
    return structuredClone(this.props);
  }
}
