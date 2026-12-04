import { describe, expect, it } from 'vitest';

import { MergeRequestRecordPayloadBuilder } from '@/tests/builders/frontend/mergeRequestRecordPayload.builder.js';
import { ProjectConfigBuilder } from '@/tests/builders/frontend/projectConfig.builder.js';
import { TrackingAnswerPayloadBuilder } from '@/tests/builders/frontend/trackingAnswerPayload.builder.js';
import { flushPendingWork } from '@/tests/helpers/frontend/flushPendingWork.js';
import {
  pullRequestDetailPage,
  TRACKING_URL,
} from '@/tests/helpers/frontend/pullRequestDetailPage.js';
import { FakeHttpServer } from '@/tests/stubs/frontend/fakeHttpServer.stub.js';

const FIRST = 'gitlab-acme/api-41';
const SECOND = 'gitlab-acme/api-42';

/** Holds every tracking answer until the test releases it, in any order. */
function heldTrackingServer() {
  const pending: Array<() => void> = [];
  const answer = new TrackingAnswerPayloadBuilder()
    .withPendingFix(
      new MergeRequestRecordPayloadBuilder().withNumber(41).build(),
      new MergeRequestRecordPayloadBuilder().withNumber(42).build(),
    )
    .build();
  const server = new FakeHttpServer().answer(
    'GET',
    TRACKING_URL,
    () => new Promise<Response>((resolve) => pending.push(() => resolve(Response.json(answer)))),
  );
  return { server, release: (index: number) => pending[index]() };
}

describe('merge request sheet controller', () => {
  it('shows the latest requested merge request when an earlier answer arrives last', async () => {
    const { server, release } = heldTrackingServer();
    const page = pullRequestDetailPage({ server });
    await page.openProject();

    page.intents.openMergeRequestDetail.request({ mergeRequestId: FIRST });
    page.intents.openMergeRequestDetail.request({ mergeRequestId: SECOND });
    release(1);
    await flushPendingWork();
    release(0);
    await flushPendingWork();

    expect(page.sheet.content.innerHTML).toContain('!42');
    expect(page.sheet.content.innerHTML).not.toContain('!41');
  });

  it('drops an opening answered after another project was chosen', async () => {
    const { server, release } = heldTrackingServer();
    const page = pullRequestDetailPage({ server });
    await page.openProject();

    page.intents.openMergeRequestDetail.request({ mergeRequestId: SECOND });
    page.projectSelection.selectProject('/repos/web');
    release(0);
    await flushPendingWork();

    expect(page.sheet.sheet.classList.contains('open')).toBe(false);
  });

  it('drops an opening when a sheet is closed or the logs are opened meanwhile', async () => {
    const { server, release } = heldTrackingServer();
    const page = pullRequestDetailPage({ server });
    await page.openProject();

    page.intents.openMergeRequestDetail.request({ mergeRequestId: SECOND });
    page.sidePanel.page.pressKey('Escape');
    release(0);
    page.intents.openMergeRequestDetail.request({ mergeRequestId: SECOND });
    page.sidePanel.page.clickAction('close-mr-sheet');
    release(1);
    page.intents.openMergeRequestDetail.request({ mergeRequestId: SECOND });
    page.sidePanel.page.clickAction('toggle-logs');
    release(2);
    await flushPendingWork();

    expect(page.sheet.sheet.classList.contains('open')).toBe(false);
  });

  it('measures the grade against the project threshold, B when it sets none or an unknown one', async () => {
    const tracking = new TrackingAnswerPayloadBuilder()
      .withPendingFix(new MergeRequestRecordPayloadBuilder().build())
      .build();
    const open = async (threshold: string | null) => {
      const page = pullRequestDetailPage({
        server: new FakeHttpServer().answerJson('GET', TRACKING_URL, tracking),
      });
      await page.openProject(
        new ProjectConfigBuilder().onGitlab().withQualityThreshold(threshold).build(),
      );
      page.intents.openMergeRequestDetail.request({ mergeRequestId: SECOND });
      await flushPendingWork();
      return page.sheet.content.innerHTML;
    };

    expect(await open('C')).toContain('Threshold: C');
    expect(await open('Z')).toContain('Threshold: B');
    expect(await open(null)).toContain('Threshold: B');
  });
});
