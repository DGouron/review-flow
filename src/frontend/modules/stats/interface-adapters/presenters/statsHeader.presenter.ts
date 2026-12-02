import type { StatsProject } from '@/frontend/modules/stats/entities/statsProject.js';
import type {
  StatsHeaderLabelsViewModel,
  StatsProjectOptionViewModel,
} from '@/frontend/modules/stats/interface-adapters/viewModels/statsHeader.viewModel.js';
import type { Presenter } from '@/frontend/shared/foundation/presenter.js';
import type { Translator } from '@/frontend/shared/foundation/translator.js';

export type StatsProjectChoice = {
  readonly projects: readonly StatsProject[];
  readonly currentProjectPath: string | null;
};

export class StatsHeaderPresenter implements Presenter<
  StatsProjectChoice,
  StatsProjectOptionViewModel[]
> {
  constructor(private readonly translator: Translator) {}

  present(choice: StatsProjectChoice): StatsProjectOptionViewModel[] {
    return choice.projects.map((project) => ({
      value: project.path,
      label: project.name,
      selected: project.path === choice.currentProjectPath,
    }));
  }

  presentLabels(): StatsHeaderLabelsViewModel {
    return {
      currentView: this.translator.translate('stats.section'),
      back: this.translator.translate('stats.backToDashboard'),
      recalculate: this.translator.translate('stats.recalculate'),
      project: this.translator.translate('stats.project'),
    };
  }
}
