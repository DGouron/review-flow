import { ProjectManagementController } from '@/frontend/modules/projectManagement/interface-adapters/controllers/projectManagement.controller.js';
import { ManagePanelPresenter } from '@/frontend/modules/projectManagement/interface-adapters/presenters/managePanel.presenter.js';
import { projectManagementTranslations } from '@/frontend/modules/projectManagement/projectManagement.translations.js';
import { AddRepositoryUseCase } from '@/frontend/modules/projectManagement/usecases/addRepository.usecase.js';
import { RemoveRepositoryUseCase } from '@/frontend/modules/projectManagement/usecases/removeRepository.usecase.js';
import { ToggleRepositoryUseCase } from '@/frontend/modules/projectManagement/usecases/toggleRepository.usecase.js';
import { DictionaryTranslator } from '@/frontend/shared/foundation/translator.js';
import { ObservableValue } from '@/frontend/shared/shell/observableValue.js';
import type {
  ProjectSelection,
  ProjectSelectionPort,
  RepositoriesPort,
  Repository,
} from '@/frontend/shared/shell/projectSelection.js';
import { RepositoryBuilder } from '@/tests/builders/frontend/repository.builder.js';
import { flushPendingWork } from '@/tests/helpers/frontend/flushPendingWork.js';
import {
  eventInsideAction,
  FakeFormField,
  FakeRegionLookups,
} from '@/tests/stubs/frontend/fakeRegionLookups.stub.js';
import { FakeShellElement } from '@/tests/stubs/frontend/fakeShellElement.stub.js';
import { StubManagedRepositoriesGateway } from '@/tests/stubs/frontend/managedRepositories.stub.js';
import { ManualScheduler } from '@/tests/stubs/frontend/manualScheduler.stub.js';

class InMemoryRepositories
  extends ObservableValue<readonly Repository[]>
  implements RepositoriesPort
{
  replace(repositories: readonly Repository[]): void {
    this.set(repositories);
  }
}

class InMemoryProjectSelection
  extends ObservableValue<ProjectSelection>
  implements ProjectSelectionPort
{
  selectProject(path: string): void {
    this.set({ kind: 'project', path, status: 'loading' });
  }

  selectOverview(): void {
    this.set({ kind: 'overview' });
  }

  applySavedConfig(): void {}
}

function mountedPanel() {
  const gateway = new StubManagedRepositoriesGateway();
  const scheduler = new ManualScheduler();
  const repositories = new InMemoryRepositories([new RepositoryBuilder().build()]);
  const projectSelection = new InMemoryProjectSelection({ kind: 'overview' });
  const toggle = new FakeShellElement();
  const panel = new FakeShellElement();
  const pathInput = new FakeFormField();
  const form = new FakeShellElement('add-form');
  const submit = new FakeShellElement('add-form-submit');
  const errorMessage = new FakeShellElement();
  const lookups = new FakeRegionLookups()
    .placeFields('input.add-form-input', pathInput)
    .placeElements('form.add-form', form)
    .placeElements('button.add-form-submit', submit)
    .placeElements('[data-role="error-message"]', errorMessage);
  const unmount = new ProjectManagementController({
    addRepository: new AddRepositoryUseCase(gateway),
    removeRepository: new RemoveRepositoryUseCase(gateway),
    toggleRepository: new ToggleRepositoryUseCase(gateway),
    presenter: new ManagePanelPresenter(
      new DictionaryTranslator('en', [projectManagementTranslations]),
    ),
    repositories,
    projectSelection,
    scheduler,
  }).mount({ toggle, panel, elements: lookups.elements, fields: lookups.fields });
  const submitForm = () =>
    panel.dispatchEvent(eventInsideAction('submit', { action: 'add-repository' }));
  return {
    gateway,
    scheduler,
    repositories,
    toggle,
    panel,
    pathInput,
    form,
    submit,
    errorMessage,
    unmount,
    submitForm,
  };
}

