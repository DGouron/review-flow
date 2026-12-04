import { describe, expect, it } from 'vitest';

import { MergeRequestTrackingHttpGateway } from '@/frontend/modules/pullRequestDetail/interface-adapters/gateways/mergeRequestTracking.http.gateway.js';
import { MergeRequestSheetPresenter } from '@/frontend/modules/pullRequestDetail/interface-adapters/presenters/mergeRequestSheet.presenter.js';
import { TrackingNoticePresenter } from '@/frontend/modules/pullRequestDetail/interface-adapters/presenters/trackingNotice.presenter.js';
import {
  mergeRequestSheetView,
  tokenUsageView,
} from '@/frontend/modules/pullRequestDetail/interface-adapters/views/mergeRequestSheet.view.js';
import { pullRequestDetailTranslations } from '@/frontend/modules/pullRequestDetail/pullRequestDetail.translations.js';
import { ApproveMergeRequestUseCase } from '@/frontend/modules/pullRequestDetail/usecases/approveMergeRequest.usecase.js';
import { LoadMergeRequestTokenUsageUseCase } from '@/frontend/modules/pullRequestDetail/usecases/loadMergeRequestTokenUsage.usecase.js';
import { OpenMergeRequestSheetUseCase } from '@/frontend/modules/pullRequestDetail/usecases/openMergeRequestSheet.usecase.js';
import type { Language } from '@/frontend/shared/foundation/translator.js';
import { DictionaryTranslator } from '@/frontend/shared/foundation/translator.js';
import { MergeRequestRecordPayloadBuilder } from '@/tests/builders/frontend/mergeRequestRecordPayload.builder.js';
import { MergeRequestTokenUsagePayloadBuilder } from '@/tests/builders/frontend/mergeRequestTokenUsagePayload.builder.js';
import { TrackingAnswerPayloadBuilder } from '@/tests/builders/frontend/trackingAnswerPayload.builder.js';
import { FakeHttpServer } from '@/tests/stubs/frontend/fakeHttpServer.stub.js';

const TRACKING_URL = '/api/mr-tracking?path=%2Frepos%2Fapi';
const TOKEN_USAGE_URL = '/api/token-usage/merge-request?project=acme%2Fapi&mrNumber=42';
const NOW = Date.parse('2026-12-02T10:00:00.000Z');

function translatorIn(language: Language): DictionaryTranslator {
  return new DictionaryTranslator(language, [pullRequestDetailTranslations]);
}

const ACTIVE_PROJECT = { path: () => '/repos/api', config: () => null };

async function openSheet(server: FakeHttpServer, mrId = 'gitlab-acme/api-42') {
  const opened = await new OpenMergeRequestSheetUseCase(
    new MergeRequestTrackingHttpGateway(server.httpClient()),
    ACTIVE_PROJECT,
  ).execute(mrId);
  return opened?.sheet ?? null;
}

async function presentSheet(server: FakeHttpServer, language: Language = 'en') {
  const sheet = await openSheet(server);
  if (sheet === null) throw new Error('sheet expected');
  return new MergeRequestSheetPresenter(translatorIn(language)).present({
    sheet,
    targetGrade: 'B',
    nowMilliseconds: NOW,
  });
}

function trackingServer(...records: { list: 'fix' | 'approval' | 'parked'; record: unknown }[]) {
  const answer = new TrackingAnswerPayloadBuilder()
    .withPendingFix(...records.filter((entry) => entry.list === 'fix').map((entry) => entry.record))
    .withPendingApproval(
      ...records.filter((entry) => entry.list === 'approval').map((entry) => entry.record),
    )
    .withParked(...records.filter((entry) => entry.list === 'parked').map((entry) => entry.record))
    .build();
  return new FakeHttpServer().answerJson('GET', TRACKING_URL, answer);
}

