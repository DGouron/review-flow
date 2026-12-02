import { ProjectConfigBuilder } from '@/tests/builders/frontend/projectConfig.builder.js';
import { ReviewFilePayloadBuilder } from '@/tests/builders/frontend/reviewFilePayload.builder.js';
import { ReviewJobPayloadBuilder } from '@/tests/builders/frontend/reviewJobPayload.builder.js';
import { TrackedMergeRequestPayloadBuilder } from '@/tests/builders/frontend/trackedMergeRequestPayload.builder.js';
import { TrackingAnswerPayloadBuilder } from '@/tests/builders/frontend/trackingAnswerPayload.builder.js';
import { flushPendingWork } from '@/tests/helpers/frontend/flushPendingWork.js';
import {
  emptyQueueServer,
  PROJECT_PATH,
  REVIEW_FILES_URL,
  reviewQueuePage,
  TRACKING_URL,
} from '@/tests/helpers/frontend/reviewQueuePage.js';
import type { FakeHttpServer } from '@/tests/stubs/frontend/fakeHttpServer.stub.js';

function serverWith(tracking: TrackingAnswerPayloadBuilder): FakeHttpServer {
  return emptyQueueServer().answerJson('GET', TRACKING_URL, tracking.build());
}

function fieldNode(dataset: Record<string, string>, field: Record<string, unknown>): unknown {
  return { closest: () => ({ dataset, ...field }) };
}

const fix12 = () => new TrackedMergeRequestPayloadBuilder().withMergeRequest(12).withThreads(2, 3);
const approve13 = () =>
  new TrackedMergeRequestPayloadBuilder()
    .withMergeRequest(13)
    .titled('fix(billing): round totals')
    .byAuthor('bob');
const runningJob14 = () => new ReviewJobPayloadBuilder().withMergeRequest(14).running();

