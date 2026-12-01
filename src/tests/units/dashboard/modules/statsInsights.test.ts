import { describe, expect, it } from 'vitest';

import { renderInsights } from '@/dashboard/modules/statsInsights.js';

function createTranslate() {
  return (key: string, params?: Record<string, string | number>) => {
    if (!params) return key;
    const serialized = Object.entries(params)
      .map(([param, value]) => `${param}=${value}`)
      .join(',');
    return `${key}(${serialized})`;
  };
}

const t = createTranslate();

describe('renderInsights', () => {
  it('groups large figures and signs the change of a trend insight', () => {
    const html = renderInsights(
      {
        isEmpty: false,
        cards: [
          {
            key: 'codeVolume',
            variant: 'substantial',
            facts: { lines: 438852, commits: 3095, averageLines: 628, averageCommits: 4.4 },
          },
          {
            key: 'reviewVolume',
            variant: 'down',
            facts: { recent: 19, previous: 139, changePercent: 86 },
          },
        ],
      },
      t,
      'fr',
    );

    expect(html).toContain(
      'stats.insight.codeVolume.body(lines=438\u202f852,commits=3\u202f095,averageLines=628,averageCommits=4,4)',
    );
    expect(html).toContain(
      'stats.insight.reviewVolume.down(recent=19,previous=139,changePercent=86,change=−86%)',
    );
  });

  it('shows the empty message when no insight qualifies', () => {
    expect(renderInsights({ isEmpty: true, cards: [] }, t, 'en')).toContain('stats.noKeyInsights');
  });

  it('escapes insight facts coming from the server', () => {
    const html = renderInsights(
      {
        isEmpty: false,
        cards: [
          {
            key: 'reviewTime',
            variant: 'rose',
            facts: { recent: '<img src=x>', previous: '3m', changePercent: 20 },
          },
        ],
      },
      t,
      'en',
    );

    expect(html).not.toContain('<img src=x>');
    expect(html).toContain('&lt;img src=x&gt;');
    expect(html).toContain('change=+20%');
  });
});
