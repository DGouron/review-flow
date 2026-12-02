import type {
  RealtimeConnectionState,
  RealtimeMessage,
} from '@/frontend/shared/foundation/realtimeClient.js';
import type {
  RealtimeSocket,
  SocketHandlers,
} from '@/frontend/shared/foundation/webSocketRealtimeClient.js';
import { WebSocketRealtimeClient } from '@/frontend/shared/foundation/webSocketRealtimeClient.js';
import { ManualScheduler } from '@/tests/stubs/frontend/manualScheduler.stub.js';

class FakeSocket implements RealtimeSocket {
  open = false;
  readonly sent: string[] = [];

  constructor(readonly handlers: SocketHandlers) {}

  isOpen(): boolean {
    return this.open;
  }

  send(data: string): void {
    this.sent.push(data);
  }

  acceptConnection(): void {
    this.open = true;
    this.handlers.onOpen();
  }

  dropConnection(): void {
    this.open = false;
    this.handlers.onClose();
  }

  receive(data: string): void {
    this.handlers.onMessage(data);
  }
}

class FakeSocketServer {
  readonly sockets: FakeSocket[] = [];
  readonly urls: string[] = [];
  refuseCreation = false;

  readonly openSocket = (url: string, handlers: SocketHandlers): RealtimeSocket => {
    if (this.refuseCreation) throw new Error('WebSocket creation failed');
    const socket = new FakeSocket(handlers);
    this.urls.push(url);
    this.sockets.push(socket);
    return socket;
  };

  latest(): FakeSocket {
    const socket = this.sockets.at(-1);
    if (!socket) throw new Error('no socket opened');
    return socket;
  }
}

function connectedClient() {
  const server = new FakeSocketServer();
  const scheduler = new ManualScheduler();
  const client = new WebSocketRealtimeClient({
    url: 'ws://localhost:3000/ws',
    openSocket: server.openSocket,
    scheduler,
  });
  const states: RealtimeConnectionState[] = [];
  client.onConnectionChange((state) => states.push(state));
  return { server, scheduler, client, states };
}

describe('WebSocketRealtimeClient', () => {
  it('opens the socket on the configured url and reports the connection', () => {
    const { server, client, states } = connectedClient();

    client.connect();
    server.latest().acceptConnection();

    expect(server.urls).toEqual(['ws://localhost:3000/ws']);
    expect(states).toEqual(['connecting', 'open']);
  });

  it('ignores connect while the socket is open', () => {
    const { server, client } = connectedClient();
    client.connect();
    server.latest().acceptConnection();

    client.connect();

    expect(server.sockets).toHaveLength(1);
  });

  it('dispatches each json message to the subscribers of its type only', () => {
    const { server, client } = connectedClient();
    const stateMessages: RealtimeMessage[] = [];
    const logMessages: RealtimeMessage[] = [];
    client.subscribe('state', (message) => stateMessages.push(message));
    client.subscribe('log', (message) => logMessages.push(message));
    client.connect();

    server.latest().receive('{"type":"state","activeReviews":[]}');

    expect(stateMessages).toEqual([{ type: 'state', activeReviews: [] }]);
    expect(logMessages).toEqual([]);
  });

  it('ignores unparsable and untyped messages', () => {
    const { server, client } = connectedClient();
    const received: RealtimeMessage[] = [];
    client.subscribe('state', (message) => received.push(message));
    client.connect();

    server.latest().receive('not json');
    server.latest().receive('{"activeReviews":[]}');
    server.latest().receive('"state"');

    expect(received).toEqual([]);
  });

  it('stops notifying an unsubscribed listener', () => {
    const { server, client } = connectedClient();
    const received: RealtimeMessage[] = [];
    const unsubscribe = client.subscribe('state', (message) => received.push(message));
    client.connect();

    unsubscribe();
    server.latest().receive('{"type":"state"}');

    expect(received).toEqual([]);
  });

  it('reconnects 3 s after each close', () => {
    const { server, scheduler, client, states } = connectedClient();
    client.connect();

    for (let close = 0; close < 3; close += 1) {
      server.latest().acceptConnection();
      server.latest().dropConnection();
      scheduler.advanceBy(2999);
      const socketsBeforeDelay = server.sockets.length;
      scheduler.advanceBy(1);
      expect(server.sockets.length).toBe(socketsBeforeDelay + 1);
    }

    expect(states.slice(0, 4)).toEqual(['connecting', 'open', 'closed', 'connecting']);
  });

  it('gives up after 10 reconnections without a successful open', () => {
    const { server, scheduler, client } = connectedClient();
    client.connect();

    for (let close = 0; close < 11; close += 1) {
      server.latest().dropConnection();
      scheduler.advanceBy(3000);
    }

    expect(server.sockets).toHaveLength(11);
  });

  it('resets the reconnection budget when a socket opens', () => {
    const { server, scheduler, client } = connectedClient();
    client.connect();
    for (let close = 0; close < 10; close += 1) {
      server.latest().dropConnection();
      scheduler.advanceBy(3000);
    }

    server.latest().acceptConnection();
    server.latest().dropConnection();
    scheduler.advanceBy(3000);

    expect(server.sockets).toHaveLength(12);
  });

  it('sends a ping every 30 s while open', () => {
    const { server, scheduler, client } = connectedClient();
    client.connect();
    server.latest().acceptConnection();

    scheduler.advanceBy(60000);

    expect(server.latest().sent).toEqual(['{"type":"ping"}', '{"type":"ping"}']);
  });

  it('sends no ping while the socket is not open', () => {
    const { server, scheduler, client } = connectedClient();
    client.connect();

    scheduler.advanceBy(60000);

    expect(server.latest().sent).toEqual([]);
  });

  it('reports a closed connection and never retries when the socket cannot be created', () => {
    const { server, scheduler, client, states } = connectedClient();
    server.refuseCreation = true;

    client.connect();
    scheduler.advanceBy(60000);

    expect(states).toEqual(['connecting', 'closed']);
    expect(server.sockets).toHaveLength(0);
  });

  it('stops reporting connection changes to a removed listener', () => {
    const { server, client } = connectedClient();
    const states: RealtimeConnectionState[] = [];
    const stopListening = client.onConnectionChange((state) => states.push(state));

    stopListening();
    client.connect();
    server.latest().acceptConnection();

    expect(states).toEqual([]);
  });
});
