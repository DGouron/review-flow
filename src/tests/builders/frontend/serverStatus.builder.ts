import type { ServerStatus } from '@/frontend/modules/serverStatus/entities/serverStatus.js';
import type { Mutable } from '@/tests/builders/entityBuilder.js';
import { EntityBuilder } from '@/tests/builders/entityBuilder.js';

export class ServerStatusBuilder extends EntityBuilder<Mutable<ServerStatus>, ServerStatus> {
  constructor() {
    super({ version: '4.0.1', latestVersion: '4.0.1', updateAvailable: false });
  }

  withVersion(version: string): this {
    this.props.version = version;
    return this;
  }

  withUpdateAvailable(latestVersion: string): this {
    this.props.latestVersion = latestVersion;
    this.props.updateAvailable = true;
    return this;
  }

  build(): ServerStatus {
    return structuredClone(this.props);
  }
}
