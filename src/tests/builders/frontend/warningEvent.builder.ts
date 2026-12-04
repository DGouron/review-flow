import type { WarningEvent } from '@/frontend/modules/setupWizard/entities/setupRunEvent.js';
import type { Mutable } from '@/tests/builders/entityBuilder.js';
import { EntityBuilder } from '@/tests/builders/entityBuilder.js';

export class WarningEventBuilder extends EntityBuilder<Mutable<WarningEvent>, WarningEvent> {
  constructor() {
    super({ step: 'warning', status: 'warning', message: 'Daemon already running' });
  }

  withMessage(message: string): this {
    this.props.message = message;
    return this;
  }

  build(): WarningEvent {
    return structuredClone(this.props);
  }
}
