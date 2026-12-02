import type { SocketOpener } from '@/frontend/shared/foundation/webSocketRealtimeClient.js';

export const openBrowserSocket: SocketOpener = (url, handlers) => {
  const socket = new WebSocket(url);
  socket.addEventListener('open', () => handlers.onOpen());
  socket.addEventListener('message', (event) => handlers.onMessage(String(event.data)));
  socket.addEventListener('close', () => handlers.onClose());
  return {
    isOpen: () => socket.readyState === WebSocket.OPEN,
    send: (data) => socket.send(data),
  };
};
