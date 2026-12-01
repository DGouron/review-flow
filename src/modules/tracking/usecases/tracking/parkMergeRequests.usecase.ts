import type { ReviewRequestTrackingGateway } from '@/modules/tracking/entities/tracking/reviewRequestTracking.gateway.js';
import type { UseCase } from '@/shared/foundation/usecase.base.js';

export interface ParkMergeRequestsInput {
  projectPath: string;
  mrIds: string[];
  now?: () => Date;
}

export interface ParkMergeRequestsOutput {
  parked: string[];
  notFound: string[];
}

export class ParkMergeRequestsUseCase implements UseCase<
  ParkMergeRequestsInput,
  ParkMergeRequestsOutput
> {
  constructor(private readonly trackingGateway: ReviewRequestTrackingGateway) {}

  execute(input: ParkMergeRequestsInput): ParkMergeRequestsOutput {
    const parkedAt = (input.now ?? (() => new Date()))().toISOString();
    const parked: string[] = [];
    const notFound: string[] = [];

    for (const mrId of input.mrIds) {
      const trackedMr = this.trackingGateway.getById(input.projectPath, mrId);
      if (!trackedMr) {
        notFound.push(mrId);
        continue;
      }
      if (trackedMr.state === 'merged' || trackedMr.state === 'closed') {
        continue;
      }
      this.trackingGateway.update(input.projectPath, mrId, { parkedAt });
      parked.push(mrId);
    }

    return { parked, notFound };
  }
}
