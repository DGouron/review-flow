import { EntityBuilder } from '@/tests/builders/entityBuilder.js';

type RepositoryPayload = {
  name: string;
  localPath: string;
  enabled: boolean;
  slaSummary?: {
    activeCount: number;
    breachCount: number;
    targetHours: number;
    warningPercent: number;
  };
};

/** One entry of the `/api/repositories` body (`repositories.routes.ts`). */
export class RepositoryPayloadBuilder extends EntityBuilder<RepositoryPayload, RepositoryPayload> {
  constructor() {
    super({ name: 'api', localPath: '/repos/api', enabled: true });
  }

  named(name: string): this {
    this.props.name = name;
    this.props.localPath = `/repos/${name}`;
    return this;
  }

  withLocalPath(localPath: string): this {
    this.props.localPath = localPath;
    return this;
  }

  disabled(): this {
    this.props.enabled = false;
    return this;
  }

  withSlaSummary(activeCount: number, breachCount: number): this {
    this.props.slaSummary = { activeCount, breachCount, targetHours: 24, warningPercent: 75 };
    return this;
  }

  build(): RepositoryPayload {
    return structuredClone(this.props);
  }
}
