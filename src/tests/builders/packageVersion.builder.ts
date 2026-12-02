import type { VersionCheckResult } from '@/modules/cli-configuration/entities/packageVersion/packageVersion.js';
import type { NpmRegistryResponse } from '@/modules/cli-configuration/entities/packageVersion/packageVersion.schema.js';
import { EntityBuilder } from '@/tests/builders/entityBuilder.js';

export class VersionCheckResultBuilder extends EntityBuilder<
  VersionCheckResult,
  VersionCheckResult
> {
  constructor() {
    super({
      currentVersion: '1.0.0',
      latestVersion: '2.0.0',
      updateAvailable: true,
      checkedAt: '2026-03-14T10:00:00Z',
      installType: 'global-npm',
    });
  }

  withCurrentVersion(currentVersion: VersionCheckResult['currentVersion']): this {
    this.props.currentVersion = currentVersion;
    return this;
  }

  withLatestVersion(latestVersion: VersionCheckResult['latestVersion']): this {
    this.props.latestVersion = latestVersion;
    return this;
  }

  withUpdateAvailable(updateAvailable: VersionCheckResult['updateAvailable']): this {
    this.props.updateAvailable = updateAvailable;
    return this;
  }

  withCheckedAt(checkedAt: VersionCheckResult['checkedAt']): this {
    this.props.checkedAt = checkedAt;
    return this;
  }

  build(): VersionCheckResult {
    return structuredClone(this.props);
  }
}

export class NpmRegistryResponseBuilder extends EntityBuilder<
  NpmRegistryResponse,
  NpmRegistryResponse
> {
  constructor() {
    super({ version: '2.0.0' });
  }

  withVersion(version: NpmRegistryResponse['version']): this {
    this.props.version = version;
    return this;
  }

  build(): NpmRegistryResponse {
    return structuredClone(this.props);
  }
}
