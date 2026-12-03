import type { VersionUpdateGateway } from '@/frontend/modules/systemHealth/entities/systemHealth.gateway.js';
import type { UpdateRequestOutcome } from '@/frontend/modules/systemHealth/entities/versionUpdate.js';
import type { UseCase } from '@/frontend/shared/foundation/useCase.js';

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
