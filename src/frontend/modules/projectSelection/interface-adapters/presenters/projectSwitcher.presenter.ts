import type {
  ProjectSwitcherViewModel,
  ProjectTabViewModel,
} from '@/frontend/modules/projectSelection/interface-adapters/viewModels/projectSelection.viewModel.js';
import type { Presenter } from '@/frontend/shared/foundation/presenter.js';
import type { Translator } from '@/frontend/shared/foundation/translator.js';
import type { Repository } from '@/frontend/shared/shell/projectSelection.js';

const OVERVIEW_TAB = 'overview';

export type ProjectSwitcherInput = {
  readonly repositories: readonly Repository[];
  /** `null` on the overview. */
  readonly activeProjectPath: string | null;
};

function tabViewModel(
  tab: { id: string; label: string; enabled: boolean; slaSummary: Repository['slaSummary'] },
  isActive: boolean,
): ProjectTabViewModel {
  return {
    id: tab.id,
    label: tab.label,
    className: isActive ? 'dashboard-tab is-active' : 'dashboard-tab',
    enabled: tab.enabled ? 'true' : 'false',
    ariaSelected: isActive ? 'true' : 'false',
    sla: tab.slaSummary
      ? {
          activeCount: tab.slaSummary.activeCount,
          breachCount: tab.slaSummary.breachCount,
          breachClassName:
            tab.slaSummary.breachCount > 0
              ? 'dashboard-tab-breach mono is-breach'
              : 'dashboard-tab-breach mono',
        }
      : null,
  };
}

function lastPathSegment(path: string): string {
  return path.split('/').filter(Boolean).pop() ?? path;
}

/** Legacy `buildTabBarModel` + `renderProjectSwitcher`: an unknown active tab falls back to the overview. */
export class ProjectSwitcherPresenter implements Presenter<
  ProjectSwitcherInput,
  ProjectSwitcherViewModel
> {
  constructor(private readonly translator: Translator) {}

  present(input: ProjectSwitcherInput): ProjectSwitcherViewModel {
    const allProjects = this.translator.translate('projectSelection.all');
    const activeIsKnown = input.repositories.some(
      (repository) => repository.localPath === input.activeProjectPath,
    );
    const effectiveActiveId = activeIsKnown ? input.activeProjectPath : OVERVIEW_TAB;
    const activeRepository = input.repositories.find(
      (repository) => repository.localPath === input.activeProjectPath,
    );
    return {
      label:
        input.activeProjectPath === null
          ? allProjects
          : (activeRepository?.name ?? lastPathSegment(input.activeProjectPath)),
      switchLabel: this.translator.translate('projectSelection.switch'),
      manageLabel: this.translator.translate('projectSelection.manage'),
      setupLabel: this.translator.translate('projectSelection.setup'),
      setupHidden: input.repositories.length > 0,
      tabs: [
        tabViewModel(
          { id: OVERVIEW_TAB, label: allProjects, enabled: true, slaSummary: null },
          effectiveActiveId === OVERVIEW_TAB,
        ),
        ...input.repositories.map((repository) =>
          tabViewModel(
            {
              id: repository.localPath,
              label: repository.name,
              enabled: repository.enabled,
              slaSummary: repository.slaSummary,
            },
            effectiveActiveId === repository.localPath,
          ),
        ),
      ],
    };
  }
}
