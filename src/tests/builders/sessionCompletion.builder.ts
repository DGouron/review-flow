import type { SessionCompletion } from '@/modules/claude-invocation/entities/sessionCompletion/sessionCompletion.schema.js';
import { EntityBuilder } from '@/tests/builders/entityBuilder.js';

export class SessionCompletionBuilder extends EntityBuilder<SessionCompletion, SessionCompletion> {
  constructor() {
    super({ source: 'mcp', outcome: 'completed', reason: null });
  }

  withSource(source: SessionCompletion['source']): this {
    this.props.source = source;
    return this;
  }

  withOutcome(outcome: SessionCompletion['outcome']): this {
    this.props.outcome = outcome;
    return this;
  }

  withReason(reason: SessionCompletion['reason']): this {
    this.props.reason = reason;
    return this;
  }

  build(): SessionCompletion {
    return structuredClone(this.props);
  }
}
