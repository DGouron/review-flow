import { describe, expect, it } from 'vitest';

import { composeTribunal } from '@/frontend/modules/tribunal/tribunal.composition.js';
import {
  TribunalHearingSnapshotBuilder,
  TribunalProjectOverviewBuilder,
} from '@/tests/builders/tribunalHearing.builder.js';
import { flushPendingWork } from '@/tests/helpers/frontend/flushPendingWork.js';
import {
  PROJECT_PATH,
  TribunalPage,
  openedProject,
} from '@/tests/helpers/frontend/tribunalHarness.js';
import { FakeHttpServer } from '@/tests/stubs/frontend/fakeHttpServer.stub.js';
import { FakeRealtimeClient } from '@/tests/stubs/frontend/fakeRealtimeClient.stub.js';

const OVERVIEW_URL = `/api/tribunal?path=${encodeURIComponent(PROJECT_PATH)}`;
const LIVE_JOB = 'gitlab:acme/app:4918';
const OTHER_JOB = 'gitlab:acme/app:4919';
const hearingUrl = (jobId: string): string => `/api/tribunal/${encodeURIComponent(jobId)}`;

const TWO_STATEMENTS = [
  {
    id: 'evt-1',
    timestamp: '2026-11-30T12:00:10Z',
    phase: 'opening' as const,
    sender: 'greffe' as const,
    recipients: ['lot:bugs' as const],
    tag: 'DISPATCH' as const,
    text: 'Audience ouverte.',
  },
  {
    id: 'evt-2',
    timestamp: '2026-11-30T12:02:05Z',
    phase: 'audit' as const,
    sender: 'lot:bugs' as const,
    recipients: ['greffe' as const],
    tag: 'BLOCKER' as const,
    text: 'Payload sans garde-fou.',
  },
];

function otherHearingSummary() {
  return {
    ...new TribunalProjectOverviewBuilder().build().hearings[0],
    jobId: OTHER_JOB,
    mrNumber: 4919,
    title: 'fix(cart): rounding',
    isLive: false,
  };
}

function fakeServer(): FakeHttpServer {
  return new FakeHttpServer()
    .answerJson(
      'GET',
      OVERVIEW_URL,
      new TribunalProjectOverviewBuilder().withHearing(otherHearingSummary()).build(),
    )
    .answerJson('GET', hearingUrl(LIVE_JOB), new TribunalHearingSnapshotBuilder().build())
    .answerJson(
      'GET',
      hearingUrl(OTHER_JOB),
      new TribunalHearingSnapshotBuilder()
        .withJobId(OTHER_JOB)
        .withMergeRequestNumber(4919)
        .closed()
        .withEvents(TWO_STATEMENTS)
        .build(),
    );
}

function mountedTribunal(
  options: {
    server?: FakeHttpServer;
    page?: TribunalPage;
  } = {},
) {
  const server = options.server ?? fakeServer();
  const page = options.page ?? new TribunalPage();
  const realtimeClient = new FakeRealtimeClient();
  const unmount = composeTribunal({
    httpClient: server.httpClient(),
    realtimeClient,
    scheduler: page.scheduler,
    translator: page.translator,
    animationFrames: page.animationFrames,
    images: page.images,
    pixelRatio: () => 1,
    shell: page.shell(),
    crossView: page.crossView,
    environment: page,
  }).mount(page.root);
  return { server, page, realtimeClient, unmount };
}

async function tribunalShownOn(server = fakeServer(), page = new TribunalPage()) {
  const mounted = mountedTribunal({ server, page });
  page.projectSelection.set(openedProject());
  page.navigation.show('tribunal');
  await flushPendingWork();
  return mounted;
}

describe('Live state and badge', () => {
  it('live badge: an opened project outside the Tribunal reads its live state', async () => {
    const { server, page } = mountedTribunal();

    page.projectSelection.set(openedProject());
    await flushPendingWork();

    expect(server.countOf('GET', OVERVIEW_URL)).toBe(1);
    expect(page.navigationBadges.current().tribunalLive).toBe(true);
  });

  it('realtime state: a `state` message reads the live state again', async () => {
    const { server, page, realtimeClient } = mountedTribunal();
    page.projectSelection.set(openedProject());
    await flushPendingWork();

    realtimeClient.emit({ type: 'state' });
    await flushPendingWork();

    expect(server.countOf('GET', OVERVIEW_URL)).toBe(2);
  });

  it('overview tab: nothing is read while no project is loaded', async () => {
    const { server, page, realtimeClient } = mountedTribunal();
    page.projectSelection.set({ kind: 'overview' });

    realtimeClient.emit({ type: 'state' });
    await flushPendingWork();

    expect(server.requests).toEqual([]);
  });
});

