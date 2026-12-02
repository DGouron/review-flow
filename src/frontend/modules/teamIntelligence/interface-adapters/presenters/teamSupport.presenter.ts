import type {
  SupportSuggestion,
  TeamBoard,
  TeamMember,
} from '@/frontend/modules/teamIntelligence/entities/teamBoard.js';
import type {
  MemberCardViewModel,
  MemberCounterViewModel,
} from '@/frontend/modules/teamIntelligence/interface-adapters/viewModels/teamContent.viewModel.js';
import type { Presenter } from '@/frontend/shared/foundation/presenter.js';
import type { TranslationParameters, Translator } from '@/frontend/shared/foundation/translator.js';

function initialsOf(name: string): string {
  const parts = name.split(/[._\s-]+/).filter(Boolean);
  const letters = parts.length > 1 ? parts.slice(0, 2).map((part) => part[0]) : [name.slice(0, 2)];
  return letters.join('').toUpperCase();
}

function supportParametersOf(suggestion: SupportSuggestion): TranslationParameters {
  if (suggestion.kind === 'silo' || suggestion.kind === 'pairOffer') {
    return { scope: suggestion.scope };
  }
  if (suggestion.kind === 'sla' || suggestion.kind === 'dormant') {
    return { count: suggestion.count };
  }
  return {};
}

/** The Support & Load panel: one blameless card per contributor (legacy `renderContributorCard`). */
export class TeamSupportPresenter implements Presenter<TeamBoard, readonly MemberCardViewModel[]> {
  constructor(private readonly translator: Translator) {}

  present(board: TeamBoard): readonly MemberCardViewModel[] {
    return board.members.map((member) => this.memberCard(member));
  }

  private text(key: string, parameters: TranslationParameters = {}): string {
    return this.translator.translate(`teamIntelligence.${key}`, parameters);
  }

  private memberCard(member: TeamMember): MemberCardViewModel {
    return {
      className: `team-member${member.isFlagged ? ' is-flagged' : ''}`,
      initials: initialsOf(member.username),
      author: member.username,
      handle: `@${member.username}`,
      loadClassName: `team-pill mono${member.isOverloaded ? ' is-warn' : ''}`,
      loadLabel: this.text('member.load7d', { count: member.reviewsLast7Days }),
      domainsLabel: this.text('member.domains'),
      domains:
        member.activeDomains.length > 0
          ? { kind: 'scopes', scopes: member.activeDomains }
          : { kind: 'none', label: this.text('member.noDomains') },
      counters: this.counters(member),
      supportLabel: this.text('member.supportLabel'),
      supportText: this.text(
        `support.${member.supportSuggestion.kind}`,
        supportParametersOf(member.supportSuggestion),
      ),
    };
  }

  private counters(member: TeamMember): readonly MemberCounterViewModel[] {
    const { waiting } = member;
    const laneCounter = (
      lane: 'fix' | 'approve' | 'dormant',
      count: number,
    ): MemberCounterViewModel => {
      const tone = count > 0 && lane === 'dormant' ? ' is-warn' : '';
      return {
        kind: 'lane',
        lane,
        className: `team-chip mono${tone}`,
        label: this.text(`member.${lane}`, { count }),
      };
    };
    return [
      laneCounter('fix', waiting.fix),
      laneCounter('approve', waiting.approve),
      {
        kind: 'sla',
        className: `team-chip mono${waiting.slaBreach > 0 ? ' is-danger' : ''}`,
        label: this.text('member.slaBreach', { count: waiting.slaBreach }),
      },
      laneCounter('dormant', waiting.dormant),
    ];
  }
}
