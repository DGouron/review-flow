export type ConnectionMode = 'websocket' | 'polling' | 'offline';

export type LinkEvent =
  | 'socket-connecting'
  | 'socket-open'
  | 'socket-closed'
  | 'status-loaded'
  | 'status-failed';

export type ConnectionState = {
  readonly mode: ConnectionMode;
  readonly socketOpen: boolean;
};

export const INITIAL_CONNECTION_STATE: ConnectionState = { mode: 'polling', socketOpen: false };

/**
 * Legacy `updateConnectionStatus`: an open socket means live updates whatever the status poll says;
 * without it, the last status poll decides between polling and offline, and a socket attempt or
 * close falls back to polling.
 */
export function nextConnectionState(state: ConnectionState, event: LinkEvent): ConnectionState {
  switch (event) {
    case 'socket-open':
      return { mode: 'websocket', socketOpen: true };
    case 'socket-connecting':
    case 'socket-closed':
      return { mode: 'polling', socketOpen: false };
    case 'status-loaded':
      return state.socketOpen ? state : { ...state, mode: 'polling' };
    case 'status-failed':
      return state.socketOpen ? state : { ...state, mode: 'offline' };
  }
}
