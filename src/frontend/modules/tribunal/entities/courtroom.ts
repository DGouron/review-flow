import type { HearingPlayback } from '@/frontend/modules/tribunal/entities/hearingPlayback.js';
import type {
  HearingEvent,
  HearingEventTag,
  HearingPhase,
  TribunalHearing,
  TribunalRole,
  TribunalRoleSnapshot,
} from '@/frontend/modules/tribunal/entities/tribunalHearing.js';
import { roleOf } from '@/frontend/modules/tribunal/entities/tribunalHearing.js';

const DEFAULT_ARC_COLOR = '#f4a93d';

/** A statement travelling from its speaker to one recipient, in the speaker's color. */
export type MessageArc = {
  readonly from: TribunalRole;
  readonly to: TribunalRole;
  readonly color: string;
  readonly tag: HearingEventTag;
};

/** What the courtroom shows for a hearing at the playback cursor. */
export type Courtroom = {
  readonly activePhase: HearingPhase;
  readonly activeEvent: HearingEvent | null;
  readonly activeSpeaker: TribunalRoleSnapshot | null;
  readonly activeArcs: readonly MessageArc[];
  readonly visibleEvents: readonly HearingEvent[];
  /** 1-based position of the shown statement, 0 without any. */
  readonly eventIndex: number;
  readonly eventCount: number;
  readonly isPlaying: boolean;
  readonly speed: number;
};

function clampedCursorOf(events: readonly HearingEvent[], playback: HearingPlayback): number {
  if (events.length === 0) return -1;
  return Math.max(0, Math.min(events.length - 1, playback.cursor));
}

export function courtroomOf(hearing: TribunalHearing | null, playback: HearingPlayback): Courtroom {
  if (!hearing) {
    return {
      activePhase: 'opening',
      activeEvent: null,
      activeSpeaker: null,
      activeArcs: [],
      visibleEvents: [],
      eventIndex: 0,
      eventCount: 0,
      isPlaying: playback.isPlaying,
      speed: playback.speed,
    };
  }
  const events = hearing.events;
  const cursor = clampedCursorOf(events, playback);
  const activeEvent = cursor >= 0 ? events[cursor] : null;
  const activeSpeaker = activeEvent ? roleOf(hearing, activeEvent.sender) : null;
  const activeArcs = activeEvent
    ? activeEvent.recipients.map((recipient) => ({
        from: activeEvent.sender,
        to: recipient,
        color: activeSpeaker?.persona.accentColor ?? DEFAULT_ARC_COLOR,
        tag: activeEvent.tag,
      }))
    : [];
  return {
    activePhase: activeEvent?.phase ?? playback.activePhase,
    activeEvent,
    activeSpeaker,
    activeArcs,
    visibleEvents: cursor >= 0 ? events.slice(0, cursor + 1) : [],
    eventIndex: cursor >= 0 ? cursor + 1 : 0,
    eventCount: events.length,
    isPlaying: playback.isPlaying,
    speed: playback.speed,
  };
}
