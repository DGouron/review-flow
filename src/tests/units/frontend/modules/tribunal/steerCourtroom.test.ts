import { describe, expect, it } from 'vitest';

import { startPlayback } from '@/frontend/modules/tribunal/entities/hearingPlayback.js';
import { TribunalSession } from '@/frontend/modules/tribunal/entities/tribunalSession.js';
import { FollowTribunalProjectUseCase } from '@/frontend/modules/tribunal/usecases/followTribunalProject.usecase.js';
import { OpenTribunalHearingUseCase } from '@/frontend/modules/tribunal/usecases/openTribunalHearing.usecase.js';
import { SteerCourtroomUseCase } from '@/frontend/modules/tribunal/usecases/steerCourtroom.usecase.js';
import { TribunalHearingBuilder } from '@/tests/builders/frontend/tribunalHearing.builder.js';
import { TribunalOverviewBuilder } from '@/tests/builders/frontend/tribunalOverview.builder.js';
import { openedProject } from '@/tests/helpers/frontend/tribunalHarness.js';

function sessionWithHearing(): TribunalSession {
  const session = new TribunalSession();
  session.hearing = new TribunalHearingBuilder().build();
  session.playback = startPlayback(session.hearing);
  return session;
}

describe('steering the courtroom', () => {
  it('switches the stage mode and the side tab', () => {
    const session = sessionWithHearing();
    const steer = new SteerCourtroomUseCase(session);

    steer.execute({ kind: 'showMode', mode: '2d' });
    steer.execute({ kind: 'showSideTab', sideTab: 'dossier' });

    expect(session.snapshot()).toMatchObject({ mode: '2d', sideTab: 'dossier' });
  });

  it('opens the dossier of a selected role', () => {
    const session = sessionWithHearing();

    new SteerCourtroomUseCase(session).execute({ kind: 'selectRole', role: 'lot:bugs' });

    expect(session.snapshot()).toMatchObject({ selectedRole: 'lot:bugs', sideTab: 'dossier' });
  });

  it('drives the playback: phase, step, statement, play, speed, replay, timer tick', () => {
    const session = sessionWithHearing();
    const steer = new SteerCourtroomUseCase(session);

    steer.execute({ kind: 'jumpToPhase', phase: 'opening' });
    expect(session.playback.cursor).toBe(0);
    steer.execute({ kind: 'step', delta: 1 });
    expect(session.playback.cursor).toBe(1);
    steer.execute({ kind: 'selectStatement', index: 0 });
    expect(session.playback).toMatchObject({ cursor: 0, isPlaying: false });
    steer.execute({ kind: 'togglePlay' });
    expect(session.playback.isPlaying).toBe(true);
    steer.execute({ kind: 'advance' });
    expect(session.playback).toMatchObject({ cursor: 1, isPlaying: false });
    steer.execute({ kind: 'toggleSpeed' });
    expect(session.playback.speed).toBe(2);
    steer.execute({ kind: 'replay' });
    expect(session.playback).toMatchObject({ cursor: 0, isPlaying: true, speed: 1 });
  });

  it('toggles auto-orbit, and turns it off on a camera reset', () => {
    const session = sessionWithHearing();
    const steer = new SteerCourtroomUseCase(session);

    steer.execute({ kind: 'toggleAutoOrbit' });
    expect(session.autoOrbit).toBe(true);
    steer.execute({ kind: 'resetCamera' });
    expect(session.autoOrbit).toBe(false);
  });

  it('targets the chosen pull request', () => {
    const session = sessionWithHearing();

    new SteerCourtroomUseCase(session).execute({ kind: 'chooseHearing', jobId: 'job-2' });

    expect(session.targetJobId).toBe('job-2');
  });
});

describe('opening a hearing from another view', () => {
  it('targets the requested job', () => {
    const session = new TribunalSession();

    new OpenTribunalHearingUseCase(session).execute({ jobId: 'job-7', mrNumber: 4918 });

    expect(session.targetJobId).toBe('job-7');
  });

  it('targets the hearing of the merge request number in the last overview', () => {
    const session = new TribunalSession();
    session.overview = new TribunalOverviewBuilder().build();

    new OpenTribunalHearingUseCase(session).execute({ jobId: null, mrNumber: 4918 });

    expect(session.targetJobId).toBe('gitlab:acme/app:4918');
  });

  it('keeps the target when the number is unknown or missing', () => {
    const session = new TribunalSession();
    session.overview = new TribunalOverviewBuilder().build();
    session.targetJobId = 'job-1';
    const open = new OpenTribunalHearingUseCase(session);

    open.execute({ jobId: null, mrNumber: 1 });
    open.execute({ jobId: null, mrNumber: null });

    expect(session.targetJobId).toBe('job-1');
  });
});

describe('following the project selection', () => {
  it('tracks an opened project and asks for a refresh', () => {
    const session = new TribunalSession();

    expect(new FollowTribunalProjectUseCase(session).execute(openedProject('/repos/web'))).toBe(
      'refresh',
    );
    expect(session.projectPath).toBe('/repos/web');
  });

  it('tracks a saved config without refreshing', () => {
    const session = new TribunalSession();
    const saved = { ...openedProject('/repos/web'), origin: 'saved' as const };

    expect(new FollowTribunalProjectUseCase(session).execute(saved)).toBe('none');
    expect(session.projectPath).toBe('/repos/web');
  });

  it('keeps the last loaded project while another loads or fails', () => {
    const session = new TribunalSession();
    session.projectPath = '/repos/api';
    const follow = new FollowTribunalProjectUseCase(session);

    follow.execute({ kind: 'project', path: '/repos/web', status: 'loading' });
    follow.execute({ kind: 'project', path: '/repos/web', status: 'failed' });

    expect(session.projectPath).toBe('/repos/api');
  });

  it('forgets the project on the overview tab', () => {
    const session = new TribunalSession();
    session.projectPath = '/repos/api';

    expect(new FollowTribunalProjectUseCase(session).execute({ kind: 'overview' })).toBe('none');
    expect(session.projectPath).toBeNull();
  });
});
