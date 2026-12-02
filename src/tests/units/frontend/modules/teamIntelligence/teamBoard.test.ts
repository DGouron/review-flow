import { describe, expect, it } from 'vitest';

import type { TeamIntelligence } from '@/frontend/modules/teamIntelligence/entities/teamIntelligence.js';
import type { TeamTab } from '@/frontend/modules/teamIntelligence/entities/teamViewState.js';
import { TeamContentPresenter } from '@/frontend/modules/teamIntelligence/interface-adapters/presenters/teamContent.presenter.js';
import { TeamFlowPresenter } from '@/frontend/modules/teamIntelligence/interface-adapters/presenters/teamFlow.presenter.js';
import { TeamSupportPresenter } from '@/frontend/modules/teamIntelligence/interface-adapters/presenters/teamSupport.presenter.js';
import type { TeamContentViewModel } from '@/frontend/modules/teamIntelligence/interface-adapters/viewModels/teamContent.viewModel.js';
import { teamIntelligenceTranslations } from '@/frontend/modules/teamIntelligence/teamIntelligence.translations.js';
import { BuildTeamBoardUseCase } from '@/frontend/modules/teamIntelligence/usecases/buildTeamBoard.usecase.js';
import type { Language } from '@/frontend/shared/foundation/translator.js';
import { DictionaryTranslator } from '@/frontend/shared/foundation/translator.js';
import type { ReviewQueueRowSummary } from '@/frontend/shared/shell/reviewQueueRows.js';
import { ReviewQueueRowSummaryBuilder } from '@/tests/builders/frontend/reviewQueueRowSummary.builder.js';
import { TeamIntelligenceBuilder } from '@/tests/builders/frontend/teamIntelligence.builder.js';

const row = () => new ReviewQueueRowSummaryBuilder();

function presentBoard(
  intelligence: TeamIntelligence,
  options: {
    readonly rows?: readonly ReviewQueueRowSummary[];
    readonly tab?: TeamTab;
    readonly language?: Language;
  } = {},
): TeamContentViewModel {
  const translator = new DictionaryTranslator(options.language ?? 'en', [
    teamIntelligenceTranslations,
  ]);
  const presenter = new TeamContentPresenter(
    translator,
    new TeamFlowPresenter(translator),
    new TeamSupportPresenter(translator),
  );
  const board = new BuildTeamBoardUseCase().execute({
    intelligence,
    queueRows: options.rows ?? [],
  });
  return presenter.present({ kind: 'board', board, activeTab: options.tab ?? 'flow' });
}

function boardOf(viewModel: TeamContentViewModel) {
  if (viewModel.kind !== 'board') throw new Error(`Expected a board, got ${viewModel.kind}`);
  return viewModel;
}

