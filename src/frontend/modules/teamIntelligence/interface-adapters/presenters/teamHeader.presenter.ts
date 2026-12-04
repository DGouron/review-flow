import { projectNameOf } from '@/frontend/modules/teamIntelligence/entities/projectName.js';
import type { TeamHeaderViewModel } from '@/frontend/modules/teamIntelligence/interface-adapters/viewModels/teamChrome.viewModel.js';
import type { Presenter } from '@/frontend/shared/foundation/presenter.js';
import type { Translator } from '@/frontend/shared/foundation/translator.js';
import type { ProjectSelection, Repository } from '@/frontend/shared/shell/projectSelection.js';

export type TeamHeaderSources = {
  readonly selection: ProjectSelection;
  readonly repositories: readonly Repository[];
  /** The last project whose config loaded (legacy `currentProjectPath`), `null` on the overview. */
  readonly loadedProjectPath: string | null;
};

/** Legacy `renderTeamTitle`, the static labels of the team header and the stats button state. */
export class TeamHeaderPresenter implements Presenter<TeamHeaderSources, TeamHeaderViewModel> {
  constructor(private readonly translator: Translator) {}

  present(sources: TeamHeaderSources): TeamHeaderViewModel {
    const title = this.translator.translate('teamIntelligence.title');
    return {
      title:
        sources.selection.kind === 'overview'
          ? title
          : `${title} — ${projectNameOf(sources.selection.path, sources.repositories)}`,
      subtitle: this.translator.translate('teamIntelligence.subtitle'),
      statsLabel: this.translator.translate('teamIntelligence.openStats'),
      statsDisabled: sources.loadedProjectPath === null,
    };
  }
}
