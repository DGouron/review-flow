import { describe, expect, it } from 'vitest';

import {
  buildCourtroomState,
  createPlaybackState,
  jumpToPhase,
  replayHearing,
  stepPlayback,
  togglePlaybackPlay,
  togglePlaybackSpeed,
} from '@/dashboard/modules/tribunalCourtroom.js';
import { TribunalHearingFactory } from '@/tests/factories/tribunalHearing.factory.js';

describe('tribunalCourtroom playback state machine', () => {
  it('supports stepping, phase jump, play/pause, speed toggle, replay, and active arcs', () => {
    const hearing = TribunalHearingFactory.createSnapshot({
      events: [
        {
          id: 'e1',
          timestamp: '2026-11-30T12:00:10Z',
          phase: 'opening',
          sender: 'greffe',
          recipients: ['lot:bugs'],
          tag: 'DISPATCH',
          text: 'Opening',
        },
        {
          id: 'e2',
          timestamp: '2026-11-30T12:02:00Z',
          phase: 'contradiction',
          sender: 'contradiction',
          recipients: ['arbitre'],
          tag: 'OBJECTION',
          text: 'Challenge',
        },
      ],
    });

    let playback = createPlaybackState(hearing);
    expect(playback.cursor).toBe(1);
    playback = stepPlayback(playback, hearing, -1);
    expect(playback.cursor).toBe(0);
    playback = jumpToPhase(playback, hearing, 'contradiction');
    expect(playback.activePhase).toBe('contradiction');
    playback = togglePlaybackSpeed(playback);
    expect(playback.speed).toBe(2);
    playback = togglePlaybackPlay(playback, hearing);
    expect(playback.isPlaying).toBe(true);
    playback = replayHearing(hearing);
    expect(playback.cursor).toBe(0);

    const state = buildCourtroomState(hearing, playback);
    expect(state.activeSpeaker?.role).toBe('greffe');
    expect(state.activeArcs).toHaveLength(1);
  });
});
