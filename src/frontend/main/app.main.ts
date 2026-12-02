import { composeServerStatus } from '@/frontend/modules/serverStatus/serverStatus.composition.js';
import { serverStatusTranslations } from '@/frontend/modules/serverStatus/serverStatus.translations.js';
import { openBrowserSocket } from '@/frontend/shared/foundation/browserSocket.js';
import { FetchHttpClient } from '@/frontend/shared/foundation/fetchHttpClient.js';
import { BrowserScheduler } from '@/frontend/shared/foundation/scheduler.js';
import { DictionaryTranslator, parseLanguage } from '@/frontend/shared/foundation/translator.js';
import { WebSocketRealtimeClient } from '@/frontend/shared/foundation/webSocketRealtimeClient.js';
import { WebStorage } from '@/frontend/shared/foundation/webStorage.js';

const LANGUAGE_STORAGE_KEY = 'review-flow-language';

const storage = new WebStorage(window.localStorage);
const scheduler = new BrowserScheduler();
const httpClient = new FetchHttpClient((url, init) => window.fetch(url, init));
const realtimeClient = new WebSocketRealtimeClient({
  url: `ws://${window.location.host}/ws`,
  openSocket: openBrowserSocket,
  scheduler,
});
const translator = new DictionaryTranslator(
  parseLanguage(storage.read(LANGUAGE_STORAGE_KEY)) ?? 'en',
  [serverStatusTranslations],
);

const serverStatusRoot = document.getElementById('server-status');
if (serverStatusRoot) {
  composeServerStatus({ httpClient, realtimeClient, scheduler, translator }).mount(
    serverStatusRoot,
  );
}
realtimeClient.connect();
