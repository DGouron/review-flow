import { economicsTranslations } from '@/frontend/modules/economics/economics.translations.js';
import type { BudgetEventsGateway } from '@/frontend/modules/economics/entities/economics.gateway.js';
import { EconomicsController } from '@/frontend/modules/economics/interface-adapters/controllers/economics.controller.js';
import { BudgetPresenter } from '@/frontend/modules/economics/interface-adapters/presenters/budget.presenter.js';
import { TokenUsagePresenter } from '@/frontend/modules/economics/interface-adapters/presenters/tokenUsage.presenter.js';
import { ApplyBudgetLimitUseCase } from '@/frontend/modules/economics/usecases/applyBudgetLimit.usecase.js';
import { LoadBudgetLimitUseCase } from '@/frontend/modules/economics/usecases/loadBudgetLimit.usecase.js';
import { LoadBudgetStatusUseCase } from '@/frontend/modules/economics/usecases/loadBudgetStatus.usecase.js';
import { LoadTokenUsageUseCase } from '@/frontend/modules/economics/usecases/loadTokenUsage.usecase.js';
import { DictionaryTranslator } from '@/frontend/shared/foundation/translator.js';
import { LanguageSwitch } from '@/frontend/shared/shell/languageSwitch.js';
import { ObservableValue } from '@/frontend/shared/shell/observableValue.js';
import type { ProjectSelection } from '@/frontend/shared/shell/projectSelection.js';
import { BudgetStatusBuilder } from '@/tests/builders/frontend/budgetStatus.builder.js';
import { ProjectConfigBuilder } from '@/tests/builders/frontend/projectConfig.builder.js';
import { TokenUsageSummaryBuilder } from '@/tests/builders/frontend/tokenUsageSummary.builder.js';
import { flushPendingWork } from '@/tests/helpers/frontend/flushPendingWork.js';
import { FakeSlider } from '@/tests/helpers/frontend/settingsOverviewPage.js';
import { StubBudgetGateway, StubTokenUsageGateway } from '@/tests/stubs/frontend/economics.stub.js';
import { FakeShellElement } from '@/tests/stubs/frontend/fakeShellElement.stub.js';
import { ManualScheduler } from '@/tests/stubs/frontend/manualScheduler.stub.js';
import { CountingIconRenderer, RecordingNotifier } from '@/tests/stubs/frontend/shellPorts.stub.js';

class SilentBudgetEvents implements BudgetEventsGateway {
  onStatus(): () => void {
    return () => {};
  }

  onExceeded(): () => void {
    return () => {};
  }
}

function loaded(path: string, origin: 'opened' | 'saved'): ProjectSelection {
  return {
    kind: 'project',
    path,
    status: 'loaded',
    origin,
    config: new ProjectConfigBuilder().build(),
  };
}

function mountedEconomics() {
  const translator = new DictionaryTranslator('en', [economicsTranslations]);
  const language = new LanguageSwitch(translator);
  const tokenUsageGateway = new StubTokenUsageGateway(new TokenUsageSummaryBuilder().build());
  const budgetGateway = new StubBudgetGateway(new BudgetStatusBuilder().build());
  const projectSelection = new ObservableValue<ProjectSelection>({ kind: 'overview' });
  const page = new FakeShellElement();
  const regions = {
    page,
    body: new FakeShellElement(),
    overlay: new FakeShellElement(),
    sheet: new FakeShellElement(),
    tokenUsage: new FakeShellElement(),
    budgetTile: new FakeShellElement(),
    headerBudgetLabel: new FakeShellElement(),
    slider: new FakeSlider(),
    sliderValue: new FakeShellElement(),
    applyButton: new FakeShellElement(),
    saveStatus: new FakeShellElement(),
    sheetTitle: new FakeShellElement(),
    tokenUsageTitle: new FakeShellElement(),
    monthlyBudgetTitle: new FakeShellElement(),
    capLabel: new FakeShellElement(),
  };
  const unmount = new EconomicsController({
    loadTokenUsage: new LoadTokenUsageUseCase(tokenUsageGateway),
    loadBudgetStatus: new LoadBudgetStatusUseCase(budgetGateway),
    loadBudgetLimit: new LoadBudgetLimitUseCase(budgetGateway),
    applyBudgetLimit: new ApplyBudgetLimitUseCase(budgetGateway),
    tokenUsagePresenter: new TokenUsagePresenter(translator),
    budgetPresenter: new BudgetPresenter(translator),
    budgetEvents: new SilentBudgetEvents(),
    projectSelection,
    language,
    notifier: new RecordingNotifier(),
    icons: new CountingIconRenderer(),
    scheduler: new ManualScheduler(),
  }).mount(regions);
  return { tokenUsageGateway, budgetGateway, projectSelection, language, regions, unmount };
}

