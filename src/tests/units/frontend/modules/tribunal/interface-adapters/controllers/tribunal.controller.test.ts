import { describe, expect, it } from 'vitest';

import { TribunalSession } from '@/frontend/modules/tribunal/entities/tribunalSession.js';
import { CourtroomCanvasController } from '@/frontend/modules/tribunal/interface-adapters/controllers/courtroomCanvas.controller.js';
import { TribunalController } from '@/frontend/modules/tribunal/interface-adapters/controllers/tribunal.controller.js';
import { CourtroomAvatarPresenter } from '@/frontend/modules/tribunal/interface-adapters/presenters/courtroomAvatar.presenter.js';
import { CourtroomFramePresenter } from '@/frontend/modules/tribunal/interface-adapters/presenters/courtroomFrame.presenter.js';
import { HearingTextPresenter } from '@/frontend/modules/tribunal/interface-adapters/presenters/hearingText.presenter.js';
import { TribunalPagePresenter } from '@/frontend/modules/tribunal/interface-adapters/presenters/tribunalPage.presenter.js';
import { TribunalPortraitPresenter } from '@/frontend/modules/tribunal/interface-adapters/presenters/tribunalPortrait.presenter.js';
import { TribunalSidePanelPresenter } from '@/frontend/modules/tribunal/interface-adapters/presenters/tribunalSidePanel.presenter.js';
import { TribunalStagePresenter } from '@/frontend/modules/tribunal/interface-adapters/presenters/tribunalStage.presenter.js';
import { FollowTribunalProjectUseCase } from '@/frontend/modules/tribunal/usecases/followTribunalProject.usecase.js';
import { OpenTribunalHearingUseCase } from '@/frontend/modules/tribunal/usecases/openTribunalHearing.usecase.js';
import { RefreshTribunalHearingUseCase } from '@/frontend/modules/tribunal/usecases/refreshTribunalHearing.usecase.js';
import { RefreshTribunalLiveStateUseCase } from '@/frontend/modules/tribunal/usecases/refreshTribunalLiveState.usecase.js';
import { SteerCourtroomUseCase } from '@/frontend/modules/tribunal/usecases/steerCourtroom.usecase.js';
import { HearingEventBuilder } from '@/tests/builders/frontend/hearingEvent.builder.js';
import { TribunalHearingBuilder } from '@/tests/builders/frontend/tribunalHearing.builder.js';
import { flushPendingWork } from '@/tests/helpers/frontend/flushPendingWork.js';
import { TribunalPage, openedProject } from '@/tests/helpers/frontend/tribunalHarness.js';
import {
  StubTribunalGateway,
  StubTribunalLiveEventsGateway,
} from '@/tests/stubs/frontend/tribunal.stub.js';

const LIVE_JOB = 'gitlab:acme/app:4918';

function mounted(page = new TribunalPage(), gateway = new StubTribunalGateway()) {
  const session = new TribunalSession();
  const liveEvents = new StubTribunalLiveEventsGateway();
  const text = new HearingTextPresenter(page.translator);
  const portraits = new TribunalPortraitPresenter();
  const unmount = new TribunalController({
    session,
    followProject: new FollowTribunalProjectUseCase(session),
    refreshLiveState: new RefreshTribunalLiveStateUseCase(gateway, session),
    refreshHearing: new RefreshTribunalHearingUseCase(gateway, session),
    openHearing: new OpenTribunalHearingUseCase(session),
    steer: new SteerCourtroomUseCase(session),
    liveEvents,
    presenter: new TribunalPagePresenter(
      text,
      new TribunalStagePresenter(text, portraits),
      new TribunalSidePanelPresenter(text, portraits),
    ),
    canvas: new CourtroomCanvasController({
      presenter: new CourtroomFramePresenter(
        page.translator,
        new CourtroomAvatarPresenter(),
        portraits,
      ),
      animationFrames: page.animationFrames,
      images: page.images,
      pixelRatio: () => 1,
    }),
    scheduler: page.scheduler,
    shell: page.shell(),
    crossView: page.crossView,
    environment: page,
  }).mount(page.root);
  return { page, gateway, liveEvents, unmount };
}

async function shownWithProject(page = new TribunalPage(), gateway = new StubTribunalGateway()) {
  const view = mounted(page, gateway);
  page.projectSelection.set(openedProject());
  page.navigation.show('tribunal');
  await flushPendingWork();
  return view;
}

