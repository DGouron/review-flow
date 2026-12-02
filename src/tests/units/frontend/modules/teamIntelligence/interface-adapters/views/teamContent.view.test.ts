import { describe, expect, it } from 'vitest';

import type { TeamIntelligence } from '@/frontend/modules/teamIntelligence/entities/teamIntelligence.js';
import type { TeamTab } from '@/frontend/modules/teamIntelligence/entities/teamViewState.js';
import { TeamContentPresenter } from '@/frontend/modules/teamIntelligence/interface-adapters/presenters/teamContent.presenter.js';
import { TeamFlowPresenter } from '@/frontend/modules/teamIntelligence/interface-adapters/presenters/teamFlow.presenter.js';
import { TeamSupportPresenter } from '@/frontend/modules/teamIntelligence/interface-adapters/presenters/teamSupport.presenter.js';
import type { TeamContentViewModel } from '@/frontend/modules/teamIntelligence/interface-adapters/viewModels/teamContent.viewModel.js';
import { teamContentView } from '@/frontend/modules/teamIntelligence/interface-adapters/views/teamContent.view.js';
import { teamIntelligenceTranslations } from '@/frontend/modules/teamIntelligence/teamIntelligence.translations.js';
import { BuildTeamBoardUseCase } from '@/frontend/modules/teamIntelligence/usecases/buildTeamBoard.usecase.js';
import { DictionaryTranslator } from '@/frontend/shared/foundation/translator.js';
import type { ReviewQueueRowSummary } from '@/frontend/shared/shell/reviewQueueRows.js';
import { ReviewQueueRowSummaryBuilder } from '@/tests/builders/frontend/reviewQueueRowSummary.builder.js';
import { TeamIntelligenceBuilder } from '@/tests/builders/frontend/teamIntelligence.builder.js';

const NESTED_BUTTON = /<button[^>]*>(?:(?!<\/button>)[\s\S])*<button/;

function viewModelOf(
  intelligence: TeamIntelligence,
  rows: readonly ReviewQueueRowSummary[] = [],
  activeTab: TeamTab = 'flow',
): TeamContentViewModel {
  const translator = new DictionaryTranslator('fr', [teamIntelligenceTranslations]);
  const board = new BuildTeamBoardUseCase().execute({ intelligence, queueRows: rows });
  return new TeamContentPresenter(
    translator,
    new TeamFlowPresenter(translator),
    new TeamSupportPresenter(translator),
  ).present({ kind: 'board', board, activeTab });
}

function render(viewModel: TeamContentViewModel): string {
  return teamContentView(viewModel).toString();
}

