/**
 * Dashboard module — Pure Tribunal hearing playback & courtroom state machine (SPEC-242).
 */

export const HEARING_PHASES = ['opening', 'audit', 'contradiction', 'verdict'];

export function createPlaybackState(hearing) {
  const eventCount = hearing?.events?.length ?? 0;
  return {
    cursor: eventCount > 0 ? eventCount - 1 : -1,
    isPlaying: false,
    speed: 1,
    activePhase: hearing?.activePhase ?? 'opening',
  };
}

export function stepPlayback(playback, hearing, delta) {
  const events = hearing?.events ?? [];
  if (events.length === 0) return { ...playback, cursor: -1, isPlaying: false };
  const nextCursor = Math.max(0, Math.min(events.length - 1, playback.cursor + delta));
  const event = events[nextCursor];
  return {
    ...playback,
    cursor: nextCursor,
    activePhase: event?.phase ?? playback.activePhase,
    isPlaying: nextCursor >= events.length - 1 ? false : playback.isPlaying,
  };
}

export function jumpToPhase(playback, hearing, phase) {
  const events = hearing?.events ?? [];
  const targetIndex = events.findIndex((event) => event.phase === phase);
  if (targetIndex === -1) {
    return { ...playback, activePhase: phase, isPlaying: false };
  }
  return {
    ...playback,
    cursor: targetIndex,
    activePhase: phase,
    isPlaying: false,
  };
}

export function togglePlaybackPlay(playback, hearing) {
  const events = hearing?.events ?? [];
  if (events.length === 0) return { ...playback, isPlaying: false };
  const restart = !playback.isPlaying && playback.cursor >= events.length - 1;
  return {
    ...playback,
    cursor: restart ? 0 : Math.max(0, playback.cursor),
    activePhase: restart ? (events[0]?.phase ?? 'opening') : playback.activePhase,
    isPlaying: !playback.isPlaying,
  };
}

export function replayHearing(hearing) {
  const events = hearing?.events ?? [];
  return {
    cursor: events.length > 0 ? 0 : -1,
    isPlaying: events.length > 1,
    speed: 1,
    activePhase: events[0]?.phase ?? 'opening',
  };
}

export function togglePlaybackSpeed(playback) {
  return { ...playback, speed: playback.speed === 1 ? 2 : 1 };
}

export function buildCourtroomState(hearing, playback) {
  if (!hearing) {
    return {
      activePhase: 'opening',
      activeEvent: null,
      activeSpeaker: null,
      activeArcs: [],
      visibleEvents: [],
      eventIndex: 0,
      eventCount: 0,
    };
  }
  const events = hearing.events ?? [];
  const clampedCursor =
    events.length === 0
      ? -1
      : Math.max(0, Math.min(events.length - 1, playback?.cursor ?? events.length - 1));
  const activeEvent = clampedCursor >= 0 ? events[clampedCursor] : null;
  const activeSpeaker = activeEvent
    ? (hearing.roles.find((role) => role.role === activeEvent.sender) ?? null)
    : null;
  const activeArcs = activeEvent
    ? activeEvent.recipients.map((recipient) => ({
        from: activeEvent.sender,
        to: recipient,
        color: activeSpeaker?.persona.accentColor ?? '#f4a93d',
        tag: activeEvent.tag,
      }))
    : [];

  return {
    activePhase: activeEvent?.phase ?? playback?.activePhase ?? hearing.activePhase ?? 'opening',
    activeEvent,
    activeSpeaker,
    activeArcs,
    visibleEvents: clampedCursor >= 0 ? events.slice(0, clampedCursor + 1) : [],
    eventIndex: clampedCursor >= 0 ? clampedCursor + 1 : 0,
    eventCount: events.length,
    isPlaying: playback?.isPlaying === true,
    speed: playback?.speed ?? 1,
  };
}
