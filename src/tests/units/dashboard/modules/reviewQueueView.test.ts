import { afterEach, describe, expect, it } from 'vitest';

import { setLanguage, t } from '@/dashboard/modules/i18n.js';
import { buildReviewQueueModel } from '@/dashboard/modules/reviewQueue.js';
import {
  approvalUrlOf,
  formatIdleAge,
  renderReviewQueueHtml,
} from '@/dashboard/modules/reviewQueueView.js';

const NOW = Date.parse('2026-11-26T12:00:00Z');
const DAY = 24 * 60 * 60 * 1000;

function daysAgo(days: number): string {
  return new Date(NOW - days * DAY).toISOString();
}

function trackedMr(overrides: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    id: 'github-org/app-21',
    mrNumber: 21,
    title: 'feat(queue): sort <by> actor',
    url: 'https://github.com/org/app/pull/21',
    project: 'org/app',
    platform: 'github',
    author: { username: 'carol', displayName: null },
    openThreads: 0,
    totalThreads: 2,
    totalWarnings: 0,
    createdAt: daysAgo(3),
    lastReviewAt: daysAgo(2),
    reviews: [{ type: 'review', verdict: 'ready', grade: 'B' }],
    ...overrides,
  };
}

function modelFor(input: Record<string, unknown>) {
  return buildReviewQueueModel({
    pendingFix: [],
    pendingApproval: [],
    activeJobs: [],
    projectAliases: ['org/app'],
    nowMs: NOW,
    activeLane: 'approve',
    authorFilter: null,
    ...input,
  });
}

describe('formatIdleAge', () => {
  afterEach(() => setLanguage('en'));

  it('reads recent activity in days and old activity in months', () => {
    setLanguage('fr');

    expect(formatIdleAge(0, t)).toBe("aujourd'hui");
    expect(formatIdleAge(1, t)).toBe('hier');
    expect(formatIdleAge(12, t)).toBe('il y a 12 j');
    expect(formatIdleAge(95, t)).toBe('inactive depuis 3 mois');
  });
});

describe('approvalUrlOf', () => {
  it('points a GitHub pull request to its files page, where approval happens', () => {
    expect(approvalUrlOf('https://github.com/org/app/pull/21', '#')).toBe(
      'https://github.com/org/app/pull/21/files',
    );
  });

  it('keeps a GitLab merge request url and drops unsafe urls', () => {
    expect(approvalUrlOf('https://gitlab.com/org/app/-/merge_requests/3', '!')).toBe(
      'https://gitlab.com/org/app/-/merge_requests/3',
    );
    expect(approvalUrlOf('javascript:alert(1)', '#')).toBe('#');
  });
});