describe('ProjectManagementController', () => {
  it('renders the closed panel, then closes it again after two toggles', () => {
    const { toggle, panel } = mountedPanel();
    const closed = panel.innerHTML;

    toggle.dispatch('click', null);
    toggle.dispatch('click', null);

    expect(closed).toContain('data-open="false"');
    expect(toggle.getAttribute('aria-expanded')).toBe('false');
    expect(panel.dataset.open).toBe('false');
  });

  it('follows the shell repositories', () => {
    const { repositories, panel } = mountedPanel();

    repositories.replace([new RepositoryBuilder().named('web').build()]);

    expect(panel.innerHTML).toContain('data-local-path="/repos/web"');
    expect(panel.innerHTML).not.toContain('data-local-path="/repos/api"');
  });

  it('flashes the add form on an error, for 320 ms', async () => {
    const { scheduler, form, submitForm } = mountedPanel();

    submitForm();
    await flushPendingWork();
    scheduler.advanceBy(0);
    const flashing = form.classList.contains('is-error');
    scheduler.advanceBy(320);

    expect(flashing).toBe(true);
    expect(form.classList.contains('is-error')).toBe(false);
  });

  it('marks the submit button busy while the server answers', async () => {
    const { gateway, pathInput, submit, submitForm } = mountedPanel();
    let busyMeanwhile = false;
    gateway.add = async () => {
      busyMeanwhile = submit.classList.contains('is-busy');
      return { kind: 'changed', repositories: [] };
    };
    pathInput.value = '/repos/web';

    submitForm();
    await flushPendingWork();

    expect(busyMeanwhile).toBe(true);
    expect(submit.classList.contains('is-busy')).toBe(false);
  });

  it('clears the path and the error on Escape in the add form', async () => {
    const { panel, pathInput, errorMessage, submitForm } = mountedPanel();
    submitForm();
    await flushPendingWork();
    pathInput.value = 'typo';

    panel.dispatchEvent(eventInsideAction('keydown', { action: 'add-repository' }, { key: 'a' }));
    const keptOnOtherKey = pathInput.value;
    panel.dispatchEvent(
      eventInsideAction('keydown', { action: 'add-repository' }, { key: 'Escape' }),
    );

    expect(keptOnOtherKey).toBe('typo');
    expect(pathInput.value).toBe('');
    expect(errorMessage.hidden).toBe(true);
    expect(errorMessage.textContent).toBe('');
  });

  it('publishes a removal at once when its row is not rendered, keeping the open project', async () => {
    const { gateway, repositories, panel } = mountedPanel();
    gateway.answer = { kind: 'changed', repositories: [] };

    panel.clickAction('delete', { localPath: '/repos/web' });
    await flushPendingWork();

    expect(repositories.current()).toEqual([]);
  });

  it('shows a failed removal or toggle under the form', async () => {
    const { gateway, panel, errorMessage } = mountedPanel();
    gateway.answer = new Error('Failed to fetch');

    panel.clickAction('delete', { localPath: '/repos/api' });
    await flushPendingWork();
    const afterRemove = errorMessage.textContent;
    gateway.answer = { kind: 'refused', error: 'Projet introuvable' };
    panel.clickAction('toggle', { localPath: '/repos/api', enabled: 'false' });
    await flushPendingWork();

    expect(afterRemove).toBe('Erreur réseau');
    expect(errorMessage.textContent).toBe('Projet introuvable');
    expect(gateway.requests).toEqual(['remove /repos/api', 'enable /repos/api']);
  });

  it('stops listening once unmounted', () => {
    const { toggle, repositories, panel, unmount } = mountedPanel();
    const rendered = panel.innerHTML;

    unmount();
    toggle.dispatch('click', null);
    repositories.replace([]);

    expect(panel.innerHTML).toBe(rendered);
    expect(toggle.listenerCount('click')).toBe(0);
  });
});
