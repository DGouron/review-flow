import type { SetupRunEvent } from '@/frontend/modules/setupWizard/entities/setupRunEvent.js';

export type AvatarState = 'idle' | 'working' | 'success' | 'error' | 'listening' | 'celebrating';

export type AvatarCapabilities = {
  readonly canvasSupported: boolean;
  readonly reducedMotion: boolean;
};

const AVATAR_STATE_BY_STATUS: Readonly<Record<SetupRunEvent['status'], AvatarState | null>> = {
  in_progress: 'working',
  warning: 'working',
  succeeded: 'success',
  skipped: 'success',
  blocked: 'error',
  awaiting_input: 'listening',
  completed: 'celebrating',
  info: null,
  resumed: null,
};

/** State of the latest event the avatar reacts to; `idle` before any. */
export function avatarStateOf(events: readonly SetupRunEvent[]): AvatarState {
  for (let index = events.length - 1; index >= 0; index -= 1) {
    const state = AVATAR_STATE_BY_STATUS[events[index].status];
    if (state !== null) return state;
  }
  return 'idle';
}

/** The animated avatar needs a 2D canvas and is replaced by the step list when motion is reduced. */
export function shouldUseAvatar(capabilities: AvatarCapabilities): boolean {
  return capabilities.canvasSupported && !capabilities.reducedMotion;
}
