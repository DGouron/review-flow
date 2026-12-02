import { describe, expect, it } from 'vitest';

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

const NO_DATA = 'No review data yet. Reviews will appear here once the first review is completed.';

describe('Spec 250 — team view', () => {
  describe('Rule: header', () => {
    it('no project: the overview shows the empty state, a disabled stats button and the bare title', () => {
      const harness = teamViewHarness();

      expect(harness.content()).toContain(NO_DATA);
      expect(harness.content()).toContain('id="i18n-empty-team"');
      expect(harness.regions.statsButton.getAttribute('aria-disabled')).toBe('true');
      expect(harness.regions.title.textContent).toBe('Team intelligence');
      expect(harness.regions.statsLabel.textContent).toBe('Project statistics');
    });

    it('stats: the stats button navigates to the stats page of the loaded project', async () => {
      const harness = teamViewHarness();
      await harness.openProject();

      harness.regions.section.clickAction('open-stats');

      expect(harness.browser.navigations).toEqual(['/stats?path=%2Frepos%2Fapi']);
    });
  });

  describe('Rule: loading the team intelligence', () => {
    it('open project: fetches the stats then the team intelligence, titles the view and counts the patterns', async () => {
      const server = teamServer(
        new TeamIntelligencePayloadBuilder().withOversizedPattern().build(),
      );
      const harness = teamViewHarness({ server });

      await harness.openProject();

      expect(server.requests.map((request) => request.url)).toEqual([
        PROJECT_STATS_URL,
        TEAM_INTELLIGENCE_URL,
      ]);
      expect(harness.loading.events).toEqual(['start:stats', 'finish:stats']);
      expect(harness.regions.title.textContent).toBe('Team intelligence — api');
      expect(harness.regions.statsButton.getAttribute('disabled')).toBeNull();
      expect(harness.regions.statsButton.getAttribute('aria-disabled')).toBe('false');
      expect(harness.navigationBadges.current().team).toBe(2);
      expect(harness.content()).toContain('Flow &amp; Bottlenecks');
    });

    it('loading: shows the loading card while nothing was loaded yet', async () => {
      const server = teamServer().answer('GET', TEAM_INTELLIGENCE_URL, () => new Promise(() => {}));
      const harness = teamViewHarness({ server });

      await harness.openProject();

      expect(harness.content()).toContain('Loading team insights...');
      expect(harness.content()).toContain('data-lucide="loader-circle" class="spinning"');
    });

    it('failure: shows the empty state when the request fails', async () => {
      const harness = teamViewHarness({ server: teamServer().fail('GET', TEAM_INTELLIGENCE_URL) });

      await harness.openProject();

      expect(harness.content()).toBe(`<div class="empty-state">${NO_DATA}</div>`);
    });

    it('poll: fetches the stats and the team intelligence again every 30 s', async () => {
      const harness = teamViewHarness();
      await harness.openProject();

      harness.scheduler.advanceBy(30_000);
      await flushPendingWork();

      expect(harness.server.countOf('GET', PROJECT_STATS_URL)).toBe(2);
      expect(harness.server.countOf('GET', TEAM_INTELLIGENCE_URL)).toBe(2);
    });

    it('backfill: fetches the stats and the team intelligence again when the backfill completes', async () => {
      const harness = teamViewHarness();
      await harness.openProject();

      harness.realtimeClient.emit({ type: 'backfill-complete' });
      await flushPendingWork();

      expect(harness.server.countOf('GET', PROJECT_STATS_URL)).toBe(2);
      expect(harness.server.countOf('GET', TEAM_INTELLIGENCE_URL)).toBe(2);
    });

    it('overview: forgets the project, clears the view, disables the stats button and the badge', async () => {
      const harness = teamViewHarness();
      await harness.openProject();

      harness.projectSelection.selectOverview();

      expect(harness.content()).toBe(`<div class="card team-empty">${NO_DATA}</div>`);
      expect(harness.regions.statsButton.getAttribute('disabled')).toBe('');
      expect(harness.regions.statsButton.getAttribute('aria-disabled')).toBe('true');
      expect(harness.navigationBadges.current().team).toBe(0);
      expect(harness.regions.title.textContent).toBe('Team intelligence');
    });

    it('queue rows: renders again when the queue publishes rows while the view is shown', async () => {
      const harness = teamViewHarness();
      await harness.openProject();

      harness.reviewQueueRows.publish([
        new ReviewQueueRowSummaryBuilder().inLane('dormant').build(),
      ]);

      expect(harness.content()).toContain('<strong>1 dormant PR(s)</strong>');
    });
  });

  describe('Rule: Flow & Bottlenecks tab', () => {
    it('french: renders the flow tab active with the bottleneck', async () => {
      const harness = teamViewHarness({ language: 'fr' });

      await harness.openProject();

      expect(harness.content()).toContain(
        'id="team-tab-flow" class="team-tab active" role="tab" aria-selected="true"',
      );
      expect(harness.content()).toContain('Flux &amp; Blocages');
      expect(harness.content()).toContain('1. Attente 1re review (Goulot n°1)');
    });
  });

  describe('Rule: Support & Load tab', () => {
    it('support tab: shows the contributor counters from the queue rows', async () => {
      const harness = teamViewHarness();
      await harness.openProject();
      harness.reviewQueueRows.publish([
        new ReviewQueueRowSummaryBuilder().inLane('fix').breachingSla().build(),
      ]);

      harness.regions.section.clickAction('switch-team-tab', { teamTab: 'support' });

      expect(harness.content()).toContain(
        'id="team-tab-support" class="team-tab active" role="tab" aria-selected="true"',
      );
      expect(harness.content()).toContain('1 to fix');
      expect(harness.content()).toContain('1 over SLA');
    });
  });

  describe('Rule: jumps to the review queue', () => {
    it('jump: a contributor lane counter focuses the queue on that author and lane', async () => {
      const harness = teamViewHarness();
      await harness.openProject();

      harness.regions.section.clickAction('filter-member', { author: 'claire', lane: 'fix' });

      expect(harness.focusRequests).toEqual([
        { author: 'claire', lane: 'fix', slaBreachOnly: false, search: null },
      ]);
    });

    it('scope: a scope button focuses the queue search on that scope', async () => {
      const harness = teamViewHarness();
      await harness.openProject();

      harness.regions.section.clickAction('jump-scope', { scope: 'checkout' });

      expect(harness.focusRequests).toEqual([
        { author: null, lane: null, slaBreachOnly: false, search: 'checkout' },
      ]);
    });
  });

  describe('Rule: actions', () => {
    it('pairing: pairs the suggested co-reviewer then reloads', async () => {
      const server = teamServer().answerJson('PUT', PAIRINGS_URL, { success: true });
      const harness = teamViewHarness({ server });
      await harness.openProject();

      harness.regions.section.clickAction('toggle-co-reviewer', {
        scope: 'checkout',
        coReviewer: 'hugo',
      });
      await flushPendingWork();

      expect(server.requests.find((request) => request.method === 'PUT')?.body).toEqual({
        path: '/repos/api',
        scope: 'checkout',
        coReviewer: 'hugo',
      });
      expect(server.countOf('GET', TEAM_INTELLIGENCE_URL)).toBe(2);
    });

    it('budget: applies the budget, toasts Applied and reloads', async () => {
      const server = teamServer(
        new TeamIntelligencePayloadBuilder().withOversizedPattern().build(),
      ).answerJson('POST', APPLY_ACTION_URL, { success: true });
      const harness = teamViewHarness({ server });
      await harness.openProject();

      harness.regions.section.clickAction('apply-budget-pattern', {
        patternId: 'oversized-pr',
        maxDiffLines: '600',
      });
      await flushPendingWork();

      expect(server.requests.find((request) => request.method === 'POST')?.body).toEqual({
        path: '/repos/api',
        patternId: 'oversized-pr',
        actionType: 'config-budget',
        maxDiffLines: 600,
      });
      expect(harness.notifier.notifications).toEqual([
        { message: 'Applied', tone: 'success', options: {} },
      ]);
      expect(server.countOf('GET', TEAM_INTELLIGENCE_URL)).toBe(2);
    });

    it('budget refused: toasts the server error', async () => {
      const server = teamServer().answerJson(
        'POST',
        APPLY_ACTION_URL,
        { error: 'Budget invalide' },
        422,
      );
      const harness = teamViewHarness({ server });
      await harness.openProject();

      harness.regions.section.clickAction('apply-budget-pattern', {
        patternId: 'oversized-pr',
        maxDiffLines: '600',
      });
      await flushPendingWork();

      expect(harness.notifier.notifications).toEqual([
        { message: 'Budget invalide', tone: 'error', options: {} },
      ]);
    });

    it('snippet: previews the escaped snippet, applies it, closes the dialog and toasts Applied', async () => {
      const server = teamServer().answerJson('POST', APPLY_ACTION_URL, { success: true });
      const harness = teamViewHarness({ server });
      await harness.openProject();

      harness.regions.section.clickAction('open-pattern-modal', { patternId: 'security' });

      expect(harness.regions.dialog.open).toBe(true);
      expect(harness.regions.dialog.innerHTML).toContain('Check auth &lt;input&gt;');
      expect(harness.regions.dialog.innerHTML).toContain(
        'Target file: .claude/rules/preventive-security-checklist.md',
      );

      harness.regions.dialog.clickAction('confirm-apply-pattern', {
        patternId: 'security',
        targetPath: '.claude/rules/preventive-security-checklist.md',
      });
      await flushPendingWork();

      expect(server.requests.find((request) => request.method === 'POST')?.body).toEqual({
        path: '/repos/api',
        patternId: 'security',
        actionType: 'snippet',
        targetRelativePath: '.claude/rules/preventive-security-checklist.md',
        content: '# Checklist PR\n\n- [ ] Check auth <input>\n',
      });
      expect(harness.regions.dialog.open).toBe(false);
      expect(harness.notifier.messages()).toEqual(['Applied']);
    });

    it('copy: copies the snippet and toasts the legacy brief text', async () => {
      const harness = teamViewHarness();
      await harness.openProject();
      harness.regions.section.clickAction('open-pattern-modal', { patternId: 'security' });

      harness.regions.dialog.clickAction('copy-pattern-snippet', { patternId: 'security' });
      await flushPendingWork();

      expect(harness.clipboard.written).toEqual(['# Checklist PR\n\n- [ ] Check auth <input>\n']);
      expect(harness.notifier.messages()).toEqual(['Brief copied to the clipboard']);
    });

    it('export: copies and downloads the Markdown action plan', async () => {
      const harness = teamViewHarness();
      await harness.openProject();

      harness.regions.section.clickAction('export-action-plan');
      await flushPendingWork();

      expect(harness.clipboard.written[0]).toContain('# Export action plan\n');
      expect(harness.browser.downloads).toEqual([
        {
          fileName: 'team-action-plan.md',
          content: harness.clipboard.written[0],
          mimeType: 'text/markdown;charset=utf-8',
        },
      ]);
      expect(harness.notifier.messages()).toEqual(['Action plan copied and downloaded']);
    });
  });

  describe('Rule: action plan', () => {
    it('export content: lists the project, the bottleneck, the patterns, the silos and the overload', async () => {
      const harness = teamViewHarness();
      await harness.openProject();

      harness.regions.section.clickAction('export-action-plan');
      await flushPendingWork();

      const markdown = harness.clipboard.written[0];
      expect(markdown).toContain('- Project: `/repos/api`');
      expect(markdown).toContain('- Waiting for first review: 18h (44%) — **Bottleneck #1**');
      expect(markdown).toContain(
        '- **Security & input validation gaps** (8, 50%) [checkout] → Generate PR checklist + audit rule',
      );
      expect(markdown).toContain('- `checkout` (Bus factor 1): @claire (90%) — Pair @hugo');
      expect(markdown).toContain('- @claire: 19 (overloaded)');
    });
  });
});
