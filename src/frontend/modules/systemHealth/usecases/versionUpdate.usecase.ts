import type { VersionUpdateGateway } from '@/frontend/modules/systemHealth/entities/systemHealth.gateway.js';
import type { UpdateRequestOutcome } from '@/frontend/modules/systemHealth/entities/versionUpdate.js';
import type { UseCase } from '@/frontend/shared/foundation/useCase.js';
import type { ServerVersion } from '@/frontend/shared/shell/serverStatusFeed.js';

export type UpdateCheck =
  | { readonly kind: 'checked'; readonly version: ServerVersion }
  | { readonly kind: 'failed' };

export class CheckForUpdatesUseCase implements UseCase<void, Promise<UpdateCheck>> {
  constructor(private readonly versionUpdateGateway: VersionUpdateGateway) {}

  async execute(): Promise<UpdateCheck> {
    try {
      return { kind: 'checked', version: await this.versionUpdateGateway.checkForUpdates() };
    } catch {
      return { kind: 'failed' };
    }
  }
}

export class RequestVersionUpdateUseCase implements UseCase<void, Promise<UpdateRequestOutcome>> {
  constructor(private readonly versionUpdateGateway: VersionUpdateGateway) {}

  async execute(): Promise<UpdateRequestOutcome> {
    try {
      return await this.versionUpdateGateway.requestUpdate();
    } catch {
      return { kind: 'failed', error: null };
    }
  }
}

export class CheckServerRestartedUseCase implements UseCase<void, Promise<boolean>> {
  constructor(private readonly versionUpdateGateway: VersionUpdateGateway) {}

  async execute(): Promise<boolean> {
    try {
      return await this.versionUpdateGateway.isServerUp();
    } catch {
      return false;
    }
  }
}
