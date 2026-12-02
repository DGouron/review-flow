import type { TribunalSession } from '@/frontend/modules/tribunal/entities/tribunalSession.js';
import type { UseCase } from '@/frontend/shared/foundation/useCase.js';
import type { OpenTribunalRequest } from '@/frontend/shared/shell/viewSlot.js';

/** Legacy `openTribunalForPr`: target the job, or the hearing of that merge request number. */
export class OpenTribunalHearingUseCase implements UseCase<OpenTribunalRequest, void> {
  constructor(private readonly session: TribunalSession) {}

  execute(request: OpenTribunalRequest): void {
    if (request.jobId) {
      this.session.targetJobId = request.jobId;
      return;
    }
    if (!request.mrNumber) return;
    const match = this.session.overview?.hearings.find(
      (item) => item.mergeRequestNumber === request.mrNumber,
    );
    if (match) this.session.targetJobId = match.jobId;
  }
}
