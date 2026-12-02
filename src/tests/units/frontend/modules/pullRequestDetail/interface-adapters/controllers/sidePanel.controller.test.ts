import { describe, expect, it } from 'vitest';

import { MergeRequestRecordPayloadBuilder } from '@/tests/builders/frontend/mergeRequestRecordPayload.builder.js';
import { MergeRequestTokenUsagePayloadBuilder } from '@/tests/builders/frontend/mergeRequestTokenUsagePayload.builder.js';
import { PullRequestBriefPayloadBuilder } from '@/tests/builders/frontend/pullRequestBriefPayload.builder.js';
import { PullRequestRowBuilder } from '@/tests/builders/frontend/pullRequestRow.builder.js';
import { TrackingAnswerPayloadBuilder } from '@/tests/builders/frontend/trackingAnswerPayload.builder.js';
import { flushPendingWork } from '@/tests/helpers/frontend/flushPendingWork.js';
import {
  BRIEF_URL,
  pullRequestDetailPage,
  TOKEN_USAGE_URL,
  TRACKING_URL,
} from '@/tests/helpers/frontend/pullRequestDetailPage.js';
import { FakeHttpServer } from '@/tests/stubs/frontend/fakeHttpServer.stub.js';

function briefServer(): FakeHttpServer {
  return new FakeHttpServer().answerJson(
    'POST',
    BRIEF_URL,
    new PullRequestBriefPayloadBuilder().build(),
  );
}

describe('side panel controller', () => {
  it('renders its labels and re-renders them in French', () => {
    const page = pullRequestDetailPage();

    page.switchLanguage('fr');

    expect(page.sidePanel.panel.getAttribute('aria-label')).toBe('Panneau latéral');
    expect(page.sidePanel.stepNext.getAttribute('aria-label')).toBe('PR suivante');
    expect(page.ember.inputLabel.textContent).toBe('Question pour Ember');
    expect(page.ember.input.placeholder).toBe('Question à Ember…');
  });

  it('asks the brief again only on Regenerate', async () => {
    const server = briefServer();
    const page = pullRequestDetailPage({ server });
    await page.openProject();
    page.detail('explain');
    await flushPendingWork();

    page.sidePanel.panel.clickAction('explain');
    page.sidePanel.panel.clickAction('brief-refresh');
    await flushPendingWork();

    expect(server.countOf('POST', BRIEF_URL)).toBe(2);
    expect(server.requests.at(-1)?.body).toMatchObject({ refresh: true });
  });

  it('never explains before a project is loaded', async () => {
    const server = briefServer();
    const page = pullRequestDetailPage({ server });
    page.intents.openPullRequestDetail.request({
      reason: 'explain',
      projectPath: null,
      row: new PullRequestRowBuilder().build(),
      pageRowIds: [],
      trackedMergeRequest: null,
    });
    await flushPendingWork();

    expect(server.requests).toEqual([]);
  });

  it('drops a brief answered after another project was opened', async () => {
    let answer: (response: Response) => void = () => {};
    const server = new FakeHttpServer().answer(
      'POST',
      BRIEF_URL,
      () => new Promise<Response>((resolve) => (answer = resolve)),
    );
    const page = pullRequestDetailPage({ server });
    await page.openProject();
    page.detail('explain');

    page.projectSelection.selectProject('/repos/web');
    answer(Response.json(new PullRequestBriefPayloadBuilder().build()));
    await flushPendingWork();
    page.detail('select');

    expect(page.sidePanel.pullRequest.innerHTML).not.toContain('Adds a login endpoint.');
  });

  it('copies nothing without a ready brief and stays quiet when the clipboard fails', async () => {
    const page = pullRequestDetailPage({ server: briefServer() });
    await page.openProject();
    page.detail('select');
    page.sidePanel.panel.clickAction('brief-copy');
    page.sidePanel.panel.clickAction('brief-dig');
    page.sidePanel.panel.clickAction('explain');
    await flushPendingWork();
    page.clipboard.failure = new Error('denied');

    page.sidePanel.panel.clickAction('brief-copy');
    await flushPendingWork();

    expect(page.notifier.messages()).toEqual([]);
    expect(page.stream.posts).toEqual([]);
  });

  it('runs the shared buttons through the queue, the Tribunal and the sheet', async () => {
    const server = new FakeHttpServer()
      .answerJson(
        'GET',
        TRACKING_URL,
        new TrackingAnswerPayloadBuilder()
          .withPendingFix(new MergeRequestRecordPayloadBuilder().build())
          .build(),
      )
      .answerJson('GET', TOKEN_USAGE_URL, new MergeRequestTokenUsagePayloadBuilder().build());
    const page = pullRequestDetailPage({ server });
    await page.openProject();
    page.detail('select');

    page.sidePanel.panel.clickAction('followup', { mrId: 'gitlab-acme/api-42' });
    page.sidePanel.panel.clickAction('unpark', { mrId: 'gitlab-acme/api-42' });
    page.sidePanel.panel.clickAction('open-tribunal', { jobId: '', mrNumber: '42' });
    page.sidePanel.panel.clickAction('open-tribunal', { jobId: 'job-7' });
    page.sidePanel.panel.clickAction('open-history', { mrId: 'gitlab-acme/api-42' });
    await flushPendingWork();

    expect(page.commands).toEqual([
      { kind: 'followup', mrId: 'gitlab-acme/api-42' },
      { kind: 'unpark', mrId: 'gitlab-acme/api-42' },
    ]);
    expect(page.tribunalRequests).toEqual([
      { jobId: null, mrNumber: 42 },
      { jobId: 'job-7', mrNumber: null },
    ]);
    expect(page.sheet.sheet.classList.contains('open')).toBe(true);
    expect(page.sheet.body.styles.get('overflow')).toBe('hidden');
  });

  it('opens Ember without asking the queue when a pull request is selected or off the queue', () => {
    const page = pullRequestDetailPage();
    page.detail('refresh');
    page.sidePanel.page.clickAction('open-ember');
    page.clear();
    page.navigation.show('team');
    page.sidePanel.page.clickAction('open-ember');
    page.sidePanel.page.clickAction('close-detail');

    expect(page.commands).toEqual([]);
    expect(page.sidePanel.panel.classList.contains('is-open')).toBe(false);
  });

  it('ignores other keys and stops listening once unmounted', () => {
    const page = pullRequestDetailPage();
    page.detail('select');
    page.sidePanel.page.pressKey('Enter');
    const stillOpen = page.sidePanel.panel.classList.contains('is-open');

    page.unmount();
    page.sidePanel.page.pressKey('Escape');

    expect(stillOpen).toBe(true);
    expect(page.sidePanel.panel.classList.contains('is-open')).toBe(true);
    expect(page.animationFrames.pendingFrameCount()).toBe(0);
  });

  it('alerts an unreachable automatic follow-up change and is quiet when it succeeds', async () => {
    const server = new FakeHttpServer();
    const page = pullRequestDetailPage({ server });
    const toggle = (checked: boolean) =>
      page.sidePanel.panel.dispatch('change', {
        closest: () => ({ dataset: { action: 'toggle-auto-followup', mrId: 'x' }, checked }),
      });

    toggle(true);
    await flushPendingWork();
    server.answerJson('POST', '/api/mr-tracking/auto-followup', { success: true });
    toggle(true);
    await flushPendingWork();

    expect(page.dialogs.alerts).toEqual(['Error changing auto follow-up']);
    expect(server.requests.at(-1)?.body).toEqual({ mrId: 'x', projectPath: null, enabled: true });
  });
});

