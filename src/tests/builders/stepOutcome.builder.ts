import type { StepOutcome } from '@/modules/setup-wizard/entities/stepOutcome/stepOutcome.schema.js';
import { EntityBuilder } from '@/tests/builders/entityBuilder.js';

export class StepOutcomeBuilder extends EntityBuilder<StepOutcome, StepOutcome> {
  constructor() {
    super({ status: 'succeeded', message: null, remediation: null, evidence: null });
  }

  withStatus(status: StepOutcome['status']): this {
    this.props.status = status;
    return this;
  }

  withMessage(message: StepOutcome['message']): this {
    this.props.message = message;
    return this;
  }

  withRemediation(remediation: StepOutcome['remediation']): this {
    this.props.remediation = remediation;
    return this;
  }

  withEvidence(evidence: StepOutcome['evidence']): this {
    this.props.evidence = structuredClone(evidence);
    return this;
  }

  build(): StepOutcome {
    return structuredClone(this.props);
  }
}
