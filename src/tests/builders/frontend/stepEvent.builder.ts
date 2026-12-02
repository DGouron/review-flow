import type { StepEvent, StepId } from '@/frontend/modules/setupWizard/entities/setupRunEvent.js';
import type { Mutable } from '@/tests/builders/entityBuilder.js';
import { EntityBuilder } from '@/tests/builders/entityBuilder.js';

/** A step started or completed event, as the `/api/setup/events` stream sends it. */
export class StepEventBuilder extends EntityBuilder<Mutable<StepEvent>, StepEvent> {
  constructor() {
    super({
      step: 'dependencies',
      status: 'in_progress',
      message: 'Vérification des dépendances',
      remediation: null,
    });
  }

  withStep(step: StepId): this {
    this.props.step = step;
    return this;
  }

  succeeded(): this {
    this.props.status = 'succeeded';
    return this;
  }

  skipped(): this {
    this.props.status = 'skipped';
    return this;
  }

  warned(): this {
    this.props.status = 'warning';
    return this;
  }

  blocked(remediation: string): this {
    this.props.status = 'blocked';
    this.props.remediation = remediation;
    return this;
  }

  withMessage(message: string | null): this {
    this.props.message = message;
    return this;
  }

  build(): StepEvent {
    return structuredClone(this.props);
  }
}