describe('EconomicsController', () => {
  it('loads the token usage of an opened project, not of a saved config', async () => {
    const { tokenUsageGateway, projectSelection } = mountedEconomics();

    projectSelection.set(loaded('/repos/api', 'opened'));
    projectSelection.set(loaded('/repos/api', 'saved'));
    await flushPendingWork();

    expect(tokenUsageGateway.requests).toHaveLength(1);
  });

  it('keeps the tile of the last project once the overview is back', async () => {
    const { tokenUsageGateway, projectSelection, regions } = mountedEconomics();
    projectSelection.set(loaded('/repos/api', 'opened'));
    await flushPendingWork();
    projectSelection.set({ kind: 'overview' });

    regions.page.clickAction('open-economics');
    await flushPendingWork();

    expect(tokenUsageGateway.requests).toHaveLength(1);
    expect(regions.tokenUsage.innerHTML).toContain('token-usage-tile');
  });

  it('renders its labels and tiles again in the new language', async () => {
    const { projectSelection, language, regions } = mountedEconomics();
    projectSelection.set(loaded('/repos/api', 'opened'));
    await flushPendingWork();

    language.change('fr');

    expect(regions.sheetTitle.textContent).toBe('Économie & Budget IA');
    expect(regions.applyButton.textContent).toBe('Appliquer');
    expect(regions.tokenUsage.innerHTML).toContain('3 sessions ce mois-ci');
  });

  it('shows a loading error in the tile and keeps the header label when the status fails', async () => {
    const { budgetGateway, regions } = mountedEconomics();
    await flushPendingWork();
    const header = regions.headerBudgetLabel.textContent;

    budgetGateway.status = new Error('Failed to fetch');
    budgetGateway.limit = new Error('Failed to fetch');
    regions.page.clickAction('open-economics');
    await flushPendingWork();

    expect(header).toBe('$12.50/$200');
    expect(regions.budgetTile.innerHTML).toBe('<div class="empty-state">Loading error</div>');
    expect(regions.headerBudgetLabel.textContent).toBe('$12.50/$200');
    expect(regions.slider.value).toBe('200');
  });

  it('shows a refused limit without refreshing the tile', async () => {
    const { budgetGateway, regions } = mountedEconomics();
    await flushPendingWork();
    budgetGateway.saveAnswer = { saved: false, error: 'Too high' };
    budgetGateway.status = new BudgetStatusBuilder().exceeded().build();

    regions.applyButton.dispatch('click', null);
    await flushPendingWork();

    expect(regions.saveStatus.textContent).toBe('Too high');
    expect(regions.budgetTile.innerHTML).not.toContain('Budget exceeded');
  });

  it('closes on the close action and ignores other keys', () => {
    const { regions } = mountedEconomics();
    regions.page.clickAction('open-economics');

    regions.page.pressKey('Enter');
    const stillOpen = regions.sheet.classList.contains('open');
    regions.page.clickAction('close-economics-sheet');

    expect(stillOpen).toBe(true);
    expect(regions.sheet.classList.contains('open')).toBe(false);
  });

  it('stops listening once unmounted', () => {
    const { regions, unmount } = mountedEconomics();

    unmount();
    regions.page.clickAction('open-economics');

    expect(regions.sheet.classList.contains('open')).toBe(false);
    expect(regions.slider.listenerCount('input')).toBe(0);
    expect(regions.applyButton.listenerCount('click')).toBe(0);
  });
});
