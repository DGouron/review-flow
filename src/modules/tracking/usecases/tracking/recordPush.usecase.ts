import type { ReviewRequestTrackingGateway } from '@/modules/tracking/entities/tracking/reviewRequestTracking.gateway.js';
import type { TrackedMr } from '@/modules/tracking/entities/tracking/trackedMr.js';
import type { UseCase } from '@/shared/foundation/usecase.base.js';

interface RecordPushInput {
  projectPath: string;
  mrNumber: number;
  platform: 'gitlab' | 'github';
}

export class RecordPushUseCase implements UseCase<RecordPushInput, TrackedMr | null> {
  constructor(private readonly trackingGateway: ReviewRequestTrackingGateway) {}

  execute(input: RecordPushInput): TrackedMr | null {
    const trackedMr = this.trackingGateway.recordPush(
      input.projectPath,
      input.mrNumber,
      input.platform,
    );
    if (!trackedMr) {
      return null;
    }
    if (trackedMr.parkedAt !== null) {
      this.trackingGateway.update(input.projectPath, trackedMr.id, { parkedAt: null });
      return this.trackingGateway.getById(input.projectPath, trackedMr.id);
    }
    return trackedMr;
  }
}
