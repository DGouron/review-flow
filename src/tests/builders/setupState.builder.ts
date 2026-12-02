import type { SetupState } from '@/modules/setup-wizard/entities/setupState/setupState.schema.js';
import { EntityBuilder } from '@/tests/builders/entityBuilder.js';

export class SetupStateBuilder extends EntityBuilder<SetupState, SetupState> {
  constructor() {
    super({
      version: 1,
      startedAt: '2026-05-28T09:00:00.000Z',
      updatedAt: '2026-05-28T09:00:00.000Z',
      steps: {},
    });
  }

  withSteps(steps: SetupState['steps']): this {
    this.props.steps = structuredClone(steps);
    return this;
  }

  build(): SetupState {
    return structuredClone(this.props);
  }
}
