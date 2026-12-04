import type { CapacityGateway } from '@/frontend/modules/capacity/entities/capacity.gateway.js';
import type { CapacityLoad } from '@/frontend/modules/capacity/entities/headerCapacity.js';
import type { UseCase } from '@/frontend/shared/foundation/useCase.js';

/** `null` keeps the current badge: the next refresh retries (legacy silent catch). */
export class LoadCapacityUseCase implements UseCase<void, Promise<CapacityLoad | null>> {
  constructor(private readonly capacityGateway: CapacityGateway) {}

  async execute(): Promise<CapacityLoad | null> {
    try {
      return await this.capacityGateway.fetchCapacityLoad();
    } catch {
      return null;
    }
  }
}
