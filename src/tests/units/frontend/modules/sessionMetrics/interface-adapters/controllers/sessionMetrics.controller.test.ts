import { composeSessionMetrics } from '@/frontend/modules/sessionMetrics/sessionMetrics.composition.js';
import { sessionMetricsTranslations } from '@/frontend/modules/sessionMetrics/sessionMetrics.translations.js';
import { DictionaryTranslator } from '@/frontend/shared/foundation/translator.js';
import { LanguageSwitch } from '@/frontend/shared/shell/languageSwitch.js';
import { FakeShellElement } from '@/tests/stubs/frontend/fakeShellElement.stub.js';
import { ManualScheduler } from '@/tests/stubs/frontend/manualScheduler.stub.js';

function mountedMetrics() {
  const scheduler = new ManualScheduler();
  const translator = new DictionaryTranslator('en', [sessionMetricsTranslations]);
  const language = new LanguageSwitch(translator);
  const controller = composeSessionMetrics({ scheduler, translator, language });
  const root = new FakeShellElement();
  const unmount = controller.mount(root);
  return { scheduler, language, controller, root, unmount };
}

describe('SessionMetricsController', () => {
  it('starts with no action and pending durations', () => {
    const { root } = mountedMetrics();

    expect(root.innerHTML).toBe(
      'Session: <strong class="tone-ok">0</strong> approved · <strong class="tone-warn">0</strong> parked',
    );
    expect(root.getAttribute('title')).toBe(
      'First useful action pending • 0 actions • Priority resolution pending • Action breakdown Followup 0, Open 0, Approve 0, Cancel 0, Sync 0',
    );
  });

  it('counts the approvals and parks reported by the views and times the first useful action', () => {
    const { controller, scheduler, root } = mountedMetrics();

    scheduler.advanceBy(75000);
    controller.trackAction('approve');
    scheduler.advanceBy(5000);
    controller.trackAction('park');
    controller.trackAction('other');

    expect(root.innerHTML).toContain('<strong class="tone-ok">1</strong> approved');
    expect(root.innerHTML).toContain('<strong class="tone-warn">1</strong> parked');
    expect(root.getAttribute('title')).toContain('First useful action 1m 15s • 3 actions');
  });

  it('averages how long the top priority item stays on top', () => {
    const { controller, scheduler, root } = mountedMetrics();

    controller.trackPriorityItems({ nowLaneItemId: 'mr-1', pendingFixIds: ['mr-1', 'mr-2'] });
    scheduler.advanceBy(30000);
    controller.trackPriorityItems({ nowLaneItemId: 'mr-2', pendingFixIds: ['mr-2'] });
    scheduler.advanceBy(10000);
    controller.trackPriorityItems({ nowLaneItemId: null, pendingFixIds: [] });

    expect(root.getAttribute('title')).toContain('Priority resolution 20s');
  });

  it('keeps tracking the same top item without resolving it', () => {
    const { controller, scheduler, root } = mountedMetrics();

    controller.trackPriorityItems({ nowLaneItemId: 'mr-1', pendingFixIds: ['mr-1'] });
    scheduler.advanceBy(30000);
    controller.trackPriorityItems({ nowLaneItemId: 'mr-1', pendingFixIds: ['mr-1'] });

    expect(root.getAttribute('title')).toContain('Priority resolution pending');
  });

  it('renders in french on language change, and stops once unmounted', () => {
    const { language, root, unmount, controller } = mountedMetrics();

    language.change('fr');
    const french = root.innerHTML;
    unmount();
    controller.trackAction('approve');

    expect(french).toContain('approuvée(s)');
    expect(root.innerHTML).toContain('<strong class="tone-ok">0</strong>');
  });
});
