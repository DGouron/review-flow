import { describe, expect, it } from 'vitest';

import { RepositoryBuilder } from '@/tests/builders/frontend/repository.builder.js';
import { ReviewQueueRowSummaryBuilder } from '@/tests/builders/frontend/reviewQueueRowSummary.builder.js';
import { TeamIntelligencePayloadBuilder } from '@/tests/builders/frontend/teamIntelligencePayload.builder.js';
import { flushPendingWork } from '@/tests/helpers/frontend/flushPendingWork.js';
import {
  APPLY_ACTION_URL,
  PAIRINGS_URL,
  PROJECT_STATS_URL,
  TEAM_INTELLIGENCE_URL,
  teamServer,
  teamViewHarness,
} from '@/tests/helpers/frontend/teamViewHarness.js';

describe('TeamViewController', () => {
  describe('rendering', () => {
    it('renders the header and the board again in the new language', async () => {
      const harness = teamViewHarness();
      await harness.openProject();

      harness.switchLanguage('fr');

      expect(harness.regions.title.textContent).toBe("Intelligence d'équipe — api");
      expect(harness.regions.subtitle.textContent).toContain('Données collectives');
      expect(harness.regions.statsLabel.textContent).toBe('Statistiques du projet');
      expect(harness.content()).toContain('Flux &amp; Blocages');
    });

    it('renders the initial placeholder again in the new language', () => {
      const harness = teamViewHarness();

      harness.switchLanguage('fr');

      expect(harness.content()).toContain('Pas encore de données de review');
    });

    it('titles the view with the repository name once the repositories are known', async () => {
      const harness = teamViewHarness();
      harness.repositories.set([]);
      await harness.openProject();

      harness.repositories.set([new RepositoryBuilder().named('api').build()]);

      expect(harness.regions.title.textContent).toBe('Team intelligence — api');
    });

    it('keeps the queue rows for the next render while another view is shown', async () => {
      const harness = teamViewHarness({ view: 'queue' });
      await harness.openProject();
      const before = harness.content();

      harness.reviewQueueRows.publish([
        new ReviewQueueRowSummaryBuilder().inLane('dormant').build(),
      ]);
      const whileHidden = harness.content();
      harness.navigation.show('team');

      expect(whileHidden).toBe(before);
      expect(harness.content()).toContain('1 dormant PR(s)');
    });

    it('refreshes the icons only when the content changed', async () => {
      const harness = teamViewHarness();
      await harness.openProject();
      const refreshes = harness.icons.refreshCount;

      harness.navigation.show('team');

      expect(harness.icons.refreshCount).toBe(refreshes);
    });

    it('brings the last board back at the next render after a failed refresh', async () => {
      const harness = teamViewHarness();
      await harness.openProject();
      harness.server.fail('GET', TEAM_INTELLIGENCE_URL);

      harness.scheduler.advanceBy(30_000);
      await flushPendingWork();
      const afterFailure = harness.content();
      harness.navigation.show('team');

      expect(afterFailure).toContain('<div class="empty-state">No review data yet.');
      expect(harness.content()).toContain('team-intel-toolbar');
    });

    it('keeps the failure placeholder when nothing was ever loaded', async () => {
      const harness = teamViewHarness({ server: teamServer().fail('GET', TEAM_INTELLIGENCE_URL) });
      await harness.openProject();

      harness.navigation.show('team');

      expect(harness.content()).toBe(
        '<div class="empty-state">No review data yet. Reviews will appear here once the first review is completed.</div>',
      );
    });

    it('opens the flow tab again after the overview', async () => {
      const harness = teamViewHarness();
      await harness.openProject();
      harness.regions.section.clickAction('switch-team-tab', { teamTab: 'support' });

      harness.projectSelection.selectOverview();
      await harness.openProject();

      expect(harness.content()).toContain('id="team-tab-flow" class="team-tab active"');
    });
  });

  describe('project selection', () => {
    it('does not reload after a settings save, and keeps the last loaded project after a failure', async () => {
      const harness = teamViewHarness();
      await harness.openProject();

      harness.projectSelection.applySavedConfig();
      harness.projectSelection.failed('/repos/other');
      await flushPendingWork();
      harness.regions.section.clickAction('open-stats');

      expect(harness.server.countOf('GET', TEAM_INTELLIGENCE_URL)).toBe(1);
      expect(harness.browser.navigations).toEqual(['/stats?path=%2Frepos%2Fapi']);
      expect(harness.regions.title.textContent).toBe('Team intelligence — other');
    });

    it('neither polls nor navigates without a loaded project', async () => {
      const harness = teamViewHarness();

      harness.scheduler.advanceBy(30_000);
      harness.realtimeClient.emit({ type: 'backfill-complete' });
      await flushPendingWork();
      harness.regions.section.clickAction('open-stats');

      expect(harness.server.requests).toEqual([]);
      expect(harness.browser.navigations).toEqual([]);
    });

    it('stops listening once unmounted', async () => {
      const harness = teamViewHarness();
      await harness.openProject();

      harness.unmount();
      harness.scheduler.advanceBy(30_000);
      harness.realtimeClient.emit({ type: 'backfill-complete' });
      harness.regions.section.clickAction('jump-sla-breach');
      await flushPendingWork();

      expect(harness.server.countOf('GET', TEAM_INTELLIGENCE_URL)).toBe(1);
      expect(harness.focusRequests).toEqual([]);
      expect(harness.scheduler.pendingTaskCount()).toBe(0);
    });
  });

  describe('jumps to the review queue', () => {
    it('sends the legacy filters of each jump', async () => {
      const harness = teamViewHarness();
      await harness.openProject();

      harness.regions.section.clickAction('filter-member-sla', { author: 'claire' });
      harness.regions.section.clickAction('jump-sla-breach');
      harness.regions.section.clickAction('jump-dormant-lane');
      harness.regions.section.clickAction('filter-member', { author: '' });

      expect(harness.focusRequests).toEqual([
        { author: 'claire', lane: null, slaBreachOnly: true, search: null },
        { author: null, lane: null, slaBreachOnly: true, search: null },
        { author: null, lane: 'dormant', slaBreachOnly: false, search: null },
        { author: null, lane: 'approve', slaBreachOnly: false, search: null },
      ]);
    });
  });

  describe('pairings', () => {
    it('removes a pairing with a null co-reviewer', async () => {
      const server = teamServer(
        new TeamIntelligencePayloadBuilder().withActivePairing('hugo').build(),
      ).answerJson('PUT', PAIRINGS_URL, { success: true });
      const harness = teamViewHarness({ server });
      await harness.openProject();

      harness.regions.section.clickAction('toggle-co-reviewer', {
        scope: 'checkout',
        coReviewer: '',
      });
      await flushPendingWork();

      expect(server.requests.find((request) => request.method === 'PUT')?.body).toEqual({
        path: '/repos/api',
        scope: 'checkout',
        coReviewer: null,
      });
    });

    it('does not reload when the pairing is refused, fails or has no scope', async () => {
      const server = teamServer().answerJson('PUT', PAIRINGS_URL, { error: 'Scope requis' }, 400);
      const harness = teamViewHarness({ server });
      await harness.openProject();

      harness.regions.section.clickAction('toggle-co-reviewer', {
        scope: 'checkout',
        coReviewer: 'hugo',
      });
      await flushPendingWork();
      server.fail('PUT', PAIRINGS_URL);
      harness.regions.section.clickAction('toggle-co-reviewer', {
        scope: 'checkout',
        coReviewer: 'hugo',
      });
      await flushPendingWork();
      harness.regions.section.clickAction('toggle-co-reviewer', { coReviewer: 'hugo' });
      await flushPendingWork();

      expect(server.countOf('PUT', PAIRINGS_URL)).toBe(2);
      expect(server.countOf('GET', TEAM_INTELLIGENCE_URL)).toBe(1);
      expect(harness.notifier.notifications).toEqual([]);
    });
  });

  describe('export', () => {
    it('still downloads the plan when the clipboard is unavailable', async () => {
      const harness = teamViewHarness();
      await harness.openProject();
      harness.clipboard.failure = new Error('Clipboard unavailable');

      harness.regions.section.clickAction('export-action-plan');
      await flushPendingWork();

      expect(harness.browser.downloads).toHaveLength(1);
      expect(harness.notifier.messages()).toEqual(['Action plan copied and downloaded']);
    });

    it('exports nothing before the team intelligence is loaded', async () => {
      const harness = teamViewHarness();

      harness.regions.section.clickAction('export-action-plan');
      await flushPendingWork();

      expect(harness.browser.downloads).toEqual([]);
      expect(harness.notifier.notifications).toEqual([]);
    });

    it('fetches the stats with the loading indicator on every refresh', async () => {
      const harness = teamViewHarness();
      await harness.openProject();

      harness.realtimeClient.emit({ type: 'backfill-complete' });
      await flushPendingWork();

      expect(harness.server.countOf('GET', PROJECT_STATS_URL)).toBe(2);
      expect(harness.loading.events).toEqual([
        'start:stats',
        'finish:stats',
        'start:stats',
        'finish:stats',
      ]);
    });

    it('finishes the stats loading and still shows the team when the stats request fails', async () => {
      const harness = teamViewHarness({ server: teamServer().fail('GET', PROJECT_STATS_URL) });

      await harness.openProject();

      expect(harness.loading.events).toEqual(['start:stats', 'finish:stats']);
      expect(harness.content()).toContain('team-intel-toolbar');
    });

    it('falls back on the flow tab for an unknown tab', async () => {
      const harness = teamViewHarness();
      await harness.openProject();
      harness.regions.section.clickAction('switch-team-tab', { teamTab: 'support' });

      harness.regions.section.clickAction('switch-team-tab', { teamTab: 'ranking' });

      expect(harness.content()).toContain('id="team-tab-flow" class="team-tab active"');
    });
  });
});

