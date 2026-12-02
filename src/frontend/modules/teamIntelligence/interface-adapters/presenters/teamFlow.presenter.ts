import type { TeamBoard } from '@/frontend/modules/teamIntelligence/entities/teamBoard.js';
import type {
  CycleTime,
  DefectPattern,
  KnowledgeSilo,
  ReviewerLoad,
} from '@/frontend/modules/teamIntelligence/entities/teamIntelligence.js';
import {
  effectiveBusFactor,
  hasCycleTimeBreakdown,
} from '@/frontend/modules/teamIntelligence/entities/teamIntelligence.js';
import type {
  CycleSectionViewModel,
  LoadBarViewModel,
  LoadSectionViewModel,
  PatternActionViewModel,
  PatternCardViewModel,
  PatternsSectionViewModel,
  SiloActionViewModel,
  SilosSectionViewModel,
  TeamFlowViewModel,
} from '@/frontend/modules/teamIntelligence/interface-adapters/viewModels/teamContent.viewModel.js';
import type { Presenter } from '@/frontend/shared/foundation/presenter.js';
import type { TranslationParameters, Translator } from '@/frontend/shared/foundation/translator.js';

const TREND_ARROWS: Readonly<Record<string, string>> = { rising: '↑', stable: '→', falling: '↓' };
const MINIMUM_LOAD_BAR_PERCENT = 4;

/** The Flow & Bottlenecks panel (legacy `teamView.js` cycle, patterns, silos and load sections). */
export class TeamFlowPresenter implements Presenter<TeamBoard, TeamFlowViewModel> {
  constructor(private readonly translator: Translator) {}

  present(board: TeamBoard): TeamFlowViewModel {
    return {
      cycle: this.cycleSection(board.intelligence.cycleTime, board.slaBreachCount),
      patterns: this.patternsSection(board.intelligence.defectPatterns),
      silos: this.silosSection(board.intelligence.knowledgeSilos),
      load: this.loadSection(board),
    };
  }

  private text(key: string, parameters: TranslationParameters = {}): string {
    return this.translator.translate(`teamIntelligence.${key}`, parameters);
  }

  private cycleSection(cycleTime: CycleTime | null, slaBreachCount: number): CycleSectionViewModel {
    const ariaLabel = this.text('cycle.title');
    if (!hasCycleTimeBreakdown(cycleTime)) {
      return {
        kind: 'insufficient',
        ariaLabel,
        head: { title: ariaLabel, subtitle: null },
        emptyText: this.text('cycle.empty'),
      };
    }
    return {
      kind: 'breakdown',
      ariaLabel,
      head: {
        title: this.text('cycle.heading', {
          hours: cycleTime.totalAverageHours,
          target: cycleTime.slaTargetHours,
        }),
        subtitle: this.text('cycle.subtitle'),
      },
      jumpLabel: this.text('cycle.jumpBreach', { count: slaBreachCount }),
      segments: cycleTime.phases.map((phase) => ({
        className: `team-cycle-segment is-${phase.key}`,
        widthStyle: `width: ${phase.sharePercent}%`,
      })),
      phases: cycleTime.phases.map((phase, index) => {
        const bottleneck = phase.isPrimaryBottleneck ? ` (${this.text('cycle.bottleneck')})` : '';
        return {
          className: `team-phase is-${phase.key}${phase.isPrimaryBottleneck ? ' is-bottleneck' : ''}`,
          title: `${index + 1}. ${this.text(`phase.${phase.key}`)}${bottleneck}`,
          value: `${phase.averageHours}h · ${phase.sharePercent}%`,
          hint: this.text(`phase.${phase.key}.hint`),
        };
      }),
    };
  }

  private patternsSection(patterns: readonly DefectPattern[]): PatternsSectionViewModel {
    const ariaLabel = this.text('patterns.title');
    const head = { title: this.text('patterns.heading'), subtitle: this.text('patterns.subtitle') };
    if (patterns.length === 0) {
      return { kind: 'empty', ariaLabel, head, emptyText: this.text('patterns.empty') };
    }
    const analysed = patterns.reduce((sum, pattern) => sum + pattern.occurrences, 0);
    return {
      kind: 'list',
      ariaLabel,
      head,
      analysedLabel: this.text('patterns.analysed', { count: analysed }),
      patterns: patterns.map((pattern) => this.patternCard(pattern)),
    };
  }