describe('Ember chat controller', () => {
  it('retries the last question and survives an unreachable server', async () => {
    const page = pullRequestDetailPage();
    page.stream.answerEvents([{ type: 'error', message: 'busy' }]);
    page.ember.input.value = 'Why?';
    page.ember.form.dispatch('submit', null);
    await flushPendingWork();
    page.stream.fail();

    page.ember.retry.dispatch('click', null);
    await flushPendingWork();

    expect(page.stream.posts.map((post) => post.body)).toEqual([
      { question: 'Why?' },
      { question: 'Why?' },
    ]);
    expect(page.ember.thread.last()?.classes).toEqual(new Set(['is-generating']));
    expect(page.ember.input.disabled).toBe(true);
  });

  it('announces Ember as unavailable when the answer has no body', async () => {
    const page = pullRequestDetailPage();
    page.stream.answer(null);

    page.ember.suggestions.clickAction('ember-suggestion', {});
    await flushPendingWork();
    page.ember.input.value = 'Hello';
    page.ember.form.dispatch('submit', null);
    await flushPendingWork();

    expect(page.ember.status.textContent).toBe('Ember is unavailable. Try again.');
    expect(page.ember.thread.last()?.body.innerHTML).toBe(
      '<p>Ember is unavailable. Try again.</p>',
    );
    expect(page.ember.section.classList.contains('ember-chat-panel--active')).toBe(true);
    expect(page.ember.section.scrollTop).toBe(640);
  });
});
