import type { VersionUpdateGateway } from '@/frontend/modules/systemHealth/entities/systemHealth.gateway.js';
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
