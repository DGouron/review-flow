import { EntityBuilder } from '@/tests/builders/entityBuilder.js';

type JobPayload = Record<string, unknown>;

type StatusPayload = {
  status: string;
  version: string;
  latestVersion: string | null;
  updateAvailable: boolean;
  jobs: { active: JobPayload[]; recent: JobPayload[] };
  timestamp: string;
};

/** The full `/api/status` body (`health.routes.ts`): version fields and the review jobs. */
export class StatusPayloadBuilder extends EntityBuilder<StatusPayload, StatusPayload> {
  constructor() {
    super({
      status: 'running',
      version: '4.0.1',
      latestVersion: '4.0.1',
      updateAvailable: false,
      jobs: { active: [], recent: [] },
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

  withActiveJobs(...jobs: JobPayload[]): this {
    this.props.jobs.active = jobs;
    return this;
  }

  withRecentJobs(...jobs: JobPayload[]): this {
    this.props.jobs.recent = jobs;
    return this;
  }

  build(): StatusPayload {
    return structuredClone(this.props);
  }
}
