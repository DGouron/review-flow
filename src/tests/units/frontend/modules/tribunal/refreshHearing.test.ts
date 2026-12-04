import { describe, expect, it } from 'vitest';

import { TribunalSession } from '@/frontend/modules/tribunal/entities/tribunalSession.js';
import { RefreshTribunalHearingUseCase } from '@/frontend/modules/tribunal/usecases/refreshTribunalHearing.usecase.js';
import { RefreshTribunalLiveStateUseCase } from '@/frontend/modules/tribunal/usecases/refreshTribunalLiveState.usecase.js';
import { TribunalHearingBuilder } from '@/tests/builders/frontend/tribunalHearing.builder.js';
import { TribunalOverviewBuilder } from '@/tests/builders/frontend/tribunalOverview.builder.js';
import { StubTribunalGateway } from '@/tests/stubs/frontend/tribunal.stub.js';

const LIVE_JOB = 'gitlab:acme/app:4918';
const CLOSED_JOB = 'gitlab:acme/app:4919';

function trackedSession(): TribunalSession {
  const session = new TribunalSession();
  session.projectPath = '/repos/api';
  return session;
}

function gatewayWithClosedHearing(): StubTribunalGateway {
  const gateway = new StubTribunalGateway();
  gateway.overview = new TribunalOverviewBuilder()
    .withHearing({
      jobId: CLOSED_JOB,
      mergeRequestNumber: 4919,
      platform: 'gitlab',
      title: 'fix(cart): rounding',
      isLive: false,
    })
    .build();
  gateway.hearings.set(
    CLOSED_JOB,
    new TribunalHearingBuilder()
      .withJobId(CLOSED_JOB)
      .withMergeRequestNumber(4919)
      .closed()
      .build(),
  );
  return gateway;
}

describe('refreshing the hearing', () => {
  it('reads nothing while no project is loaded', async () => {
    const gateway = new StubTribunalGateway();

    const refresh = await new RefreshTribunalHearingUseCase(
      gateway,
      new TribunalSession(),
    ).execute();

    expect(refresh).toBe('noProject');
    expect(gateway.overviewRequests).toEqual([]);
  });

  it('reads the overview then the default hearing, and goes on while it is live', async () => {
    const gateway = new StubTribunalGateway();
    const session = trackedSession();

    const refresh = await new RefreshTribunalHearingUseCase(gateway, session).execute();

    expect(refresh).toBe('live');
    expect(gateway.overviewRequests).toEqual(['/repos/api']);
    expect(gateway.hearingRequests).toEqual([LIVE_JOB]);
    expect(session.targetJobId).toBe(LIVE_JOB);
    expect(session.hearing?.jobId).toBe(LIVE_JOB);
    expect(session.playback.cursor).toBe(1);
  });

  it('keeps the requested hearing while the overview lists it', async () => {
    const gateway = gatewayWithClosedHearing();
    const session = trackedSession();
    session.targetJobId = CLOSED_JOB;

    const refresh = await new RefreshTribunalHearingUseCase(gateway, session).execute();

    expect(refresh).toBe('closed');
    expect(session.hearing?.jobId).toBe(CLOSED_JOB);
  });

  it('falls back to the default hearing when the requested one is no longer listed', async () => {
    const session = trackedSession();
    session.targetJobId = 'gitlab:acme/app:1';

    await new RefreshTribunalHearingUseCase(new StubTribunalGateway(), session).execute();

    expect(session.targetJobId).toBe(LIVE_JOB);
  });

  it('keeps the playback of the same closed hearing', async () => {
    const gateway = gatewayWithClosedHearing();
    const session = trackedSession();
    session.targetJobId = CLOSED_JOB;
    const useCase = new RefreshTribunalHearingUseCase(gateway, session);
    await useCase.execute();
    session.playback = { ...session.playback, cursor: 0 };

    await useCase.execute();

    expect(session.playback.cursor).toBe(0);
  });

  it('restarts the playback of a live hearing on every refresh', async () => {
    const session = trackedSession();
    const useCase = new RefreshTribunalHearingUseCase(new StubTribunalGateway(), session);
    await useCase.execute();
    session.playback = { ...session.playback, cursor: 0 };

    await useCase.execute();

    expect(session.playback.cursor).toBe(1);
  });

  it('clears the hearing when the project has none', async () => {
    const gateway = new StubTribunalGateway();
    gateway.overview = new TribunalOverviewBuilder().withNoHearings().build();
    const session = trackedSession();
    session.hearing = new TribunalHearingBuilder().build();

    const refresh = await new RefreshTribunalHearingUseCase(gateway, session).execute();

    expect(refresh).toBe('closed');
    expect(session.hearing).toBeNull();
    expect(session.playback.cursor).toBe(-1);
  });

  it('lets a failed read propagate, keeping the overview already read', async () => {
    const gateway = new StubTribunalGateway();
    gateway.hearings.set(LIVE_JOB, new Error('network down'));
    const session = trackedSession();

    await expect(new RefreshTribunalHearingUseCase(gateway, session).execute()).rejects.toThrow(
      'network down',
    );
    expect(session.isLive()).toBe(true);
  });
});

describe('refreshing the live state', () => {
  it('reads the overview of the tracked project', async () => {
    const gateway = new StubTribunalGateway();
    gateway.overview = new TribunalOverviewBuilder().withoutActiveReview().build();
    const session = trackedSession();

    await new RefreshTribunalLiveStateUseCase(gateway, session).execute();

    expect(gateway.overviewRequests).toEqual(['/repos/api']);
    expect(session.isLive()).toBe(false);
  });

  it('reads nothing while no project is loaded', async () => {
    const gateway = new StubTribunalGateway();

    await new RefreshTribunalLiveStateUseCase(gateway, new TribunalSession()).execute();

    expect(gateway.overviewRequests).toEqual([]);
  });
});
