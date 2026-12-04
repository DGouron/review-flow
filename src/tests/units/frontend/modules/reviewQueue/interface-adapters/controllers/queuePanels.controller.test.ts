import { ReviewFilePayloadBuilder } from '@/tests/builders/frontend/reviewFilePayload.builder.js';
import { ReviewJobPayloadBuilder } from '@/tests/builders/frontend/reviewJobPayload.builder.js';
import { TrackedMergeRequestPayloadBuilder } from '@/tests/builders/frontend/trackedMergeRequestPayload.builder.js';
import { TrackingAnswerPayloadBuilder } from '@/tests/builders/frontend/trackingAnswerPayload.builder.js';
import { flushPendingWork } from '@/tests/helpers/frontend/flushPendingWork.js';
import {
  emptyQueueServer,
  REVIEW_FILES_URL,
  reviewQueuePage,
  TRACKING_URL,
} from '@/tests/helpers/frontend/reviewQueuePage.js';
import { nodeInsideAction } from '@/tests/stubs/frontend/fakeViewRoot.stub.js';

function filesServer(count: number) {
  const files = Array.from({ length: count }, (_, index) =>
    new ReviewFilePayloadBuilder().named(`report-${index}.md`).build(),
  );
  return emptyQueueServer()
    .answerJson('GET', REVIEW_FILES_URL, { reviews: files, count })
    .answerJson('GET', '/api/reviews/report-0.md', {
      filename: 'report-0.md',
      content: '## Verdict',
    });
}

describe('completed reviews controller', () => {
  it('reloads the review files at once when the reports were purged, not after unmount', async () => {
    const page = reviewQueuePage({ server: filesServer(1) });
    await page.openProject();
    const before = page.server.countOf('GET', REVIEW_FILES_URL);

    page.intents.reviewFilesChanged.request({ cause: 'reportsPurged' });
    await flushPendingWork();
    page.unmount();
    page.intents.reviewFilesChanged.request({ cause: 'reportsPurged' });
    await flushPendingWork();

    expect(page.server.countOf('GET', REVIEW_FILES_URL)).toBe(before + 1);
  });

  it('collapses the files after five and expands them on demand', async () => {
    const page = reviewQueuePage({ server: filesServer(7) });
    await page.openProject();

    expect(page.completed.files.innerHTML).toContain('style="display:none"');
    expect(page.completed.files.innerHTML).toContain('Show 2 more...');
    page.completed.files.clickAction('toggle-review-files');

    expect(page.completed.files.innerHTML).not.toContain('display:none');
    expect(page.completed.files.innerHTML).toContain('<i data-lucide="chevron-up"></i> Show less');
  });

  it('opens a review, loads its report once and closes it on a second click', async () => {
    const page = reviewQueuePage({ server: filesServer(1) });
    await page.openProject();

    page.completed.files.clickAction('toggle-review-file', { filename: 'report-0.md' });
    expect(page.completed.files.innerHTML).toContain('<div class="empty-state">Loading...</div>');
    await flushPendingWork();
    expect(page.completed.files.innerHTML).toContain('class="review-accordion open"');
    expect(page.completed.files.innerHTML).toContain('<h2>Verdict</h2>');
    page.completed.files.clickAction('toggle-review-file', { filename: 'report-0.md' });
    page.completed.files.clickAction('toggle-review-file', { filename: 'report-0.md' });
    await flushPendingWork();

    expect(page.server.countOf('GET', '/api/reviews/report-0.md')).toBe(1);
  });

  it('opens a review with Enter and says when its report cannot be read', async () => {
    const page = reviewQueuePage({ server: filesServer(2) });
    await page.openProject();
    let prevented = false;
    const keyPress = (key: string) => ({
      type: 'keydown',
      key,
      target: nodeInsideAction({ action: 'toggle-review-file', filename: 'report-1.md' }),
      preventDefault: () => (prevented = true),
    });

    page.completed.files.dispatchEvent(keyPress('a'));
    expect(page.completed.files.innerHTML).not.toContain('review-accordion open');
    page.completed.files.dispatchEvent(keyPress('Enter'));
    await flushPendingWork();

    expect(prevented).toBe(true);
    expect(page.completed.files.innerHTML).toContain('class="review-accordion open"');
    expect(page.completed.files.innerHTML).toContain(
      '<div class="empty-state">Loading error</div>',
    );
  });

  it('deletes a confirmed review and alerts a refused deletion', async () => {
    const server = filesServer(2)
      .answerJson('DELETE', '/api/reviews/report-0.md', { success: true })
      .answerJson('DELETE', '/api/reviews/report-1.md', { success: false, error: 'locked' });
    const page = reviewQueuePage({ server });
    await page.openProject();

    page.completed.files.clickAction('delete-review-file', { filename: 'report-0.md' });
    await flushPendingWork();
    page.completed.files.clickAction('delete-review-file', { filename: 'report-1.md' });
    await flushPendingWork();
    page.dialogs.confirmAnswer = false;
    page.completed.files.clickAction('delete-review-file', { filename: 'report-1.md' });

    expect(page.dialogs.confirmations[0]).toBe('Delete report-0.md?');
    expect(page.completed.files.innerHTML).not.toContain('report-0.md');
    expect(page.dialogs.alerts).toEqual(['Error deleting review: locked']);
    expect(server.countOf('DELETE', '/api/reviews/report-1.md')).toBe(1);
    expect(page.completed.count.textContent).toBe('(1)');
  });

  it('says there is no review file, in French after a language switch', async () => {
    const page = reviewQueuePage();
    await page.openProject();

    page.switchLanguage('fr');

    expect(page.completed.files.innerHTML).toContain('Aucun fichier de review');
    expect(page.completed.title.textContent).toBe('Reviews terminées & mergées récentes');
    expect(page.completed.showLabel.textContent).toBe('Afficher ▾');
  });
});

