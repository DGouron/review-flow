import { describe, expect, it } from 'vitest';

import type { DefectPattern } from '@/frontend/modules/teamIntelligence/entities/teamIntelligence.js';
import type { TeamIntelligence } from '@/frontend/modules/teamIntelligence/entities/teamIntelligence.js';
import { PreventiveActionModalPresenter } from '@/frontend/modules/teamIntelligence/interface-adapters/presenters/preventiveActionModal.presenter.js';
import { TeamActionPlanPresenter } from '@/frontend/modules/teamIntelligence/interface-adapters/presenters/teamActionPlan.presenter.js';
import { TeamHeaderPresenter } from '@/frontend/modules/teamIntelligence/interface-adapters/presenters/teamHeader.presenter.js';
import { TeamNoticePresenter } from '@/frontend/modules/teamIntelligence/interface-adapters/presenters/teamNotice.presenter.js';
import { teamIntelligenceTranslations } from '@/frontend/modules/teamIntelligence/teamIntelligence.translations.js';
import { BuildTeamBoardUseCase } from '@/frontend/modules/teamIntelligence/usecases/buildTeamBoard.usecase.js';
import type { Language } from '@/frontend/shared/foundation/translator.js';
import { DictionaryTranslator } from '@/frontend/shared/foundation/translator.js';
import type { ReviewQueueRowSummary } from '@/frontend/shared/shell/reviewQueueRows.js';
import { ProjectConfigBuilder } from '@/tests/builders/frontend/projectConfig.builder.js';
import { RepositoryBuilder } from '@/tests/builders/frontend/repository.builder.js';
import { ReviewQueueRowSummaryBuilder } from '@/tests/builders/frontend/reviewQueueRowSummary.builder.js';
import { TeamIntelligenceBuilder } from '@/tests/builders/frontend/teamIntelligence.builder.js';

function translatorIn(language: Language = 'en'): DictionaryTranslator {
  return new DictionaryTranslator(language, [teamIntelligenceTranslations]);
}

describe('team header', () => {
  const repositories = [new RepositoryBuilder().named('api').build()];

  it('titles the overview without a project and disables the stats button', () => {
    const header = new TeamHeaderPresenter(translatorIn()).present({
      selection: { kind: 'overview' },
      repositories,
      loadedProjectPath: null,
    });

    expect(header).toEqual({
      title: 'Team intelligence',
      subtitle:
        'Collective data, no individual scoring: where the flow stalls, why, and what to fix this week.',
      statsLabel: 'Project statistics',
      statsDisabled: true,
    });
  });

  it('adds the project name once a project is chosen, enabling stats once it is loaded (fr)', () => {
    const presenter = new TeamHeaderPresenter(translatorIn('fr'));

    const loading = presenter.present({
      selection: { kind: 'project', path: '/repos/api', status: 'loading' },
      repositories,
      loadedProjectPath: null,
    });
    const loaded = presenter.present({
      selection: {
        kind: 'project',
        path: '/repos/api',
        status: 'loaded',
        origin: 'opened',
        config: new ProjectConfigBuilder().build(),
      },
      repositories,
      loadedProjectPath: '/repos/api',
    });

    expect(loading).toMatchObject({ title: "Intelligence d'équipe — api", statsDisabled: true });
    expect(loaded).toMatchObject({
      statsLabel: 'Statistiques du projet',
      statsDisabled: false,
    });
  });
});

describe('preventive action modal', () => {
  const securityPattern = (): DefectPattern => {
    const pattern = new TeamIntelligenceBuilder().build().defectPatterns[0];
    if (!pattern) throw new Error('The builder has a security pattern');
    return pattern;
  };

  it('previews a snippet action with its target file (fr)', () => {
    const modal = new PreventiveActionModalPresenter(translatorIn('fr')).present(securityPattern());

    expect(modal).toEqual({
      kind: 'snippet',
      ariaLabel: "Aperçu de l'action préventive",
      title: 'Sécurité et validation des entrées',
      closeLabel: 'Fermer',
      targetLabel: 'Fichier cible : .claude/rules/preventive-security-checklist.md',
      snippet: '# Checklist PR\n\n- [ ] Check auth\n',
      patternId: 'security',
      targetPath: '.claude/rules/preventive-security-checklist.md',
      copyLabel: 'Copier',
      applyLabel: 'Appliquer au dépôt',
    });
  });

  it('has nothing to preview for a budget action', () => {
    const budget = new TeamIntelligenceBuilder().withOversizedPattern().build().defectPatterns[1];

    expect(budget && new PreventiveActionModalPresenter(translatorIn()).present(budget)).toEqual({
      kind: 'none',
    });
  });
});

