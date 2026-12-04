import { openBrowserSocket } from '@/frontend/shared/foundation/browserSocket.js';

class StubWebSocket extends EventTarget {
  static readonly OPEN = 1;
  static instances: StubWebSocket[] = [];
  readyState = 0;
  readonly sent: string[] = [];

  constructor(readonly url: string) {
    super();
    StubWebSocket.instances.push(this);
  }

  send(data: string): void {
    this.sent.push(data);
  }
}

describe('openBrowserSocket', () => {
  beforeEach(() => {
    StubWebSocket.instances = [];
    vi.stubGlobal('WebSocket', StubWebSocket);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('bridges the browser WebSocket events to the handlers', () => {
    const events: string[] = [];
    const socket = openBrowserSocket('ws://localhost:3000/ws', {
      onOpen: () => events.push('open'),
      onMessage: (data) => events.push(`message:${data}`),
      onClose: () => events.push('close'),
    });
    const browserSocket = StubWebSocket.instances[0];

    expect(socket.isOpen()).toBe(false);
    browserSocket.readyState = StubWebSocket.OPEN;
    browserSocket.dispatchEvent(new Event('open'));
    browserSocket.dispatchEvent(new MessageEvent('message', { data: '{"type":"state"}' }));
    browserSocket.dispatchEvent(new Event('close'));
    socket.send('{"type":"ping"}');

    expect(browserSocket.url).toBe('ws://localhost:3000/ws');
    expect(socket.isOpen()).toBe(true);
    expect(events).toEqual(['open', 'message:{"type":"state"}', 'close']);
    expect(browserSocket.sent).toEqual(['{"type":"ping"}']);
  });
});
