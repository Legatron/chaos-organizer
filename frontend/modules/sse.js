// Резервный SSE-канал: EventSource сам переподключается и шлёт Last-Event-ID.
import { SSE_URL } from './api.js';

export function connectSSE(onMessage) {
  if (typeof EventSource === 'undefined') return null;

  const source = new EventSource(SSE_URL);

  source.addEventListener('message', (event) => {
    try {
      const message = JSON.parse(event.data);
      onMessage(message);
    } catch (e) {
      console.error('SSE message parse error:', e);
    }
  });

  source.onopen = () => {
    window.__sseOpen = true;
  };

  source.onerror = () => {
    window.__sseOpen = false;
    // При CLOSED авто-переподключение уже не поможет.
    if (source.readyState === EventSource.CLOSED) {
      console.warn('SSE stream closed');
    }
  };

  return {
    // Закрываем при возврате на WebSocket.
    close: () => {
      source.close();
      window.__sseOpen = false;
    },
    readyState: () => source.readyState,
  };
}
