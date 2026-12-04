import { PendingReviewPayloadBuilder } from '@/tests/builders/frontend/pendingReviewPayload.builder.js';
import { ProjectConfigBuilder } from '@/tests/builders/frontend/projectConfig.builder.js';
import { ReviewJobPayloadBuilder } from '@/tests/builders/frontend/reviewJobPayload.builder.js';
import { SizeBlockPayloadBuilder } from '@/tests/builders/frontend/sizeBlockPayload.builder.js';
import { TrackedMergeRequestPayloadBuilder } from '@/tests/builders/frontend/trackedMergeRequestPayload.builder.js';
import { TrackingAnswerPayloadBuilder } from '@/tests/builders/frontend/trackingAnswerPayload.builder.js';
import { flushPendingWork } from '@/tests/helpers/frontend/flushPendingWork.js';
import {
  emptyQueueServer,
  PROJECT_PATH,
  reviewQueuePage,
  TRACKING_URL,
} from '@/tests/helpers/frontend/reviewQueuePage.js';
import type { FakeHttpServer } from '@/tests/stubs/frontend/fakeHttpServer.stub.js';

const approval = (mrNumber: number) =>
  new TrackedMergeRequestPayloadBuilder()
    .withMergeRequest(mrNumber)
    .titled(`feat: change ${mrNumber}`);
const dormant = (mrNumber: number) => approval(mrNumber).createdAt('2026-10-01T10:00:00.000Z');

function serverWith(tracking: TrackingAnswerPayloadBuilder): FakeHttpServer {
  return emptyQueueServer().answerJson('GET', TRACKING_URL, tracking.build());
}

function fieldNode(dataset: Record<string, string>, field: Record<string, unknown>): unknown {
  return { closest: () => ({ dataset, ...field }) };
}

function buttonNode(dataset: Record<string, string>) {
  const icon = {
    spinning: false,
    classList: { toggle: (_token: string, force?: boolean) => (icon.spinning = force === true) },
  };
  const button = { dataset, disabled: false, querySelector: () => icon };
  return { node: { closest: () => button }, button, icon };
}

async function openedPage(tracking: TrackingAnswerPayloadBuilder, server = serverWith(tracking)) {
  const page = reviewQueuePage({ server });
  await page.openProject();
  return page;
}

