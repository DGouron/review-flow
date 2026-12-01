import { describe, expect, it } from 'vitest';

import { renderTeamTab } from '@/dashboard/modules/teamTab.js';
import { TeamIntelligenceFactory } from '@/tests/factories/teamIntelligence.factory.js';

function createTranslate() {
  return (key: string, params?: Record<string, string | number>) => {
    let value = key;
    if (params) {
      for (const [param, replacement] of Object.entries(params)) {
        value = value.replaceAll(`{{${param}}}`, String(replacement));
      }
    }
    return value;
  };
}

describe('renderTeamTab (blameless SPEC-240)', () => {
  const translate = createTranslate();

  it('renders empty state when data is missing or empty', () => {
    expect(renderTeamTab({ isEmpty: true }, translate)).toContain('empty-state');
    expect(renderTeamTab(null, translate)).toContain('team.noData');
  });

  it('renders blameless team intelligence without /10 ratings, level rings, or nicknames', () => {
    const html = renderTeamTab(TeamIntelligenceFactory.create(), translate);

    expect(html).toContain('teamIntel.tab.flow');
    expect(html).toContain('teamIntel.tab.support');
    expect(html).toContain('teamIntel.export');
    expect(html).toContain('claire');
    expect(html).not.toContain('dev-level-ring');
    expect(html).not.toContain('/10');
    expect(html).not.toContain('openDevSheet');
    expect(html).not.toContain('title.sentinel');
  });
});
