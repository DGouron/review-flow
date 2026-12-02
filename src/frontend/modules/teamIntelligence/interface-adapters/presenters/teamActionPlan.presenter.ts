import type { TeamBoard } from '@/frontend/modules/teamIntelligence/entities/teamBoard.js';
import type {
  CycleTime,
  DefectPattern,
  KnowledgeSilo,
  ReviewLoad,
} from '@/frontend/modules/teamIntelligence/entities/teamIntelligence.js';
import { hasCycleTimeBreakdown } from '@/frontend/modules/teamIntelligence/entities/teamIntelligence.js';
import type { TeamActionPlanViewModel } from '@/frontend/modules/teamIntelligence/interface-adapters/viewModels/teamChrome.viewModel.js';
import type { Presenter } from '@/frontend/shared/foundation/presenter.js';
import type { TranslationParameters, Translator } from '@/frontend/shared/foundation/translator.js';

/** The Markdown action plan (legacy `buildTeamActionPlanMarkdown`, project line kept in English). */
export class TeamActionPlanPresenter implements Presenter<TeamBoard, TeamActionPlanViewModel> {
  constructor(private readonly translator: Translator) {}

  present(board: TeamBoard): TeamActionPlanViewModel {
    const { intelligence } = board;
    const lines = [`# ${this.text('export')}`, ''];
    if (intelligence.projectPath) lines.push(`- Project: \`${intelligence.projectPath}\``);
    lines.push(
      '',
      ...this.cycleTimeLines(intelligence.cycleTime),
      '',
      ...this.patternLines(intelligence.defectPatterns),
      '',
      ...this.siloLines(intelligence.knowledgeSilos),
      '',
      ...this.loadLines(intelligence.reviewLoad),
    );
    if (board.dormantCount > 0) {
      lines.push(
        '',
        `## ${this.text('actionPlan.dormantHeading')}`,
        this.text('dormant.callout', { count: board.dormantCount }),
      );
    }
    return {
      fileName: 'team-action-plan.md',
      mimeType: 'text/markdown;charset=utf-8',
      markdown: `${lines.join('\n')}\n`,
    };
  }

  private text(key: string, parameters: TranslationParameters = {}): string {
    return this.translator.translate(`teamIntelligence.${key}`, parameters);
  }

  private cycleTimeLines(cycleTime: CycleTime | null): string[] {
    const heading = `## ${this.text('cycle.title')}`;
    if (!hasCycleTimeBreakdown(cycleTime)) return [heading, this.text('cycle.empty')];
    return [
      heading,
      this.text('cycle.average', {
        hours: cycleTime.totalAverageHours,
        target: cycleTime.slaTargetHours,
      }),
      ...cycleTime.phases.map((phase) => {
        const marker = phase.isPrimaryBottleneck ? ` — **${this.text('cycle.bottleneck')}**` : '';
        return `- ${this.text(`phase.${phase.key}`)}: ${phase.averageHours}h (${phase.sharePercent}%)${marker}`;
      }),
    ];
  }

  private patternLines(patterns: readonly DefectPattern[]): string[] {
    const heading = `## ${this.text('patterns.title')}`;
    if (patterns.length === 0) return [heading, this.text('patterns.empty')];
    return [heading, ...patterns.map((pattern) => this.patternLine(pattern))];
  }

  private patternLine(pattern: DefectPattern): string {
    const scopes =
      pattern.affectedScopes.length > 0 ? ` [${pattern.affectedScopes.join(', ')}]` : '';
    const action = pattern.preventiveAction;
    const actionLabel =
      action.kind === 'config-budget'
        ? this.text(action.labelKey, { lines: action.suggestedMaxDiffLines })
        : this.text(action.labelKey);
    const status = pattern.applied ? ` (${this.text('patterns.applied')})` : '';
    return `- **${this.text(pattern.titleKey)}** (${pattern.occurrences}, ${pattern.sharePercent}%)${scopes} → ${actionLabel}${status}`;
  }

  private siloLines(silos: readonly KnowledgeSilo[]): string[] {
    const heading = `## ${this.text('silos.title')}`;
    if (silos.length === 0) return [heading, this.text('silos.empty')];
    return [
      heading,
      ...silos.map(
        (silo) =>
          `- \`${silo.scope}\` (${this.text('silos.busFactor', { count: silo.busFactor })}): @${silo.primaryReviewer} (${silo.primarySharePercent}%) — ${this.pairingOf(silo)}`,
      ),
    ];
  }

  private pairingOf(silo: KnowledgeSilo): string {
    if (silo.hasActivePairing) {
      return this.text('silos.pairedActive', { reviewer: silo.pairedCoReviewer ?? '' });
    }
    if (silo.suggestedCoReviewer) {
      return this.text('silos.pairAction', { reviewer: silo.suggestedCoReviewer });
    }
    return '-';
  }

  private loadLines(reviewLoad: ReviewLoad): string[] {
    const heading = `## ${this.text('load.title')}`;
    const overloaded = reviewLoad.reviewers.filter((reviewer) => reviewer.isOverloaded);
    if (overloaded.length === 0) {
      return [heading, this.text('load.median', { median: reviewLoad.teamMedian })];
    }
    return [
      heading,
      ...overloaded.map(
        (reviewer) =>
          `- @${reviewer.username}: ${reviewer.reviewsLast7Days} (${this.text('load.overloaded')})`,
      ),
    ];
  }
}
