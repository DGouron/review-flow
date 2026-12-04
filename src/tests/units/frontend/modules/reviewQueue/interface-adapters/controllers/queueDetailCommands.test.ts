import { describe, expect, it } from 'vitest';

import type { PullRequestDetailRequest } from '@/frontend/shared/shell/pullRequestDetail.js';
import { TrackedMergeRequestPayloadBuilder } from '@/tests/builders/frontend/trackedMergeRequestPayload.builder.js';
import { TrackingAnswerPayloadBuilder } from '@/tests/builders/frontend/trackingAnswerPayload.builder.js';
import { flushPendingWork } from '@/tests/helpers/frontend/flushPendingWork.js';
import {
  emptyQueueServer,
  reviewQueuePage,
  TRACKING_URL,
} from '@/tests/helpers/frontend/reviewQueuePage.js';

const approval = (mrNumber: number) =>
  new TrackedMergeRequestPayloadBuilder()
    .withMergeRequest(mrNumber)
    .titled(`feat: change ${mrNumber}`)
    .build();

async function queueOf(...mrNumbers: number[]) {
  const server = emptyQueueServer()
    .answerJson(
      'GET',
      TRACKING_URL,
      new TrackingAnswerPayloadBuilder().withPendingApproval(...mrNumbers.map(approval)).build(),
    )
    .answerJson('POST', '/api/mr-tracking/followup', { success: true, mrNumber: 1 })
    .answerJson('POST', '/api/mr-tracking/park', { success: true, parked: ['gitlab-acme/api-1'] })
    .answerJson('POST', '/api/mr-tracking/unpark', { success: true, unparked: [] });
  const page = reviewQueuePage({ server });
  await page.openProject();
  return page;
}

function selectedIdOf(requests: readonly PullRequestDetailRequest[]): string | null {
  const last = requests.at(-1);
  return last && last.reason !== 'clear' ? last.row.id : null;
}

describe('review queue — commands of the PR detail panel', () => {
  it('steps the selection from the selected row, else from the cursor', async () => {
    const page = await queueOf(1, 2, 3);
    const command = page.intents.reviewQueueCommand;

    command.request({ kind: 'stepSelection', step: 1 });
    const fromCursor = selectedIdOf(page.detailRequests);
    command.request({ kind: 'stepSelection', step: 1 });
    command.request({ kind: 'stepSelection', step: -5 });

    expect(fromCursor).not.toBeNull();
    expect(page.detailRequests.map((request) => request.reason)).toEqual([
      'refresh',
      'refresh',
      'refresh',
    ]);
    expect(page.queue.slot('table')).toContain('is-selected');
  });

  it('selects the cursor row only when nothing is selected', async () => {
    const page = await queueOf(1, 2);
    const command = page.intents.reviewQueueCommand;

    command.request({ kind: 'selectCursorRow' });
    const selected = selectedIdOf(page.detailRequests);
    command.request({ kind: 'stepSelection', step: 1 });
    command.request({ kind: 'selectCursorRow' });

    expect(selected).not.toBeNull();
    expect(selectedIdOf(page.detailRequests)).not.toBe(selected);
    expect(page.detailRequests).toHaveLength(2);
  });

  it('runs follow-up, park and unpark, reloads the tracking and opens the mark-as-merged modal', async () => {
    const page = await queueOf(1);
    const command = page.intents.reviewQueueCommand;
    const trackingLoads = page.server.countOf('GET', TRACKING_URL);

    command.request({ kind: 'followup', mrId: 'gitlab-acme/api-1' });
    command.request({ kind: 'park', mrId: 'gitlab-acme/api-1' });
    command.request({ kind: 'unpark', mrId: 'gitlab-acme/api-1' });
    command.request({ kind: 'park', mrId: '' });
    command.request({ kind: 'reloadTracking' });
    command.request({ kind: 'markMerged', mrId: 'gitlab-acme/api-1', mrNumber: 1 });
    await flushPendingWork();

    expect(page.server.countOf('POST', '/api/mr-tracking/followup')).toBe(1);
    expect(page.server.countOf('POST', '/api/mr-tracking/park')).toBe(1);
    expect(page.server.countOf('POST', '/api/mr-tracking/unpark')).toBe(1);
    expect(page.server.countOf('GET', TRACKING_URL)).toBeGreaterThan(trackingLoads);
    expect(page.modals.markMerged.overlay.className).not.toContain('hidden');
  });

  it('shows the Explain button busy while the panel loads the brief', async () => {
    const page = await queueOf(1);

    page.explainingPullRequests.publish(['gitlab-acme/api-1']);
    const busy = page.queue.slot('table');
    page.explainingPullRequests.publish([]);

    expect(busy).toContain('aria-busy="true"><i data-lucide="loader-circle" class="spinning"></i>');
    expect(page.queue.slot('table')).not.toContain('aria-busy');
  });
});