describe('merge request sheet', () => {
  it('reads an id listed twice as its parked entry, like the legacy store', async () => {
    const record = new MergeRequestRecordPayloadBuilder().build();
    const sheet = await openSheet(
      trackingServer({ list: 'fix', record }, { list: 'parked', record }),
    );

    expect(sheet?.sheetType).toBe('parked');
  });

  it('is unknown when the tracking is refused or unreachable', async () => {
    const refused = new FakeHttpServer().answerJson(
      'GET',
      TRACKING_URL,
      new TrackingAnswerPayloadBuilder().refused().build(),
    );

    expect(await openSheet(refused)).toBeNull();
    expect(await openSheet(new FakeHttpServer())).toBeNull();
  });

  it('shows the key figures, the latest diff, the history newest first and the details', async () => {
    const view = await presentSheet(
      trackingServer({ list: 'fix', record: new MergeRequestRecordPayloadBuilder().build() }),
    );

    expect(view.reference).toBe('!42');
    expect(view.assignee).toEqual({ name: 'Bob Stone', initial: 'B' });
    expect(view.outcome).toEqual({ grade: 'B', verdict: 'Ready' });
    expect(view.target).toBe('Threshold: B');
    expect(view.keyStats.map((stat) => stat.value)).toEqual(['1', '2m 5s', '1']);
    expect(view.keyStats[2].detail).toBe('1 blocking, 0 warnings');
    expect(view.diffStats.map((stat) => stat.value)).toEqual(['3', '+120', '-15']);
    expect(view.approveLabel).toBeNull();
    expect(view.history).toMatchObject({
      kind: 'table',
      rows: [
        { typeLabel: 'Follow-up', date: '30 min ago', score: { grade: 'B', verdict: 'Ready' } },
        { typeLabel: 'Review', date: '1h ago', isBlocking: true },
      ].map((row, index) => (index === 1 ? { ...row, date: '12/1/2026' } : row)),
    });
    expect(view.details.map((detail) => detail.value)).toEqual([
      'feat/login',
      'main',
      '11/20/2026',
      '30 min ago',
    ]);
  });

  it('words a GitHub pull request without assignee, reviews nor duration, in French', async () => {
    const record = new MergeRequestRecordPayloadBuilder()
      .onGithub()
      .withoutAssignment()
      .withReviews()
      .build();
    const view = await presentSheet(
      trackingServer({ list: 'approval', record: { ...record, totalDurationMs: 0 } }),
      'fr',
    );
    const markup = mergeRequestSheetView(view).toString();

    expect(view.reference).toBe('#42');
    expect(view.assignee).toBeNull();
    expect(view.outcome).toBeNull();
    expect(view.keyStats[1].value).toBe('-');
    expect(view.diffStats.map((stat) => stat.value)).toEqual(['-', '-', '-']);
    expect(view.history).toEqual({ kind: 'empty', text: 'Pas encore de données' });
    expect(view.approveLabel).toBe('Terminer');
    expect(markup).toContain('data-action="sheet-approve" data-mr-id="gitlab-acme/api-42"');
    expect(markup).toContain('data-action="close-mr-sheet" aria-label="Close"');
    expect(markup).toContain('<div class="sheet-stat-value">-</div>');
  });

  it('formats long reviews in hours', async () => {
    const record = new MergeRequestRecordPayloadBuilder().build();
    const view = await presentSheet(
      trackingServer({ list: 'fix', record: { ...record, totalDurationMs: 7_380_000 } }),
    );

    expect(view.keyStats[1].value).toBe('2h 3m');
  });

  it('shows the sessions of the pull request with their cost and signals', async () => {
    const presenter = new MergeRequestSheetPresenter(translatorIn('en'));
    const gateway = new MergeRequestTrackingHttpGateway(
      new FakeHttpServer()
        .answerJson('GET', TOKEN_USAGE_URL, new MergeRequestTokenUsagePayloadBuilder().build())
        .httpClient(),
    );
    const usage = await new LoadMergeRequestTokenUsageUseCase(gateway).execute({
      project: 'acme/api',
      mrNumber: 42,
    });

    const markup = tokenUsageView(presenter.tokenUsage(usage)).toString();

    expect(markup).toContain('<th>Kind</th><th>Model</th><th>Duration</th>');
    expect(markup).toContain(
      '<td>Review</td><td>opus</td><td>12 min</td><td>45.6k</td><td>$1.20</td>',
    );
    expect(markup).toContain('<td>Total</td><td></td>');
    expect(markup).toContain('88% of the tokens are context read again from the cache.');
  });

  it('shows the role column, a dash without duration, the median signal, the empty and failed states', () => {
    const presenter = new MergeRequestSheetPresenter(translatorIn('en'));
    const withRole = new MergeRequestTokenUsagePayloadBuilder()
      .withRoleAndNoDuration('Security')
      .costing(2.5)
      .build();

    const roles = tokenUsageView(presenter.tokenUsage(withRole)).toString();

    expect(roles).toContain('<th>Role</th>');
    expect(roles).toContain('<td>Follow-up</td><td>Security</td><td>opus</td><td>—</td>');
    expect(roles).toContain('This pull request costs 2.5× the median pull request of the project.');
    expect(
      presenter.tokenUsage(new MergeRequestTokenUsagePayloadBuilder().empty().build()),
    ).toEqual({
      kind: 'message',
      text: 'No session recorded for this pull request.',
    });
    expect(presenter.tokenUsage(null)).toEqual({ kind: 'message', text: 'Loading error' });
  });

  it('fails to load the token usage on a refused or malformed answer', async () => {
    const load = (server: FakeHttpServer) =>
      new LoadMergeRequestTokenUsageUseCase(
        new MergeRequestTrackingHttpGateway(server.httpClient()),
      ).execute({ project: 'acme/api', mrNumber: 42 });

    expect(await load(new FakeHttpServer().answerJson('GET', TOKEN_USAGE_URL, {}, 500))).toBeNull();
    expect(
      await load(new FakeHttpServer().answerJson('GET', TOKEN_USAGE_URL, { isEmpty: 1 })),
    ).toBeNull();
  });

  it('alerts a refused or unreachable approval and asks with the platform label', async () => {
    const notices = new TrackingNoticePresenter(translatorIn('en'));
    const approve = (server: FakeHttpServer) =>
      new ApproveMergeRequestUseCase(
        new MergeRequestTrackingHttpGateway(server.httpClient()),
      ).execute({
        mrId: 'gitlab-acme/api-42',
        projectPath: '/repos/api',
      });

    const refused = await approve(
      new FakeHttpServer().answerJson('POST', '/api/mr-tracking/approve', { success: false }),
    );
    const garbled = await approve(
      new FakeHttpServer().answer('POST', '/api/mr-tracking/approve', () => new Response('oops')),
    );
    const unreachable = await approve(new FakeHttpServer());

    expect(notices.present({ action: 'approveMr', outcome: refused })).toBe(
      'Error approving: undefined',
    );
    expect(notices.present({ action: 'approveMr', outcome: garbled })).toBe('Error approving');
    expect(notices.present({ action: 'approveMr', outcome: unreachable })).toBe('Error approving');
    expect(notices.approvalQuestion('github')).toBe('Mark this PR as approved?');
  });
});
