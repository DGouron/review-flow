import type { SizeBlock } from '@/frontend/modules/reviewQueue/entities/queueSources.js';
import type { SizeBlocksGateway } from '@/frontend/modules/reviewQueue/entities/reviewQueue.gateway.js';
import type { UseCase } from '@/frontend/shared/foundation/useCase.js';

/** `null` keeps the previous list. */
export class LoadSizeBlocksUseCase implements UseCase<void, Promise<readonly SizeBlock[] | null>> {
  constructor(private readonly gateway: SizeBlocksGateway) {}

  async execute(): Promise<readonly SizeBlock[] | null> {
    try {
      return await this.gateway.fetchSizeBlocks();
    } catch {
      return null;
    }
  }
}
