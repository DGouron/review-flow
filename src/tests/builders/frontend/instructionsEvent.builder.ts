import type { InstructionsEvent } from '@/frontend/modules/setupWizard/entities/setupRunEvent.js';
import type { Mutable } from '@/tests/builders/entityBuilder.js';
import { EntityBuilder } from '@/tests/builders/entityBuilder.js';

export class InstructionsEventBuilder extends EntityBuilder<
  Mutable<InstructionsEvent>,
  InstructionsEvent
> {
  constructor() {
    super({ step: 'instructions', status: 'info', lines: ['Run claude login'] });
  }

  withLines(lines: readonly string[]): this {
    this.props.lines = [...lines];
    return this;
  }

  build(): InstructionsEvent {
    return structuredClone(this.props);
  }
}
