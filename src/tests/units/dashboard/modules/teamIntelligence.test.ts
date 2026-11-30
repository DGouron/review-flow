import { afterEach, describe, expect, it } from 'vitest';

import { setLanguage, t } from '@/dashboard/modules/i18n.js';
import {
  buildTeamActionPlanMarkdown,
  buildTeamViewModel,
  DEFAULT_TEAM_TAB,
  renderPreventiveActionModalHtml,
  TEAM_TABS,
} from '@/dashboard/modules/teamIntelligence.js';
import { TeamIntelligenceFactory } from '@/tests/factories/teamIntelligence.factory.js';

describe('teamIntelligence dashboard module', () => {
  afterEach(() => setLanguage('en'));

  it('defaults to flow tab and computes blameless contributor cards with support tips', () => {
    const payload = TeamIntelligenceFactory.create();
    const queueRows = [
      { lane: 'fix', author: { username: 'claire' }, sla: { state: 'breach' } },
      { lane: 'dormant', author: { username: 'hugo' }, sla: null },
    ];

    const model = buildTeamViewModel(payload, queueRows, Date.now());
    expect(TEAM_TABS).toEqual(['flow', 'support']);
    expect(model.activeTab).toBe(DEFAULT_TEAM_TAB);
    expect(model.dormantCount).toBe(1);
    expect(model.slaBreachCount).toBe(1);
    expect(model.members[0]).toMatchObject({
      name: 'claire',
      isOverloaded: true,
      waiting: { fix: 1, approve: 0, slaBreach: 1, dormant: 0 },
      supportSuggestion: { key: 'teamIntel.support.overload', params: {} },
    });
  });

  it('exports Markdown action plan with cycle time, defect patterns, silos, overload, and dormant callout', () => {
    setLanguage('fr');
    const model = buildTeamViewModel(
      TeamIntelligenceFactory.create(),
      [{ lane: 'dormant', author: { username: 'hugo' } }],
      Date.now(),
    );

    const markdown = buildTeamActionPlanMarkdown(model, t);
    expect(markdown).toContain('Goulot n°1');
    expect(markdown).toContain('checkout');
    expect(markdown).toContain('surchargé');
    expect(markdown).toContain('dormante');
  });

  it('renders escaped snippet confirmation modal for snippet preventive actions', () => {
    setLanguage('fr');
    const pattern = TeamIntelligenceFactory.createDefectPattern({
      preventiveAction: {
        type: 'snippet',
        kind: 'checklist',
        labelKey: 'teamIntel.action.checklist',
        targetRelativePath: '.claude/rules/security.md',
        snippet: '# <script>alert(1)</script>',
      },
    });

    const html = renderPreventiveActionModalHtml(pattern, t);
    expect(html).not.toContain('<script>');
    expect(html).toContain('Appliquer au dépôt');
    expect(html).toContain('data-action="confirm-apply-pattern"');
  });
});
