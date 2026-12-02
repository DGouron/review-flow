import type { Repository } from '@/frontend/shared/shell/projectSelection.js';
import type { Mutable } from '@/tests/builders/entityBuilder.js';
import { EntityBuilder } from '@/tests/builders/entityBuilder.js';

export class RepositoryBuilder extends EntityBuilder<Mutable<Repository>, Repository> {
  constructor() {
    super({ name: 'api', localPath: '/repos/api', enabled: true, slaSummary: null });
  }

  named(name: string): this {
    this.props.name = name;
    this.props.localPath = `/repos/${name}`;
    return this;
  }

  disabled(): this {
    this.props.enabled = false;
    return this;
  }

  withSlaSummary(activeCount: number, breachCount: number): this {
    this.props.slaSummary = { activeCount, breachCount };
    return this;
  }

  build(): Repository {
    return structuredClone(this.props);
  }
}