describe('review queue controller', () => {
  describe('triage', () => {
    it('sorts, filters on an author and pages through the lane', async () => {
      const many = Array.from({ length: 20 }, (_, index) => approval(100 + index).build());
      const page = await openedPage(
        new TrackingAnswerPayloadBuilder().withPendingApproval(...many),
      );

      page.queue.dispatch('change', fieldNode({ action: 'queue-sort' }, { value: 'newest' }));
      expect(page.queue.slot('toolbar')).toContain(
        '<option value="newest" selected>Sort: newest first</option>',
      );
      page.queue.clickAction('page-next');
      expect(page.queue.slot('pagination')).toContain('20 PR · 19–20');
      page.queue.clickAction('page-prev');
      expect(page.queue.slot('pagination')).toContain('20 PR · 1–18');
      page.queue.dispatch('change', fieldNode({ action: 'queue-author' }, { value: 'nobody' }));
      expect(page.queue.slot('table')).toContain('No pull request in this queue for this filter.');
    });

    it('leaves the toolbar alone while the search has the focus', async () => {
      const page = await openedPage(
        new TrackingAnswerPayloadBuilder().withPendingApproval(approval(1).build()),
      );
      page.focus.searchFocused = true;

      page.queue.dispatch('input', fieldNode({ action: 'queue-search' }, { value: 'zzz' }));

      expect(page.queue.slot('toolbar')).toContain('value=""');
      expect(page.queue.slot('table')).toContain('No pull request in this queue');
    });

    it('checks rows one by one or the whole page, and acts on the checked rows of the lane', async () => {
      const server = serverWith(
        new TrackingAnswerPayloadBuilder().withPendingApproval(
          approval(1).build(),
          approval(2).build(),
        ),
      ).answerJson('POST', '/api/mr-tracking/park', {
        success: true,
        parked: ['gitlab-acme/api-1', 'gitlab-acme/api-2'],
      });
      const page = await openedPage(new TrackingAnswerPayloadBuilder(), server);

      page.queue.dispatch(
        'change',
        fieldNode({ action: 'toggle-select', mrId: 'gitlab-acme/api-1' }, { checked: true }),
      );
      expect(page.queue.slot('bulk')).toContain('1 selected');
      page.queue.dispatch('change', fieldNode({ action: 'toggle-select-page' }, { checked: true }));
      expect(page.queue.slot('bulk')).toContain('2 selected');
      expect(page.queue.slot('table')).toContain(
        'data-action="toggle-select-page" aria-label="Select all rows on this page" checked',
      );
      page.queue.clickAction('bulk-park');
      await flushPendingWork();

      expect(
        server.requests.find((request) => request.url === '/api/mr-tracking/park')?.body,
      ).toMatchObject({
        mrIds: ['gitlab-acme/api-1', 'gitlab-acme/api-2'],
      });
      expect(page.sessionActivity.actions).toEqual(['park', 'park']);
      expect(page.queue.slot('bulk')).toBe('');
    });

    it('requests the follow-up of every checked row to fix, then clears the selection', async () => {
      const server = serverWith(
        new TrackingAnswerPayloadBuilder().withPendingFix(approval(1).build(), approval(2).build()),
      ).answerJson('POST', '/api/mr-tracking/followup', { success: true, mrNumber: 1 });
      const page = await openedPage(new TrackingAnswerPayloadBuilder(), server);
      page.queue.clickAction('lane', { lane: 'fix' });
      page.queue.dispatch('change', fieldNode({ action: 'toggle-select-page' }, { checked: true }));

      expect(page.queue.slot('bulk')).toContain('data-action="bulk-followup">Follow-up');
      page.queue.clickAction('bulk-followup');
      await flushPendingWork();

      expect(server.countOf('POST', '/api/mr-tracking/followup')).toBe(2);
      expect(page.queue.slot('bulk')).toBe('');
    });

    it('nudges the checked dormant rows and offers to close them on the platform', async () => {
      const server = serverWith(
        new TrackingAnswerPayloadBuilder().withPendingApproval(
          dormant(1).build(),
          dormant(2).build(),
        ),
      ).answerJson('POST', '/api/mr-tracking/nudge', {
        success: true,
        nudged: ['gitlab-acme/api-1'],
      });
      const page = await openedPage(new TrackingAnswerPayloadBuilder(), server);
      page.queue.clickAction('lane', { lane: 'dormant' });
      page.queue.dispatch(
        'change',
        fieldNode({ action: 'toggle-select', mrId: 'gitlab-acme/api-1' }, { checked: true }),
      );

      expect(page.queue.slot('bulk')).toContain('Close on GitLab');
      page.queue.clickAction('open-close-selected');
      expect(page.modals.dormantClose.open).toBe(true);
      page.queue.clickAction('bulk-nudge');
      await flushPendingWork();

      expect(server.countOf('POST', '/api/mr-tracking/nudge')).toBe(1);
    });

    it('arms the lane-wide nudge and disarms it after 6 s', async () => {
      const page = await openedPage(
        new TrackingAnswerPayloadBuilder().withPendingApproval(dormant(1).build()),
      );
      page.queue.clickAction('lane', { lane: 'dormant' });

      page.queue.clickAction('nudge-all');
      expect(page.queue.slot('context')).toContain('Confirm: nudge 1 pull request(s)');
      page.scheduler.advanceBy(6000);

      expect(page.queue.slot('context')).toContain('>Nudge the authors</button>');
    });

    it('clears the checked rows', async () => {
      const page = await openedPage(
        new TrackingAnswerPayloadBuilder().withPendingApproval(approval(1).build()),
      );
      page.queue.dispatch(
        'change',
        fieldNode({ action: 'toggle-select', mrId: 'gitlab-acme/api-1' }, { checked: true }),
      );

      page.queue.clickAction('clear-selection');

      expect(page.queue.slot('bulk')).toBe('');
    });
  });

  describe('row actions', () => {
    it('unparks a parked row and parks every dormant row of an author', async () => {
      const parked = approval(5).parkedAt('2026-12-01T00:00:00.000Z');
      const server = serverWith(
        new TrackingAnswerPayloadBuilder()
          .withParked(parked.build())
          .withPendingApproval(dormant(1).build()),
      )
        .answerJson('POST', '/api/mr-tracking/unpark', {
          success: true,
          unparked: ['gitlab-acme/api-5'],
        })
        .answerJson('POST', '/api/mr-tracking/park', { success: false });
      const page = await openedPage(new TrackingAnswerPayloadBuilder(), server);

      page.queue.clickAction('unpark', { mrId: 'gitlab-acme/api-5' });
      await flushPendingWork();
      page.queue.clickAction('park-author', { author: 'alice' });
      await flushPendingWork();

      expect(page.notifier.messages()).toEqual([
        '1 pull request(s) restored to the queue',
        'Could not park pull request(s)',
      ]);
    });

    it('synchronises the threads with the button disabled and its icon spinning meanwhile', async () => {
      const server = emptyQueueServer().answerJson('POST', '/api/mr-tracking/sync', {
        success: true,
      });
      const page = await openedPage(new TrackingAnswerPayloadBuilder(), server);
      const { node, button, icon } = buttonNode({ action: 'sync-threads' });

      page.queue.dispatch('click', node);
      expect(button.disabled).toBe(true);
      expect(icon.spinning).toBe(true);
      await flushPendingWork();

      expect(button.disabled).toBe(false);
      expect(icon.spinning).toBe(false);
      expect(page.sessionActivity.actions).toEqual(['syncThreads']);
      expect(server.countOf('GET', TRACKING_URL)).toBe(2);
    });

    it('confirms and dismisses a pending review, then reloads the pending reviews', async () => {
      const server = emptyQueueServer()
        .answerJson('GET', '/api/pending-reviews', {
          pendingReviews: [new PendingReviewPayloadBuilder().build()],
        })
        .answerJson('POST', '/api/pending-reviews/pending-21/confirm', { status: 'confirmed' })
        .answerJson('DELETE', '/api/pending-reviews/pending-21', { status: 'dismissed' });
      const page = await openedPage(new TrackingAnswerPayloadBuilder(), server);
      page.queue.clickAction('lane', { lane: 'pending' });
      expect(page.queue.slot('table')).toContain(
        'data-action="confirm-pending" data-pending-id="pending-21"',
      );
      const confirm = buttonNode({ action: 'confirm-pending', pendingId: 'pending-21' });

      page.queue.dispatch('click', confirm.node);
      page.queue.clickAction('dismiss-pending', { pendingId: 'pending-21' });
      await flushPendingWork();

      expect(confirm.button.disabled).toBe(true);
      expect(page.sparks.colors).toEqual(['var(--ok)']);
      expect(page.notifier.messages()).toEqual(['Review confirmée', 'Review ignorée']);
    });

    it('force-launches a size-blocked merge request of the project', async () => {
      const server = emptyQueueServer()
        .answerJson('GET', '/api/size-blocks', { blocks: [new SizeBlockPayloadBuilder().build()] })
        .answerJson('POST', '/api/mr-tracking/force-start', { success: true });
      const page = await openedPage(new TrackingAnswerPayloadBuilder(), server);
      page.queue.clickAction('lane', { lane: 'oversized' });

      page.queue.clickAction('force-launch', { mrId: 'gitlab-acme/api-30' });
      await flushPendingWork();

      expect(page.notifier.messages()).toEqual(['Review launched despite the size budget']);
      expect(
        server.requests.find((request) => request.url === '/api/mr-tracking/force-start')?.body,
      ).toEqual({
        mrId: 'gitlab-acme/api-30',
        projectPath: PROJECT_PATH,
      });
    });

    it('tracks the approval and sparks from the approve link', async () => {
      const page = await openedPage(
        new TrackingAnswerPayloadBuilder().withPendingApproval(approval(1).build()),
      );

      page.queue.clickAction('approve');

      expect(page.sessionActivity.actions).toEqual(['approve']);
      expect(page.sparks.colors).toEqual(['var(--ok)']);
    });

    it('cancels a running review from its row through the cancel modal', async () => {
      const page = await openedPage(new TrackingAnswerPayloadBuilder());
      page.setActiveJobs([
        new ReviewJobPayloadBuilder().withMergeRequest(14).running().followup().build(),
      ]);
      page.queue.clickAction('lane', { lane: 'review' });

      page.queue.clickAction('cancel', {
        jobId: 'gitlab-acme/api-14',
        mrNumber: '14',
        jobType: 'followup',
      });
      page.scheduler.advanceBy(0);

      expect(page.modals.cancel.title.textContent).toBe(
        'Cancel the follow-up of MR !14 (follow-up)?',
      );
      expect(page.modals.cancel.overlay.classList.contains('visible')).toBe(true);
    });
  });

  describe('selection and details', () => {
    it('explains a row, refreshes the panel on new data and clears it on another project', async () => {
      const server = serverWith(
        new TrackingAnswerPayloadBuilder().withPendingApproval(approval(1).build()),
      );
      const page = await openedPage(new TrackingAnswerPayloadBuilder(), server);

      page.queue.clickAction('explain', { mrId: 'gitlab-acme/api-1' });
      server.answerJson(
        'GET',
        TRACKING_URL,
        new TrackingAnswerPayloadBuilder()
          .withPendingApproval(approval(1).withThreads(1, 1).build())
          .build(),
      );
      page.realtimeClient.emit({ type: 'state' });
      await flushPendingWork();
      page.projectSelection.selectProject('/repos/web');

      expect(page.detailRequests.map((request) => request.reason)).toEqual([
        'explain',
        'refresh',
        'clear',
      ]);
      const first = page.detailRequests[0];
      expect(first.reason === 'clear' ? null : first.trackedMergeRequest?.id).toBe(
        'gitlab-acme/api-1',
      );
    });

    it('selects a row on click and keeps a project switch from showing it', async () => {
      const page = await openedPage(
        new TrackingAnswerPayloadBuilder().withPendingApproval(approval(1).build()),
      );

      page.queue.clickAction('select', { mrId: 'gitlab-acme/api-1' });
      expect(page.queue.slot('table')).toContain('queue-row is-selected is-cursor');
      page.projectSelection.selectProject('/repos/web');

      expect(page.queue.slot('table')).not.toContain('is-selected');
    });
  });

  describe('keyboard', () => {
    it('moves the cursor, checks the row, focuses the search and leaves the field', async () => {
      const page = await openedPage(
        new TrackingAnswerPayloadBuilder().withPendingApproval(
          approval(1).build(),
          approval(2).build(),
        ),
      );

      page.page.pressKey('j');
      page.page.pressKey('x');
      page.page.pressKey('/');
      page.page.pressKey('Escape');

      expect(page.queue.slot('table')).toContain(
        'class="queue-row is-checked is-cursor" data-mr-id="gitlab-acme/api-2"',
      );
      expect(page.focus.focusSearchCount).toBe(1);
      expect(page.focus.leaveFieldCount).toBe(1);
    });

    it('ignores the shortcuts while a modal is open or outside the queue view', async () => {
      const page = await openedPage(
        new TrackingAnswerPayloadBuilder().withPendingApproval(
          approval(1).build(),
          approval(2).build(),
        ),
      );
      page.focus.modalOpen = true;
      page.page.pressKey('j');
      page.focus.modalOpen = false;
      page.navigation.show('team');
      page.page.pressKey('j');

      expect(page.queue.slot('table')).toContain(
        'class="queue-row is-cursor" data-mr-id="gitlab-acme/api-1"',
      );
    });
  });

  describe('project selection', () => {
    it('keeps the loaded project data when another project fails to load', async () => {
      const page = await openedPage(
        new TrackingAnswerPayloadBuilder().withPendingApproval(approval(1).build()),
      );

      page.projectSelection.fail('/repos/web');
      page.scheduler.advanceBy(30_000);
      await flushPendingWork();

      expect(page.server.countOf('GET', TRACKING_URL)).toBe(2);
      expect(page.navigationBadges.current().queue).toBe(1);
    });

    it('reloads the size blocks every 5 s and stops on unmount', async () => {
      const page = await openedPage(new TrackingAnswerPayloadBuilder());
      const before = page.server.countOf('GET', '/api/size-blocks');

      page.scheduler.advanceBy(5000);
      page.unmount();
      page.scheduler.advanceBy(5000);

      expect(page.server.countOf('GET', '/api/size-blocks')).toBe(before + 1);
    });

    it('reads the GitHub platform for the merge request label of the cancel modal', async () => {
      const page = reviewQueuePage();
      await page.openProject(new ProjectConfigBuilder().build());

      page.liveRoot.clickAction('cancel', { jobId: 'github-acme/api-3', mrNumber: '3' });

      expect(page.modals.cancel.title.textContent).toBe('Cancel the review of PR !3 (review)?');
    });
  });

  describe('shell seams', () => {
    const late = (mrNumber: number) =>
      approval(mrNumber).byAuthor('bob').createdAt('2026-12-01T04:00:00.000Z');
    const draft = { targetHours: 24, warningPercent: 75, dormantThresholdDays: 30 };

    it('publishes the row summaries when they change, none on the overview', async () => {
      const page = await openedPage(
        new TrackingAnswerPayloadBuilder().withPendingApproval(late(1).build()),
      );
      const published: unknown[] = [];
      page.reviewQueueRows.subscribe((rows) => published.push(rows));

      page.setActiveJobs([]);
      page.projectSelection.selectOverview();
      await flushPendingWork();

      expect(published).toEqual([[]]);
      page.projectSelection.open(PROJECT_PATH, new ProjectConfigBuilder().onGitlab().build());
      await flushPendingWork();
      expect(page.reviewQueueRows.current()).toEqual([
        { lane: 'approve', authorUsername: 'bob', slaState: 'breach' },
      ]);
    });

    it('counts the breaches a drafted SLA policy would make, none on the overview or once unmounted', async () => {
      const page = await openedPage(
        new TrackingAnswerPayloadBuilder().withPendingApproval(
          late(1).build(),
          approval(2).build(),
        ),
      );

      const counts = [
        page.slaImpactPreview.breachCount(draft),
        page.slaImpactPreview.breachCount({ ...draft, targetHours: 48 }),
        page.slaImpactPreview.breachCount({ ...draft, dormantThresholdDays: 0.5 }),
      ];
      page.projectSelection.selectOverview();
      const overviewCount = page.slaImpactPreview.breachCount(draft);
      page.unmount();

      expect(counts).toEqual([1, 0, 0]);
      expect(overviewCount).toBeNull();
      expect(page.slaImpactPreview.breachCount(draft)).toBeNull();
    });

    it('applies the SLA policy of a saved config without reloading the tracking', async () => {
      const page = await openedPage(
        new TrackingAnswerPayloadBuilder().withPendingApproval(late(1).build()),
      );

      page.projectSelection.save(
        PROJECT_PATH,
        new ProjectConfigBuilder()
          .onGitlab()
          .withRawConfig({ reviewSlaHours: 48, dormantThresholdDays: 30 })
          .build(),
      );
      await flushPendingWork();

      expect(page.reviewQueueRows.current()).toEqual([
        { lane: 'approve', authorUsername: 'bob', slaState: 'ok' },
      ]);
      expect(page.server.countOf('GET', TRACKING_URL)).toBe(1);
    });

    it('fills the search from a scope focus and shows the queue', async () => {
      const page = await openedPage(
        new TrackingAnswerPayloadBuilder().withPendingApproval(approval(1).build()),
      );
      page.navigation.show('team');

      page.intents.focusReviewQueue.request({
        author: null,
        lane: null,
        slaBreachOnly: false,
        search: 'change 1',
      });

      expect(page.navigation.current()).toBe('queue');
      expect(page.queue.slot('toolbar')).toContain('value="change 1"');
    });
  });
});
