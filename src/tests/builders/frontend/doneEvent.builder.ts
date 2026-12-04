import type { DoneEvent } from '@/frontend/modules/setupWizard/entities/setupRunEvent.js';
import type { Mutable } from '@/tests/builders/entityBuilder.js';
import { EntityBuilder } from '@/tests/builders/entityBuilder.js';

export class DoneEventBuilder extends EntityBuilder<Mutable<DoneEvent>, DoneEvent> {
  constructor() {
    super({ step: 'done', status: 'completed' });
  }

  build(): DoneEvent {
    return structuredClone(this.props);
  }
}
