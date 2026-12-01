import { describe, expect, it } from 'vitest';

import { formatStatNumber, renderStatsPageHtml } from '@/dashboard/modules/statsPage.js';

function createTranslate() {
  return (key: string, params?: Record<string, string | number>) => {
    if (!params) return key;
    const serialized = Object.entries(params)
      .map(([param, value]) => `${param}=${value}`)
      .join(',');
    return `${key}(${serialized})`;
  };
}

function createData(overrides = {}) {
  return {
    summary: {
      totalReviews: 1200,
      readyRate: '62%',
      grades: { A: 30, B: 50, C: 15, D: 5, E: 0 },
      totalTime: '12h 30m',
      averageTime: '7m',
      totalBlocking: 12,
      totalWarnings: 30,
      bugsDetected: 42,
      totalCommits: 312,
      totalAdditions: 8400,
      totalDeletions: 2100,
      averageCommits: '3.1',
      averageAdditions: '84.0',
      averageDeletions: '21.0',
      totalLinesReviewed: 10500,
      trend: { readiness: 'up', blocking: 'stable' },
    },
    stats: { reviews: [{ assignedBy: 'alice', verdict: 'ready', grade: 'B' }] },
    analyticsHeader: { isEmpty: false, reviewsPerMonth: [] },
    bugsByCategory: {
      isEmpty: false,
      bars: [
        { categoryKey: 'logic', label: 'Logic', count: 20 },
        { categoryKey: 'security', label: 'Security', count: 5 },
        { categoryKey: 'style', label: 'Style', count: 0 },
      ],
    },
    keyInsights: {
      isEmpty: false,
      cards: [{ title: 'Logic is the most common finding', body: '20 of 42 findings' }],
    },
    ...overrides,
  };
}

function createSummary(overrides = {}) {
  return { ...createData().summary, ...overrides };
}

describe('formatStatNumber', () => {
  it('groups thousands with a narrow no-break space', () => {
    expect(formatStatNumber(253962)).toBe('253 962');
  });

  it('keeps small numbers untouched', () => {
    expect(formatStatNumber(42)).toBe('42');
  });

  it('renders missing values as a dash', () => {
    expect(formatStatNumber(null)).toBe('—');
  });
});

describe('renderStatsPageHtml', () => {
  const t = createTranslate();

  it('renders an empty state when summary is missing', () => {
    const html = renderStatsPageHtml({ summary: null }, t);

    expect(html).toContain('empty.statsNoData');
  });

  it('titles the view and states the review period under it', () => {
    const html = renderStatsPageHtml(
      createData({
        summary: createSummary({ period: { from: '12 Feb 2024', to: '23 Jun 2024', days: 132 } }),
      }),
      t,
    );

    expect(html).toContain('<h2 class="view-title">section.stats</h2>');
    expect(html).toContain('stats.period(from=12 Feb 2024,to=23 Jun 2024,days=132)');
  });

  it('omits the period line when the summary has no period', () => {
    const html = renderStatsPageHtml(createData(), t);

    expect(html).not.toContain('stats.period');
  });

  it('shows the headline KPIs with grouped values', () => {
    const html = renderStatsPageHtml(createData(), t);

    expect(html).toMatch(/stats\.kpi\.prsReviewed[\s\S]*?1 200/);
    expect(html).toMatch(/stats\.readyRate[\s\S]*?62%/);
    expect(html).toMatch(/stats\.kpi\.bugsCaught[\s\S]*?42/);
    expect(html).toMatch(/stats\.averageTime[\s\S]*?7m/);
    expect(html).toMatch(/stats\.kpi\.linesReviewed[\s\S]*?10 500/);
  });

  it('explains each KPI with a supporting figure', () => {
    const html = renderStatsPageHtml(createData(), t);

    expect(html).toContain('stats.kpiMeta.commits(count=312)');
    expect(html).toContain('stats.kpiMeta.gradedAOrB(count=80)');
    expect(html).toContain('stats.kpiMeta.findings(blocking=12,warnings=30)');
    expect(html).toContain('stats.kpiMeta.totalTime(time=12h 30m)');
    expect(html).toContain('+8 400 / −2 100');
  });

  it('flags a rising readiness as good news and rising blockers as bad news', () => {
    const html = renderStatsPageHtml(
      createData({ summary: createSummary({ trend: { readiness: 'up', blocking: 'up' } }) }),
      t,
    );

    expect(html).toContain('class="stats-trend is-good"');
    expect(html).toContain('class="stats-trend is-bad"');
    expect(html).toContain('<span class="sr-only">stats.trend.up</span>');
  });

  it('shows no trend badge when the trend is stable', () => {
    const html = renderStatsPageHtml(
      createData({
        summary: createSummary({ trend: { readiness: 'stable', blocking: 'stable' } }),
      }),
      t,
    );

    expect(html).not.toContain('stats-trend');
  });

  it('keeps every chart canvas the page draws, each described for assistive tech', () => {
    const html = renderStatsPageHtml(createData(), t);

    for (const [id, labelKey] of [
      ['stats-activity', 'stats.reviewActivity'],
      ['stats-reviews-per-month', 'stats.reviewsPerMonth'],
      ['stats-score-trend', 'stats.scoreTrend'],
    ]) {
      expect(html).toContain(
        `<canvas id="${id}" class="stats-canvas" role="img" aria-label="${labelKey}"></canvas>`,
      );
    }
  });

  it('includes the grade and bug category bars', () => {
    const html = renderStatsPageHtml(createData(), t);

    expect(html).toContain('stats-grade-row is-A');
    expect(html).toContain('stats.category.logic');
  });

  it('builds the developer filter from the reviews with the active chip pressed', () => {
    const html = renderStatsPageHtml(createData(), t);

    expect(html).toContain(
      '<button type="button" class="stats-chip is-active" aria-pressed="true" data-dev="all" onclick="filterScoreTrend(\'all\')">stats.allDevs</button>',
    );
    expect(html).toContain('data-dev="alice"');
    expect(html).toContain('aria-pressed="false"');
  });

  it('breaks down the code volume with net lines and the add/delete ratio', () => {
    const html = renderStatsPageHtml(createData(), t);

    expect(html).toMatch(/stats\.commits[\s\S]*?312[\s\S]*?~3\.1\/MR/);
    expect(html).toMatch(/stats\.netLines[\s\S]*?6 300/);
    expect(html).toContain('<span class="stats-ratio-add" style="width:80%"></span>');
    expect(html).toContain('<span class="sr-only">80% additions, 20% deletions</span>');
  });

  it('lists the key insights in their own card', () => {
    const html = renderStatsPageHtml(createData(), t);

    expect(html).toContain('stats.keyInsights');
    expect(html).toContain('Logic is the most common finding');
    expect(html).toContain('20 of 42 findings');
  });

  it('escapes insight text coming from the server', () => {
    const html = renderStatsPageHtml(
      createData({
        keyInsights: { isEmpty: false, cards: [{ title: '<img src=x>', body: 'ok' }] },
      }),
      t,
    );

    expect(html).not.toContain('<img src=x>');
    expect(html).toContain('&lt;img src=x&gt;');
  });

  it('falls back to an empty insights message', () => {
    const html = renderStatsPageHtml(createData({ keyInsights: null }), t);

    expect(html).toContain('stats.noKeyInsights');
  });
});
