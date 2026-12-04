import type { ResumeEvent, StepId } from '@/frontend/modules/setupWizard/entities/setupRunEvent.js';
import type { Mutable } from '@/tests/builders/entityBuilder.js';
import { EntityBuilder } from '@/tests/builders/entityBuilder.js';

export class ResumeEventBuilder extends EntityBuilder<Mutable<ResumeEvent>, ResumeEvent> {
  constructor() {
    super({ step: 'resume', status: 'resumed', resumeAt: 'add-project', position: 5, total: 10 });
  }

  at(resumeAt: StepId, position: number): this {
    this.props.resumeAt = resumeAt;
    this.props.position = position;
    return this;
  }

  build(): ResumeEvent {
    return structuredClone(this.props);
  }
}
