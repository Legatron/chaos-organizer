// WebSocket с переподключением, heartbeat(ты тут?) и резервным SSE-каналом.
import { renderMessage } from './render.js';
import { fetchMessagesAfter, WS_URL } from './api.js';
import { connectSSE } from './sse.js';

let ws = null;
let reconnectTimer = null;
let sseConnection = null;
const RECONNECT_DELAY = 2000;
const HEARTBEAT_INTERVAL = 25000;
const HEARTBEAT_TIMEOUT = 70000;
let heartbeatTimer = null;
let lastPong = 0;
let syncing = false;

function getLastRenderedId() {
  const ids = [...document.querySelectorAll('#messages .message')]
    .map((node) => Number(node.dataset.id))
    .filter((id) => Number.isFinite(id));
  return ids.length ? Math.max(...ids) : 0;
}

async function syncMissedMessages(onMessage) {
  // WS не воспроизводит пропущенное — догружаем по after=<id>.
  if (syncing) return;
  syncing = true;
  try {
    let lastId = getLastRenderedId();
    for (let page = 0; page < 20; page++) {
      const missed = await fetchMessagesAfter(lastId, 200);
      if (!missed.length) break;
      missed.forEach((message) => onMessage(message));
      const maxId = Math.max(
        ...missed.map((message) => Number(message.id)).filter((id) => Number.isFinite(id))
      );
      if (!Number.isFinite(maxId) || maxId <= lastId) break;
      lastId = maxId;
      if (missed.length < 200) break;
    }
  } catch (e) {
    console.warn('Missed messages sync failed:', e);
  } finally {
    syncing = false;
  }
}

function stopHeartbeat() {
  if (heartbeatTimer) {
    clearInterval(heartbeatTimer);
    heartbeatTimer = null;
  }
}

function startHeartbeat(socket) {
  stopHeartbeat();
  lastPong = Date.now();
  heartbeatTimer = setInterval(() => {
    if (socket.readyState !== 1) {
      stopHeartbeat();
      return;
    }
    // Нет pong 70 секунд — считаем соединение мёртвым.
    if (Date.now() - lastPong > HEARTBEAT_TIMEOUT) {
      socket.close();
      return;
    }
    socket.send(JSON.stringify({ type: 'ping' }));
  }, HEARTBEAT_INTERVAL);
}

function startSSE(onMessage) {
  if (sseConnection) return;
  sseConnection = connectSSE(onMessage);
  window.__wsTransport = sseConnection ? 'sse' : 'none';
  void syncMissedMessages(onMessage);
}

function stopSSE() {
  if (sseConnection) {
    sseConnection.close();
    sseConnection = null;
  }
}

function scheduleReconnect(onMessage) {
  clearTimeout(reconnectTimer);
  reconnectTimer = setTimeout(() => connectWS(onMessage), RECONNECT_DELAY);
}

// Новые сообщения прокручиваем к себе, историю — нет.
const showIncomingMessage = (message) => renderMessage(message, '', { focus: true });

export function connectWS(onMessage = showIncomingMessage) {
  if (ws && (ws.readyState === 0 || ws.readyState === 1)) return ws;

  try {
    ws = new WebSocket(WS_URL);
  } catch (e) {
    console.warn('WebSocket unavailable, switching to SSE:', e);
    startSSE(onMessage);
    scheduleReconnect(onMessage);
    return null;
  }

  window.__wsTransport = 'ws-connecting';

  ws.onopen = () => {
    stopSSE();
    window.__wsTransport = 'ws';
    startHeartbeat(ws);
    void syncMissedMessages(onMessage);
  };

  ws.onmessage = (event) => {
    try {
      const data = JSON.parse(event.data);
      lastPong = Date.now();
      if (data.type === 'new-message') onMessage(data.payload);
    } catch (e) {
      console.error('WS message parse error:', e);
    }
  };

  ws.onclose = () => {
    stopHeartbeat();
    // Пока WS недоступен, новые сообщения получаем через SSE.
    startSSE(onMessage);
    scheduleReconnect(onMessage);
  };

  ws.onerror = () => ws.close();

  return ws;
}