describe('Tribunal controller — shell', () => {
  it('starts polling at mount when the Tribunal is already shown with a loaded project', async () => {
    const page = new TribunalPage({ view: 'tribunal' });
    page.projectSelection.set(openedProject());
    const { gateway } = mounted(page);
    await flushPendingWork();

    expect(gateway.hearingRequests).toEqual([LIVE_JOB]);
    expect(page.icons.refreshCount).toBe(1);
  });

  it('keeps the live badge after a failed live state read', async () => {
    const gateway = new StubTribunalGateway();
    gateway.overview = new Error('network down');
    const { page } = mounted(new TribunalPage(), gateway);

    page.projectSelection.set(openedProject());
    await flushPendingWork();

    expect(page.navigationBadges.published).toEqual([]);
  });

  it('stops polling and publishes the badge after a failed hearing read', async () => {
    const gateway = new StubTribunalGateway();
    gateway.hearings.set(LIVE_JOB, new Error('network down'));
    const { page } = await shownWithProject(new TribunalPage(), gateway);

    page.scheduler.advanceBy(8000);
    await flushPendingWork();

    expect(gateway.overviewRequests).toHaveLength(2);
    expect(page.navigationBadges.published).toEqual([
      { tribunalLive: true },
      { tribunalLive: true },
    ]);
    expect(page.root.innerHTML).toBe('');
  });

  it('renders again on a language switch only once rendered, without drawing off view', async () => {
    const idle = new TribunalPage();
    mounted(idle);
    idle.switchLanguage('fr');
    expect(idle.root.innerHTML).toBe('');

    const { page } = await shownWithProject();
    page.navigation.show('queue');
    const canvasesBefore = page.canvases.length;
    page.switchLanguage('fr');

    expect(page.root.innerHTML).toContain('Audience en direct');
    expect(page.canvases).toHaveLength(canvasesBefore);
    expect(page.animationFrames.pendingFrameCount()).toBe(0);
  });

  it('releases the shell and the drawing when unmounted', async () => {
    const { page, unmount, gateway } = await shownWithProject();

    unmount();
    page.scheduler.advanceBy(8000);
    page.openTribunalRequests.request({ jobId: 'other', mrNumber: null });
    await flushPendingWork();

    expect(gateway.overviewRequests).toHaveLength(2);
    expect(page.animationFrames.pendingFrameCount()).toBe(0);
    expect(page.root.listenerCount('click')).toBe(0);
  });

  it('reads the live state on a realtime state change', async () => {
    const { page, gateway, liveEvents } = mounted();
    page.projectSelection.set(openedProject());
    await flushPendingWork();

    liveEvents.emitStateChanged();
    await flushPendingWork();

    expect(gateway.overviewRequests).toHaveLength(2);
  });
});

describe('Tribunal controller — courtroom gestures', () => {
  it('switches mode, side tab and role, rendering each time', async () => {
    const { page } = await shownWithProject();

    page.root.clickAction('tribunal-mode', { mode: '2d' });
    expect(page.root.innerHTML).toContain('tribunal-schematic-grid');
    page.root.clickAction('tribunal-side-tab', { sideTab: 'dossier' });
    expect(page.root.innerHTML).toContain('<h3>Dave</h3>');
    page.root.clickAction('tribunal-select-role', { role: 'arbitre' });
    expect(page.root.innerHTML).toContain('<h3>Solon</h3>');
    page.root.clickAction('tribunal-side-tab', { sideTab: 'transcript' });
    page.root.clickAction('tribunal-mode', { mode: '3d' });
    expect(page.root.innerHTML).toContain('id="tribunal-canvas"');
  });

  it('moves through the statements: phase, step, statement, speed, replay', async () => {
    const { page } = await shownWithProject();

    page.root.clickAction('tribunal-phase', { phase: 'opening' });
    expect(page.root.innerHTML).toContain('Court Transcript (1/2)');
    page.root.clickAction('tribunal-step', { delta: '1' });
    expect(page.root.innerHTML).toContain('Court Transcript (2/2)');
    page.root.clickAction('tribunal-select-event', { index: '0' });
    expect(page.root.innerHTML).toContain('Court Transcript (1/2)');
    page.root.clickAction('tribunal-speed');
    expect(page.root.innerHTML).toContain('>2×<');
    page.root.clickAction('tribunal-replay');
    expect(page.root.innerHTML).toContain('<i data-lucide="pause" class=""></i>Pause');
  });

  it('plays at 2× one statement every 1.2 s, the timer restarting on every render', async () => {
    const gateway = new StubTribunalGateway();
    gateway.hearings.set(
      LIVE_JOB,
      new TribunalHearingBuilder()
        .closed()
        .withEvents([
          new HearingEventBuilder().withId('e1').build(),
          new HearingEventBuilder().withId('e2').build(),
          new HearingEventBuilder().withId('e3').build(),
        ])
        .build(),
    );
    const { page } = await shownWithProject(new TribunalPage(), gateway);

    page.root.clickAction('tribunal-speed');
    page.root.clickAction('tribunal-play-toggle');
    page.scheduler.advanceBy(1000);
    page.root.clickAction('tribunal-side-tab', { sideTab: 'transcript' });
    page.scheduler.advanceBy(1000);
    expect(page.root.innerHTML).toContain('Court Transcript (1/3)');
    page.scheduler.advanceBy(200);
    expect(page.root.innerHTML).toContain('Court Transcript (2/3)');
    page.scheduler.advanceBy(1200);
    expect(page.root.innerHTML).toContain('Court Transcript (3/3)');
    expect(page.scheduler.pendingTaskCount()).toBe(0);
  });

  it('toggles auto-orbit, and resets the camera without rendering', async () => {
    const { page } = await shownWithProject();

    page.root.clickAction('tribunal-toggle-orbit');
    expect(page.root.innerHTML).toContain(
      'data-action="tribunal-toggle-orbit" aria-pressed="true"',
    );
    const canvases = page.canvases.length;
    page.root.clickAction('tribunal-reset-camera');

    expect(page.canvases).toHaveLength(canvases);
    expect(page.root.innerHTML).toContain(
      'data-action="tribunal-toggle-orbit" aria-pressed="true"',
    );
  });

  it('opens the dossier of an avatar clicked on the canvas', async () => {
    const { page } = await shownWithProject();
    page.animationFrames.runFrame(16);
    const canvas = page.lastCanvas();

    canvas?.pointer('pointerdown', 480.64778858100607, 250.40782878920118);
    canvas?.pointer('pointerup', 480.64778858100607, 250.40782878920118);

    expect(page.root.innerHTML).toContain('<h3>Dave</h3>');
  });

  it('falls back to the default hearing on an empty pull request choice', async () => {
    const { page, gateway } = await shownWithProject();

    page.chooseHearing('');
    await flushPendingWork();

    expect(gateway.hearingRequests).toEqual([LIVE_JOB, LIVE_JOB]);
  });
});
