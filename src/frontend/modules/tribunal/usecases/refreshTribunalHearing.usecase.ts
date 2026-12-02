import { startPlayback } from '@/frontend/modules/tribunal/entities/hearingPlayback.js';
import type { TribunalGateway } from '@/frontend/modules/tribunal/entities/tribunal.gateway.js';
import type { TribunalOverview } from '@/frontend/modules/tribunal/entities/tribunalHearing.js';
import type { TribunalSession } from '@/frontend/modules/tribunal/entities/tribunalSession.js';
import type { UseCase } from '@/frontend/shared/foundation/useCase.js';

/** `noProject`: nothing was read. Otherwise the section is refreshed and polling goes on while `live`. */
export type HearingRefresh = 'noProject' | 'live' | 'closed';

function targetJobIdOf(overview: TribunalOverview, requestedJobId: string | null): string | null {
  const stillListed =
    requestedJobId !== null && overview.hearings.some((item) => item.jobId === requestedJobId);
  return stillListed ? requestedJobId : overview.defaultJobId;
}

/** Legacy `refreshTribunalSection`: overview, then the target hearing; gateway errors propagate. */
export class RefreshTribunalHearingUseCase implements UseCase<void, Promise<HearingRefresh>> {
  constructor(
    private readonly gateway: TribunalGateway,
    private readonly session: TribunalSession,
  ) {}

  async execute(): Promise<HearingRefresh> {
    const { session } = this;
    if (!session.projectPath) return 'noProject';
    session.overview = await this.gateway.fetchOverview(session.projectPath);
    const jobId = targetJobIdOf(session.overview, session.targetJobId);
    session.targetJobId = jobId;
    if (!jobId) {
      session.hearing = null;
      session.playback = startPlayback(null);
      return 'closed';
    }
    const previousJobId = session.hearing?.jobId ?? null;
    session.hearing = await this.gateway.fetchHearing(jobId);
    if (previousJobId !== jobId || session.hearing.isLive) {
      session.playback = startPlayback(session.hearing);
    }
    return session.hearing.isLive ? 'live' : 'closed';
  }
}
