import type {
  PendingReview,
  SizeBlock,
} from '@/frontend/modules/reviewQueue/entities/queueSources.js';
import type {
  CancelAnswer,
  PendingAnswer,
  PendingReviewsGateway,
  ProjectRemotesGateway,
  ReviewCancellationGateway,
  SizeBlocksGateway,
} from '@/frontend/modules/reviewQueue/entities/reviewQueue.gateway.js';
import type { PayloadRecord } from '@/frontend/modules/reviewQueue/interface-adapters/gateways/payloadFields.http.gateway.js';
import {
  authorOf,
  countOf,
  errorOf,
  isPayloadRecord,
  jsonBodyOf,
  recordsOf,
  succeeded,
  textOf,
  textOrNull,
} from '@/frontend/modules/reviewQueue/interface-adapters/gateways/payloadFields.http.gateway.js';
import type { HttpClient, HttpResponse } from '@/frontend/shared/foundation/httpClient.js';

function pendingReviewOf(record: PayloadRecord): PendingReview {
  return {
    identifier: textOf(record.identifier),
    projectPath: textOf(record.projectPath),
    mrNumber: countOf(record.mrNumber),
    platform: textOrNull(record.platform),
    title: textOf(record.title),
    url: textOrNull(record.mrUrl),
    createdAt: textOrNull(record.createdAt),
  };
}

function pendingAnswerOf(response: HttpResponse): PendingAnswer {
  const body = jsonBodyOf(response);
  const message = isPayloadRecord(body) ? body.message : undefined;
  return { ok: response.ok, message: typeof message === 'string' && message ? message : null };
}

/** `/api/pending-reviews`: review requests waiting for a semi-auto confirmation. */
export class PendingReviewsHttpGateway implements PendingReviewsGateway {
  constructor(private readonly httpClient: HttpClient) {}

  async fetchPendingReviews(): Promise<readonly PendingReview[]> {
    const response = await this.httpClient.get('/api/pending-reviews');
    const body = jsonBodyOf(response);
    return isPayloadRecord(body) ? recordsOf(body.pendingReviews).map(pendingReviewOf) : [];
  }

  async confirm(pendingId: string): Promise<PendingAnswer> {
    const response = await this.httpClient.send(
      'POST',
      `/api/pending-reviews/${encodeURIComponent(pendingId)}/confirm`,
      null,
    );
    return pendingAnswerOf(response);
  }

  async dismiss(pendingId: string): Promise<PendingAnswer> {
    const response = await this.httpClient.send(
      'DELETE',
      `/api/pending-reviews/${encodeURIComponent(pendingId)}`,
      null,
    );
    return pendingAnswerOf(response);
  }
}

function sizeBlockOf(record: PayloadRecord): SizeBlock {
  return {
    mrId: textOf(record.mrId),
    mrNumber: countOf(record.mrNumber),
    platform: textOrNull(record.platform),
    title: textOf(record.title),
    url: textOrNull(record.url),
    author: authorOf(record.author),
    projectPath: textOf(record.projectPath),
    countedLines: countOf(record.countedLines),
    budget: countOf(record.budget),
    blockedAt: textOrNull(record.blockedAt),
  };
}

/** `/api/size-blocks`: merge requests over the diff budget; a refused answer rejects. */
export class SizeBlocksHttpGateway implements SizeBlocksGateway {
  constructor(private readonly httpClient: HttpClient) {}

  async fetchSizeBlocks(): Promise<readonly SizeBlock[]> {
    const response = await this.httpClient.get('/api/size-blocks');
    if (!response.ok) throw new Error(`Size blocks request failed: ${response.status}`);
    const body = jsonBodyOf(response);
    return isPayloadRecord(body) ? recordsOf(body.blocks).map(sizeBlockOf) : [];
  }
}

/** `POST /api/reviews/cancel/:jobId`, the job id doubling as `mrId` like legacy. */
export class ReviewCancellationHttpGateway implements ReviewCancellationGateway {
  constructor(private readonly httpClient: HttpClient) {}

  async cancel(jobId: string, projectPath: string | null): Promise<CancelAnswer> {
    const response = await this.httpClient.send(
      'POST',
      `/api/reviews/cancel/${encodeURIComponent(jobId)}`,
      projectPath ? { projectPath, mrId: jobId } : { mrId: jobId },
    );
    const body = jsonBodyOf(response);
    if (succeeded(body)) return { kind: 'cancelled' };
    if (isPayloadRecord(body) && body.status === 'already-completed') {
      return { kind: 'already-completed' };
    }
    return { kind: 'refused', error: errorOf(body) || null };
  }
}

/** The remote of a project, read from `/api/repositories`. */
export class ProjectRemotesHttpGateway implements ProjectRemotesGateway {
  constructor(private readonly httpClient: HttpClient) {}

  async remoteUrlOf(projectPath: string): Promise<string | null> {
    const response = await this.httpClient.get('/api/repositories');
    const body = isPayloadRecord(response.body) ? response.body : {};
    const repository = recordsOf(body.repositories).find(
      (candidate) => candidate.localPath === projectPath,
    );
    return repository ? textOrNull(repository.remoteUrl) : null;
  }
}
