import type {
  CompletedMergeRequest,
  MergeRequestTracking,
  TrackedMergeRequest,
} from '@/frontend/modules/reviewQueue/entities/queueSources.js';
import { DEFAULT_DORMANT_THRESHOLD_DAYS } from '@/frontend/modules/reviewQueue/entities/queueSources.js';
import type {
  ActionAnswer,
  BatchAnswer,
  FollowupAnswer,
  MergeRequestTrackingGateway,
} from '@/frontend/modules/reviewQueue/entities/reviewQueue.gateway.js';
import type { PayloadRecord } from '@/frontend/modules/reviewQueue/interface-adapters/gateways/payloadFields.http.gateway.js';
import {
  authorOf,
  countOf,
  errorOf,
  filledTextOrNull,
  finiteOrNull,
  idsOf,
  isPayloadRecord,
  jsonBodyOf,
  recordsOf,
  succeeded,
  textOf,
  textOrNull,
} from '@/frontend/modules/reviewQueue/interface-adapters/gateways/payloadFields.http.gateway.js';
import type { HttpClient } from '@/frontend/shared/foundation/httpClient.js';
import type { Language } from '@/frontend/shared/foundation/translator.js';
import { latestReviewOutcome } from '@/frontend/shared/quality/reviewOutcome.js';
import {
  DEFAULT_REVIEW_SLA_CONFIG,
  normalizeReviewSlaConfig,
} from '@/frontend/shared/reviewSla/reviewSla.js';
import type { ReviewSlaConfig } from '@/frontend/shared/reviewSla/reviewSla.js';

function trackedMergeRequestOf(record: PayloadRecord): TrackedMergeRequest {
  return {
    id: textOf(record.id),
    mrNumber: countOf(record.mrNumber),
    project: textOrNull(record.project),
    title: textOf(record.title),
    url: textOrNull(record.url),
    platform: textOrNull(record.platform),
    author: authorOf(record.author),
    openThreads: countOf(record.openThreads),
    totalThreads: countOf(record.totalThreads),
    totalWarnings: countOf(record.totalWarnings),
    createdAt: textOrNull(record.createdAt),
    lastPushAt: textOrNull(record.lastPushAt),
    lastReviewAt: textOrNull(record.lastReviewAt),
    approvedAt: textOrNull(record.approvedAt),
    parkedAt: filledTextOrNull(record.parkedAt),
    outcome: latestReviewOutcome(record.reviews),
    record,
  };
}

function completedOf(record: PayloadRecord): CompletedMergeRequest {
  return {
    mrNumber: finiteOrNull(record.mrNumber),
    platform: textOrNull(record.platform),
    state: textOrNull(record.state),
    url: textOrNull(record.url),
    title: textOf(record.title),
  };
}

function reviewSlaOf(value: unknown): ReviewSlaConfig {
  if (!isPayloadRecord(value) || typeof value.targetHours !== 'number') {
    return DEFAULT_REVIEW_SLA_CONFIG;
  }
  return normalizeReviewSlaConfig(value);
}

function trackingOf(body: PayloadRecord): MergeRequestTracking {
  return {
    pendingFix: recordsOf(body.pendingFix).map(trackedMergeRequestOf),
    pendingApproval: recordsOf(body.pendingApproval).map(trackedMergeRequestOf),
    parked: recordsOf(body.parked).map(trackedMergeRequestOf),
    merged: recordsOf(body.merged).map(completedOf),
    closed: recordsOf(body.closed).map(completedOf),
    dormantThresholdDays:
      typeof body.dormantThresholdDays === 'number' && body.dormantThresholdDays > 0
        ? body.dormantThresholdDays
        : DEFAULT_DORMANT_THRESHOLD_DAYS,
    reviewSla: reviewSlaOf(body.reviewSla),
  };
}

function actionAnswerOf(body: unknown): ActionAnswer {
  return { success: succeeded(body), error: errorOf(body) };
}

function batchAnswerOf(body: unknown, doneField: string): BatchAnswer {
  const record = isPayloadRecord(body) ? body : {};
  return {
    success: succeeded(body),
    doneIds: idsOf(record[doneField]),
    failedCount: Array.isArray(record.failed) ? record.failed.length : 0,
    error: errorOf(body),
  };
}

/** `/api/mr-tracking` and its actions, with the legacy request bodies. */
export class MergeRequestTrackingHttpGateway implements MergeRequestTrackingGateway {
  constructor(private readonly httpClient: HttpClient) {}

  async fetchTracking(projectPath: string): Promise<MergeRequestTracking | null> {
    const response = await this.httpClient.get(
      `/api/mr-tracking?path=${encodeURIComponent(projectPath)}`,
    );
    return isPayloadRecord(response.body) && succeeded(response.body)
      ? trackingOf(response.body)
      : null;
  }

  async requestFollowup(mrId: string, projectPath: string): Promise<FollowupAnswer> {
    const response = await this.httpClient.send('POST', '/api/mr-tracking/followup', {
      mrId,
      projectPath,
    });
    const mrNumber = isPayloadRecord(response.body) ? response.body.mrNumber : undefined;
    return {
      ...actionAnswerOf(jsonBodyOf(response)),
      mrNumber: mrNumber === undefined || mrNumber === null ? null : String(mrNumber),
    };
  }

  async nudge(
    projectPath: string,
    mrIds: readonly string[],
    language: Language,
  ): Promise<BatchAnswer> {
    const response = await this.httpClient.send('POST', '/api/mr-tracking/nudge', {
      projectPath,
      mrIds,
      language,
    });
    return batchAnswerOf(jsonBodyOf(response), 'nudged');
  }

  async park(projectPath: string, mrIds: readonly string[]): Promise<BatchAnswer> {
    const response = await this.httpClient.send('POST', '/api/mr-tracking/park', {
      projectPath,
      mrIds,
    });
    return batchAnswerOf(jsonBodyOf(response), 'parked');
  }

  async unpark(projectPath: string, mrIds: readonly string[]): Promise<BatchAnswer> {
    const response = await this.httpClient.send('POST', '/api/mr-tracking/unpark', {
      projectPath,
      mrIds,
    });
    return batchAnswerOf(jsonBodyOf(response), 'unparked');
  }

  async syncThreads(projectPath: string): Promise<ActionAnswer> {
    const response = await this.httpClient.send('POST', '/api/mr-tracking/sync', { projectPath });
    return actionAnswerOf(jsonBodyOf(response));
  }

  async markAsMerged(mrId: string, projectPath: string | null): Promise<ActionAnswer> {
    const body = projectPath ? { mrId, projectPath } : { mrId };
    const response = await this.httpClient.send('POST', '/api/mr-tracking/mark-as-merged', body);
    return actionAnswerOf(jsonBodyOf(response));
  }

  async closeDormant(
    projectPath: string,
    mrIds: readonly string[],
    comment: string,
  ): Promise<BatchAnswer> {
    const response = await this.httpClient.send('POST', '/api/mr-tracking/close-dormant', {
      projectPath,
      mrIds,
      comment,
    });
    return batchAnswerOf(jsonBodyOf(response), 'closed');
  }

  async forceStart(mrId: string, projectPath: string): Promise<ActionAnswer> {
    const response = await this.httpClient.send('POST', '/api/mr-tracking/force-start', {
      mrId,
      projectPath,
    });
    return {
      success: response.ok && succeeded(response.body),
      error: errorOf(response.body),
    };
  }
}
