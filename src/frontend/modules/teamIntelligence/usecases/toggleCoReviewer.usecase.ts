import type {
  CoReviewerPairing,
  TeamActionsGateway,
} from '@/frontend/modules/teamIntelligence/entities/teamIntelligence.gateway.js';
import type { UseCase } from '@/frontend/shared/foundation/useCase.js';

/** `true` when the pairing changed; a missing scope, a refusal or a network failure is silent. */
export class ToggleCoReviewerUseCase implements UseCase<CoReviewerPairing, Promise<boolean>> {
  constructor(private readonly teamActionsGateway: TeamActionsGateway) {}

  async execute(pairing: CoReviewerPairing): Promise<boolean> {
    if (pairing.scope === '') return false;
    try {
      return await this.teamActionsGateway.toggleCoReviewer(pairing);
    } catch {
      return false;
    }
  }
}
