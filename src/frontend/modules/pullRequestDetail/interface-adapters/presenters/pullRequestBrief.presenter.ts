import type { ActiveEngine } from '@/frontend/modules/pullRequestDetail/entities/activeEngine.js';
import type {
  BriefSize,
  BriefState,
  PullRequestBrief,
} from '@/frontend/modules/pullRequestDetail/entities/pullRequestBrief.js';
import type { BriefViewModel } from '@/frontend/modules/pullRequestDetail/interface-adapters/viewModels/pullRequestDetail.viewModel.js';
import { formatActiveEngineLabel } from '@/frontend/shared/aiProviderCatalog.js';
import type { Presenter } from '@/frontend/shared/foundation/presenter.js';
import type { TranslationParameters, Translator } from '@/frontend/shared/foundation/translator.js';

function bulletList(items: readonly string[]): string {
  return items.map((item) => `- ${item}`).join('\n');
}

export type BriefScreen = {
  readonly brief: BriefState;
  readonly engine: ActiveEngine;
};

/** Legacy `renderBriefHtml`, `formatBriefSize`, `briefToText`, `digDeeperQuestion`. */
export class PullRequestBriefPresenter implements Presenter<BriefScreen, BriefViewModel> {
  constructor(private readonly translator: Translator) {}

  private text(key: string, parameters: TranslationParameters = {}): string {
    return this.translator.translate(`pullRequestDetail.brief.${key}`, parameters);
  }

  present(screen: BriefScreen): BriefViewModel {
    const { brief } = screen;
    if (brief.status === 'idle') {
      return { kind: 'idle', label: this.text('explainThis'), hint: this.text('hint') };
    }
    if (brief.status === 'loading') return { kind: 'loading', label: this.text('loading') };
    if (brief.status === 'error') {
      return {
        kind: 'error',
        message: this.text(`error.${brief.error}`),
        detail: brief.detail,
        retryLabel: this.text('retry'),
      };
    }
    return this.ready(brief.brief, screen.engine);
  }

  /** The brief as plain text, for the clipboard. */
  copyText(brief: PullRequestBrief): string {
    return [
      `${this.text('section.what')}\n${brief.what}`,
      `${this.text('section.problem')}\n${brief.problem}`,
      `${this.text('section.risks')}\n${bulletList(brief.risks)}`,
      `${this.text('section.toCheck')}\n${bulletList(brief.toCheck)}`,
      `${this.text('section.size')}\n${this.size(brief.size)}`,
    ].join('\n\n');
  }

  copiedToast(): string {
    return this.text('copied');
  }

  /** The question `Dig deeper with Ember` asks. */
  digQuestion(brief: PullRequestBrief): string {
    return this.text('digQuestion', { risks: brief.risks.join(' ; ') });
  }

  private size(size: BriefSize): string {
    const format = new Intl.NumberFormat(this.translator.language());
    return this.text('size.value', {
      additions: format.format(size.additions),
      deletions: format.format(size.deletions),
      files: format.format(size.changedFiles),
    });
  }

  private ready(brief: PullRequestBrief, engine: ActiveEngine): BriefViewModel {
    return {
      kind: 'ready',
      title: this.text('title'),
      engine: formatActiveEngineLabel(engine.provider, engine.model),
      size: this.size(brief.size),
      whatLabel: this.text('section.what'),
      what: brief.what,
      problemLabel: this.text('section.problem'),
      problem: brief.problem,
      risksLabel: this.text('section.risks'),
      risks: brief.risks,
      toCheckLabel: this.text('section.toCheck'),
      toCheck: brief.toCheck,
      sizeLabel: this.text('section.size'),
      areas: brief.areas,
      digLabel: this.text('dig'),
      copyLabel: this.text('copy'),
      refreshLabel: this.text('refresh'),
    };
  }
}
