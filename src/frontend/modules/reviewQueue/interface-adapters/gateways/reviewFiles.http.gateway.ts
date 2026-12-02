import type { ReviewFile } from '@/frontend/modules/reviewQueue/entities/queueSources.js';
import type {
  ActionAnswer,
  ReviewFilesGateway,
} from '@/frontend/modules/reviewQueue/entities/reviewQueue.gateway.js';
import type { PayloadRecord } from '@/frontend/modules/reviewQueue/interface-adapters/gateways/payloadFields.http.gateway.js';
import {
  countOf,
  errorOf,
  filledTextOrNull,
  isPayloadRecord,
  jsonBodyOf,
  recordsOf,
  succeeded,
  textOf,
} from '@/frontend/modules/reviewQueue/interface-adapters/gateways/payloadFields.http.gateway.js';
import type { HttpClient } from '@/frontend/shared/foundation/httpClient.js';

function reviewFileOf(record: PayloadRecord): ReviewFile {
  return {
    filename: textOf(record.filename),
    mrNumber: textOf(record.mrNumber),
    title: filledTextOrNull(record.title),
    type: textOf(record.type),
    sizeBytes: countOf(record.size),
    date: textOf(record.date),
  };
}

/** `/api/reviews`: the review reports; the filename goes into the path as legacy sent it. */
export class ReviewFilesHttpGateway implements ReviewFilesGateway {
  constructor(private readonly httpClient: HttpClient) {}

  async fetchReviewFiles(projectPath: string | null): Promise<readonly ReviewFile[]> {
    const response = await this.httpClient.get(
      projectPath ? `/api/reviews?path=${encodeURIComponent(projectPath)}` : '/api/reviews',
    );
    const body = jsonBodyOf(response);
    return isPayloadRecord(body) ? recordsOf(body.reviews).map(reviewFileOf) : [];
  }

  async readReviewFile(filename: string): Promise<string> {
    const body = jsonBodyOf(await this.httpClient.get(`/api/reviews/${filename}`));
    return isPayloadRecord(body) ? textOf(body.content) : '';
  }

  async deleteReviewFile(filename: string): Promise<ActionAnswer> {
    const body = jsonBodyOf(await this.httpClient.send('DELETE', `/api/reviews/${filename}`, null));
    return { success: succeeded(body), error: errorOf(body) };
  }
}
