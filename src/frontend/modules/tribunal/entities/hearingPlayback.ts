import type {
  HearingPhase,
  TribunalHearing,
} from '@/frontend/modules/tribunal/entities/tribunalHearing.js';

export type PlaybackSpeed = 1 | 2;

/** Where the replay of a hearing stands; `cursor` is the index of the shown statement, -1 without any. */
export type HearingPlayback = {
  readonly cursor: number;
  readonly isPlaying: boolean;
  readonly speed: PlaybackSpeed;
  readonly activePhase: HearingPhase;
};

const NORMAL_STEP_MILLISECONDS = 2400;
const FAST_STEP_MILLISECONDS = 1200;

export function playbackStepMilliseconds(playback: HearingPlayback): number {
  return playback.speed === 2 ? FAST_STEP_MILLISECONDS : NORMAL_STEP_MILLISECONDS;
}

/** Opens on the last statement, paused. */
export function startPlayback(hearing: TribunalHearing | null): HearingPlayback {
  const eventCount = hearing?.events.length ?? 0;
  return {
    cursor: eventCount > 0 ? eventCount - 1 : -1,
    isPlaying: false,
    speed: 1,
    activePhase: hearing?.activePhase ?? 'opening',
  };
}

export function stepPlayback(
  playback: HearingPlayback,
  hearing: TribunalHearing | null,
  delta: number,
): HearingPlayback {
  const events = hearing?.events ?? [];
  if (events.length === 0) return { ...playback, cursor: -1, isPlaying: false };
  const nextCursor = Math.max(0, Math.min(events.length - 1, playback.cursor + delta));
  return {
    ...playback,
    cursor: nextCursor,
    activePhase: events[nextCursor].phase,
    isPlaying: nextCursor >= events.length - 1 ? false : playback.isPlaying,
  };
}

export function jumpToPhase(
  playback: HearingPlayback,
  hearing: TribunalHearing | null,
  phase: HearingPhase,
): HearingPlayback {
  const events = hearing?.events ?? [];
  const targetIndex = events.findIndex((event) => event.phase === phase);
  if (targetIndex === -1) return { ...playback, activePhase: phase, isPlaying: false };
  return { ...playback, cursor: targetIndex, activePhase: phase, isPlaying: false };
}

/** Pauses, or plays — from the first statement when the cursor sits on the last one. */
export function togglePlay(
  playback: HearingPlayback,
  hearing: TribunalHearing | null,
): HearingPlayback {
  const events = hearing?.events ?? [];
  if (events.length === 0) return { ...playback, isPlaying: false };
  const restart = !playback.isPlaying && playback.cursor >= events.length - 1;
  return {
    ...playback,
    cursor: restart ? 0 : Math.max(0, playback.cursor),
    activePhase: restart ? events[0].phase : playback.activePhase,
    isPlaying: !playback.isPlaying,
  };
}

/** Back to the first statement; plays when there is something to play through. */
export function replayPlayback(hearing: TribunalHearing | null): HearingPlayback {
  const events = hearing?.events ?? [];
  return {
    cursor: events.length > 0 ? 0 : -1,
    isPlaying: events.length > 1,
    speed: 1,
    activePhase: events[0]?.phase ?? 'opening',
  };
}

export function toggleSpeed(playback: HearingPlayback): HearingPlayback {
  return { ...playback, speed: playback.speed === 1 ? 2 : 1 };
}

export function selectStatement(playback: HearingPlayback, cursor: number): HearingPlayback {
  return { ...playback, cursor, isPlaying: false };
}
