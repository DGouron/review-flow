import type { QueueDensityGateway } from '@/frontend/modules/reviewQueue/entities/reviewQueue.gateway.js';
import type { QueueDensity } from '@/frontend/modules/reviewQueue/entities/reviewQueueModel.js';
import { parseQueueDensity } from '@/frontend/modules/reviewQueue/entities/reviewQueueModel.js';
import type { BrowserStorage } from '@/frontend/shared/foundation/browserStorage.js';

export const QUEUE_DENSITY_STORAGE_KEY = 'review-flow-queue-density';

export class QueueDensityStorageGateway implements QueueDensityGateway {
  constructor(private readonly storage: BrowserStorage) {}

  read(): QueueDensity {
    return parseQueueDensity(this.storage.read(QUEUE_DENSITY_STORAGE_KEY));
  }

  write(density: QueueDensity): void {
    this.storage.write(QUEUE_DENSITY_STORAGE_KEY, density);
  }
}
