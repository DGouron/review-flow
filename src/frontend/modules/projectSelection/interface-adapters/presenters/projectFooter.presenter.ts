import type { ProjectFooterViewModel } from '@/frontend/modules/projectSelection/interface-adapters/viewModels/projectSelection.viewModel.js';
import { formatActiveEngineLabel } from '@/frontend/shared/aiProviderCatalog.js';
import type { Presenter } from '@/frontend/shared/foundation/presenter.js';
import type { Translator } from '@/frontend/shared/foundation/translator.js';
import type { ProjectConfig } from '@/frontend/shared/shell/projectSelection.js';

const DEFAULT_REVIEW_SLA_HOURS = 24;

export type ProjectFooterInput =
  | { readonly kind: 'loading' }
  | { readonly kind: 'loaded'; readonly projectPath: string; readonly config: ProjectConfig }
  | { readonly kind: 'refused'; readonly error: string }
  | { readonly kind: 'unreachable' };

/** Legacy `showConfigStatus` + `renderActiveEngineFooter` + the header SLA badge. */
export class ProjectFooterPresenter implements Presenter<
  ProjectFooterInput,
  ProjectFooterViewModel
> {
  constructor(private readonly translator: Translator) {}

  present(input: ProjectFooterInput): ProjectFooterViewModel {
    switch (input.kind) {
      case 'loading':
        return {
          status: {
            className: 'config-status loading',
            text: this.translator.translate('projectSelection.loading'),
            withErrorIcon: false,
          },
          info: null,
          slaLabel: null,
        };
      case 'refused':
        return {
          status: { className: 'config-status error', text: input.error, withErrorIcon: true },
          info: null,
          slaLabel: null,
        };
      case 'unreachable':
        return {
          status: {
            className: 'config-status error',
            text: this.translator.translate('projectSelection.loadingError'),
            withErrorIcon: true,
          },
          info: null,
          slaLabel: null,
        };
      case 'loaded':
        return this.presentLoaded(input.projectPath, input.config);
    }
  }

  private presentLoaded(projectPath: string, config: ProjectConfig): ProjectFooterViewModel {
    return {
      status: { className: 'config-status success', text: projectPath, withErrorIcon: false },
      info: {
        platformLabel: config.platform === 'gitlab' ? 'GitLab' : 'GitHub',
        engineCaption: this.translator.translate('projectSelection.engine'),
        engineLabel: formatActiveEngineLabel(
          config.provider ?? 'anthropic',
          config.model ?? config.defaultModel ?? 'sonnet-4',
        ),
        skills: `${config.reviewSkill ?? ''} / ${config.reviewFollowupSkill ?? ''}`,
      },
      slaLabel: `${config.reviewSlaHours ?? DEFAULT_REVIEW_SLA_HOURS}h`,
    };
  }
}