  private patternCard(pattern: DefectPattern): PatternCardViewModel {
    const firstScope = pattern.affectedScopes[0] ?? null;
    return {
      className: `team-pattern${pattern.applied ? ' is-applied' : ''}`,
      title: this.text(pattern.titleKey),
      figures: `${pattern.occurrences} · ${pattern.sharePercent}%`,
      impact: this.text('patterns.impact', { rounds: pattern.averageExtraFixRounds }),
      scopes: pattern.affectedScopes,
      trendClassName: `team-trend mono trend-${pattern.trend}`,
      trendLabel: `${TREND_ARROWS[pattern.trend] ?? '→'} ${this.text(`trend.${pattern.trend}`)}`,
      action: this.patternAction(pattern),
      seePullRequests:
        firstScope === null ? null : { scope: firstScope, label: this.text('patterns.seePrs') },
    };
  }

  private patternAction(pattern: DefectPattern): PatternActionViewModel {
    if (pattern.applied) return { kind: 'applied', label: this.text('patterns.applied') };
    const action = pattern.preventiveAction;
    if (action.kind === 'config-budget') {
      const lines = action.suggestedMaxDiffLines;
      return {
        kind: 'budget',
        patternId: pattern.id,
        maxDiffLines: String(lines),
        label: this.text(action.labelKey, { lines }),
      };
    }
    return { kind: 'preview', patternId: pattern.id, label: this.text(action.labelKey) };
  }

  private silosSection(silos: readonly KnowledgeSilo[]): SilosSectionViewModel {
    const ariaLabel = this.text('silos.title');
    const head = { title: ariaLabel, subtitle: this.text('silos.subtitle') };
    if (silos.length === 0) {
      return { kind: 'empty', ariaLabel, head, emptyText: this.text('silos.empty') };
    }
    return {
      kind: 'list',
      ariaLabel,
      head,
      silos: silos.map((silo) => {
        const atRisk = !silo.hasActivePairing;
        return {
          className: `team-silo${atRisk ? ' is-risk' : ''}`,
          scope: silo.scope,
          busFactorClassName: `team-pill mono ${atRisk ? 'is-warn' : 'is-ok'}`,
          busFactorLabel: this.text('silos.busFactor', { count: effectiveBusFactor(silo) }),
          ownerLabel: this.text('silos.primary', {
            reviewer: silo.primaryReviewer,
            share: silo.primarySharePercent,
            count: silo.reviewCount,
          }),
          action: this.siloAction(silo),
        };
      }),
    };
  }

  private siloAction(silo: KnowledgeSilo): SiloActionViewModel {
    if (silo.hasActivePairing) {
      return {
        kind: 'unpair',
        scope: silo.scope,
        label: this.text('silos.pairedActive', { reviewer: silo.pairedCoReviewer ?? '' }),
        title: this.text('silos.unpairAction'),
      };
    }
    if (silo.suggestedCoReviewer) {
      return {
        kind: 'pair',
        scope: silo.scope,
        coReviewer: silo.suggestedCoReviewer,
        label: this.text('silos.pairAction', { reviewer: silo.suggestedCoReviewer }),
      };
    }
    return { kind: 'none' };
  }

  private loadSection(board: TeamBoard): LoadSectionViewModel {
    const load = board.intelligence.reviewLoad;
    const hasReviewers = load.reviewers.length > 0;
    const busiest = Math.max(1, ...load.reviewers.map((reviewer) => reviewer.reviewsLast7Days));
    return {
      ariaLabel: this.text('load.title'),
      head: { title: this.text('load.title'), subtitle: this.text('load.subtitle') },
      medianLabel: hasReviewers ? this.text('load.median', { median: load.teamMedian }) : null,
      body: hasReviewers
        ? { kind: 'bars', bars: load.reviewers.map((reviewer) => this.loadBar(reviewer, busiest)) }
        : { kind: 'empty', emptyText: this.text('load.empty') },
      dormant:
        board.dormantCount > 0
          ? {
              countLabel: this.text('dormant.count', { count: board.dormantCount }),
              jumpLabel: this.text('dormant.jump'),
            }
          : null,
    };
  }

  private loadBar(reviewer: ReviewerLoad, busiest: number): LoadBarViewModel {
    const width = Math.max(
      MINIMUM_LOAD_BAR_PERCENT,
      Math.round((reviewer.reviewsLast7Days / busiest) * 100),
    );
    const count = this.text('load.count', { count: reviewer.reviewsLast7Days });
    return {
      username: `@${reviewer.username}`,
      labelClassName: reviewer.isOverloaded ? 'is-overloaded' : 'team-meta',
      label: reviewer.isOverloaded ? `${count} · ${this.text('load.overloaded')}` : count,
      barClassName: reviewer.isOverloaded ? 'is-overloaded' : '',
      widthStyle: `width: ${width}%`,
    };
  }
}
