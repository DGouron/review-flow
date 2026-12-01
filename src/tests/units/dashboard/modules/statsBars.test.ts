import { describe, expect, it } from 'vitest';

import { percentOf, renderCategoryBars, renderGradeBars } from '@/dashboard/modules/statsBars.js';

const t = (key: string) => key;

describe('percentOf', () => {
  it('rounds the share of the whole', () => {
    expect(percentOf(1, 3)).toBe(33);
  });

  it('returns zero when the whole is empty', () => {
    expect(percentOf(0, 0)).toBe(0);
  });
});

describe('renderGradeBars', () => {
  it('draws one proportional bar per grade, A first', () => {
    const html = renderGradeBars({ A: 30, B: 50, C: 15, D: 5, E: 0 });

    expect(html).toMatch(
      /stats-grade-row is-A[\s\S]*?style="width:30%"[\s\S]*?>30<[\s\S]*?stats-grade-row is-B[\s\S]*?style="width:50%"/,
    );
    expect(html).toContain('stats-grade-row is-E');
  });

  it('treats a missing grade as zero', () => {
    const html = renderGradeBars({ A: 2 });

    expect(html).toMatch(/stats-grade-row is-D[\s\S]*?style="width:0%"[\s\S]*?>0</);
  });
});

describe('renderCategoryBars', () => {
  const bugsByCategory = {
    isEmpty: false,
    bars: [
      { categoryKey: 'logic', count: 20 },
      { categoryKey: 'security', count: 5 },
    ],
  };

  it('draws bugs per category relative to the most frequent one, translated', () => {
    const html = renderCategoryBars(bugsByCategory, t);

    expect(html).toMatch(/stats\.category\.logic[\s\S]*?style="width:100%"[\s\S]*?>20</);
    expect(html).toMatch(/stats\.category\.security[\s\S]*?style="width:25%"[\s\S]*?>5</);
  });

  it('says so when no category has been recorded yet', () => {
    expect(renderCategoryBars({ isEmpty: true, bars: [] }, t)).toContain('stats.noCategoryData');
  });

  it('says so when the category data is missing', () => {
    expect(renderCategoryBars(null, t)).toContain('stats.noCategoryData');
  });
});
