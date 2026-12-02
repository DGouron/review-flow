import { ProjectConfigPayloadBuilder } from '@/tests/builders/frontend/projectConfigPayload.builder.js';
import { TrackedMergeRequestPayloadBuilder } from '@/tests/builders/frontend/trackedMergeRequestPayload.builder.js';
import { TrackingAnswerPayloadBuilder } from '@/tests/builders/frontend/trackingAnswerPayload.builder.js';
import { flushPendingWork } from '@/tests/helpers/frontend/flushPendingWork.js';
import { REVIEW_FILES_URL, TRACKING_URL } from '@/tests/helpers/frontend/reviewQueuePage.js';
import { API_PROJECT_CONFIG } from '@/tests/helpers/frontend/settingsOverviewPage.js';
import { startedWave3Page, wave3Server } from '@/tests/helpers/frontend/wave3IntegrationPage.js';
import { eventInsideAction, fieldEvent } from '@/tests/stubs/frontend/fakeRegionLookups.stub.js';

const THIRTY_HOURS_AGO = '2026-12-01T04:00:00.000Z';
const TWENTY_DAYS_AGO = '2026-11-12T10:00:00.000Z';

const SAVE_FORM: Record<string, string> = {
  language: 'en',
  defaultModel: 'sonnet',
  provider: 'anthropic',
  model: 'sonnet-4',
  reviewSkill: 'review-front',
  reviewFollowupSkill: 'review-followup',
  externalLink: '',
  qualityThreshold: '',
  maxConcurrentReviews: '4',
  maxDiffLines: '',
  reviewMode: 'orchestrated',
  dormantThresholdDays: '30',
  reviewSlaHours: '24',
  reviewSlaWarningPercent: '75',
};

const fixByClaire = () =>
  new TrackedMergeRequestPayloadBuilder()
    .withMergeRequest(12)
    .byAuthor('claire')
    .createdAt(THIRTY_HOURS_AGO);
const approveByBob = () =>
  new TrackedMergeRequestPayloadBuilder()
    .withMergeRequest(13)
    .titled('fix(billing): round totals')
    .byAuthor('bob');

function typeInto(fields: Record<string, { value: string }>, values: Record<string, string>): void {
  for (const [field, value] of Object.entries(values)) fields[field].value = value;
}

async function openedSettings(page: Awaited<ReturnType<typeof startedWave3Page>>): Promise<void> {
  page.settings.openButton.dispatch('click', null);
  await flushPendingWork();
}

async function savedSettings(
  page: Awaited<ReturnType<typeof startedWave3Page>>,
  form: Record<string, string>,
): Promise<void> {
  await openedSettings(page);
  typeInto(page.settings.formFields, form);
  page.settings.dialog.dispatchEvent(eventInsideAction('submit', { action: 'save-settings' }));
  await flushPendingWork();
}