describe('queue modals controller', () => {
  it('closes the cancel modal on the overlay, not on its content, then hides it after 200 ms', () => {
    const page = reviewQueuePage();
    page.liveRoot.clickAction('cancel', { jobId: 'job-1', mrNumber: '1' });

    page.modals.cancel.overlay.clickAction('keep-cancel-modal');
    expect(page.modals.cancel.overlay.classList.contains('hidden')).toBe(false);
    page.modals.cancel.overlay.clickAction('close-cancel-modal');
    page.scheduler.advanceBy(200);

    expect(page.modals.cancel.overlay.classList.contains('hidden')).toBe(true);
    page.modals.cancel.overlay.clickAction('confirm-cancel-review');
    expect(page.sessionActivity.actions).toEqual([]);
  });

  it('marks a merge request as merged, deselects it and reloads the queue', async () => {
    const server = emptyQueueServer()
      .answerJson(
        'GET',
        TRACKING_URL,
        new TrackingAnswerPayloadBuilder()
          .withPendingApproval(new TrackedMergeRequestPayloadBuilder().build())
          .build(),
      )
      .answerJson('POST', '/api/mr-tracking/mark-as-merged', { success: true });
    const page = reviewQueuePage({ server });
    await page.openProject();
    page.queue.clickAction('select', { mrId: 'gitlab-acme/api-12' });

    page.module.promptMarkMerged('gitlab-acme/api-12', 12);
    expect(page.modals.markMerged.title.textContent).toBe('Mark MR !12 as merged?');
    page.modals.markMerged.overlay.clickAction('confirm-mark-merged');
    await flushPendingWork();

    expect(page.notifier.messages()).toEqual(['MR marked as merged']);
    expect(page.sessionActivity.actions).toEqual(['other']);
    expect(server.countOf('GET', TRACKING_URL)).toBe(2);
    expect(page.queue.slot('table')).not.toContain('is-selected');
    expect(page.detailRequests.at(-1)?.reason).toBe('clear');
  });

  it('closes dormant pull requests politely with the edited comment', async () => {
    const dormant = new TrackedMergeRequestPayloadBuilder().createdAt('2026-10-01T10:00:00.000Z');
    const server = emptyQueueServer()
      .answerJson(
        'GET',
        TRACKING_URL,
        new TrackingAnswerPayloadBuilder().withPendingApproval(dormant.build()).build(),
      )
      .answerJson('POST', '/api/mr-tracking/close-dormant', {
        success: true,
        closed: ['gitlab-acme/api-12'],
      });
    const page = reviewQueuePage({ server, language: 'fr' });
    await page.openProject();
    page.queue.clickAction('lane', { lane: 'dormant' });
    page.queue.dispatch('change', {
      closest: () => ({
        dataset: { action: 'toggle-select', mrId: 'gitlab-acme/api-12' },
        checked: true,
      }),
    });
    page.queue.clickAction('open-close-selected');
    expect(page.modals.dormantClose.innerHTML).toContain(
      'Cette pull request est fermée en raison de son inactivité',
    );
    expect(page.modals.dormantClose.innerHTML).toContain('<strong>Auteur :</strong> @alice');

    page.modals.dormantClose.dispatch('submit', {
      closest: () => ({
        dataset: { action: 'submit-dormant-close' },
        querySelectorAll: () => [{ value: '  Merci !  ' }],
      }),
    });
    await flushPendingWork();

    expect(
      server.requests.find((request) => request.url === '/api/mr-tracking/close-dormant')?.body,
    ).toEqual({
      projectPath: '/repos/api',
      mrIds: ['gitlab-acme/api-12'],
      comment: 'Merci !',
    });
    expect(page.modals.dormantClose.open).toBe(false);
    expect(page.notifier.messages()).toEqual(['1 PR fermée(s) sur la plateforme']);
    expect(page.queue.slot('bulk')).toBe('');
  });

  it('closes the dormant dialog on its cancel button', async () => {
    const dormant = new TrackedMergeRequestPayloadBuilder().createdAt('2026-10-01T10:00:00.000Z');
    const page = reviewQueuePage({
      server: emptyQueueServer().answerJson(
        'GET',
        TRACKING_URL,
        new TrackingAnswerPayloadBuilder().withPendingApproval(dormant.build()).build(),
      ),
    });
    await page.openProject();
    page.queue.clickAction('lane', { lane: 'dormant' });
    page.queue.dispatch('change', {
      closest: () => ({
        dataset: { action: 'toggle-select', mrId: 'gitlab-acme/api-12' },
        checked: true,
      }),
    });
    page.queue.clickAction('open-close-selected');

    page.modals.dormantClose.clickAction('cancel-dormant-close');

    expect(page.modals.dormantClose.open).toBe(false);
  });

  it('labels the confirmation modals and follows the language', () => {
    const page = reviewQueuePage();

    page.switchLanguage('fr');

    expect(page.modals.cancel.back.textContent).toBe('Revenir');
    expect(page.modals.markMerged.confirm.textContent).toBe('Marquer comme mergée');
  });
});

describe('live reviews controller', () => {
  it('shows a queued job as waiting, a follow-up without tribunal, and the agent steps', () => {
    const page = reviewQueuePage();

    page.setActiveJobs([
      new ReviewJobPayloadBuilder().withMergeRequest(7).build(),
      new ReviewJobPayloadBuilder()
        .withMergeRequest(8)
        .running()
        .followup()
        .withAgents([{ name: 'security', status: 'completed' }])
        .build(),
    ]);

    const markup = page.liveRoot.innerHTML;
    expect(markup.indexOf('!8')).toBeLessThan(markup.indexOf('!7'));
    expect(markup).toContain('<span class="eyebrow">Waiting for a free slot · acme/api</span>');
    expect(markup).toContain('<span class="eyebrow">AI checks the fixes · acme/api</span>');
    expect(markup).toContain('<span class="step is-done">security</span>');
    expect(markup).toContain('dot-neutral');
    expect(markup.match(/data-action="open-tribunal"/g)).toHaveLength(1);
  });
});
