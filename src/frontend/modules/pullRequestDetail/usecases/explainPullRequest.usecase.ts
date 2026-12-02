import type { BriefOutcome } from '@/frontend/modules/pullRequestDetail/entities/pullRequestBrief.js';
import type {
  BriefRequest,
  PullRequestBriefGateway,
} from '@/frontend/modules/pullRequestDetail/entities/pullRequestDetail.gateway.js';
import type { UseCase } from '@/frontend/shared/foundation/useCase.js';

/** Legacy `requestBrief`: the brief of one pull request, or why there is none. */
export class ExplainPullRequestUseCase implements UseCase<BriefRequest, Promise<BriefOutcome>> {
  constructor(private readonly briefGateway: PullRequestBriefGateway) {}

  async execute(request: BriefRequest): Promise<BriefOutcome> {
    return this.briefGateway.requestBrief(request);
  }
}