describe('SPEC-248 frontend review queue', () => {
  describe('data loading', () => {
    it('opened project: loads its tracked merge requests and review files', async () => {
      const page = reviewQueuePage();

      await page.openProject();

      expect(page.server.countOf('GET', TRACKING_URL)).toBe(1);
      expect(page.server.countOf('GET', REVIEW_FILES_URL)).toBe(1);
      expect(page.loading.events).toEqual(
        expect.arrayContaining(['start:mrTracking', 'finish:mrTracking', 'start:reviewFiles']),
      );
      expect(page.queue.hidden).toBe(false);
    });

    it('overview: hides the queue and the completed reviews, badge 0', async () => {
      const page = reviewQueuePage({
        server: serverWith(new TrackingAnswerPayloadBuilder().withPendingFix(fix12().build())),
      });
      await page.openProject();

      page.projectSelection.selectOverview();
      await flushPendingWork();

      expect(page.queue.hidden).toBe(true);
      expect(page.completed.section.hidden).toBe(true);
      expect(page.navigationBadges.current().queue).toBe(0);
    });

    it('refused answer: keeps the previous rows', async () => {
      const server = serverWith(new TrackingAnswerPayloadBuilder().withPendingFix(fix12().build()));
      const page = reviewQueuePage({ server });
      await page.openProject();

      server.answerJson('GET', TRACKING_URL, new TrackingAnswerPayloadBuilder().refused().build());
      page.realtimeClient.emit({ type: 'state' });
      await flushPendingWork();

      expect(page.navigationBadges.current().queue).toBe(1);
    });

    it('pending: reloads the pending reviews on a realtime pending-changed', async () => {
      const page = reviewQueuePage();
      await page.openProject();
      const before = page.server.countOf('GET', '/api/pending-reviews');

      page.realtimeClient.emit({ type: 'pending-changed' });
      await flushPendingWork();

      expect(page.server.countOf('GET', '/api/pending-reviews')).toBe(before + 1);
    });

    it('priority: reports the pending fixes ranked by urgency', async () => {
      const calm = new TrackedMergeRequestPayloadBuilder().withMergeRequest(40);
      const page = reviewQueuePage({
        server: serverWith(
          new TrackingAnswerPayloadBuilder().withPendingFix(calm.build(), fix12().build()),
        ),
      });

      await page.openProject();

      expect(page.sessionActivity.priorityItems.at(-1)).toEqual({
        nowLaneItemId: 'gitlab-acme/api-12',
        pendingFixIds: ['gitlab-acme/api-12', 'gitlab-acme/api-40'],
      });
    });
  });

  describe('lanes and rows', () => {
    it('lanes: places each pull request in the lane of who acts next', async () => {
      const page = reviewQueuePage({
        server: serverWith(
          new TrackingAnswerPayloadBuilder()
            .withPendingFix(fix12().build())
            .withPendingApproval(approve13().build()),
        ),
      });
      page.setActiveJobs([runningJob14().build()]);

      await page.openProject();

      const tabs = page.queue.slot('tabs');
      expect(tabs).toContain(
        'data-lane="approve" aria-current="page"><span class="queue-tab-label">To approve</span><span class="queue-tab-actor">by you</span><span class="count">1</span>',
      );
      expect(tabs).toContain(
        'data-lane="fix" aria-current="false"><span class="queue-tab-label">To fix</span><span class="queue-tab-actor">by author</span><span class="count">1</span>',
      );
      expect(tabs).toContain(
        'data-lane="review" aria-current="false"><span class="queue-tab-label">In review</span><span class="queue-tab-actor">by AI</span><span class="count">1</span>',
      );
      expect(page.navigationBadges.current().queue).toBe(3);
      expect(page.queue.slot('table')).toContain(
        '<span class="mr-number mono">!13</span><span class="queue-row-subject">Round totals</span>',
      );
    });

    it('dormant: an approval idle for 45 days is dormant and out of the SLA', async () => {
      const idle = approve13().createdAt('2026-10-18T10:00:00.000Z');
      const page = reviewQueuePage({
        server: serverWith(new TrackingAnswerPayloadBuilder().withPendingApproval(idle.build())),
      });
      await page.openProject();

      page.queue.clickAction('lane', { lane: 'dormant' });

      expect(page.queue.slot('table')).toContain(
        '<span class="queue-sla-excluded mono">Excluded from SLA · 2 mo</span>',
      );
    });
  });

  describe('triage', () => {
    it('search: keeps the rows whose subject matches, back to page 1', async () => {
      const other = new TrackedMergeRequestPayloadBuilder()
        .withMergeRequest(20)
        .titled('docs: readme');
      const page = reviewQueuePage({
        server: serverWith(
          new TrackingAnswerPayloadBuilder().withPendingApproval(
            approve13().build(),
            other.build(),
          ),
        ),
      });
      await page.openProject();

      page.queue.dispatch('input', fieldNode({ action: 'queue-search' }, { value: 'round' }));

      expect(page.queue.slot('table')).toContain('Round totals');
      expect(page.queue.slot('table')).not.toContain('Readme');
      expect(page.queue.slot('pagination')).toContain('1 PR · 1–1');
    });

    it('density: toggles to comfortable and remembers it', async () => {
      const page = reviewQueuePage();
      await page.openProject();

      page.queue.clickAction('queue-density');

      expect(page.queue.slot('toolbar')).toContain(
        'data-density="comfortable" aria-pressed="true"',
      );
      expect(page.queue.slot('table')).toContain('data-density="comfortable"');
    });

    it('breach toggle: filters the breached rows of the lane', async () => {
      const late = approve13().createdAt('2026-12-01T06:00:00.000Z');
      const fresh = new TrackedMergeRequestPayloadBuilder()
        .withMergeRequest(50)
        .titled('chore: bump');
      const page = reviewQueuePage({
        server: serverWith(
          new TrackingAnswerPayloadBuilder().withPendingApproval(late.build(), fresh.build()),
        ),
      });
      await page.openProject();

      page.queue.clickAction('toggle-sla-breach');

      expect(page.queue.slot('tabs')).toContain('aria-pressed="true"');
      expect(page.queue.slot('table')).toContain('!13');
      expect(page.queue.slot('table')).not.toContain('!50');
    });
  });

  describe('actions', () => {
    it('park: parks, reloads and offers to undo for 6 s', async () => {
      const server = serverWith(
        new TrackingAnswerPayloadBuilder().withPendingApproval(approve13().build()),
      ).answerJson('POST', '/api/mr-tracking/park', {
        success: true,
        parked: ['gitlab-acme/api-13'],
      });
      const page = reviewQueuePage({ server });
      await page.openProject();

      page.queue.clickAction('park', { mrId: 'gitlab-acme/api-13' });
      await flushPendingWork();

      expect(
        server.requests.find((request) => request.url === '/api/mr-tracking/park')?.body,
      ).toEqual({
        projectPath: PROJECT_PATH,
        mrIds: ['gitlab-acme/api-13'],
      });
      expect(page.notifier.notifications.at(-1)).toMatchObject({
        message: '1 pull request(s) parked locally',
        tone: 'success',
        options: { durationMilliseconds: 6000, action: { label: 'Undo' } },
      });
      expect(page.sessionActivity.actions).toContain('park');
    });

    it('follow-up failure: alerts with the server error', async () => {
      const server = serverWith(
        new TrackingAnswerPayloadBuilder().withPendingFix(fix12().build()),
      ).answerJson('POST', '/api/mr-tracking/followup', { success: false, error: 'boom' });
      const page = reviewQueuePage({ server });
      await page.openProject();

      page.queue.clickAction('followup', { mrId: 'gitlab-acme/api-12' });
      await flushPendingWork();

      expect(page.dialogs.alerts).toEqual(['Error triggering followup: boom']);
      expect(page.sessionActivity.actions).toEqual(['followup']);
    });

    it('nudge: asks a confirmation, then posts the reminder', async () => {
      const idle = approve13().createdAt('2026-10-18T10:00:00.000Z');
      const server = serverWith(
        new TrackingAnswerPayloadBuilder().withPendingApproval(idle.build()),
      ).answerJson('POST', '/api/mr-tracking/nudge', {
        success: true,
        nudged: ['gitlab-acme/api-13'],
      });
      const page = reviewQueuePage({ server });
      await page.openProject();
      page.queue.clickAction('lane', { lane: 'dormant' });

      page.queue.clickAction('nudge', { mrId: 'gitlab-acme/api-13' });
      expect(page.queue.slot('table')).toContain('Confirm the nudge');
      page.queue.clickAction('nudge', { mrId: 'gitlab-acme/api-13' });
      await flushPendingWork();

      expect(server.countOf('POST', '/api/mr-tracking/nudge')).toBe(1);
      expect(page.notifier.messages()).toContain('Reminder posted on 1 pull request(s)');
    });

    it('cancel: confirms in the modal, then cancels the review', async () => {
      const server = emptyQueueServer().answerJson(
        'POST',
        '/api/reviews/cancel/gitlab-acme%2Fapi-14',
        {
          success: true,
        },
      );
      const page = reviewQueuePage({ server });
      page.setActiveJobs([runningJob14().build()]);
      await page.openProject();

      page.liveRoot.clickAction('cancel', {
        jobId: 'gitlab-acme/api-14',
        mrNumber: '14',
        jobType: 'review',
      });
      expect(page.modals.cancel.title.textContent).toBe('Cancel the review of MR !14 (review)?');
      page.modals.cancel.overlay.clickAction('confirm-cancel-review');
      await flushPendingWork();

      expect(server.countOf('POST', '/api/reviews/cancel/gitlab-acme%2Fapi-14')).toBe(1);
      expect(page.notifier.messages()).toEqual(['Review cancelled']);
      expect(page.sessionActivity.actions).toEqual(['cancelReview']);
    });

    it('dormant close: refuses an empty comment and sends nothing', async () => {
      const dormant = [21, 22, 23, 24, 25].map((mrNumber) =>
        new TrackedMergeRequestPayloadBuilder()
          .withMergeRequest(mrNumber)
          .createdAt('2026-10-01T10:00:00.000Z')
          .build(),
      );
      const page = reviewQueuePage({
        server: serverWith(new TrackingAnswerPayloadBuilder().withPendingApproval(...dormant)),
      });
      await page.openProject();
      page.queue.clickAction('lane', { lane: 'dormant' });

      page.queue.clickAction('open-close-dormant', { author: 'alice' });
      page.modals.dormantClose.dispatch(
        'submit',
        fieldNode(
          { action: 'submit-dormant-close' },
          { querySelectorAll: () => [{ value: '   ' }] },
        ),
      );
      await flushPendingWork();

      expect(page.modals.dormantClose.open).toBe(true);
      expect(page.modals.dormantClose.innerHTML).toContain(
        'Le commentaire de fermeture est obligatoire',
      );
      expect(page.server.countOf('POST', '/api/mr-tracking/close-dormant')).toBe(0);
    });
  });

  describe('live reviews and completed reviews', () => {
    it('live: shows the elapsed time and refreshes it every second', async () => {
      const page = reviewQueuePage();
      page.setActiveJobs([runningJob14().build()]);

      expect(page.liveRoot.innerHTML).toContain(
        'data-elapsed-for="gitlab-acme/api-14">2 min 0 s</span>',
      );
      page.elapsedSlots.push({ dataset: { elapsedFor: 'gitlab-acme/api-14' }, textContent: '' });
      page.scheduler.advanceBy(1000);

      expect(page.elapsedSlots[0].textContent).toBe('2 min 1 s');
    });

    it('completed: counts merged, closed and review files', async () => {
      const merged = {
        mrNumber: 1,
        platform: 'gitlab',
        state: 'merged',
        url: 'https://x.test/1',
        title: 'One',
      };
      const closed = {
        mrNumber: 2,
        platform: 'gitlab',
        state: 'closed',
        url: 'https://x.test/2',
        title: 'Two',
      };
      const files = ['a.md', 'b.md', 'c.md'].map((name) =>
        new ReviewFilePayloadBuilder().named(name).build(),
      );
      const server = serverWith(
        new TrackingAnswerPayloadBuilder().withMerged(merged, merged).withClosed(closed),
      ).answerJson('GET', REVIEW_FILES_URL, { reviews: files, count: 3 });
      const page = reviewQueuePage({ server });

      await page.openProject();

      expect(page.completed.count.textContent).toBe('(6)');
      expect(page.completed.merged.innerHTML).toContain('<span class="badge closed">');
    });
  });

  describe('shell integration', () => {
    it('focus intent: filters on the author and the lane, then shows the queue', async () => {
      const page = reviewQueuePage({
        server: serverWith(
          new TrackingAnswerPayloadBuilder()
            .withPendingFix(fix12().build())
            .withPendingApproval(approve13().build()),
        ),
      });
      await page.openProject();
      page.navigation.show('team');

      page.intents.focusReviewQueue.request({
        author: 'alice',
        lane: 'fix',
        slaBreachOnly: false,
        search: null,
      });

      expect(page.navigation.current()).toBe('queue');
      expect(page.queue.slot('toolbar')).toContain(
        '<option value="alice" selected>@alice (1)</option>',
      );
      expect(page.queue.slot('tabs')).toContain('data-lane="fix" aria-current="page"');
    });

    it('tribunal: requests the tribunal on the review job', async () => {
      const page = reviewQueuePage();
      page.setActiveJobs([runningJob14().build()]);

      page.liveRoot.clickAction('open-tribunal', { jobId: 'gitlab-acme/api-14', mrNumber: '14' });

      expect(page.tribunalRequests).toEqual([{ jobId: 'gitlab-acme/api-14', mrNumber: 14 }]);
    });

    it('details: Enter on the cursor row requests the PR detail panel', async () => {
      const page = reviewQueuePage({
        server: serverWith(
          new TrackingAnswerPayloadBuilder().withPendingApproval(approve13().build()),
        ),
      });
      await page.openProject();

      page.page.pressKey('Enter');

      const request = page.detailRequests.at(-1);
      expect(request?.reason).toBe('select');
      expect(request?.reason === 'clear' ? null : request?.row.id).toBe('gitlab-acme/api-13');
      expect(page.queue.slot('table')).toContain('class="queue-row is-selected is-cursor"');
    });

    it('language: re-renders the queue in French', async () => {
      const page = reviewQueuePage();
      await page.openProject(new ProjectConfigBuilder().onGitlab().build());

      page.switchLanguage('fr');

      expect(page.queue.slot('tabs')).toContain('À approuver');
    });
  });
});
