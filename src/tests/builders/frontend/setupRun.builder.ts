import type { SetupRun } from '@/frontend/modules/setupWizard/entities/setupRun.js';
import type { Mutable } from '@/tests/builders/entityBuilder.js';
import { EntityBuilder } from '@/tests/builders/entityBuilder.js';

export class SetupRunBuilder extends EntityBuilder<Mutable<SetupRun>, SetupRun> {
  constructor() {
    super({ runId: 'run-1', ownership: 'owner' });
  }

  withRunId(runId: string): this {
    this.props.runId = runId;
    return this;
  }

  observed(): this {
    this.props.ownership = 'observer';
    return this;
  }

  build(): SetupRun {
    return structuredClone(this.props);
  }
}
