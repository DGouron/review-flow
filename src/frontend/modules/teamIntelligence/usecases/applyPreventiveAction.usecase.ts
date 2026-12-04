import type {
  PreventiveActionApplication,
  PreventiveActionOutcome,
  TeamActionsGateway,
} from '@/frontend/modules/teamIntelligence/entities/teamIntelligence.gateway.js';
import type { UseCase } from '@/frontend/shared/foundation/useCase.js';

/** `unreachable`: the request failed before a JSON answer; legacy stayed silent. */
export type PreventiveActionResult = PreventiveActionOutcome | { readonly kind: 'unreachable' };

export class ApplyPreventiveActionUseCase implements UseCase<
  PreventiveActionApplication,
  Promise<PreventiveActionResult>
> {
  constructor(private readonly teamActionsGateway: TeamActionsGateway) {}

  async execute(application: PreventiveActionApplication): Promise<PreventiveActionResult> {
    try {
      return await this.teamActionsGateway.applyPreventiveAction(application);
    } catch {
      return { kind: 'unreachable' };
    }
  }
}
