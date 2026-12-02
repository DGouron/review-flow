import { LogsSheetController } from '@/frontend/modules/logs/interface-adapters/controllers/logsSheet.controller.js';
import { LogsHttpGateway } from '@/frontend/modules/logs/interface-adapters/gateways/logs.http.gateway.js';
import { LogStreamRealtimeGateway } from '@/frontend/modules/logs/interface-adapters/gateways/logStream.realtime.gateway.js';
import { LogsSheetPresenter } from '@/frontend/modules/logs/interface-adapters/presenters/logsSheet.presenter.js';
import { LoadLogsUseCase } from '@/frontend/modules/logs/usecases/loadLogs.usecase.js';
import type { HttpClient } from '@/frontend/shared/foundation/httpClient.js';
import type { RealtimeClient } from '@/frontend/shared/foundation/realtimeClient.js';
import type { Translator } from '@/frontend/shared/foundation/translator.js';
import type { IconRenderer } from '@/frontend/shared/shell/browserPorts.js';

export type LogsModuleDependencies = {
  httpClient: HttpClient;
  realtimeClient: RealtimeClient;
  translator: Translator;
  icons: IconRenderer;
};

export function composeLogs(dependencies: LogsModuleDependencies): LogsSheetController {
  return new LogsSheetController({
    loadLogs: new LoadLogsUseCase(new LogsHttpGateway(dependencies.httpClient)),
    logStream: new LogStreamRealtimeGateway(dependencies.realtimeClient),
    presenter: new LogsSheetPresenter(dependencies.translator),
    icons: dependencies.icons,
  });
}
