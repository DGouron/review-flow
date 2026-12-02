import type { ServerActivityEventsGateway } from '@/frontend/modules/serverActivity/entities/serverActivity.gateway.js';
import type { ReviewProgress } from '@/frontend/modules/serverActivity/entities/serverActivity.js';
import { readReviewJobs } from '@/frontend/modules/serverActivity/interface-adapters/gateways/serverActivity.http.gateway.js';
import type {
  RealtimeClient,
  RealtimeMessage,
} from '@/frontend/shared/foundation/realtimeClient.js';
import type { ReviewJobsSnapshot } from '@/frontend/shared/shell/activityPorts.js';

export class ServerActivityEventsRealtimeGateway implements ServerActivityEventsGateway {
  constructor(private readonly realtimeClient: RealtimeClient) {}

  onJobsSnapshot(listener: (jobs: ReviewJobsSnapshot) => void): () => void {
    const relay = (message: RealtimeMessage): void =>
      listener({
        activeReviews: readReviewJobs(message.activeReviews),
        recentReviews: readReviewJobs(message.recentReviews),
      });
    const stops = [
      this.realtimeClient.subscribe('init', relay),
      this.realtimeClient.subscribe('state', relay),
    ];
    return () => stops.forEach((stop) => stop());
  }

  onReviewProgress(listener: (update: ReviewProgress) => void): () => void {
    return this.realtimeClient.subscribe('progress', (message) =>
      listener({ jobId: message.jobId, progress: message.progress }),
    );
  }
}
