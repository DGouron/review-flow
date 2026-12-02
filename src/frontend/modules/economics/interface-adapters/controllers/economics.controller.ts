import type { BudgetStatus } from '@/frontend/modules/economics/entities/budget.js';
import type { BudgetEventsGateway } from '@/frontend/modules/economics/entities/economics.gateway.js';
import type { TokenUsageSummary } from '@/frontend/modules/economics/entities/tokenUsageSummary.js';
import type { BudgetPresenter } from '@/frontend/modules/economics/interface-adapters/presenters/budget.presenter.js';
import type { TokenUsagePresenter } from '@/frontend/modules/economics/interface-adapters/presenters/tokenUsage.presenter.js';
import {
  budgetTileView,
  tokenUsageTileView,
} from '@/frontend/modules/economics/interface-adapters/views/economics.view.js';
import type { ApplyBudgetLimitUseCase } from '@/frontend/modules/economics/usecases/applyBudgetLimit.usecase.js';
import type { LoadBudgetLimitUseCase } from '@/frontend/modules/economics/usecases/loadBudgetLimit.usecase.js';
import type { LoadBudgetStatusUseCase } from '@/frontend/modules/economics/usecases/loadBudgetStatus.usecase.js';
import type { LoadTokenUsageUseCase } from '@/frontend/modules/economics/usecases/loadTokenUsage.usecase.js';
import { delegateActions } from '@/frontend/shared/foundation/actionDelegation.js';
import { setHtmlIfChanged } from '@/frontend/shared/foundation/domPatch.js';
import type {
  ActionRoot,
  DelegatedEvent,
  ViewTarget,
} from '@/frontend/shared/foundation/domSeam.js';
import type { Scheduler } from '@/frontend/shared/foundation/scheduler.js';
import type { Language } from '@/frontend/shared/foundation/translator.js';
import type { Notifier } from '@/frontend/shared/shell/activityPorts.js';
import type { IconRenderer } from '@/frontend/shared/shell/browserPorts.js';
import type { ValueField } from '@/frontend/shared/shell/elementLookup.js';
import type { ReadableValue } from '@/frontend/shared/shell/observableValue.js';
import type { ProjectSelection } from '@/frontend/shared/shell/projectSelection.js';
import type { ShellElement } from '@/frontend/shared/shell/shellElement.js';
import { keyOf } from '@/frontend/shared/shell/shellElement.js';

export type EconomicsRegions = {
  /** The page: `open-economics` / `close-economics-sheet` clicks and `Escape`. */
  readonly page: ActionRoot;
  readonly body: ShellElement;
  readonly overlay: ShellElement;
  readonly sheet: ShellElement;
  readonly tokenUsage: ViewTarget;
  readonly budgetTile: ViewTarget;
  readonly headerBudgetLabel: ShellElement;
  readonly slider: ShellElement & ValueField;
  readonly sliderValue: ShellElement;
  readonly applyButton: ShellElement;
  readonly saveStatus: ShellElement;
  readonly sheetTitle: ShellElement;
  readonly tokenUsageTitle: ShellElement;
  readonly monthlyBudgetTitle: ShellElement;
  readonly capLabel: ShellElement;
};

export type EconomicsControllerDependencies = {
  loadTokenUsage: LoadTokenUsageUseCase;
  loadBudgetStatus: LoadBudgetStatusUseCase;
  loadBudgetLimit: LoadBudgetLimitUseCase;
  applyBudgetLimit: ApplyBudgetLimitUseCase;
  tokenUsagePresenter: TokenUsagePresenter;
  budgetPresenter: BudgetPresenter;
  budgetEvents: BudgetEventsGateway;
  projectSelection: ReadableValue<ProjectSelection>;
  language: ReadableValue<Language>;
  notifier: Notifier;
  icons: IconRenderer;
  scheduler: Scheduler;
};

type Shown<Value> = { readonly value: Value } | null;

/** Legacy `openEconomicsSheet`, `refreshTokenUsageTile`, `refreshBudgetTile`, `initBudgetSlider` and budget messages. */
export class EconomicsController {
  private regions: EconomicsRegions | null = null;
  private projectPath: string | null = null;
  private shownTokenUsage: Shown<TokenUsageSummary | null> = null;
  private shownBudget: Shown<BudgetStatus | null> = null;

  constructor(private readonly dependencies: EconomicsControllerDependencies) {}

  mount(regions: EconomicsRegions): () => void {
    this.regions = regions;
    this.renderLabels();
    const stops = [
      ...this.bindPage(regions),
      ...this.bindSlider(regions),
      this.dependencies.projectSelection.subscribe((selection) => this.follow(selection)),
      this.dependencies.language.subscribe(() => this.renderAgain()),
      this.dependencies.budgetEvents.onStatus((status) => this.renderBudget(status)),
      this.dependencies.budgetEvents.onExceeded((exceeded) =>
        this.dependencies.notifier.notify(
          this.dependencies.budgetPresenter.exceededToast(exceeded),
          'error',
        ),
      ),
    ];
    void this.refreshBudget();
    void this.refreshSliderLimit();
    return () => {
      stops.forEach((stop) => stop());
      this.regions = null;
    };
  }