describe('teamContentView', () => {
  it('renders the placeholders with their legacy markup', () => {
    expect(render({ kind: 'initial', text: 'No data' })).toBe(
      '<div class="empty-state" id="i18n-empty-team">No data</div>',
    );
    expect(render({ kind: 'loading', text: 'Loading…' })).toBe(
      '<div class="card team-empty"><i data-lucide="loader-circle" class="spinning"></i> Loading…</div>',
    );
    expect(render({ kind: 'failed', text: 'No data' })).toBe(
      '<div class="empty-state">No data</div>',
    );
    expect(render({ kind: 'cleared', text: 'No data' })).toBe(
      '<div class="card team-empty">No data</div>',
    );
  });

  it('renders the toolbar, the flow panel shown and the support panel hidden', () => {
    const html = render(viewModelOf(new TeamIntelligenceBuilder().build()));

    expect(html).toContain('role="tablist" aria-label="Sections d&#39;intelligence équipe"');
    expect(html).toContain(
      '<button type="button" id="team-tab-flow" class="team-tab active" role="tab" aria-selected="true" aria-controls="team-panel-flow" data-action="switch-team-tab" data-team-tab="flow">Flux &amp; Blocages</button>',
    );
    expect(html).toContain('data-action="switch-team-tab" data-team-tab="support"');
    expect(html).toContain(
      '<button type="button" class="view-header-button" data-action="export-action-plan">Exporter le plan d&#39;action</button>',
    );
    expect(html).toContain(
      '<div id="team-panel-flow" class="team-tabpanel" role="tabpanel" aria-labelledby="team-tab-flow">',
    );
    expect(html).toContain(
      '<div id="team-panel-support" class="team-tabpanel" role="tabpanel" aria-labelledby="team-tab-support" hidden>',
    );
    expect(html).not.toMatch(/\/\s*10/);
    expect(html).not.toContain('open-developer');
    expect(html).not.toMatch(NESTED_BUTTON);
  });

  it('splits the cycle time into a stacked bar and one card per phase', () => {
    const html = render(viewModelOf(new TeamIntelligenceBuilder().build()));

    expect(html).toContain(
      '<div class="team-cycle-segment is-firstReviewWait" style="width: 44%"></div>',
    );
    expect(html).toContain('<article class="team-phase is-firstReviewWait is-bottleneck">');
    expect(html).toContain(
      '<span class="team-phase-title">1. Attente 1re review (Goulot n°1)</span>',
    );
    expect(html).toContain('<span class="mono team-phase-value">18h · 44%</span>');
    expect(html).toContain(
      '<button type="button" class="team-button is-primary" data-action="jump-sla-breach">Traiter les 0 PR hors SLA →</button>',
    );
  });

  it('renders the empty cycle, patterns, silos and load texts', () => {
    const html = render(
      viewModelOf(
        new TeamIntelligenceBuilder()
          .withNotEnoughCycleData()
          .withoutDefectPatterns()
          .withoutKnowledgeSilos()
          .withReviewers([])
          .build(),
      ),
    );

    expect(html).toContain(
      '<p class="team-empty-line">Pas assez de pull requests terminées sur les 30 derniers jours pour analyser le cycle</p>',
    );
    expect(html).toContain('Aucun pattern bloquant récurrent sur les 30 derniers jours.');
    expect(html).toContain('Aucun silo bus factor 1 détecté sur les scopes actifs.');
    expect(html).toContain('Aucune review terminée sur les 7 derniers jours.');
    expect(html).not.toContain('Médiane équipe');
  });

  it('renders each pattern with its scopes, trend, action and link to its pull requests', () => {
    const html = render(viewModelOf(new TeamIntelligenceBuilder().withOversizedPattern().build()));

    expect(html).toContain('<span class="mono team-meta">12 blocages analysés</span>');
    expect(html).toContain('<span class="team-pill mono">8 · 50%</span>');
    expect(html).toContain(
      '<button type="button" class="team-scope" data-action="jump-scope" data-scope="checkout">checkout</button>',
    );
    expect(html).toContain('<span class="team-trend mono trend-rising">↑ En hausse</span>');
    expect(html).toContain(
      '<button type="button" class="team-button" data-action="open-pattern-modal" data-pattern-id="security">',
    );
    expect(html).toContain(
      '<button type="button" class="team-button" data-action="apply-budget-pattern" data-pattern-id="oversized-pr" data-max-diff-lines="600">Fixer le seuil projet à 600 lignes</button>',
    );
    expect(html).toContain(
      '<button type="button" class="team-link" data-action="jump-scope" data-scope="checkout">Voir les PR →</button>',
    );
  });

  it('renders an applied pattern as done', () => {
    const html = render(viewModelOf(new TeamIntelligenceBuilder().withAppliedPatterns().build()));

    expect(html).toContain('<article class="team-pattern is-applied">');
    expect(html).toContain('<span class="team-button is-done">Appliqué</span>');
  });

  it('renders the silo pairing and unpairing buttons', () => {
    const toPair = render(viewModelOf(new TeamIntelligenceBuilder().build()));
    const paired = render(
      viewModelOf(
        new TeamIntelligenceBuilder()
          .withKnowledgeSilo({ hasActivePairing: true, pairedCoReviewer: 'hugo' })
          .build(),
      ),
    );

    expect(toPair).toContain(
      '<button type="button" class="team-button is-accent" data-action="toggle-co-reviewer" data-scope="checkout" data-co-reviewer="hugo">Associer @hugo</button>',
    );
    expect(toPair).toContain(
      '<button type="button" class="team-silo-scope mono" data-action="jump-scope" data-scope="checkout">checkout</button>',
    );
    expect(paired).toContain(
      '<button type="button" class="team-button is-done" data-action="toggle-co-reviewer" data-scope="checkout" data-co-reviewer="" title="Retirer le binôme">Co-reviewer actif : @hugo</button>',
    );
    expect(paired).toContain('<span class="team-pill mono is-ok">Bus factor 2</span>');
  });

  it('closes the review load with the dormant pull requests to clean up', () => {
    const html = render(
      viewModelOf(new TeamIntelligenceBuilder().build(), [
        new ReviewQueueRowSummaryBuilder().inLane('dormant').build(),
      ]),
    );

    expect(html).toContain('<span class="mono team-meta">Médiane équipe : 6 reviews</span>');
    expect(html).toContain('<i class="is-overloaded" style="width: 100%"></i>');
    expect(html).toContain('<strong>1 PR dormante(s)</strong>');
    expect(html).toContain(
      '<button type="button" class="team-button is-warn" data-action="jump-dormant-lane">Nettoyer les dormantes →</button>',
    );
  });

  it('renders each waiting counter as an independent jump button on the support tab', () => {
    const rows = [
      new ReviewQueueRowSummaryBuilder().inLane('fix').byAuthor('hugo').build(),
      new ReviewQueueRowSummaryBuilder().inLane('dormant').byAuthor('hugo').build(),
      new ReviewQueueRowSummaryBuilder().inLane('dormant').byAuthor('hugo').build(),
    ];

    const html = render(viewModelOf(new TeamIntelligenceBuilder().build(), rows, 'support'));

    expect(html).toContain(
      '<button type="button" class="team-chip mono is-warn" data-action="filter-member" data-author="hugo" data-lane="dormant">2 dormantes</button>',
    );
    expect(html).toContain('data-action="filter-member-sla" data-author="claire"');
    expect(html).toContain('<span class="team-avatar mono" aria-hidden="true">CL</span>');
    expect(html).toContain('<article class="team-member is-flagged">');
    expect(html).toContain('<strong>Piste d&#39;entraide :</strong>');
    expect(html).not.toMatch(NESTED_BUTTON);
  });

  it('says when a contributor has no active domain', () => {
    const html = render(
      viewModelOf(new TeamIntelligenceBuilder().withContributor({ activeDomains: [] }).build()),
    );

    expect(html).toContain('<span class="team-meta">Dépôt général</span>');
  });
});