describe('Polling', () => {
  it('polling: a live hearing is read, rendered, and read again 4 s later', async () => {
    const { server, page } = await tribunalShownOn();

    expect(server.countOf('GET', hearingUrl(LIVE_JOB))).toBe(1);
    expect(page.root.innerHTML).toContain('Tribunal — Live hearing — !4918');

    page.scheduler.advanceBy(4000);
    await flushPendingWork();
    expect(server.countOf('GET', hearingUrl(LIVE_JOB))).toBe(2);
  });

  it('closed hearing: one read, no read after 4 s', async () => {
    const server = new FakeHttpServer()
      .answerJson('GET', OVERVIEW_URL, new TribunalProjectOverviewBuilder().build())
      .answerJson(
        'GET',
        hearingUrl(LIVE_JOB),
        new TribunalHearingSnapshotBuilder().closed().build(),
      );
    const { page } = await tribunalShownOn(server);

    page.scheduler.advanceBy(8000);
    await flushPendingWork();

    expect(server.countOf('GET', hearingUrl(LIVE_JOB))).toBe(1);
  });

  it('leaving: another view stops the reads and the animation', async () => {
    const { server, page } = await tribunalShownOn();
    const pendingFrames = page.animationFrames.pendingFrameCount();

    page.navigation.show('queue');
    page.scheduler.advanceBy(8000);
    await flushPendingWork();

    expect(pendingFrames).toBe(1);
    expect(page.animationFrames.pendingFrameCount()).toBe(0);
    expect(server.countOf('GET', hearingUrl(LIVE_JOB))).toBe(1);
  });

  it('no hearing: the section says no hearing was recorded', async () => {
    const server = new FakeHttpServer().answerJson(
      'GET',
      OVERVIEW_URL,
      new TribunalProjectOverviewBuilder().withNoHearings().build(),
    );
    const { page } = await tribunalShownOn(server);

    expect(page.root.innerHTML).toContain(
      '<div class="card team-empty">No orchestrated hearing recorded on this project yet.</div>',
    );
  });
});

describe('Opening a hearing from another view', () => {
  it('open from queue: a merge request number targets its hearing and shows the Tribunal', async () => {
    const { server, page } = mountedTribunal();
    page.projectSelection.set(openedProject());
    await flushPendingWork();

    page.openTribunalRequests.request({ jobId: null, mrNumber: 4919 });
    await flushPendingWork();

    expect(page.navigation.current()).toBe('tribunal');
    expect(server.countOf('GET', hearingUrl(OTHER_JOB))).toBe(1);
    expect(page.root.innerHTML).toContain('Tribunal — Closed hearing — !4919');
  });

  it('choose pull request: the selector reads and shows the chosen hearing', async () => {
    const { server, page } = await tribunalShownOn();

    page.chooseHearing(OTHER_JOB);
    await flushPendingWork();

    expect(server.countOf('GET', hearingUrl(OTHER_JOB))).toBe(1);
    expect(page.root.innerHTML).toContain(`<option value="${OTHER_JOB}" selected>`);
  });
});

describe('Header, banner and stepper', () => {
  it('single mode: `Open project settings` opens the project settings', async () => {
    const server = fakeServer().answerJson(
      'GET',
      OVERVIEW_URL,
      new TribunalProjectOverviewBuilder().inSingleMode().build(),
    );
    const { page } = await tribunalShownOn(server);

    page.root.clickAction('open-settings');

    expect(page.root.innerHTML).toContain('This project currently runs in single-session mode.');
    expect(page.crossView.settingsOpened).toBe(1);
  });

  it('open detail: `Open PR detail` asks for the merge request sheet', async () => {
    const { page } = await tribunalShownOn();

    page.root.clickAction('open-history', { mrId: 'gitlab-acme/app-4918' });

    expect(page.root.innerHTML).toContain('data-mr-id="gitlab-acme/app-4918"');
    expect(page.crossView.openedDetails).toEqual(['gitlab-acme/app-4918']);
  });
});

describe('Playback', () => {
  it('playback: `Play` replays from the first statement and pauses on the last one', async () => {
    const { page } = await tribunalShownOn();
    page.chooseHearing(OTHER_JOB);
    await flushPendingWork();

    page.root.clickAction('tribunal-play-toggle');
    expect(page.root.innerHTML).toContain('Court Transcript (1/2)');

    page.scheduler.advanceBy(2400);
    expect(page.root.innerHTML).toContain('Court Transcript (2/2)');
    expect(page.root.innerHTML).toContain('<i data-lucide="play" class=""></i>Play');
  });
});

describe('Stage, voice dock and side panel', () => {
  it('2D schematic: a role card opens its dossier', async () => {
    const { page } = await tribunalShownOn();

    page.root.clickAction('tribunal-mode', { mode: '2d' });
    page.root.clickAction('tribunal-select-role', { role: 'lot:bugs' });

    expect(page.root.innerHTML).toContain('tribunal-schematic-grid');
    expect(page.root.innerHTML).toContain('<h3>Sentinel</h3>');
  });
});

describe('Canvas', () => {
  it('canvas: the 3D stage draws the name plates in the current language and keeps animating', async () => {
    const page = new TribunalPage({ language: 'fr' });
    await tribunalShownOn(fakeServer(), page);

    page.animationFrames.runFrame(16);

    expect(page.lastCanvas()?.context?.filledTexts()).toContain('Dave · Greffe');
    expect(page.animationFrames.pendingFrameCount()).toBe(1);
  });

  it('reduced motion: one static frame, no animation frame, the reduced-motion note', async () => {
    const page = new TribunalPage();
    page.prefersReducedMotion = true;
    await tribunalShownOn(fakeServer(), page);

    expect(page.lastCanvas()?.context?.filledTexts()).toContain('Dave · Clerk');
    expect(page.animationFrames.pendingFrameCount()).toBe(0);
    expect(page.root.innerHTML).toContain('Reduced motion active — 3D animation paused.');
  });
});

describe('Language', () => {
  it('language: switching to French renders the section again', async () => {
    const { page } = await tribunalShownOn();

    page.switchLanguage('fr');

    expect(page.root.innerHTML).toContain('Compte-rendu d&#39;audience');
  });
});
