import { shortPath } from '@/frontend/modules/projectManagement/entities/localPath.js';
import type { RepositoryOutcome } from '@/frontend/modules/projectManagement/entities/repositoryOutcome.js';
import type {
  ManagePanelViewModel,
  ManageRowViewModel,
} from '@/frontend/modules/projectManagement/interface-adapters/viewModels/managePanel.viewModel.js';
import type { Presenter } from '@/frontend/shared/foundation/presenter.js';
import type { Translator } from '@/frontend/shared/foundation/translator.js';
import type { Repository } from '@/frontend/shared/shell/projectSelection.js';

export type ManagePanelInput = {
  readonly repositories: readonly Repository[];
  readonly isOpen: boolean;
};

/** Legacy `buildManagePanelModel` + `renderManagePanelHtml` + the add / remove / toggle messages (SPEC-177). */
export class ManagePanelPresenter implements Presenter<ManagePanelInput, ManagePanelViewModel> {
  constructor(private readonly translator: Translator) {}

  present(input: ManagePanelInput): ManagePanelViewModel {
    return {
      open: input.isOpen ? 'true' : 'false',
      rows: input.repositories.map((repository) => this.row(repository)),
      pathPlaceholder: this.translator.translate('projectManagement.pathPlaceholder'),
      addLabel: this.translator.translate('projectManagement.add'),
    };
  }

  /** The message under the add form; `null` once a change went through. */
  presentOutcome(outcome: RepositoryOutcome): string | null {
    switch (outcome.kind) {
      case 'changed':
        return null;
      case 'invalid':
        return this.translator.translate(
          outcome.problem === 'empty'
            ? 'projectManagement.pathRequired'
            : 'projectManagement.pathNotAbsolute',
        );
      case 'refused':
        return outcome.error ?? this.translator.translate('projectManagement.unknownError');
      case 'unreachable':
        return this.translator.translate('projectManagement.networkError');
    }
  }

  private row(repository: Repository): ManageRowViewModel {
    return {
      name: repository.name,
      localPath: repository.localPath,
      shortPath: shortPath(repository.localPath),
      enabled: repository.enabled ? 'true' : 'false',
      toggleClassName: repository.enabled ? 'manage-row-toggle is-on' : 'manage-row-toggle is-off',
      toggleLabel: this.translator.translate('projectManagement.toggleRow', {
        name: repository.name,
      }),
      removeLabel: this.translator.translate('projectManagement.removeRow', {
        name: repository.name,
      }),
    };
  }
}
