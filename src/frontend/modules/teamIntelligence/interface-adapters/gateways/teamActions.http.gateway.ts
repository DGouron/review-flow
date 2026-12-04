import { z } from 'zod';

import type {
  CoReviewerPairing,
  PreventiveActionApplication,
  PreventiveActionOutcome,
  TeamActionsGateway,
} from '@/frontend/modules/teamIntelligence/entities/teamIntelligence.gateway.js';
import type { HttpClient } from '@/frontend/shared/foundation/httpClient.js';

const applyAnswerSchema = z.object({
  success: z.unknown().optional(),
  error: z.unknown().optional(),
});

function requestBodyOf(application: PreventiveActionApplication): Record<string, unknown> {
  if (application.kind === 'config-budget') {
    return {
      path: application.projectPath,
      patternId: application.patternId,
      actionType: 'config-budget',
      maxDiffLines: application.maxDiffLines,
    };
  }
  return {
    path: application.projectPath,
    patternId: application.patternId,
    actionType: 'snippet',
    targetRelativePath: application.targetRelativePath,
    content: application.content,
  };
}

export class TeamActionsHttpGateway implements TeamActionsGateway {
  constructor(private readonly httpClient: HttpClient) {}

  async toggleCoReviewer(pairing: CoReviewerPairing): Promise<boolean> {
    const response = await this.httpClient.send('PUT', '/api/team-intelligence/pairings', {
      path: pairing.projectPath,
      scope: pairing.scope,
      coReviewer: pairing.coReviewer,
    });
    return response.ok;
  }

  async applyPreventiveAction(
    application: PreventiveActionApplication,
  ): Promise<PreventiveActionOutcome> {
    const response = await this.httpClient.send(
      'POST',
      '/api/team-intelligence/actions/apply',
      requestBodyOf(application),
    );
    const answer = applyAnswerSchema.parse(response.body);
    if (response.ok && Boolean(answer.success)) return { kind: 'applied' };
    return { kind: 'refused', reason: typeof answer.error === 'string' ? answer.error : null };
  }
}
