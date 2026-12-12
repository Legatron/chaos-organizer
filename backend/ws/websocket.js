// WebSocket-сервер /ws: рассылка новых сообщений и ping/pong.
const { WebSocketServer } = require('ws');

function setupWebSocket(server) {
  const wss = new WebSocketServer({ server, path: '/ws' });

  function broadcast(data) {
    const msg = JSON.stringify(data);
    wss.clients.forEach((client) => {
      // Только открытым клиентам (readyState === OPEN).
      if (client.readyState === 1) client.send(msg);
    });
  }

  wss.on('connection', (socket) => {
    socket.on('message', (raw) => {
      try {
        const data = JSON.parse(raw);
        // ping нужен клиенту для проверки живости канала.
        if (data.type === 'ping') {
          socket.send(JSON.stringify({ type: 'pong' }));
        }
      } catch (e) {
        console.error('WS parse error:', e.message);
      }
    });
  });

  return { wss, broadcast };
}

module.exports = { setupWebSocket };
