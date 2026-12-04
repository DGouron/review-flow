import { z } from 'zod';

import type {
  PurgeOutcome,
  ReportRetentionGateway,
} from '@/frontend/modules/worktrees/entities/worktreePool.gateway.js';
import type { HttpClient } from '@/frontend/shared/foundation/httpClient.js';

const purgeAnswerSchema = z.object({
  success: z.boolean(),
  deletedCount: z.number().nullish(),
});

/** `POST /api/reviews/cleanup` across every enabled project; the legacy read `success`, not the status. */
export class ReportRetentionHttpGateway implements ReportRetentionGateway {
  constructor(private readonly httpClient: HttpClient) {}

  async purgeExpiredReports(): Promise<PurgeOutcome> {
    const response = await this.httpClient.send('POST', '/api/reviews/cleanup', null);
    const answer = purgeAnswerSchema.safeParse(response.body);
    if (!answer.success || !answer.data.success) return { kind: 'failed' };
    return { kind: 'purged', deletedCount: answer.data.deletedCount ?? 0 };
  }
}
