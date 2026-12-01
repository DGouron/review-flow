import { afterEach, describe, expect, it } from 'vitest';

import { setLanguage, t } from '@/dashboard/modules/i18n.js';
import { buildTeamViewModel, renderTeamViewHtml } from '@/dashboard/modules/teamView.js';
import { TeamIntelligenceFactory } from '@/tests/factories/teamIntelligence.factory.js';

const NOW = Date.parse('2026-11-30T12:00:00Z');

describe('buildTeamViewModel (SPEC-240)', () => {
  it('defaults to Flux & Blocages tab and maps waiting counters including dormant and SLA breach', () => {
    const queueRows = [
      { id: 'a', lane: 'fix', author: { username: 'claire' }, sla: { state: 'breach' } },
      { id: 'b', lane: 'approve', author: { username: 'claire' }, sla: { state: 'ok' } },
      { id: 'c', lane: 'dormant', author: { username: 'claire' }, sla: null },
    ];

    const model = buildTeamViewModel(TeamIntelligenceFactory.create(), queueRows, NOW);
    expect(model.activeTab).toBe('flow');
    expect(model.members[0]).toMatchObject({
      name: 'claire',
      waiting: { fix: 1, approve: 1, slaBreach: 1, dormant: 1 },
      firstLane: 'fix',
    });
  });

  it('returns empty state when payload is null or marked empty', () => {
    expect(buildTeamViewModel({ isEmpty: true, developers: [] }, [], NOW).isEmpty).toBe(true);
    expect(buildTeamViewModel(null, [], NOW).isEmpty).toBe(true);
  });
});

describe('renderTeamViewHtml (SPEC-240)', () => {
  afterEach(() => setLanguage('en'));

  it('renders Flux & Blocages active by default with zero /10 scores or nicknames', () => {
    setLanguage('fr');
    const html = renderTeamViewHtml(
      buildTeamViewModel(TeamIntelligenceFactory.create(), [], NOW),
      t,
    );

    expect(html).toContain('Flux &amp; Blocages');
    expect(html).toContain(
      'id="team-tab-flow" class="team-tab active" role="tab" aria-selected="true"',
    );
    expect(html).toContain('Goulot n°1');
    expect(html).toContain('data-action="jump-scope" data-scope="checkout"');
    expect(html).toContain('data-action="export-action-plan"');
    expect(html).not.toMatch(/\/\s*10/);
    expect(html).not.toContain('open-developer');
  });

  it('shows exact French empty state when cycle-time has insufficient history', () => {
    setLanguage('fr');
    const payload = TeamIntelligenceFactory.create({
      cycleTime: TeamIntelligenceFactory.createCycleTime({
        completedCount: 2,
        hasEnoughData: false,
        primaryBottleneck: null,
        phases: [],
      }),
    });

    const html = renderTeamViewHtml(buildTeamViewModel(payload, [], NOW), t);
    expect(html).toContain(
      'Pas assez de pull requests terminées sur les 30 derniers jours pour analyser le cycle',
    );
  });

  it('renders Entraide & Charge tab when activeTab is support', () => {
    setLanguage('fr');
    const html = renderTeamViewHtml(
      buildTeamViewModel(TeamIntelligenceFactory.create(), [], NOW, { activeTab: 'support' }),
      t,
    );

    expect(html).toContain(
      'id="team-tab-support" class="team-tab active" role="tab" aria-selected="true"',
    );
    expect(html).toContain('Piste d&#39;entraide');
    expect(html).toContain('data-action="filter-member-sla" data-author="claire"');
  });

  it('renders each waiting counter including dormant as an independent clickable jump button without nested buttons', () => {
    setLanguage('fr');
    const legacyInsights = {
      isEmpty: false,
      developers: [{ developerName: 'carol' }],
      team: { totalReviewCount: 10 },
    };
    const rows = [
      { id: 'a', lane: 'fix', author: { username: 'carol' } },
      { id: 'b', lane: 'dormant', author: { username: 'carol' } },
      { id: 'c', lane: 'dormant', author: { username: 'carol' } },
      { id: 'd', lane: 'parked', author: { username: 'carol' } },
    ];
    const model = buildTeamViewModel(legacyInsights, rows, NOW);
    expect(model.members[0]?.waiting.dormant).toBe(2);

    const html = renderTeamViewHtml(model, t);
    expect(html).toContain('data-action="filter-member" data-author="carol" data-lane="dormant"');
    expect(html).toContain('2 dormantes');
    expect(html).not.toMatch(/<button[^>]*>(?:(?!<\/button>)[\s\S])*<button/);
  });

  it('splits the cycle time into a stacked bar and one card per phase with the bottleneck highlighted', () => {
    setLanguage('fr');
    const html = renderTeamViewHtml(
      buildTeamViewModel(TeamIntelligenceFactory.create(), [], NOW),
      t,
    );

    expect(html).toContain(
      '<div class="team-cycle-segment is-firstReviewWait" style="width: 44%"></div>',
    );
    expect(html).toContain('<article class="team-phase is-firstReviewWait is-bottleneck">');
    expect(html).toContain('1. Attente 1re review (Goulot n°1)');
    expect(html).toContain('18h · 44%');
  });

  it('counts the analysed blocking issues and links each pattern to its pull requests', () => {
    setLanguage('fr');
    const model = buildTeamViewModel(TeamIntelligenceFactory.create(), [], NOW);
    const analysed = model.defectPatterns.reduce((sum, pattern) => sum + pattern.occurrences, 0);

    const html = renderTeamViewHtml(model, t);

    expect(html).toContain(`${analysed} blocages analysés`);
    expect(html).toContain('Voir les PR →');
  });

  it('closes the review load with the dormant pull requests to clean up', () => {
    setLanguage('fr');
    const rows = [{ id: 'a', lane: 'dormant', author: { username: 'carol' } }];

    const html = renderTeamViewHtml(
      buildTeamViewModel(TeamIntelligenceFactory.create(), rows, NOW),
      t,
    );

    expect(html).toContain('<strong>1 PR dormante(s)</strong>');
    expect(html).toContain('Nettoyer les dormantes →');
  });

  it('renders empty state card when model is empty', () => {
    expect(renderTeamViewHtml(buildTeamViewModel({ isEmpty: true }, [], NOW), t)).toContain(
      'team-empty',
    );
  });
});
