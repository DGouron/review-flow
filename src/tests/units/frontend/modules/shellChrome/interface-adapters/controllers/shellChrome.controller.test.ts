import { composeShellChrome } from '@/frontend/modules/shellChrome/shellChrome.composition.js';
import { shellChromeTranslations } from '@/frontend/modules/shellChrome/shellChrome.translations.js';
import type { Language } from '@/frontend/shared/foundation/translator.js';
import { DictionaryTranslator } from '@/frontend/shared/foundation/translator.js';
import { LanguageSwitch } from '@/frontend/shared/shell/languageSwitch.js';
import { ShellPopovers } from '@/frontend/shared/shell/shellPopovers.js';
import { flushPendingWork } from '@/tests/helpers/frontend/flushPendingWork.js';
import { FakeHttpServer } from '@/tests/stubs/frontend/fakeHttpServer.stub.js';
import { FakeShellElement } from '@/tests/stubs/frontend/fakeShellElement.stub.js';
import { InMemoryStorage } from '@/tests/stubs/frontend/inMemoryStorage.stub.js';

function mountedChrome(options: { language?: Language; stored?: Record<string, string> } = {}) {
  const server = new FakeHttpServer()
    .answerJson('GET', '/api/settings', { language: null })
    .answerJson('POST', '/api/settings/language', { success: true });
  const storage = new InMemoryStorage(options.stored ?? {});
  const translator = new DictionaryTranslator(options.language ?? 'en', [shellChromeTranslations]);
  const languageSwitch = new LanguageSwitch(translator);
  const popovers = new ShellPopovers();
  const controller = composeShellChrome({
    httpClient: server.httpClient(),
    storage,
    translator,
    languageSwitch,
    popovers,
  });
  const regions = {
    page: new FakeShellElement(),
    root: new FakeShellElement(),
    languageSlot: new FakeShellElement(),
    textSizeSlot: new FakeShellElement(),
    logsButton: new FakeShellElement(),
    costsButton: new FakeShellElement(),
    settingsButton: new FakeShellElement(),
    settingsLabel: new FakeShellElement(),
  };
  const unmount = controller.mount(regions);
  return { server, storage, languageSwitch, popovers, controller, regions, unmount };
}

describe('ShellChromeController', () => {
  it('renders the toggles, the page language and text size, and the header labels', () => {
    const { regions } = mountedChrome({ stored: { 'review-flow-text-size': 'large' } });

    expect(regions.root.getAttribute('lang')).toBe('en');
    expect(regions.root.dataset.textSize).toBe('large');
    expect(regions.languageSlot.innerHTML).toContain('aria-pressed="false"');
    expect(regions.textSizeSlot.innerHTML).toContain('115%');
    expect(regions.logsButton.getAttribute('title')).toBe('Logs');
    expect(regions.costsButton.getAttribute('aria-label')).toBe('AI budget');
    expect(regions.settingsButton.getAttribute('title')).toBe('Settings');
    expect(regions.settingsLabel.textContent).toBe('Settings');
  });

  it('switches language, stores it, saves it on the server and renders in the new language', async () => {
    const { regions, storage, server, languageSwitch } = mountedChrome();

    regions.page.clickAction('toggle-language');
    await flushPendingWork();

    expect(languageSwitch.current()).toBe('fr');
    expect(storage.read('review-flow-language')).toBe('fr');
    expect(server.requests.at(-1)).toEqual({
      method: 'POST',
      url: '/api/settings/language',
      body: { language: 'fr' },
    });
    expect(regions.root.getAttribute('lang')).toBe('fr');
    expect(regions.settingsLabel.textContent).toBe('Paramètres');
    expect(regions.languageSlot.innerHTML).toContain('aria-pressed="true"');
  });

  it('cycles the text size', () => {
    const { regions, storage } = mountedChrome();

    regions.page.clickAction('cycle-text-size');

    expect(regions.root.dataset.textSize).toBe('large');
    expect(storage.read('review-flow-text-size')).toBe('large');
  });

  it('applies the server language at start', async () => {
    const { server, controller, languageSwitch, storage } = mountedChrome({
      stored: { 'review-flow-language': 'en' },
    });
    server.answerJson('GET', '/api/settings', { language: 'fr' });

    await controller.start();

    expect(languageSwitch.current()).toBe('fr');
    expect(storage.read('review-flow-language')).toBe('fr');
  });

  it('keeps the current language when the server cannot be reached', async () => {
    const { server, controller, languageSwitch } = mountedChrome({ language: 'fr' });
    server.fail('GET', '/api/settings');

    await controller.start();

    expect(languageSwitch.current()).toBe('fr');
  });

  it('closes every popover on a click outside them or on Escape', () => {
    const { regions, popovers } = mountedChrome();
    popovers.toggle('projects');
    regions.page.clickWithin(['.project-switcher']);
    const stillOpenInside = popovers.isOpen('projects');

    regions.page.clickWithin([]);
    const closedOutside = !popovers.anyOpen();
    popovers.toggle('capacity');
    regions.page.pressKey('Escape');

    expect(stillOpenInside).toBe(true);
    expect(closedOutside).toBe(true);
    expect(popovers.anyOpen()).toBe(false);
  });

  it('ignores a click whose target is not an element', () => {
    const { regions, popovers } = mountedChrome();
    popovers.toggle('health');

    regions.page.dispatch('click', 'text node');

    expect(popovers.isOpen('health')).toBe(true);
  });

  it('stops listening once unmounted', () => {
    const { regions, popovers, unmount } = mountedChrome();
    popovers.toggle('health');

    unmount();
    regions.page.pressKey('Escape');

    expect(popovers.isOpen('health')).toBe(true);
    expect(regions.page.listenerCount('click')).toBe(0);
  });
});
