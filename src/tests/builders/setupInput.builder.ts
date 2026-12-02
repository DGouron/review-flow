import type { SetupInput } from '@/modules/setup-wizard/entities/setupInput/setupInput.schema.js';
import { EntityBuilder } from '@/tests/builders/entityBuilder.js';

export class SetupInputBuilder extends EntityBuilder<SetupInput, SetupInput> {
  constructor() {
    super({ kind: 'text', value: '/home/u/api' });
  }

  withText(value: string): this {
    this.props = { kind: 'text', value };
    return this;
  }

  withConfirm(value = true): this {
    this.props = { kind: 'confirm', value };
    return this;
  }

  withChoice(value = 'backend'): this {
    this.props = { kind: 'choice', value };
    return this;
  }

  withMultiSelect(value: string[] = ['solid', 'testing']): this {
    this.props = { kind: 'multiSelect', value: [...value] };
    return this;
  }

  build(): SetupInput {
    return structuredClone(this.props);
  }
}
