import { describe, expect, it } from 'vitest';

import {
  jumpToPhase,
  playbackStepMilliseconds,
  replayPlayback,
  selectStatement,
  startPlayback,
  stepPlayback,
  togglePlay,
  toggleSpeed,
} from '@/frontend/modules/tribunal/entities/hearingPlayback.js';
import { HearingEventBuilder } from '@/tests/builders/frontend/hearingEvent.builder.js';
import { TribunalHearingBuilder } from '@/tests/builders/frontend/tribunalHearing.builder.js';

const threeStatements = new TribunalHearingBuilder()
  .withEvents([
    new HearingEventBuilder().withId('e1').inPhase('opening').build(),
    new HearingEventBuilder().withId('e2').inPhase('audit').build(),
    new HearingEventBuilder().withId('e3').inPhase('contradiction').build(),
  ])
  .build();
const silent = new TribunalHearingBuilder().withNoEvents().build();

describe('hearing playback', () => {
  it('opens on the last statement, paused, at normal speed, on the hearing phase', () => {
    expect(startPlayback(threeStatements)).toEqual({
      cursor: 2,
      isPlaying: false,
      speed: 1,
      activePhase: 'audit',
    });
  });

  it('opens on no statement in the opening phase without hearing', () => {
    expect(startPlayback(null)).toEqual({
      cursor: -1,
      isPlaying: false,
      speed: 1,
      activePhase: 'opening',
    });
  });

  it('steps within bounds and follows the phase of the statement', () => {
    const atLast = startPlayback(threeStatements);

    const back = stepPlayback(atLast, threeStatements, -1);
    const pastTheEnd = stepPlayback(back, threeStatements, 5);
    const beforeTheStart = stepPlayback(back, threeStatements, -5);

    expect(back).toMatchObject({ cursor: 1, activePhase: 'audit' });
    expect(pastTheEnd).toMatchObject({ cursor: 2, activePhase: 'contradiction' });
    expect(beforeTheStart).toMatchObject({ cursor: 0, activePhase: 'opening' });
  });

  it('pauses when stepping onto the last statement and keeps playing before it', () => {
    const playingFromStart = { ...startPlayback(threeStatements), cursor: 0, isPlaying: true };

    expect(stepPlayback(playingFromStart, threeStatements, 1).isPlaying).toBe(true);
    expect(stepPlayback(playingFromStart, threeStatements, 2).isPlaying).toBe(false);
  });

  it('steps to no statement and stops playing without statements', () => {
    const playing = { ...startPlayback(silent), isPlaying: true };

    expect(stepPlayback(playing, silent, 1)).toMatchObject({ cursor: -1, isPlaying: false });
  });

  it('jumps to the first statement of a phase and pauses', () => {
    const playing = { ...startPlayback(threeStatements), isPlaying: true };

    expect(jumpToPhase(playing, threeStatements, 'audit')).toMatchObject({
      cursor: 1,
      activePhase: 'audit',
      isPlaying: false,
    });
  });

  it('only marks a phase without statement as active', () => {
    expect(jumpToPhase(startPlayback(threeStatements), threeStatements, 'verdict')).toMatchObject({
      cursor: 2,
      activePhase: 'verdict',
      isPlaying: false,
    });
  });

  it('plays from the first statement when the cursor is on the last one', () => {
    expect(togglePlay(startPlayback(threeStatements), threeStatements)).toMatchObject({
      cursor: 0,
      activePhase: 'opening',
      isPlaying: true,
    });
  });

  it('plays from the cursor before the last statement, and pauses when playing', () => {
    const middle = { ...startPlayback(threeStatements), cursor: 1 };
    const playing = togglePlay(middle, threeStatements);

    expect(playing).toMatchObject({ cursor: 1, isPlaying: true });
    expect(togglePlay(playing, threeStatements)).toMatchObject({ cursor: 1, isPlaying: false });
  });

  it('never plays without statements', () => {
    expect(togglePlay(startPlayback(silent), silent).isPlaying).toBe(false);
  });

  it('replays from the first statement, playing when there are at least two', () => {
    const single = new TribunalHearingBuilder()
      .withEvents([new HearingEventBuilder().build()])
      .build();

    expect(replayPlayback(threeStatements)).toEqual({
      cursor: 0,
      isPlaying: true,
      speed: 1,
      activePhase: 'opening',
    });
    expect(replayPlayback(single).isPlaying).toBe(false);
    expect(replayPlayback(silent)).toMatchObject({ cursor: -1, activePhase: 'opening' });
  });

  it('toggles between 1× (2.4 s per statement) and 2× (1.2 s)', () => {
    const fast = toggleSpeed(startPlayback(threeStatements));

    expect(fast.speed).toBe(2);
    expect(playbackStepMilliseconds(fast)).toBe(1200);
    expect(playbackStepMilliseconds(toggleSpeed(fast))).toBe(2400);
  });

  it('selects a statement and pauses', () => {
    const playing = { ...startPlayback(threeStatements), isPlaying: true };

    expect(selectStatement(playing, 1)).toMatchObject({ cursor: 1, isPlaying: false });
  });
});
