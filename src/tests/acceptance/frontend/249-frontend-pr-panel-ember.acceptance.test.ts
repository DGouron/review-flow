import { describe, expect, it } from 'vitest';

import { MergeRequestRecordPayloadBuilder } from '@/tests/builders/frontend/mergeRequestRecordPayload.builder.js';
import { MergeRequestTokenUsagePayloadBuilder } from '@/tests/builders/frontend/mergeRequestTokenUsagePayload.builder.js';
import { PullRequestBriefPayloadBuilder } from '@/tests/builders/frontend/pullRequestBriefPayload.builder.js';
import { PullRequestRowBuilder } from '@/tests/builders/frontend/pullRequestRow.builder.js';
import { RepositoryBuilder } from '@/tests/builders/frontend/repository.builder.js';
import { TrackingAnswerPayloadBuilder } from '@/tests/builders/frontend/trackingAnswerPayload.builder.js';
import { flushPendingWork } from '@/tests/helpers/frontend/flushPendingWork.js';
import {
  BRIEF_URL,
  pullRequestDetailPage,
  TOKEN_USAGE_URL,
  TRACKING_URL,
} from '@/tests/helpers/frontend/pullRequestDetailPage.js';
import { FakeHttpServer } from '@/tests/stubs/frontend/fakeHttpServer.stub.js';

function trackedRecord(): Record<string, unknown> {
  return new MergeRequestRecordPayloadBuilder().build();
}

describe('249 — drawer', () => {
  it('refresh keeps the drawer closed and Ember titled after the selection', () => {
    const page = pullRequestDetailPage();

    page.detail('refresh');

    expect(page.sidePanel.panel.classList.contains('is-open')).toBe(false);
    expect(page.ember.contextTitle.textContent).toBe('Context — !42');
  });

  it('shows Ember about the project on another view', async () => {
    const page = pullRequestDetailPage();
    page.repositories.set([new RepositoryBuilder().build()]);
    await page.openProject();
    page.detail('select');

    page.navigation.show('team');

    expect(page.ember.contextTitle.textContent).toBe('Context — api');
  });

  it('closes when the Tribunal view is shown', () => {
    const page = pullRequestDetailPage();
    page.detail('select');

    page.navigation.show('tribunal');

    expect(page.sidePanel.panel.classList.contains('is-open')).toBe(false);
    expect(page.sidePanel.overlay.hidden).toBe(true);
  });

  it('closes and forgets every brief when another project is chosen', async () => {
    const server = new FakeHttpServer().answerJson(
      'POST',
      BRIEF_URL,
      new PullRequestBriefPayloadBuilder().build(),
    );
    const page = pullRequestDetailPage({ server });
    await page.openProject();
    page.detail('explain');
    await flushPendingWork();

    page.projectSelection.selectProject('/repos/web');
    const closed = !page.sidePanel.panel.classList.contains('is-open');
    page.detail('select');

    expect(closed).toBe(true);
    expect(page.sidePanel.pullRequest.innerHTML).toContain('Explain this pull request');
  });

  it('closes on Escape', () => {
    const page = pullRequestDetailPage();
    page.detail('select');

    page.sidePanel.page.pressKey('Escape');

    expect(page.sidePanel.panel.getAttribute('aria-hidden')).toBe('true');
  });

  it('opens on Ember and asks the queue to select its cursor row', () => {
    const page = pullRequestDetailPage();

    page.sidePanel.page.clickAction('open-ember');

    expect(page.sidePanel.panel.classList.contains('is-open')).toBe(true);
    expect(page.sidePanel.emberSection.hidden).toBe(false);
    expect(page.commands).toEqual([{ kind: 'selectCursorRow' }]);
  });

  it('asks the queue to step its selection', () => {
    const page = pullRequestDetailPage();
    page.detail('select');

    page.sidePanel.panel.clickAction('drawer-step', { step: '1' });

    expect(page.commands).toEqual([{ kind: 'stepSelection', step: 1 }]);
  });
});

describe('249 — selection from the queue', () => {
  it('opens the drawer on the PR tab of the selected row', () => {
    const page = pullRequestDetailPage();

    page.detail('select');

    expect(page.sidePanel.panel.classList.contains('is-open')).toBe(true);
    expect(page.sidePanel.tabs.innerHTML).toContain(
      'class="segment is-active" data-action="panel-tab" data-tab="pr"',
    );
    expect(page.sidePanel.pullRequest.innerHTML).toContain(
      '<span class="mr-number">!42</span>add login',
    );
  });

  it('shows Ember once the selection is cleared', () => {
    const page = pullRequestDetailPage();
    page.detail('select');

    page.clear();

    expect(page.sidePanel.tabs.innerHTML).toContain('data-tab="pr" aria-selected="false" disabled');
    expect(page.sidePanel.pullRequest.hidden).toBe(true);
    expect(page.sidePanel.emberSection.hidden).toBe(false);
  });
});