describe('renderReviewQueueHtml', () => {
  afterEach(() => setLanguage('en'));

  it('renders one tab per actor with its count, as the only row of counters', () => {
    const html = renderReviewQueueHtml(modelFor({ pendingApproval: [trackedMr()] }), t);

    expect(html.match(/class="queue-tab( is-active)?"/g)).toHaveLength(7);
    expect(html).toContain(
      '<span class="queue-tab-label">To approve</span><span class="queue-tab-actor">by you</span><span class="count">1</span>',
    );
    expect(html).toContain('by author');
  });

  it('puts the breach toggle of the active lane next to the tabs', () => {
    const html = renderReviewQueueHtml(
      modelFor({
        reviewSla: { targetHours: 24, warningPercent: 75 },
        pendingApproval: [trackedMr({ createdAt: daysAgo(3), lastReviewAt: daysAgo(2) })],
      }),
      t,
    );

    expect(html).toMatch(
      /<div class="queue-head">.*<\/nav><button type="button" class="queue-sla-toggle has-breaches" data-action="toggle-sla-breach" aria-pressed="false" aria-label="Over SLA"/s,
    );
    expect(html).toContain('<span class="mono">1 over SLA</span>');
  });

  it('names the lane, its actor and the SLA target above the toolbar', () => {
    const html = renderReviewQueueHtml(modelFor({ pendingApproval: [trackedMr()] }), t);

    expect(html).toContain('<strong>To approve</strong> (by you) — ');
    expect(html).toContain('SLA target: 24h · warning 75%');
  });

  it('shows thread counts, the wait and the page range the way the triage reads them', () => {
    const html = renderReviewQueueHtml(modelFor({ pendingApproval: [trackedMr()] }), t);

    expect(html).toContain('<span class="queue-threads mono tone-ok">0/2</span>');
    expect(html).toContain('<span class="sla-indicator-label mono">+1d</span>');
    expect(html).toContain('1 PR · 1–1');
    expect(html).toContain('>1/1<');
  });

  it('keeps dormant and parked rows out of the SLA and says how long they idle', () => {
    setLanguage('fr');
    const html = renderReviewQueueHtml(
      modelFor({
        activeLane: 'dormant',
        pendingApproval: [trackedMr({ createdAt: daysAgo(60), lastReviewAt: daysAgo(45) })],
      }),
      t,
    );

    expect(html).toContain('Hors SLA · 2 mois');
  });

  it('confirms or dismisses a review waiting for a semi-auto confirmation from its row', () => {
    const html = renderReviewQueueHtml(
      modelFor({
        activeLane: 'pending',
        pendingReviews: [
          {
            identifier: 'p-1',
            mrNumber: 40,
            title: 'feat(cart): split basket',
            platform: 'github',
            projectPath: 'org/app',
            mrUrl: 'https://github.com/org/app/pull/40',
            createdAt: daysAgo(0),
          },
        ],
      }),
      t,
    );

    expect(html).toContain('data-action="confirm-pending" data-pending-id="p-1"');
    expect(html).toContain('data-action="dismiss-pending" data-pending-id="p-1"');
    expect(html).toContain('Confirmation needed');
  });

  it('force-launches a merge request blocked for its size from its row', () => {
    const html = renderReviewQueueHtml(
      modelFor({
        activeLane: 'oversized',
        projectPath: '/repos/app',
        sizeBlocks: [
          {
            mrId: 'big',
            mrNumber: 7,
            title: 'feat(catalog): import everything',
            url: 'https://github.com/org/app/pull/7',
            platform: 'github',
            author: null,
            projectPath: '/repos/app',
            countedLines: 1840,
            budget: 1200,
            blockedAt: daysAgo(0),
          },
        ],
      }),
      t,
    );

    expect(html).toContain('data-action="force-launch" data-mr-id="big"');
    expect(html).toContain('+1840L / 1200L budget');
  });

  it('escapes the title and shows the grade instead of any score', () => {
    const html = renderReviewQueueHtml(modelFor({ pendingApproval: [trackedMr()] }), t);

    expect(html).toContain('Sort &lt;by&gt; actor');
    expect(html).toContain('>B</span>');
    expect(html).not.toMatch(/\/10/);
  });

  it('puts the approve action on the row, linked to the review page', () => {
    const html = renderReviewQueueHtml(modelFor({ pendingApproval: [trackedMr()] }), t);

    expect(html).toContain('href="https://github.com/org/app/pull/21/files"');
    expect(html).toContain('data-action="approve"');
  });

  it('offers the follow-up on rows waiting for the author', () => {
    const html = renderReviewQueueHtml(
      modelFor({ activeLane: 'fix', pendingFix: [trackedMr({ openThreads: 1 })] }),
      t,
    );

    expect(html).toContain('data-action="followup" data-mr-id="github-org/app-21"');
  });

  it('asks for a confirmation before nudging every dormant author', () => {
    const model = modelFor({
      activeLane: 'dormant',
      pendingApproval: [trackedMr({ createdAt: daysAgo(80), lastReviewAt: daysAgo(60) })],
    });

    expect(renderReviewQueueHtml(model, t)).toContain('Nudge the authors');
    expect(renderReviewQueueHtml(model, t, { armedNudge: 'all' })).toContain(
      'Confirm: nudge 1 pull request(s)',
    );
  });

  it('lists the authors in the toolbar select and marks the active one', () => {
    const html = renderReviewQueueHtml(
      modelFor({ pendingApproval: [trackedMr()], authorFilter: 'carol' }),
      t,
    );

    expect(html).toContain('data-action="queue-author"');
    expect(html).toContain('<option value="carol" selected>@carol (1)</option>');
    expect(html).toContain('<option value="">Author: Everyone (1)</option>');
  });

  it('keeps the thread synchronisation at hand above the rows', () => {
    const html = renderReviewQueueHtml(modelFor({ pendingApproval: [trackedMr()] }), t);

    expect(html).toContain('data-action="sync-threads"');
  });

  it('puts an Explain button on every row, busy while the brief is being written', () => {
    const model = modelFor({ pendingApproval: [trackedMr()] });

    expect(renderReviewQueueHtml(model, t)).toContain(
      'data-action="explain" data-mr-id="github-org/app-21" aria-label="Explain pull request #21"',
    );
    expect(
      renderReviewQueueHtml(model, t, { briefStatusById: { 'github-org/app-21': 'loading' } }),
    ).toContain('aria-busy="true"');
  });

  it('marks the selected row', () => {
    const html = renderReviewQueueHtml(modelFor({ pendingApproval: [trackedMr()] }), t, {
      selectedId: 'github-org/app-21',
    });

    expect(html).toContain('queue-row is-selected');
  });

  it('says when the lane is empty, or still loading', () => {
    expect(renderReviewQueueHtml(modelFor({}), t)).toContain('No pull request in this queue');
    expect(renderReviewQueueHtml(modelFor({}), t, { isLoading: true })).toContain(
      'Loading the queue',
    );
  });

  it('offers to cancel a running review from its row', () => {
    const html = renderReviewQueueHtml(
      modelFor({
        activeLane: 'review',
        activeJobs: [
          {
            id: 'github:org/app:9',
            mrNumber: 9,
            project: 'org/app',
            status: 'running',
            title: 'x',
          },
        ],
      }),
      t,
    );

    expect(html).toContain('data-action="cancel" data-job-id="github:org/app:9"');
  });

  it('spins the grade cell of a review in progress instead of showing a grade', () => {
    const html = renderReviewQueueHtml(
      modelFor({
        activeLane: 'review',
        activeJobs: [
          {
            id: 'github:org/app:9',
            mrNumber: 9,
            project: 'org/app',
            status: 'running',
            title: 'x',
          },
        ],
      }),
      t,
    );

    expect(html).toContain('<span class="grade grade-running"');
    expect(html).toContain('<i data-lucide="loader-circle" class="spinning"></i>');
  });

  it('uses dynamic dormantThresholdDays in lane tab and context text', () => {
    setLanguage('fr');
    const html = renderReviewQueueHtml(
      modelFor({ activeLane: 'dormant', dormantThresholdDays: 14 }),
      t,
    );

    expect(html).toContain('+ de 14 j');
    expect(html).toContain('plus de 14 jours');
  });

  it('renders dormant concentration banner in Dormantes with filter, park-author, and close triggers', () => {
    setLanguage('fr');
    const thomasMrs = Array.from({ length: 6 }, (_, index) =>
      trackedMr({
        id: `github-org/app-${400 + index}`,
        mrNumber: 400 + index,
        author: { username: 'thomas', displayName: 'Thomas' },
        createdAt: daysAgo(60),
        lastReviewAt: daysAgo(45),
      }),
    );

    const html = renderReviewQueueHtml(
      modelFor({ activeLane: 'dormant', pendingApproval: thomasMrs }),
      t,
    );

    expect(html).toContain('queue-concentration-banner');
    expect(html).toContain('data-action="author" data-author="thomas"');
    expect(html).toContain('data-action="park-author" data-author="thomas"');
    expect(html).toContain('data-action="open-close-dormant" data-author="thomas"');
    expect(html).toContain('Fermer sur GitHub');
  });

  it('renders row checkboxes, bulk selection bar, and park/unpark row buttons', () => {
    setLanguage('fr');
    const dormantModel = modelFor({
      activeLane: 'dormant',
      pendingApproval: [trackedMr({ createdAt: daysAgo(60), lastReviewAt: daysAgo(45) })],
    });
    const dormantHtml = renderReviewQueueHtml(dormantModel, t, {
      selectedIds: ['github-org/app-21'],
    });

    expect(dormantHtml).toContain('data-action="toggle-select" data-mr-id="github-org/app-21"');
    expect(dormantHtml).toContain('data-action="park" data-mr-id="github-org/app-21"');
    expect(dormantHtml).toContain('data-action="bulk-park"');
    expect(dormantHtml).toContain('data-action="open-close-selected"');

    const parkedModel = modelFor({
      activeLane: 'parked',
      parked: [trackedMr({ parkedAt: daysAgo(1) })],
    });
    const parkedHtml = renderReviewQueueHtml(parkedModel, t, {
      selectedIds: ['github-org/app-21'],
    });

    expect(parkedHtml).toContain('data-action="unpark" data-mr-id="github-org/app-21"');
    expect(parkedHtml).toContain('data-action="bulk-unpark"');
  });
});