describe('team board', () => {
  it('opens on the flow tab with the toolbar labels', () => {
    const board = boardOf(presentBoard(new TeamIntelligenceBuilder().build()));

    expect(board.tabsLabel).toBe('Team intelligence sections');
    expect(board.exportLabel).toBe('Export action plan');
    expect(board.tabs).toEqual([
      {
        id: 'team-tab-flow',
        tab: 'flow',
        panelId: 'team-panel-flow',
        className: 'team-tab active',
        ariaSelected: 'true',
        label: 'Flow & Bottlenecks',
      },
      {
        id: 'team-tab-support',
        tab: 'support',
        panelId: 'team-panel-support',
        className: 'team-tab',
        ariaSelected: 'false',
        label: 'Support & Load',
      },
    ]);
    expect([board.flowPanelHidden, board.supportPanelHidden]).toEqual([false, true]);
  });

  it('shows the support panel on the support tab', () => {
    const board = boardOf(presentBoard(new TeamIntelligenceBuilder().build(), { tab: 'support' }));

    expect(board.tabs.map((tab) => tab.className)).toEqual(['team-tab', 'team-tab active']);
    expect([board.flowPanelHidden, board.supportPanelHidden]).toEqual([true, false]);
  });

  describe('cycle time', () => {
    it('splits the cycle into segments and phase cards, the bottleneck highlighted (fr)', () => {
      const rows = [row().breachingSla().build(), row().inLane('dormant').breachingSla().build()];

      const { cycle } = boardOf(
        presentBoard(new TeamIntelligenceBuilder().build(), { rows, language: 'fr' }),
      ).flow;

      expect(cycle).toEqual({
        kind: 'breakdown',
        ariaLabel: 'Décomposition du temps de cycle (30 jours)',
        head: {
          title: "Où l'équipe perd du temps (cycle moyen : 41h · cible SLA : 24h)",
          subtitle:
            'Décomposition réelle du temps entre ouverture de PR et merge sur les 30 derniers jours.',
        },
        jumpLabel: 'Traiter les 1 PR hors SLA →',
        segments: [
          { className: 'team-cycle-segment is-firstReviewWait', widthStyle: 'width: 44%' },
          { className: 'team-cycle-segment is-fixRounds', widthStyle: 'width: 34%' },
          { className: 'team-cycle-segment is-finalApprovalWait', widthStyle: 'width: 22%' },
        ],
        phases: [
          {
            className: 'team-phase is-firstReviewWait is-bottleneck',
            title: '1. Attente 1re review (Goulot n°1)',
            value: '18h · 44%',
            hint: "De l'ouverture de la PR jusqu'au premier passage de review.",
          },
          {
            className: 'team-phase is-fixRounds',
            title: '2. Allers-retours corrections',
            value: '14h · 34%',
            hint: 'Cycles correction → nouvelle review avant le feu vert.',
          },
          {
            className: 'team-phase is-finalApprovalWait',
            title: '3. Attente approbation finale',
            value: '9h · 22%',
            hint: 'PR déjà au vert, en attente du clic final dans À approuver.',
          },
        ],
      });
    });

    it('says there is not enough history without a breakdown', () => {
      const insufficient = {
        kind: 'insufficient',
        ariaLabel: 'Cycle-time breakdown (30 days)',
        head: { title: 'Cycle-time breakdown (30 days)', subtitle: null },
        emptyText: 'Not enough completed pull requests in the last 30 days to analyze cycle time',
      };

      expect(
        boardOf(presentBoard(new TeamIntelligenceBuilder().withNotEnoughCycleData().build())).flow
          .cycle,
      ).toEqual(insufficient);
      expect(
        boardOf(presentBoard(new TeamIntelligenceBuilder().withoutCycleTime().build())).flow.cycle,
      ).toEqual(insufficient);
    });
  });

  describe('defect patterns', () => {
    it('counts the analysed issues and words each pattern with its action', () => {
      const { patterns } = boardOf(
        presentBoard(new TeamIntelligenceBuilder().withOversizedPattern().build()),
      ).flow;

      expect(patterns.kind === 'list' && patterns.analysedLabel).toBe(
        '12 blocking issues analysed',
      );
      expect(patterns.kind === 'list' && patterns.patterns).toEqual([
        {
          className: 'team-pattern',
          title: 'Security & input validation gaps',
          figures: '8 · 50%',
          impact: '+1.5 fix round(s) avg',
          scopes: ['checkout'],
          trendClassName: 'team-trend mono trend-rising',
          trendLabel: '↑ Rising',
          action: {
            kind: 'preview',
            patternId: 'security',
            label: 'Generate PR checklist + audit rule',
          },
          seePullRequests: { scope: 'checkout', label: 'See the PRs →' },
        },
        {
          className: 'team-pattern',
          title: 'Oversized pull requests (> 600 lines)',
          figures: '4 · 25%',
          impact: '+2 fix round(s) avg',
          scopes: [],
          trendClassName: 'team-trend mono trend-stable',
          trendLabel: '→ Stable',
          action: {
            kind: 'budget',
            patternId: 'oversized-pr',
            maxDiffLines: '600',
            label: 'Set project budget to 600 lines',
          },
          seePullRequests: null,
        },
      ]);
      expect(patterns.head).toEqual({
        title: 'Why our PRs get blocked — recurring patterns (30 d)',
        subtitle:
          'Aggregated from the AI audits: turn every repeated defect into a lasting team rule.',
      });
    });

    it('marks an applied pattern and falls back on the stable arrow for an unknown trend', () => {
      const pattern = new TeamIntelligenceBuilder().build().defectPatterns[0];
      const intelligence = new TeamIntelligenceBuilder()
        .withDefectPatterns(pattern ? [{ ...pattern, applied: true, trend: 'erratic' }] : [])
        .build();

      const { patterns } = boardOf(presentBoard(intelligence)).flow;

      expect(patterns.kind === 'list' && patterns.patterns[0]).toMatchObject({
        className: 'team-pattern is-applied',
        trendClassName: 'team-trend mono trend-erratic',
        trendLabel: '→ teamIntelligence.trend.erratic',
        action: { kind: 'applied', label: 'Applied' },
      });
    });

    it('says when no pattern recurs', () => {
      const { patterns } = boardOf(
        presentBoard(new TeamIntelligenceBuilder().withoutDefectPatterns().build()),
      ).flow;

      expect(patterns).toMatchObject({
        kind: 'empty',
        ariaLabel: 'Recurring blocking defect patterns (30 days)',
        emptyText: 'No recurring blocking pattern detected over the last 30 days.',
      });
    });
  });

  describe('knowledge silos', () => {
    it('offers to pair the suggested co-reviewer on an at-risk scope', () => {
      const { silos } = boardOf(presentBoard(new TeamIntelligenceBuilder().build())).flow;

      expect(silos.kind === 'list' && silos.silos).toEqual([
        {
          className: 'team-silo is-risk',
          scope: 'checkout',
          busFactorClassName: 'team-pill mono is-warn',
          busFactorLabel: 'Bus factor 1',
          ownerLabel: '@claire covers 90% of 10 reviews',
          action: { kind: 'pair', scope: 'checkout', coReviewer: 'hugo', label: 'Pair @hugo' },
        },
      ]);
    });

    it('shows an active pairing, raising the bus factor, as an unpair button', () => {
      const intelligence = new TeamIntelligenceBuilder()
        .withKnowledgeSilo({ hasActivePairing: true, pairedCoReviewer: 'hugo' })
        .build();

      const { silos } = boardOf(presentBoard(intelligence)).flow;

      expect(silos.kind === 'list' && silos.silos[0]).toMatchObject({
        className: 'team-silo',
        busFactorClassName: 'team-pill mono is-ok',
        busFactorLabel: 'Bus factor 2',
        action: {
          kind: 'unpair',
          scope: 'checkout',
          label: 'Active co-reviewer: @hugo',
          title: 'Remove pairing',
        },
      });
    });

    it('has no action without a suggestion, and an empty text without silos', () => {
      const lonely = new TeamIntelligenceBuilder()
        .withKnowledgeSilo({ suggestedCoReviewer: null })
        .build();

      const withoutSuggestion = boardOf(presentBoard(lonely)).flow.silos;
      const withoutSilos = boardOf(
        presentBoard(new TeamIntelligenceBuilder().withoutKnowledgeSilos().build()),
      ).flow.silos;

      expect(withoutSuggestion.kind === 'list' && withoutSuggestion.silos[0]?.action).toEqual({
        kind: 'none',
      });
      expect(withoutSilos).toMatchObject({
        kind: 'empty',
        emptyText: 'No bus-factor-1 knowledge silo detected on active scopes.',
      });
    });
  });

  describe('review load', () => {
    it('draws one bar per reviewer relative to the busiest, overloaded ones flagged', () => {
      const intelligence = new TeamIntelligenceBuilder()
        .withReviewers([
          { username: 'claire', reviewsLast7Days: 19, isOverloaded: true },
          { username: 'hugo', reviewsLast7Days: 6, isOverloaded: false },
          { username: 'lea', reviewsLast7Days: 0, isOverloaded: false },
        ])
        .build();

      const { load } = boardOf(presentBoard(intelligence)).flow;

      expect(load.medianLabel).toBe('Team median: 6 reviews');
      expect(load.body).toEqual({
        kind: 'bars',
        bars: [
          {
            username: '@claire',
            labelClassName: 'is-overloaded',
            label: '19 reviews · overloaded',
            barClassName: 'is-overloaded',
            widthStyle: 'width: 100%',
          },
          {
            username: '@hugo',
            labelClassName: 'team-meta',
            label: '6 reviews',
            barClassName: '',
            widthStyle: 'width: 32%',
          },
          {
            username: '@lea',
            labelClassName: 'team-meta',
            label: '0 reviews',
            barClassName: '',
            widthStyle: 'width: 4%',
          },
        ],
      });
      expect(load.dormant).toBeNull();
    });

    it('says when nobody reviewed and closes with the dormant pull requests to clean up (fr)', () => {
      const { load } = boardOf(
        presentBoard(new TeamIntelligenceBuilder().withReviewers([]).build(), {
          rows: [row().inLane('dormant').build()],
          language: 'fr',
        }),
      ).flow;

      expect(load.medianLabel).toBeNull();
      expect(load.body).toEqual({
        kind: 'empty',
        emptyText: 'Aucune review terminée sur les 7 derniers jours.',
      });
      expect(load.dormant).toEqual({
        countLabel: '1 PR dormante(s)',
        jumpLabel: 'Nettoyer les dormantes →',
      });
    });
  });

  describe('support cards', () => {
    it('words each contributor card with its waiting work and support tip', () => {
      const rows = [
        row().inLane('fix').breachingSla().build(),
        row().inLane('dormant').build(),
        row().inLane('approve').byAuthor('hugo').build(),
      ];

      const { members } = boardOf(
        presentBoard(new TeamIntelligenceBuilder().build(), { rows, tab: 'support' }),
      );

      expect(members[0]).toEqual({
        className: 'team-member is-flagged',
        initials: 'CL',
        author: 'claire',
        handle: '@claire',
        loadClassName: 'team-pill mono is-warn',
        loadLabel: '19 reviews (7d)',
        domainsLabel: 'Active domains',
        domains: { kind: 'scopes', scopes: ['checkout'] },
        counters: [
          { kind: 'lane', lane: 'fix', className: 'team-chip mono', label: '1 to fix' },
          { kind: 'lane', lane: 'approve', className: 'team-chip mono', label: '0 to approve' },
          { kind: 'sla', className: 'team-chip mono is-danger', label: '1 over SLA' },
          {
            kind: 'lane',
            lane: 'dormant',
            className: 'team-chip mono is-warn',
            label: '1 dormant',
          },
        ],
        supportLabel: 'Support tip',
        supportText: 'Reassign 2–3 upcoming reviews this week to rebalance the 7-day load.',
      });
      expect(members[1]).toMatchObject({
        className: 'team-member',
        initials: 'HU',
        loadClassName: 'team-pill mono',
        supportText: 'Available to co-review scope checkout and share domain context.',
      });
    });

    it('takes the initials of a two-part name and says when no domain is active (fr)', () => {
      const intelligence = new TeamIntelligenceBuilder()
        .withContributor({ username: 'jean.dupont', activeDomains: [] })
        .build();

      const { members } = boardOf(presentBoard(intelligence, { language: 'fr' }));

      expect(members[0]).toMatchObject({
        initials: 'JD',
        domains: { kind: 'none', label: 'Dépôt général' },
        supportText: 'Disponible en co-review sur le scope checkout pour partager le contexte.',
      });
    });

    it('words every support tip', () => {
      const tipOf = (
        overrides: Parameters<TeamIntelligenceBuilder['withContributor']>[0],
        rows: readonly ReviewQueueRowSummary[] = [],
      ) =>
        boardOf(
          presentBoard(new TeamIntelligenceBuilder().withContributor(overrides).build(), { rows }),
        ).members[0]?.supportText;

      expect(tipOf({ primarySiloScope: 'api' })).toBe(
        'Pair a co-reviewer on scope api to lift bus factor above 1.',
      );
      expect(tipOf({}, [row().byAuthor('hugo').breachingSla().build()])).toBe(
        'Unblock 1 over-SLA pull request(s) first before picking new reviews.',
      );
      expect(tipOf({}, [row().byAuthor('hugo').inLane('dormant').build()])).toBe(
        'Triage 1 dormant pull request(s) together (park or close with context).',
      );
      expect(tipOf({ suggestedCoReviewerScope: null })).toBe(
        'Balanced review flow — no immediate bottleneck detected.',
      );
    });
  });
});

describe('team content placeholders', () => {
  const presenter = (language: Language = 'en') => {
    const translator = new DictionaryTranslator(language, [teamIntelligenceTranslations]);
    return new TeamContentPresenter(
      translator,
      new TeamFlowPresenter(translator),
      new TeamSupportPresenter(translator),
    );
  };

  it('words the initial, loading, failed and cleared states', () => {
    const noData =
      'No review data yet. Reviews will appear here once the first review is completed.';

    expect(presenter().present({ kind: 'initial' })).toEqual({ kind: 'initial', text: noData });
    expect(presenter().present({ kind: 'loading' })).toEqual({
      kind: 'loading',
      text: 'Loading team insights...',
    });
    expect(presenter().present({ kind: 'failed' })).toEqual({ kind: 'failed', text: noData });
    expect(presenter('fr').present({ kind: 'cleared' })).toEqual({
      kind: 'cleared',
      text: 'Pas encore de données de review. Les reviews apparaîtront ici une fois la première review terminée.',
    });
  });
});