describe('team action plan', () => {
  function actionPlanOf(
    intelligence: TeamIntelligence,
    rows: readonly ReviewQueueRowSummary[] = [],
    language: Language = 'en',
  ) {
    const board = new BuildTeamBoardUseCase().execute({ intelligence, queueRows: rows });
    return new TeamActionPlanPresenter(translatorIn(language)).present(board);
  }

  it('writes the Markdown plan of the board', () => {
    const plan = actionPlanOf(new TeamIntelligenceBuilder().withOversizedPattern().build(), [
      new ReviewQueueRowSummaryBuilder().inLane('dormant').build(),
    ]);

    expect(plan.fileName).toBe('team-action-plan.md');
    expect(plan.mimeType).toBe('text/markdown;charset=utf-8');
    expect(plan.markdown).toBe(
      [
        '# Export action plan',
        '',
        '- Project: `/repos/api`',
        '',
        '## Cycle-time breakdown (30 days)',
        'Average 41h · SLA target 24h',
        '- Waiting for first review: 18h (44%) — **Bottleneck #1**',
        '- Author fix rounds: 14h (34%)',
        '- Waiting for final approval: 9h (22%)',
        '',
        '## Recurring blocking defect patterns (30 days)',
        '- **Security & input validation gaps** (8, 50%) [checkout] → Generate PR checklist + audit rule',
        '- **Oversized pull requests (> 600 lines)** (4, 25%) → Set project budget to 600 lines',
        '',
        '## Knowledge silos (Bus factor)',
        '- `checkout` (Bus factor 1): @claire (90%) — Pair @hugo',
        '',
        '## 7-day review load',
        '- @claire: 19 (overloaded)',
        '',
        '## Dormant',
        '1 dormant pull request(s) wait for hygiene triage.',
        '',
      ].join('\n'),
    );
  });

  it('writes the empty sections, applied patterns, pairings and the median (fr)', () => {
    const intelligence = new TeamIntelligenceBuilder()
      .withoutProjectPath()
      .withNotEnoughCycleData()
      .withAppliedPatterns()
      .withKnowledgeSilo({ hasActivePairing: true, pairedCoReviewer: 'hugo' })
      .withReviewers([{ username: 'hugo', reviewsLast7Days: 6, isOverloaded: false }])
      .build();

    const markdown = actionPlanOf(intelligence, [], 'fr').markdown;

    expect(markdown).toContain(
      "# Exporter le plan d'action\n\n\n## Décomposition du temps de cycle (30 jours)\nPas assez de pull requests",
    );
    expect(markdown).toContain(
      '(8, 50%) [checkout] → Générer checklist PR + règle d’audit (Appliqué)',
    );
    expect(markdown).toContain('— Co-reviewer actif : @hugo');
    expect(markdown).toContain('## Charge de review (7 jours)\nMédiane équipe : 6 reviews\n');
    expect(markdown).not.toContain('## Dormantes');
  });

  it('writes the empty texts when there are no patterns nor silos, and a dash without pairing', () => {
    const withoutAnything = actionPlanOf(
      new TeamIntelligenceBuilder().withoutDefectPatterns().withoutKnowledgeSilos().build(),
    ).markdown;
    const withoutSuggestion = actionPlanOf(
      new TeamIntelligenceBuilder().withKnowledgeSilo({ suggestedCoReviewer: null }).build(),
    ).markdown;

    expect(withoutAnything).toContain(
      'No recurring blocking pattern detected over the last 30 days.',
    );
    expect(withoutAnything).toContain('No bus-factor-1 knowledge silo detected on active scopes.');
    expect(withoutSuggestion).toContain('@claire (90%) — -');
  });
});

describe('team notices', () => {
  it('words each toast with its tone', () => {
    const presenter = new TeamNoticePresenter(translatorIn());

    expect(presenter.present({ kind: 'patternApplied' })).toEqual({
      message: 'Applied',
      tone: 'success',
    });
    expect(presenter.present({ kind: 'patternRefused', reason: 'Budget invalide' })).toEqual({
      message: 'Budget invalide',
      tone: 'error',
    });
    expect(presenter.present({ kind: 'patternRefused', reason: null })).toEqual({
      message: 'Error',
      tone: 'error',
    });
    expect(presenter.present({ kind: 'snippetCopied' }).message).toBe(
      'Brief copied to the clipboard',
    );
    expect(presenter.present({ kind: 'actionPlanExported' }).message).toBe(
      'Action plan copied and downloaded',
    );
  });
});
