import type { SelectionRequestsGateway } from '@/frontend/modules/pullRequestDetail/entities/pullRequestDetail.gateway.js';
import type { SelectionRequest } from '@/frontend/modules/pullRequestDetail/entities/sidePanelState.js';
import { parseTrackedMergeRequest } from '@/frontend/modules/pullRequestDetail/entities/trackedMergeRequest.schema.js';
import type { ReadableValue } from '@/frontend/shared/shell/observableValue.js';
import type { PullRequestDetailRequest } from '@/frontend/shared/shell/pullRequestDetail.js';

type DetailRequests = Pick<ReadableValue<PullRequestDetailRequest>, 'subscribe'>;

function selectionRequestOf(request: PullRequestDetailRequest): SelectionRequest {
  if (request.reason === 'clear') return request;
  return {
    reason: request.reason,
    projectPath: request.projectPath,
    row: request.row,
    pageRowIds: request.pageRowIds,
    trackedMergeRequest: parseTrackedMergeRequest(request.trackedMergeRequest),
  };
}

/**
 * The queue's `openPullRequestDetail` requests (lot 248): the tracked merge request comes as the
 * raw `/api/mr-tracking` record, read here like the sheet reads its own.
 */
export class PullRequestSelectionRealtimeGateway implements SelectionRequestsGateway {
  constructor(private readonly detailRequests: DetailRequests) {}

  onRequest(listener: (request: SelectionRequest) => void): () => void {
    return this.detailRequests.subscribe((request) => listener(selectionRequestOf(request)));
  }
}
