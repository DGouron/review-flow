import { projectConcurrencyCapGuard } from '@/modules/cli-configuration/entities/projectConcurrencyCap/projectConcurrencyCap.guard.js';
import {
  DEFAULT_PROJECT_CONCURRENCY_CAP,
  type ProjectConcurrencyCap,
} from '@/modules/cli-configuration/entities/projectConcurrencyCap/projectConcurrencyCap.valueObject.js';
import { EntityBuilder } from '@/tests/builders/entityBuilder.js';

type ProjectConcurrencyCapProps = { value: number };

export class ProjectConcurrencyCapBuilder extends EntityBuilder<
  ProjectConcurrencyCapProps,
  ProjectConcurrencyCap
> {
  constructor() {
    super({ value: DEFAULT_PROJECT_CONCURRENCY_CAP });
  }

  withValue(value: number): this {
    this.props.value = value;
    return this;
  }

  build(): ProjectConcurrencyCap {
    return projectConcurrencyCapGuard.parse(this.props.value);
  }
}