  private bindPage(regions: EconomicsRegions): Array<() => void> {
    const closeOnEscape = (event: DelegatedEvent): void => {
      if (keyOf(event) === 'Escape') this.close();
    };
    regions.page.addEventListener('keydown', closeOnEscape);
    return [
      delegateActions(regions.page, 'click', {
        'open-economics': () => this.open(),
        'close-economics-sheet': () => this.close(),
      }),
      () => regions.page.removeEventListener('keydown', closeOnEscape),
    ];
  }

  private bindSlider(regions: EconomicsRegions): Array<() => void> {
    const showSliderValue = (): void => {
      regions.sliderValue.textContent = this.dependencies.budgetPresenter.sliderValue(
        regions.slider.value,
      );
    };
    const apply = (): void => void this.applyLimit();
    regions.slider.addEventListener('input', showSliderValue);
    regions.applyButton.addEventListener('click', apply);
    return [
      () => regions.slider.removeEventListener('input', showSliderValue),
      () => regions.applyButton.removeEventListener('click', apply),
    ];
  }

  private follow(selection: ProjectSelection): void {
    if (selection.kind === 'overview') this.projectPath = null;
    if (selection.kind !== 'project' || selection.status !== 'loaded') return;
    this.projectPath = selection.path;
    if (selection.origin === 'opened') void this.refreshTokenUsage();
  }

  private open(): void {
    const regions = this.regions;
    if (!regions) return;
    regions.overlay.classList.add('open');
    regions.sheet.classList.add('open');
    regions.body.style.setProperty('overflow', 'hidden');
    void this.refreshTokenUsage();
    void this.refreshBudget();
    void this.refreshSliderLimit();
    this.dependencies.icons.refresh();
  }

  private close(): void {
    const regions = this.regions;
    if (!regions) return;
    regions.overlay.classList.remove('open');
    regions.sheet.classList.remove('open');
    regions.body.style.setProperty('overflow', '');
  }

  private async refreshTokenUsage(): Promise<void> {
    if (this.projectPath === null) return;
    const summary = await this.dependencies.loadTokenUsage.execute({
      projectPath: this.projectPath,
      nowMilliseconds: this.dependencies.scheduler.now(),
    });
    this.renderTokenUsage(summary);
  }

  private async refreshBudget(): Promise<void> {
    const status = await this.dependencies.loadBudgetStatus.execute();
    this.renderBudget(status);
    const label = status === null ? null : this.dependencies.budgetPresenter.headerLabel(status);
    if (label !== null && this.regions) this.regions.headerBudgetLabel.textContent = label;
  }

  private async refreshSliderLimit(): Promise<void> {
    const limitUsd = await this.dependencies.loadBudgetLimit.execute();
    const regions = this.regions;
    if (limitUsd === null || !regions) return;
    regions.slider.value = String(limitUsd);
    regions.sliderValue.textContent = this.dependencies.budgetPresenter.sliderValue(
      String(limitUsd),
    );
  }

  private async applyLimit(): Promise<void> {
    const regions = this.regions;
    if (!regions) return;
    regions.saveStatus.textContent = '';
    const save = await this.dependencies.applyBudgetLimit.execute(Number(regions.slider.value));
    const status = this.dependencies.budgetPresenter.saveStatus(save);
    regions.saveStatus.textContent = status.text;
    regions.saveStatus.className = status.className;
    if (save.kind === 'saved') await this.refreshBudget();
  }

  private renderTokenUsage(summary: TokenUsageSummary | null): void {
    this.shownTokenUsage = { value: summary };
    setHtmlIfChanged(
      this.regions?.tokenUsage ?? null,
      tokenUsageTileView(this.dependencies.tokenUsagePresenter.present(summary)),
    );
  }

  private renderBudget(status: BudgetStatus | null): void {
    this.shownBudget = { value: status };
    setHtmlIfChanged(
      this.regions?.budgetTile ?? null,
      budgetTileView(this.dependencies.budgetPresenter.present(status)),
    );
  }

  private renderAgain(): void {
    this.renderLabels();
    if (this.shownTokenUsage) this.renderTokenUsage(this.shownTokenUsage.value);
    if (this.shownBudget) this.renderBudget(this.shownBudget.value);
  }

  private renderLabels(): void {
    const regions = this.regions;
    if (!regions) return;
    const labels = this.dependencies.budgetPresenter.labels();
    regions.sheetTitle.textContent = labels.sheetTitle;
    regions.tokenUsageTitle.textContent = labels.tokenUsageTitle;
    regions.monthlyBudgetTitle.textContent = labels.monthlyBudgetTitle;
    regions.capLabel.textContent = labels.capLabel;
    regions.applyButton.textContent = labels.applyLabel;
  }
}
