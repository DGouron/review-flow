import { composeDataLoading } from '@/frontend/modules/dataLoading/dataLoading.composition.js';
import { dataLoadingTranslations } from '@/frontend/modules/dataLoading/dataLoading.translations.js';
import { DictionaryTranslator } from '@/frontend/shared/foundation/translator.js';
import { LanguageSwitch } from '@/frontend/shared/shell/languageSwitch.js';
import { FakeShellElement } from '@/tests/stubs/frontend/fakeShellElement.stub.js';
import { ManualScheduler } from '@/tests/stubs/frontend/manualScheduler.stub.js';
import { CountingIconRenderer } from '@/tests/stubs/frontend/shellPorts.stub.js';

function mountedIndicator() {
  const scheduler = new ManualScheduler();
  const translator = new DictionaryTranslator('en', [dataLoadingTranslations]);
  const language = new LanguageSwitch(translator);
  const module = composeDataLoading({
    scheduler,
    translator,
    language,
    icons: new CountingIconRenderer(),
  });
  const regions = {
    indicator: new FakeShellElement('data-loading hidden'),
    label: new FakeShellElement(),
    body: new FakeShellElement('shell'),
    sections: [
      { id: 'review-queue', element: new FakeShellElement('card review-queue') },
      { id: 'completed-reviews-section', element: new FakeShellElement('card completed-reviews') },
    ],
  };
  const unmount = module.controller.mount(regions);
  const isShown = () => !regions.indicator.classList.contains('hidden');
  return { scheduler, language, loading: module.loading, regions, unmount, isShown };
}

describe('DataLoadingController', () => {
  it('shows the indicator 260 ms after the first status load starts, labelled by its source', () => {
    const { loading, scheduler, regions, isShown } = mountedIndicator();

    loading.start('status');
    scheduler.advanceBy(259);
    const shownTooEarly = isShown();
    scheduler.advanceBy(1);

    expect(shownTooEarly).toBe(false);
    expect(isShown()).toBe(true);
    expect(regions.body.classList.contains('is-loading-data')).toBe(true);
    expect(regions.label.textContent).toBe('Refreshing live status...');
  });

  it('never shows a load shorter than 260 ms', () => {
    const { loading, scheduler, isShown } = mountedIndicator();

    loading.start('stats');
    scheduler.advanceBy(100);
    loading.finish('stats');
    scheduler.advanceBy(1000);

    expect(isShown()).toBe(false);
  });

  it('keeps a shown indicator at least 420 ms', () => {
    const { loading, scheduler, isShown, regions } = mountedIndicator();
    loading.start('reviewFiles');
    scheduler.advanceBy(300);

    loading.finish('reviewFiles');
    scheduler.advanceBy(379);
    const stillShown = isShown();
    scheduler.advanceBy(1);

    expect(stillShown).toBe(true);
    expect(isShown()).toBe(false);
    expect(regions.body.classList.contains('is-loading-data')).toBe(false);
    expect(regions.label.textContent).toBe('Syncing dashboard data...');
  });

  it('refreshes quietly once the status loaded: no indicator, quiet body, refreshing completed reviews', () => {
    const { loading, scheduler, regions, isShown } = mountedIndicator();
    loading.start('status');
    loading.finish('status');

    loading.start('status');
    scheduler.advanceBy(1000);
    const quietBody = regions.body.classList.contains('is-quiet-refresh');
    const refreshing = regions.sections.map((section) =>
      section.element.classList.contains('is-refreshing'),
    );
    loading.finish('status');

    expect(isShown()).toBe(false);
    expect(quietBody).toBe(true);
    expect(refreshing).toEqual([false, true]);
    expect(regions.body.classList.contains('is-quiet-refresh')).toBe(false);
  });

  it('shows the indicator for a heavy load even after the first status', () => {
    const { loading, scheduler, isShown } = mountedIndicator();
    loading.start('status');
    loading.finish('status');

    loading.start('mrTracking');
    loading.start('stats');
    scheduler.advanceBy(260);

    expect(isShown()).toBe(true);
  });

  it('hides a shown indicator at once when the load turns quiet', () => {
    const { loading, scheduler, isShown } = mountedIndicator();
    loading.start('status');
    loading.finish('status');
    loading.start('stats');
    scheduler.advanceBy(300);

    loading.start('status');
    loading.finish('stats');

    expect(isShown()).toBe(false);
  });

  it('translates the label on language change', () => {
    const { language, regions } = mountedIndicator();

    language.change('fr');

    expect(regions.label.textContent).toBe('Synchronisation des données du dashboard...');
  });

  it('cancels its pending timers once unmounted', () => {
    const { loading, scheduler, unmount, isShown } = mountedIndicator();
    loading.start('stats');

    unmount();
    scheduler.advanceBy(1000);

    expect(isShown()).toBe(false);
    expect(scheduler.pendingTaskCount()).toBe(0);
  });
});
