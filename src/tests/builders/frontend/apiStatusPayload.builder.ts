import { EntityBuilder } from '@/tests/builders/entityBuilder.js';

type ApiStatusPayload = {
  status: string;
  version: string;
  latestVersion: string | null;
  updateAvailable: boolean;
  timestamp: string;
};

/** The `/api/status` body as the server sends it (`health.routes.ts`), trimmed to what the dashboard reads. */
export class ApiStatusPayloadBuilder extends EntityBuilder<ApiStatusPayload, ApiStatusPayload> {
  constructor() {
    super({
      status: 'running',
      version: '4.0.1',
      latestVersion: '4.0.1',
      updateAvailable: false,
      timestamp: '2026-12-02T10:00:00.000Z',
    });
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

  withUnknownLatestVersion(): this {
    this.props.latestVersion = null;
    this.props.updateAvailable = false;
    return this;
  }

  build(): ApiStatusPayload {
    return structuredClone(this.props);
  }
}