describe('SPEC-259 frontend wave-3 integration', () => {
  describe('Rule: queue rows for the team view', () => {
    it('queue rows: the team support tab counts the queue rows of its contributors', async () => {
      const page = await startedWave3Page(
        wave3Server(new TrackingAnswerPayloadBuilder().withPendingFix(fixByClaire().build())),
      );

      page.team.section.clickAction('switch-team-tab', { teamTab: 'support' });

      expect(page.team.content.innerHTML).toContain('1 to fix');
      expect(page.team.content.innerHTML).toContain('1 over SLA');
    });

    it('queue rows on the overview: the queue publishes no row', async () => {
      const page = await startedWave3Page(
        wave3Server(new TrackingAnswerPayloadBuilder().withPendingFix(fixByClaire().build())),
      );

      page.ports.projectSelection.selectOverview();
      await flushPendingWork();

      expect(page.ports.reviewQueueRows.current()).toEqual([]);
    });
  });

  describe('Rule: focus requests from the team view', () => {
    it('member queue: filters on the author and lane, clears the selection and shows the queue', async () => {
      const page = await startedWave3Page(
        wave3Server(
          new TrackingAnswerPayloadBuilder()
            .withPendingFix(fixByClaire().build())
            .withPendingApproval(approveByBob().build()),
        ),
      );
      page.queue.page.pressKey('Enter');
      page.ports.navigation.show('team');

      page.team.section.clickAction('filter-member', { author: 'claire', lane: 'fix' });

      expect(page.ports.navigation.current()).toBe('queue');
      expect(page.queue.queue.slot('tabs')).toContain('data-lane="fix" aria-current="page"');
      expect(page.queue.queue.slot('toolbar')).toContain(
        '<option value="claire" selected>@claire (1)</option>',
      );
      expect(page.detailRequests.at(-1)).toEqual({ reason: 'clear' });
    });

    it('member SLA: filters on the author and the breaches, keeps the selection', async () => {
      const page = await startedWave3Page(
        wave3Server(
          new TrackingAnswerPayloadBuilder()
            .withPendingFix(fixByClaire().build())
            .withPendingApproval(approveByBob().build()),
        ),
      );
      page.queue.page.pressKey('Enter');

      page.team.section.clickAction('filter-member-sla', { author: 'bob' });

      expect(page.queue.queue.slot('toolbar')).toContain(
        '<option value="bob" selected>@bob (1)</option>',
      );
      expect(page.queue.queue.slot('tabs')).toContain('aria-pressed="true"');
      expect(page.detailRequests.at(-1)).not.toEqual({ reason: 'clear' });
    });

    it('scope jump: the queue search becomes the scope', async () => {
      const page = await startedWave3Page(
        wave3Server(new TrackingAnswerPayloadBuilder().withPendingFix(fixByClaire().build())),
      );
      page.ports.navigation.show('team');

      page.team.section.clickAction('jump-scope', { scope: 'checkout' });

      expect(page.ports.navigation.current()).toBe('queue');
      expect(page.queue.queue.slot('toolbar')).toContain('value="checkout"');
    });
  });

  describe('Rule: settings immediate impact', () => {
    it('impact: the settings dialog shows the breaches the open queue would count', async () => {
      const page = await startedWave3Page(
        wave3Server(new TrackingAnswerPayloadBuilder().withPendingFix(fixByClaire().build())),
      );

      await openedSettings(page);

      expect(page.settings.dialog.innerHTML).toContain(
        '<span class="settings-modal__impact-value mono is-breach" data-sla-impact>1 PRs past SLA</span>',
      );
    });

    it('impact of a draft: a 48 h target leaves no breach', async () => {
      const page = await startedWave3Page(
        wave3Server(new TrackingAnswerPayloadBuilder().withPendingFix(fixByClaire().build())),
      );
      await openedSettings(page);
      typeInto(page.settings.formFields, { ...SAVE_FORM, reviewSlaHours: '48' });

      page.settings.dialog.dispatchEvent(fieldEvent('input', 'preview-sla', '48'));

      expect(page.settings.impact.textContent).toBe('0 PRs past SLA');
    });

    it('impact on the overview: no count', async () => {
      const page = await startedWave3Page(
        wave3Server(new TrackingAnswerPayloadBuilder().withPendingFix(fixByClaire().build())),
      );

      page.ports.projectSelection.selectOverview();
      await flushPendingWork();

      expect(
        page.ports.slaImpactPreview.breachCount({
          targetHours: 24,
          warningPercent: 75,
          dormantThresholdDays: 30,
        }),
      ).toBeNull();
    });

    it('impact unmounted: the queue stops counting', async () => {
      const page = await startedWave3Page(
        wave3Server(new TrackingAnswerPayloadBuilder().withPendingFix(fixByClaire().build())),
      );

      page.unmountQueue();

      expect(
        page.ports.slaImpactPreview.breachCount({
          targetHours: 24,
          warningPercent: 75,
          dormantThresholdDays: 30,
        }),
      ).toBeNull();
    });
  });

  describe('Rule: settings save', () => {
    it('saved SLA: the queue applies the saved target without reloading the tracking', async () => {
      const server = wave3Server(
        new TrackingAnswerPayloadBuilder().withPendingFix(fixByClaire().build()),
      ).answerJson('PATCH', API_PROJECT_CONFIG, {
        success: true,
        config: new ProjectConfigPayloadBuilder().onGitlab().withReviewSlaHours(48).build(),
      });
      const page = await startedWave3Page(server);
      const trackingReads = server.countOf('GET', TRACKING_URL);

      await savedSettings(page, { ...SAVE_FORM, reviewSlaHours: '48' });

      expect(page.ports.reviewQueueRows.current()).toEqual([
        { lane: 'fix', authorUsername: 'claire', slaState: 'ok' },
      ]);
      expect(server.countOf('GET', TRACKING_URL)).toBe(trackingReads);
    });

    it('saved dormant threshold: an idle merge request becomes dormant', async () => {
      const server = wave3Server(
        new TrackingAnswerPayloadBuilder().withPendingFix(
          fixByClaire().createdAt(TWENTY_DAYS_AGO).build(),
        ),
      ).answerJson('PATCH', API_PROJECT_CONFIG, {
        success: true,
        config: new ProjectConfigPayloadBuilder().onGitlab().withDormantThresholdDays(14).build(),
      });
      const page = await startedWave3Page(server);

      await savedSettings(page, { ...SAVE_FORM, dormantThresholdDays: '14' });

      expect(page.ports.reviewQueueRows.current()).toEqual([
        { lane: 'dormant', authorUsername: 'claire', slaState: null },
      ]);
    });

    it('capacity after save: the header capacity badge reloads', async () => {
      const server = wave3Server(new TrackingAnswerPayloadBuilder()).answerJson(
        'PATCH',
        API_PROJECT_CONFIG,
        { success: true, config: new ProjectConfigPayloadBuilder().onGitlab().build() },
      );
      const page = await startedWave3Page(server);
      const overviewReads = server.countOf('GET', '/api/overview');
      server.answerJson('GET', '/api/overview', {
        headerCapacity: { runningCount: 0, totalCapacity: 4 },
      });

      await savedSettings(page, SAVE_FORM);

      expect(server.countOf('GET', '/api/overview')).toBe(overviewReads + 1);
      expect(page.shellPage.regions.capacity.badgeSlot.innerHTML).toContain('/4');
    });
  });

  describe('Rule: reports purge', () => {
    it('purge: the review files reload at once', async () => {
      const page = await startedWave3Page(wave3Server(new TrackingAnswerPayloadBuilder()));
      const fileReads = page.server.countOf('GET', REVIEW_FILES_URL);

      page.worktreeSection.clickAction('purge-reports');
      page.worktreeSection.clickAction('purge-reports');
      await flushPendingWork();

      expect(page.server.countOf('GET', REVIEW_FILES_URL)).toBe(fileReads + 1);
    });

    it('purge failed: the review files are not reloaded', async () => {
      const server = wave3Server(new TrackingAnswerPayloadBuilder()).answerJson(
        'POST',
        '/api/reviews/cleanup',
        { success: false },
      );
      const page = await startedWave3Page(server);
      const fileReads = server.countOf('GET', REVIEW_FILES_URL);

      page.worktreeSection.clickAction('purge-reports');
      page.worktreeSection.clickAction('purge-reports');
      await flushPendingWork();

      expect(server.countOf('GET', REVIEW_FILES_URL)).toBe(fileReads);
    });
  });
});
