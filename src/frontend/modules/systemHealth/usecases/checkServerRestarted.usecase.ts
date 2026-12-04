import type { VersionUpdateGateway } from '@/frontend/modules/systemHealth/entities/systemHealth.gateway.js';
import type { UseCase } from '@/frontend/shared/foundation/useCase.js';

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
