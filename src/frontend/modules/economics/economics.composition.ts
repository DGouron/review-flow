import { EconomicsController } from '@/frontend/modules/economics/interface-adapters/controllers/economics.controller.js';
import { BudgetHttpGateway } from '@/frontend/modules/economics/interface-adapters/gateways/budget.http.gateway.js';
import { BudgetEventsRealtimeGateway } from '@/frontend/modules/economics/interface-adapters/gateways/budgetEvents.realtime.gateway.js';
import { TokenUsageHttpGateway } from '@/frontend/modules/economics/interface-adapters/gateways/tokenUsage.http.gateway.js';
import { BudgetPresenter } from '@/frontend/modules/economics/interface-adapters/presenters/budget.presenter.js';
import { TokenUsagePresenter } from '@/frontend/modules/economics/interface-adapters/presenters/tokenUsage.presenter.js';
import { ApplyBudgetLimitUseCase } from '@/frontend/modules/economics/usecases/applyBudgetLimit.usecase.js';
import { LoadBudgetLimitUseCase } from '@/frontend/modules/economics/usecases/loadBudgetLimit.usecase.js';
import { LoadBudgetStatusUseCase } from '@/frontend/modules/economics/usecases/loadBudgetStatus.usecase.js';
import { LoadTokenUsageUseCase } from '@/frontend/modules/economics/usecases/loadTokenUsage.usecase.js';
import type { HttpClient } from '@/frontend/shared/foundation/httpClient.js';
import type { RealtimeClient } from '@/frontend/shared/foundation/realtimeClient.js';
import type { Scheduler } from '@/frontend/shared/foundation/scheduler.js';
import type { Language, Translator } from '@/frontend/shared/foundation/translator.js';
import type { Notifier } from '@/frontend/shared/shell/activityPorts.js';
import type { IconRenderer } from '@/frontend/shared/shell/browserPorts.js';
import type { ReadableValue } from '@/frontend/shared/shell/observableValue.js';
import type { ProjectSelection } from '@/frontend/shared/shell/projectSelection.js';

export type EconomicsModuleDependencies = {
  httpClient: HttpClient;
  realtimeClient: RealtimeClient;
  scheduler: Scheduler;
  translator: Translator;
  language: ReadableValue<Language>;
  projectSelection: ReadableValue<ProjectSelection>;
  notifier: Notifier;
  icons: IconRenderer;
};

export function composeEconomics(dependencies: EconomicsModuleDependencies): EconomicsController {
  const budgetGateway = new BudgetHttpGateway(dependencies.httpClient);
  return new EconomicsController({
    loadTokenUsage: new LoadTokenUsageUseCase(new TokenUsageHttpGateway(dependencies.httpClient)),
    loadBudgetStatus: new LoadBudgetStatusUseCase(budgetGateway),
    loadBudgetLimit: new LoadBudgetLimitUseCase(budgetGateway),
    applyBudgetLimit: new ApplyBudgetLimitUseCase(budgetGateway),
    tokenUsagePresenter: new TokenUsagePresenter(dependencies.translator),
    budgetPresenter: new BudgetPresenter(dependencies.translator),
    budgetEvents: new BudgetEventsRealtimeGateway(dependencies.realtimeClient),
    projectSelection: dependencies.projectSelection,
    language: dependencies.language,
    notifier: dependencies.notifier,
    icons: dependencies.icons,
    scheduler: dependencies.scheduler,
  });
}
