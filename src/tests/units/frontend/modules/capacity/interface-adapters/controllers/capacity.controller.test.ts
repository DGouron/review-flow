import { composeCapacity } from '@/frontend/modules/capacity/capacity.composition.js';
import { capacityTranslations } from '@/frontend/modules/capacity/capacity.translations.js';
import { DictionaryTranslator } from '@/frontend/shared/foundation/translator.js';
import type { ReviewJobsSnapshot } from '@/frontend/shared/shell/activityPorts.js';
import { LanguageSwitch } from '@/frontend/shared/shell/languageSwitch.js';
import { ObservableValue } from '@/frontend/shared/shell/observableValue.js';
import type { ProjectSelection } from '@/frontend/shared/shell/projectSelection.js';
import { ShellPopovers } from '@/frontend/shared/shell/shellPopovers.js';
import { ProjectConfigBuilder } from '@/tests/builders/frontend/projectConfig.builder.js';
import { ReviewJobPayloadBuilder } from '@/tests/builders/frontend/reviewJobPayload.builder.js';
import { flushPendingWork } from '@/tests/helpers/frontend/flushPendingWork.js';
import { FakeHttpServer } from '@/tests/stubs/frontend/fakeHttpServer.stub.js';
import { FakeRealtimeClient } from '@/tests/stubs/frontend/fakeRealtimeClient.stub.js';
import { FakeShellElement } from '@/tests/stubs/frontend/fakeShellElement.stub.js';
import { RecordingVisualEffects } from '@/tests/stubs/frontend/shellPorts.stub.js';

function mountedCapacity(
  selection: ProjectSelection = { kind: 'project', path: '/repos/api', status: 'loading' },
) {
  const server = new FakeHttpServer().answerJson('GET', '/api/overview', {
    headerCapacity: { runningCount: 1, totalCapacity: 2 },
  });
  const realtimeClient = new FakeRealtimeClient();
  const translator = new DictionaryTranslator('en', [capacityTranslations]);
  const language = new LanguageSwitch(translator);
  const reviewJobs = new ObservableValue<ReviewJobsSnapshot>({
    activeReviews: [],
    recentReviews: [],
  });
  const projectSelection = new ObservableValue<ProjectSelection>(selection);
  const popovers = new ShellPopovers();
  const effects = new RecordingVisualEffects();
  const totalCapacity = new ObservableValue<number>(2);
  const controller = composeCapacity({
    httpClient: server.httpClient(),
    realtimeClient,
    translator,
    language,
    reviewJobs,
    projectSelection,
    popovers,
    effects,
    totalCapacity,
  });
  const badge = new FakeShellElement();
  const regions = {
    wrap: new FakeShellElement('capacity-popover-wrap'),
    badgeSlot: new FakeShellElement(),
    badge: () => badge,
    popover: new FakeShellElement('popover'),
  };
  const unmount = controller.mount(regions);
  return {
    server,
    realtimeClient,
    language,
    reviewJobs,
    projectSelection,
    popovers,
    effects,
    totalCapacity,
    controller,
    badge,
    regions,
    unmount,
  };
}

describe('CapacityController', () => {
  it('shows 0 of 2 before the first answer, then the server capacity', async () => {
    const { controller, regions } = mountedCapacity();
    const initial = regions.badgeSlot.innerHTML;

    await controller.refresh();

    expect(initial).toContain('<strong>0</strong>/2');
    expect(regions.badgeSlot.innerHTML).toContain('<strong>1</strong>/2');
  });

  it('publishes the server capacity total for the monitoring view', async () => {
    const { controller, totalCapacity } = mountedCapacity();
    totalCapacity.set(0);

    await controller.refresh();

    expect(totalCapacity.current()).toBe(2);
  });

  it('counts the queued reviews of the feed and pulses when the workload changes', async () => {
    const { controller, reviewJobs, regions, effects } = mountedCapacity();
    await controller.refresh();

    reviewJobs.set({ activeReviews: [new ReviewJobPayloadBuilder().build()], recentReviews: [] });

    expect(regions.badgeSlot.innerHTML).toContain('<span class="header-capacity-queued">1</span>');
    expect(effects.pulsed).toHaveLength(2);
  });

  it('opens its popover with the running reviews and closes the other popovers', async () => {
    const { reviewJobs, regions, popovers, badge } = mountedCapacity();
    reviewJobs.set({
      activeReviews: [new ReviewJobPayloadBuilder().withMergeRequest(42).running().build()],
      recentReviews: [],
    });
    popovers.toggle('health');

    regions.wrap.clickAction('toggle-capacity');

    expect(popovers.isOpen('health')).toBe(false);
    expect(regions.popover.hidden).toBe(false);
    expect(badge.getAttribute('aria-expanded')).toBe('true');
    expect(regions.popover.innerHTML).toContain('<span class="mono">!42</span>');
  });

  it('refreshes on the overview and on realtime state messages while the overview is open', async () => {
    const { server, projectSelection, realtimeClient } = mountedCapacity();
    realtimeClient.emit({ type: 'state', activeReviews: [] });
    const whileOnProject = server.countOf('GET', '/api/overview');

    projectSelection.set({ kind: 'overview' });
    realtimeClient.emit({ type: 'init', activeReviews: [] });
    realtimeClient.emit({ type: 'state', activeReviews: [] });
    await flushPendingWork();

    expect(whileOnProject).toBe(0);
    expect(server.countOf('GET', '/api/overview')).toBe(3);
  });

  it('refreshes after a settings save of the open project, not when a project opens', async () => {
    const { server, projectSelection } = mountedCapacity();
    const config = new ProjectConfigBuilder().build();

    projectSelection.set({
      kind: 'project',
      path: '/repos/api',
      status: 'loaded',
      origin: 'opened',
      config,
    });
    const afterOpening = server.countOf('GET', '/api/overview');
    projectSelection.set({
      kind: 'project',
      path: '/repos/api',
      status: 'loaded',
      origin: 'saved',
      config,
    });
    await flushPendingWork();

    expect(afterOpening).toBe(0);
    expect(server.countOf('GET', '/api/overview')).toBe(1);
  });

  it('keeps the current capacity when the overview fails or has none', async () => {
    const { server, controller, regions } = mountedCapacity();
    server.answerJson('GET', '/api/overview', { projects: [] });
    await controller.refresh();
    server.fail('GET', '/api/overview');
    await controller.refresh();

    expect(regions.badgeSlot.innerHTML).toContain('<strong>0</strong>/2');
  });

  it('renders again and refreshes on language change', async () => {
    const { language, regions, server } = mountedCapacity();

    language.change('fr');
    await flushPendingWork();

    expect(regions.badgeSlot.innerHTML).toContain('capacité en parallèle');
    expect(server.countOf('GET', '/api/overview')).toBe(1);
  });

  it('stops listening once unmounted', () => {
    const { regions, popovers, unmount, realtimeClient } = mountedCapacity({ kind: 'overview' });

    unmount();
    regions.wrap.clickAction('toggle-capacity');

    expect(popovers.isOpen('capacity')).toBe(false);
    expect(realtimeClient.subscriberCount('state')).toBe(0);
  });
});
