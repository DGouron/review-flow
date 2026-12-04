import type { ServerActivityGateway } from '@/frontend/modules/serverActivity/entities/serverActivity.gateway.js';
import type { ServerActivity } from '@/frontend/modules/serverActivity/entities/serverActivity.js';
import type { UseCase } from '@/frontend/shared/foundation/useCase.js';

export type ServerActivityReading =
  | { readonly kind: 'reachable'; readonly activity: ServerActivity }
  | { readonly kind: 'unreachable' };

export class RefreshServerActivityUseCase implements UseCase<void, Promise<ServerActivityReading>> {
  constructor(private readonly serverActivityGateway: ServerActivityGateway) {}

  async execute(): Promise<ServerActivityReading> {
    try {
      return { kind: 'reachable', activity: await this.serverActivityGateway.fetchActivity() };
    } catch {
      return { kind: 'unreachable' };
    }
  }
}