describe('249 — tabs', () => {
  it('shows the tab clicked', () => {
    const page = pullRequestDetailPage();
    page.detail('select');

    page.sidePanel.panel.clickAction('panel-tab', { tab: 'ember' });

    expect(page.sidePanel.pullRequest.hidden).toBe(true);
    expect(page.sidePanel.tabs.innerHTML).toContain('✦ Ember');
  });
});

describe('249 — PR detail actions', () => {
  it('asks the queue to park a tracked pull request', () => {
    const page = pullRequestDetailPage();
    page.detail('select', new PullRequestRowBuilder().inLane('fix').build(), trackedRecord());

    page.sidePanel.panel.clickAction('park', { mrId: 'gitlab-acme/api-42' });

    expect(page.commands).toEqual([{ kind: 'park', mrId: 'gitlab-acme/api-42' }]);
  });

  it('asks the queue to open its mark-as-merged modal', () => {
    const page = pullRequestDetailPage();
    page.detail('select', new PullRequestRowBuilder().build(), trackedRecord());

    page.sidePanel.panel.clickAction('mark-merged', { mrId: 'gitlab-acme/api-42', mrNumber: '42' });

    expect(page.commands).toEqual([
      { kind: 'markMerged', mrId: 'gitlab-acme/api-42', mrNumber: 42 },
    ]);
  });

  it('alerts a refused automatic follow-up change', async () => {
    const server = new FakeHttpServer().answerJson('POST', '/api/mr-tracking/auto-followup', {
      success: false,
      error: 'denied',
    });
    const page = pullRequestDetailPage({ server });
    await page.openProject();
    page.detail('select', new PullRequestRowBuilder().build(), trackedRecord());

    page.sidePanel.panel.dispatch('change', {
      closest: () => ({
        dataset: { action: 'toggle-auto-followup', mrId: 'gitlab-acme/api-42' },
        checked: false,
      }),
    });
    await flushPendingWork();

    expect(server.requests.at(-1)?.body).toEqual({
      mrId: 'gitlab-acme/api-42',
      projectPath: '/repos/api',
      enabled: false,
    });
    expect(page.dialogs.alerts).toEqual(['Error changing auto follow-up: denied']);
  });
});

describe('249 — explain', () => {
  it('requests the brief, shows the skeleton then the brief, and the queue sees it busy', async () => {
    const server = new FakeHttpServer().answerJson(
      'POST',
      BRIEF_URL,
      new PullRequestBriefPayloadBuilder().build(),
    );
    const page = pullRequestDetailPage({ server });
    await page.openProject();

    page.detail('explain');
    const whileLoading = page.sidePanel.pullRequest.innerHTML;
    await flushPendingWork();

    expect(server.requests.at(-1)?.body).toEqual({
      projectPath: '/repos/api',
      mrNumber: 42,
      refresh: false,
    });
    expect(whileLoading).toContain('Ember reads the description, the diff and the threads…');
    expect(page.sidePanel.pullRequest.innerHTML).toContain('Adds a login endpoint.');
    expect(page.sidePanel.pullRequest.innerHTML).toContain('+1,200 / −30 · 7 files');
    expect(page.explainingHistory).toEqual([['gitlab-acme/api-42'], []]);
    expect(page.sessionActivity.actions).toEqual(['other']);
  });

  it('says when ReviewFlow does not track the pull request', async () => {
    const server = new FakeHttpServer().answerJson('POST', BRIEF_URL, { error: 'unknown' }, 404);
    const page = pullRequestDetailPage({ server });
    await page.openProject();

    page.detail('explain');
    await flushPendingWork();

    const panel = page.sidePanel.pullRequest.innerHTML;
    expect(panel).toContain('ReviewFlow does not track this pull request.');
    expect(panel).toContain('<span class="brief-error-detail">unknown</span>');
    expect(panel).toContain('data-action="explain">Try again</button>');
  });

  it('gives up after 75 s', async () => {
    const server = new FakeHttpServer().answer('POST', BRIEF_URL, () => new Promise(() => {}));
    const page = pullRequestDetailPage({ server });
    await page.openProject();

    page.detail('explain');
    page.scheduler.advanceBy(75_000);
    await flushPendingWork();

    expect(page.sidePanel.pullRequest.innerHTML).toContain('Ember took too long. Try again.');
  });

  it('copies the brief and toasts it', async () => {
    const server = new FakeHttpServer().answerJson(
      'POST',
      BRIEF_URL,
      new PullRequestBriefPayloadBuilder().build(),
    );
    const page = pullRequestDetailPage({ server });
    await page.openProject();
    page.detail('explain');
    await flushPendingWork();

    page.sidePanel.panel.clickAction('brief-copy');
    await flushPendingWork();

    expect(page.clipboard.written[0]).toContain('Risky parts\n- Session fixation\n- Rate limiting');
    expect(page.notifier.messages()).toEqual(['Brief copied to the clipboard']);
  });

  it('digs deeper with Ember on the Ember tab', async () => {
    const server = new FakeHttpServer().answerJson(
      'POST',
      BRIEF_URL,
      new PullRequestBriefPayloadBuilder().build(),
    );
    const page = pullRequestDetailPage({ server });
    await page.openProject();
    page.detail('explain');
    await flushPendingWork();

    page.sidePanel.panel.clickAction('brief-dig');
    await flushPendingWork();

    expect(page.sidePanel.emberSection.hidden).toBe(false);
    expect(page.stream.posts[0].body).toEqual({
      question:
        'About pull request !42 "add login":\nDetail the risky parts of this pull request: Session fixation ; Rate limiting',
    });
  });
});

