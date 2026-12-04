import type { RepositoryOutcome } from '@/frontend/modules/projectManagement/entities/repositoryOutcome.js';
import type { ManagePanelPresenter } from '@/frontend/modules/projectManagement/interface-adapters/presenters/managePanel.presenter.js';
import { managePanelView } from '@/frontend/modules/projectManagement/interface-adapters/views/managePanel.view.js';
import type { AddRepositoryUseCase } from '@/frontend/modules/projectManagement/usecases/addRepository.usecase.js';
import type { RemoveRepositoryUseCase } from '@/frontend/modules/projectManagement/usecases/removeRepository.usecase.js';
import type { ToggleRepositoryUseCase } from '@/frontend/modules/projectManagement/usecases/toggleRepository.usecase.js';
import { delegateActions } from '@/frontend/shared/foundation/actionDelegation.js';
import { setHtmlIfChanged } from '@/frontend/shared/foundation/domPatch.js';
import type { Scheduler } from '@/frontend/shared/foundation/scheduler.js';
import type { ElementLookup, FieldLookup } from '@/frontend/shared/shell/elementLookup.js';
import type {
  ProjectSelectionPort,
  RepositoriesPort,
  Repository,
} from '@/frontend/shared/shell/projectSelection.js';
import { selectedProjectPath } from '@/frontend/shared/shell/projectSelection.js';
import type { ShellElement } from '@/frontend/shared/shell/shellElement.js';
import { keyOf } from '@/frontend/shared/shell/shellElement.js';

export const ADD_FORM_ERROR_FLASH_MILLISECONDS = 320;
export const LEAVING_ROW_MILLISECONDS = 250;

export type ProjectManagementRegions = {
  /** `#manage-projects-toggle`. */
  readonly toggle: ShellElement;
  /** `#manage-panel`. */
  readonly panel: ShellElement;
  /** Elements and fields inside `#manage-panel`. */
  readonly elements: ElementLookup;
  readonly fields: FieldLookup;
};

export type ProjectManagementControllerDependencies = {
  addRepository: AddRepositoryUseCase;
  removeRepository: RemoveRepositoryUseCase;
  toggleRepository: ToggleRepositoryUseCase;
  presenter: ManagePanelPresenter;
  repositories: RepositoriesPort;
  projectSelection: ProjectSelectionPort;
  scheduler: Scheduler;
};

/** Legacy `renderManagePanel`, `bindManagePanelToggle`, `handleAdd/Delete/ToggleProject` (SPEC-177). */
export class ProjectManagementController {
  private regions: ProjectManagementRegions | null = null;
  private isOpen = false;
  private stops: Array<() => void> = [];

  constructor(private readonly dependencies: ProjectManagementControllerDependencies) {}

  mount(regions: ProjectManagementRegions): () => void {
    this.regions = regions;
    const toggleOpen = (): void => this.toggleOpen();
    regions.toggle.addEventListener('click', toggleOpen);
    this.render();
    this.stops.push(
      () => regions.toggle.removeEventListener('click', toggleOpen),
      this.dependencies.repositories.subscribe(() => this.render()),
      delegateActions(regions.panel, 'submit', {
        'add-repository': (_element, event) => {
          event.preventDefault();
          void this.add();
        },
      }),
      delegateActions(regions.panel, 'keydown', {
        'add-repository': (_element, event) => {
          if (keyOf(event) === 'Escape') this.clearPathInput();
        },
      }),
      delegateActions(regions.panel, 'click', {
        toggle: (element) =>
          void this.toggle(element.dataset.localPath ?? '', element.dataset.enabled !== 'true'),
        delete: (element) => void this.remove(element.dataset.localPath ?? ''),
      }),
    );
    return () => this.unmount();
  }

  private unmount(): void {
    this.stops.forEach((stop) => stop());
    this.stops = [];
    this.regions = null;
  }

  private toggleOpen(): void {
    this.isOpen = !this.isOpen;
    this.regions?.toggle.setAttribute('aria-expanded', this.isOpen ? 'true' : 'false');
    this.render();
  }

  private render(): void {
    const regions = this.regions;
    if (!regions) return;
    const viewModel = this.dependencies.presenter.present({
      repositories: this.dependencies.repositories.current(),
      isOpen: this.isOpen,
    });
    regions.panel.dataset.open = viewModel.open;
    setHtmlIfChanged(regions.panel, managePanelView(viewModel));
  }

  private async add(): Promise<void> {
    const pathInput = this.regions?.fields('input.add-form-input')[0] ?? null;
    this.showMessage(null);
    const submits = this.regions?.elements('button.add-form-submit') ?? [];
    submits.forEach((submit) => submit.classList.add('is-busy'));
    const outcome = await this.dependencies.addRepository.execute(pathInput?.value ?? '');
    submits.forEach((submit) => submit.classList.remove('is-busy'));
    if (outcome.kind !== 'changed') {
      this.showOutcome(outcome);
      this.flashAddFormError();
      return;
    }
    if (pathInput) pathInput.value = '';
    this.publish(outcome.repositories);
  }

  private async remove(localPath: string): Promise<void> {
    const outcome = await this.dependencies.removeRepository.execute(localPath);
    if (outcome.kind !== 'changed') {
      this.showOutcome(outcome);
      return;
    }
    const leavingRows = this.rowsOf(localPath);
    leavingRows.forEach((row) => row.classList.add('is-leaving'));
    if (leavingRows.length === 0) this.publish(outcome.repositories);
    else
      this.stops.push(
        this.dependencies.scheduler.after(LEAVING_ROW_MILLISECONDS, () =>
          this.publish(outcome.repositories),
        ),
      );
    if (selectedProjectPath(this.dependencies.projectSelection.current()) === localPath) {
      this.dependencies.projectSelection.selectOverview();
    }
  }

  private async toggle(localPath: string, enabled: boolean): Promise<void> {
    const outcome = await this.dependencies.toggleRepository.execute({ localPath, enabled });
    if (outcome.kind === 'changed') this.publish(outcome.repositories);
    else this.showOutcome(outcome);
  }

  private publish(repositories: readonly Repository[]): void {
    this.showMessage(null);
    this.dependencies.repositories.replace(repositories);
  }

  private showOutcome(outcome: RepositoryOutcome): void {
    this.showMessage(this.dependencies.presenter.presentOutcome(outcome));
  }

  private showMessage(message: string | null): void {
    for (const target of this.regions?.elements('[data-role="error-message"]') ?? []) {
      target.textContent = message ?? '';
      target.hidden = message === null;
    }
  }

  private clearPathInput(): void {
    for (const field of this.regions?.fields('input.add-form-input') ?? []) field.value = '';
    this.showMessage(null);
  }

  private flashAddFormError(): void {
    const forms = this.regions?.elements('form.add-form') ?? [];
    forms.forEach((form) => form.classList.remove('is-error'));
    const { scheduler } = this.dependencies;
    this.stops.push(
      scheduler.after(0, () => forms.forEach((form) => form.classList.add('is-error'))),
      scheduler.after(ADD_FORM_ERROR_FLASH_MILLISECONDS, () =>
        forms.forEach((form) => form.classList.remove('is-error')),
      ),
    );
  }

  private rowsOf(localPath: string): readonly ShellElement[] {
    return (this.regions?.elements('.manage-row') ?? []).filter(
      (row) => row.dataset.localPath === localPath,
    );
  }
}
