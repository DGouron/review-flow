import type {
  ProjectFooterInput,
  ProjectFooterPresenter,
} from '@/frontend/modules/projectSelection/interface-adapters/presenters/projectFooter.presenter.js';
import type { ProjectSwitcherPresenter } from '@/frontend/modules/projectSelection/interface-adapters/presenters/projectSwitcher.presenter.js';
import {
  configInfoView,
  configStatusView,
  projectTabsView,
} from '@/frontend/modules/projectSelection/interface-adapters/views/projectSelection.view.js';
import type { OpenOverviewTabUseCase } from '@/frontend/modules/projectSelection/usecases/openOverviewTab.usecase.js';
import type { OpenProjectTabUseCase } from '@/frontend/modules/projectSelection/usecases/openProjectTab.usecase.js';
import type { RestoreProjectTabUseCase } from '@/frontend/modules/projectSelection/usecases/restoreProjectTab.usecase.js';
import { delegateActions } from '@/frontend/shared/foundation/actionDelegation.js';
import { setHtmlIfChanged } from '@/frontend/shared/foundation/domPatch.js';
import type { Language } from '@/frontend/shared/foundation/translator.js';
import type { IconRenderer } from '@/frontend/shared/shell/browserPorts.js';
import type { ObservableValue, ReadableValue } from '@/frontend/shared/shell/observableValue.js';
import type {
  ProjectConfig,
  ProjectSelection,
  Repository,
} from '@/frontend/shared/shell/projectSelection.js';
import type { ShellElement } from '@/frontend/shared/shell/shellElement.js';
import type { ShellPopovers } from '@/frontend/shared/shell/shellPopovers.js';

export type ProjectSwitcherRegions = {
  /** `.project-switcher`: holds the toggle and the tabs. */
  readonly switcher: ShellElement;
  readonly toggle: ShellElement;
  readonly label: ShellElement;
  readonly panel: ShellElement;
  readonly tabs: ShellElement;
  readonly setupLink: ShellElement;
  readonly setupText: ShellElement;
  readonly manageText: ShellElement;
  readonly body: ShellElement;
  readonly overviewSection: ShellElement;
  readonly configStatus: ShellElement;
  readonly configInfo: ShellElement;
  readonly slaLabel: ShellElement;
};

export type ProjectSwitcherControllerDependencies = {
  restoreProjectTab: RestoreProjectTabUseCase;
  openProjectTab: OpenProjectTabUseCase;
  openOverviewTab: OpenOverviewTabUseCase;
  switcherPresenter: ProjectSwitcherPresenter;
  footerPresenter: ProjectFooterPresenter;
  selection: ObservableValue<ProjectSelection>;
  repositories: ObservableValue<readonly Repository[]>;
  popovers: ShellPopovers;
  language: ReadableValue<Language>;
  icons: IconRenderer;
};

export class ProjectSwitcherController {
  private regions: ProjectSwitcherRegions | null = null;
  private activeProjectPath: string | null = null;

  constructor(private readonly dependencies: ProjectSwitcherControllerDependencies) {}

  mount(regions: ProjectSwitcherRegions): () => void {
    this.regions = regions;
    const render = (): void => this.render();
    render();
    const stops = [
      this.dependencies.popovers.subscribe(render),
      this.dependencies.repositories.subscribe(render),
      this.dependencies.language.subscribe(render),
      delegateActions(regions.switcher, 'click', {
        'toggle-projects': () => this.dependencies.popovers.toggle('projects'),
        'select-project-tab': (element) => this.selectTab(element.dataset.tabId ?? ''),
      }),
    ];
    return () => {
      stops.forEach((stop) => stop());
      this.regions = null;
    };
  }

  /** Legacy `initOverviewAndTabs`: reopens the remembered project when it still exists. */
  async start(): Promise<void> {
    const restored = await this.dependencies.restoreProjectTab.execute();
    this.dependencies.repositories.set(restored.repositories);
    if (restored.projectPath === null) this.selectOverview();
    else await this.selectProject(restored.projectPath);
  }

  selectOverview(): void {
    this.dependencies.openOverviewTab.execute();
    this.activeProjectPath = null;
    this.regions?.body.classList.add('overview-tab-active');
    this.regions?.overviewSection.classList.remove('hidden');
    this.dependencies.selection.set({ kind: 'overview' });
    this.render();
  }

  async selectProject(projectPath: string): Promise<void> {
    this.activeProjectPath = projectPath;
    this.regions?.body.classList.remove('overview-tab-active');
    this.regions?.overviewSection.classList.add('hidden');
    this.dependencies.selection.set({ kind: 'project', path: projectPath, status: 'loading' });
    this.render();
    this.renderFooter({ kind: 'loading' });
    const opened = await this.dependencies.openProjectTab.execute(projectPath);
    if (opened.kind === 'loaded') {
      this.publishLoaded(projectPath, opened.config, 'opened');
      return;
    }
    this.dependencies.selection.set({ kind: 'project', path: projectPath, status: 'failed' });
    this.renderFooter(opened);
  }

  /** Legacy settings save: the new config replaces the current one, no project data is reloaded. */
  applySavedConfig(config: ProjectConfig): void {
    if (this.activeProjectPath === null) return;
    this.publishLoaded(this.activeProjectPath, config, 'saved');
  }

  private publishLoaded(
    projectPath: string,
    config: ProjectConfig,
    origin: 'opened' | 'saved',
  ): void {
    this.dependencies.selection.set({
      kind: 'project',
      path: projectPath,
      status: 'loaded',
      origin,
      config,
    });
    this.renderFooter({ kind: 'loaded', projectPath, config });
  }

  private selectTab(tabId: string): void {
    this.dependencies.popovers.close('projects');
    if (!tabId) return;
    if (tabId === 'overview') this.selectOverview();
    else void this.selectProject(tabId);
  }

  private render(): void {
    const regions = this.regions;
    if (!regions) return;
    const viewModel = this.dependencies.switcherPresenter.present({
      repositories: this.dependencies.repositories.current(),
      activeProjectPath: this.activeProjectPath,
    });
    const isOpen = this.dependencies.popovers.isOpen('projects');
    setHtmlIfChanged(regions.tabs, projectTabsView(viewModel.tabs));
    regions.toggle.setAttribute('aria-expanded', isOpen ? 'true' : 'false');
    regions.toggle.setAttribute('aria-label', viewModel.switchLabel);
    regions.toggle.setAttribute('title', viewModel.switchLabel);
    regions.panel.hidden = !isOpen;
    regions.label.textContent = viewModel.label;
    regions.setupLink.classList.toggle('hidden', viewModel.setupHidden);
    regions.setupText.textContent = viewModel.setupLabel;
    regions.manageText.textContent = viewModel.manageLabel;
  }

  private renderFooter(input: ProjectFooterInput): void {
    const regions = this.regions;
    if (!regions) return;
    const viewModel = this.dependencies.footerPresenter.present(input);
    regions.configStatus.innerHTML = configStatusView(viewModel.status).toString();
    regions.configStatus.className = viewModel.status.className;
    if (viewModel.info === null) {
      regions.configInfo.classList.add('hidden');
    } else {
      regions.configInfo.innerHTML = configInfoView(viewModel.info).toString();
      regions.configInfo.classList.remove('hidden');
    }
    if (viewModel.slaLabel !== null) regions.slaLabel.textContent = viewModel.slaLabel;
    this.dependencies.icons.refresh();
  }
}