describe('249 — Ember', () => {
  it('streams the answer about the selected pull request', async () => {
    const page = pullRequestDetailPage();
    page.detail('select');
    page.stream.answerEvents([
      { type: 'status', state: 'working' },
      { type: 'chunk', text: 'Hello' },
      { type: 'chunk', text: ' world' },
      { type: 'status', state: 'idle' },
    ]);
    page.ember.input.value = 'Why?';

    page.ember.form.dispatch('submit', null);
    await flushPendingWork();

    const answer = page.ember.thread.last();
    expect(page.stream.posts[0]).toEqual({
      path: '/api/ember/ask',
      body: { question: 'About pull request !42 "add login":\nWhy?' },
    });
    expect(answer?.body.innerHTML).toBe('<p>Hello world</p>');
    expect(answer?.classes).toEqual(new Set(['is-answered']));
    expect(page.ember.status.textContent).toBe('Hello world');
    expect(page.ember.input.disabled).toBe(false);
  });

  it('shows the error and Try again', async () => {
    const page = pullRequestDetailPage();
    page.stream.answerEvents([{ type: 'error', message: 'Quota exceeded' }]);

    page.ember.suggestions.clickAction('ember-suggestion', { question: 'Prod risks?' });
    await flushPendingWork();

    expect(page.ember.thread.last()?.body.innerHTML).toBe('<p>Quota exceeded</p>');
    expect(page.ember.thread.last()?.classes).toEqual(new Set(['is-error']));
    expect(page.ember.retry.hidden).toBe(false);
  });

  it('sends nothing for an empty question', () => {
    const page = pullRequestDetailPage();
    page.ember.input.value = '   ';

    page.ember.form.dispatch('submit', null);

    expect(page.stream.posts).toEqual([]);
    expect(page.ember.input.focusCount).toBe(1);
  });
});

describe('249 — merge request sheet', () => {
  function sheetServer(): FakeHttpServer {
    return new FakeHttpServer()
      .answerJson(
        'GET',
        TRACKING_URL,
        new TrackingAnswerPayloadBuilder().withPendingApproval(trackedRecord()).build(),
      )
      .answerJson('GET', TOKEN_USAGE_URL, new MergeRequestTokenUsagePayloadBuilder().build())
      .answerJson('POST', '/api/mr-tracking/approve', { success: true });
  }

  it('opens from the Tribunal with the approval and the token usage', async () => {
    const page = pullRequestDetailPage({ server: sheetServer() });
    await page.openProject();

    page.intents.openMergeRequestDetail.request({ mergeRequestId: 'gitlab-acme/api-42' });
    await flushPendingWork();
    page.animationFrames.runFrame(16);

    expect(page.sheet.sheet.classList.contains('open')).toBe(true);
    expect(page.sheet.overlay.classList.contains('open')).toBe(true);
    expect(page.sheet.content.innerHTML).toContain('data-action="sheet-approve"');
    expect(page.tokenUsage.innerHTML).toContain('<td>opus</td>');
    expect(page.scoreCanvas.paintCount()).toBe(1);
    expect(page.issuesCanvas.paintCount()).toBe(1);
  });

  it('stays closed for an untracked merge request', async () => {
    const page = pullRequestDetailPage({ server: sheetServer() });
    await page.openProject();

    page.intents.openMergeRequestDetail.request({ mergeRequestId: 'gitlab-acme/api-7' });
    await flushPendingWork();

    expect(page.sheet.sheet.classList.contains('open')).toBe(false);
  });

  it('approves after confirmation and reloads the queue', async () => {
    const server = sheetServer();
    const page = pullRequestDetailPage({ server });
    await page.openProject();
    page.intents.openMergeRequestDetail.request({ mergeRequestId: 'gitlab-acme/api-42' });
    await flushPendingWork();

    page.sheet.content.clickAction('sheet-approve', { mrId: 'gitlab-acme/api-42' });
    await flushPendingWork();

    expect(page.dialogs.confirmations).toEqual(['Mark this MR as approved?']);
    expect(server.requests.at(-1)?.body).toEqual({
      mrId: 'gitlab-acme/api-42',
      projectPath: '/repos/api',
    });
    expect(page.commands).toEqual([{ kind: 'reloadTracking' }]);
  });
});