describe('PreventiveActionsController', () => {
  it('closes the dialog with its close button', async () => {
    const harness = teamViewHarness();
    await harness.openProject();
    harness.regions.section.clickAction('open-pattern-modal', { patternId: 'security' });

    harness.regions.dialog.clickAction('close-pattern-modal');
    harness.regions.dialog.clickAction('close-pattern-modal');

    expect(harness.regions.dialog.open).toBe(false);
  });

  it('opens nothing for an unknown pattern', async () => {
    const harness = teamViewHarness();
    await harness.openProject();

    harness.regions.section.clickAction('open-pattern-modal', { patternId: 'logic' });

    expect(harness.regions.dialog.open).toBe(false);
    expect(harness.regions.dialog.innerHTML).toBe('');
  });

  it('keeps the dialog open and toasts the refusal of a snippet', async () => {
    const server = teamServer().answerJson('POST', APPLY_ACTION_URL, { success: false });
    const harness = teamViewHarness({ server });
    await harness.openProject();
    harness.regions.section.clickAction('open-pattern-modal', { patternId: 'security' });

    harness.regions.dialog.clickAction('confirm-apply-pattern', {
      patternId: 'security',
      targetPath: '.claude/rules/a.md',
    });
    await flushPendingWork();

    expect(harness.regions.dialog.open).toBe(true);
    expect(harness.notifier.notifications).toEqual([
      { message: 'Error', tone: 'error', options: {} },
    ]);
    expect(server.countOf('GET', TEAM_INTELLIGENCE_URL)).toBe(1);
  });

  it('stays silent when the server cannot be reached, the snippet is empty or the copy fails', async () => {
    const server = teamServer(new TeamIntelligencePayloadBuilder().withSnippet('').build());
    const harness = teamViewHarness({ server });
    await harness.openProject();
    harness.clipboard.failure = new Error('Clipboard unavailable');

    harness.regions.section.clickAction('apply-budget-pattern', { patternId: 'oversized-pr' });
    harness.regions.dialog.clickAction('confirm-apply-pattern', { patternId: 'security' });
    harness.regions.dialog.clickAction('copy-pattern-snippet', { patternId: 'security' });
    await flushPendingWork();

    expect(server.requests.filter((request) => request.method === 'POST')).toEqual([
      {
        method: 'POST',
        url: APPLY_ACTION_URL,
        body: {
          path: '/repos/api',
          patternId: 'oversized-pr',
          actionType: 'config-budget',
          maxDiffLines: 600,
        },
      },
    ]);
    expect(harness.notifier.notifications).toEqual([]);
  });

  it('fails the copy silently when the clipboard refuses', async () => {
    const harness = teamViewHarness();
    await harness.openProject();
    harness.clipboard.failure = new Error('Clipboard unavailable');

    harness.regions.dialog.clickAction('copy-pattern-snippet', { patternId: 'security' });
    await flushPendingWork();

    expect(harness.notifier.notifications).toEqual([]);
  });

  it('applies nothing without a loaded project', async () => {
    const harness = teamViewHarness();

    harness.regions.section.clickAction('apply-budget-pattern', { patternId: 'oversized-pr' });
    harness.regions.dialog.clickAction('confirm-apply-pattern', { patternId: 'security' });
    await flushPendingWork();

    expect(harness.server.requests).toEqual([]);
  });
});
