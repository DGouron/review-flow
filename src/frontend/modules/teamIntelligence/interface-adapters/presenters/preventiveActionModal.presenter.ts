import type { DefectPattern } from '@/frontend/modules/teamIntelligence/entities/teamIntelligence.js';
import type { PreventiveActionModalViewModel } from '@/frontend/modules/teamIntelligence/interface-adapters/viewModels/teamChrome.viewModel.js';
import type { Presenter } from '@/frontend/shared/foundation/presenter.js';
import type { Translator } from '@/frontend/shared/foundation/translator.js';

/** `#pattern-action-modal` (legacy `renderPreventiveActionModalHtml`): only snippet actions preview. */
export class PreventiveActionModalPresenter implements Presenter<
  DefectPattern,
  PreventiveActionModalViewModel
> {
  constructor(private readonly translator: Translator) {}

  present(pattern: DefectPattern): PreventiveActionModalViewModel {
    const action = pattern.preventiveAction;
    if (action.kind !== 'snippet') return { kind: 'none' };
    const text = (key: string, parameters = {}) =>
      this.translator.translate(`teamIntelligence.${key}`, parameters);
    return {
      kind: 'snippet',
      ariaLabel: text('modal.title'),
      title: text(pattern.titleKey),
      closeLabel: text('modal.close'),
      targetLabel: text('modal.target', { path: action.targetRelativePath }),
      snippet: action.snippet,
      patternId: pattern.id,
      targetPath: action.targetRelativePath,
      copyLabel: text('modal.copy'),
      applyLabel: text('modal.apply'),
    };
  }
}
