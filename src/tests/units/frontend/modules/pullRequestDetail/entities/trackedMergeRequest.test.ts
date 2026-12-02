import { describe, expect, it } from 'vitest';

import { buildPullRequestDetail } from '@/frontend/modules/pullRequestDetail/entities/pullRequestDetail.js';
import { parseTrackedMergeRequest } from '@/frontend/modules/pullRequestDetail/entities/trackedMergeRequest.schema.js';
import { MergeRequestRecordPayloadBuilder } from '@/tests/builders/frontend/mergeRequestRecordPayload.builder.js';
import { PullRequestRowBuilder } from '@/tests/builders/frontend/pullRequestRow.builder.js';
import { TrackingAnswerPayloadBuilder } from '@/tests/builders/frontend/trackingAnswerPayload.builder.js';
import { flushPendingWork } from '@/tests/helpers/frontend/flushPendingWork.js';
import {
  pullRequestDetailPage,
  TRACKING_URL,
} from '@/tests/helpers/frontend/pullRequestDetailPage.js';
import { FakeHttpServer } from '@/tests/stubs/frontend/fakeHttpServer.stub.js';

describe('tracked merge request record', () => {
  it('reads a server record into one typed shape', () => {
    const tracked = parseTrackedMergeRequest(new MergeRequestRecordPayloadBuilder().build());

    expect(tracked).toMatchObject({
      id: 'gitlab-acme/api-42',
      mrNumber: 42,
      platform: 'gitlab',
      project: 'acme/api',
      assignee: 'Bob Stone',
      sourceBranch: 'feat/login',
      targetBranch: 'main',
      totalReviews: 2,
      totalFollowups: 1,
      totalBlocking: 1,
      totalWarnings: 0,
      openThreads: 1,
      autoFollowup: true,
      totalDurationMilliseconds: 125_000,
      latestOutcome: { verdict: 'ready', grade: 'B' },
    });
    expect(tracked?.reviews.map((review) => review.type)).toEqual(['review', 'followup']);
    expect(tracked?.reviews[0].diffStats).toEqual({
      commitsCount: 3,
      additions: 120,
      deletions: 15,
    });
  });

  it('reads a count sent as text like the number, and garbage as zero', () => {
    const record = new MergeRequestRecordPayloadBuilder().build();

    const tracked = parseTrackedMergeRequest({
      ...record,
      totalWarnings: '3',
      totalBlocking: 'many',
      openThreads: null,
      totalReviews: Number.POSITIVE_INFINITY,
    });

    expect(tracked).toMatchObject({
      totalWarnings: 3,
      totalBlocking: 0,
      openThreads: 0,
      totalReviews: 0,
    });
  });

  it('falls back field by field on a malformed record and refuses what is not a record', () => {
    const tracked = parseTrackedMergeRequest({
      id: 7,
      assignment: { username: 'bob' },
      autoFollowup: 'no',
      sourceBranch: null,
      reviews: 'none',
      totalDurationMs: 0,
    });

    expect(tracked).toMatchObject({
      id: '7',
      mrNumber: null,
      title: '',
      url: null,
      assignee: 'bob',
      autoFollowup: true,
      sourceBranch: '',
      reviews: [],
      totalDurationMilliseconds: null,
      latestOutcome: { verdict: null, grade: null },
    });
    expect(parseTrackedMergeRequest('record')).toBeNull();
    expect(parseTrackedMergeRequest(null)).toBeNull();
  });

  it('gives the same warnings to the counters and to the next step', () => {
    const record = { ...new MergeRequestRecordPayloadBuilder().build(), totalWarnings: '3' };

    const detail = buildPullRequestDetail(
      new PullRequestRowBuilder().build(),
      parseTrackedMergeRequest(record),
    );

    expect(detail.warnings).toBe(3);
    expect(detail.nextStep).toBe('approveWarnings');
  });

  it('reads the queue selection and the sheet through the same shape', async () => {
    const record = { ...new MergeRequestRecordPayloadBuilder().build(), totalWarnings: '3' };
    const page = pullRequestDetailPage({
      server: new FakeHttpServer().answerJson(
        'GET',
        TRACKING_URL,
        new TrackingAnswerPayloadBuilder().withPendingFix(record).build(),
      ),
    });
    await page.openProject();

    page.detail('select', new PullRequestRowBuilder().build(), record);
    page.intents.openMergeRequestDetail.request({ mergeRequestId: 'gitlab-acme/api-42' });
    await flushPendingWork();

    expect(page.sidePanel.pullRequest.innerHTML).toContain(
      '<div class="stat-label">Warnings</div><div class="stat-value mono">3</div>',
    );
    expect(page.sidePanel.pullRequest.innerHTML).toContain('decide on the remaining warnings');
    expect(page.sheet.content.innerHTML).toContain('1 blocking, 3 warnings');
  });
});
