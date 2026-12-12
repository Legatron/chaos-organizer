// Точка входа backend: CORS, JSON-парсер, SSE, REST-маршруты и WebSocket.
const Koa = require('koa');
const bodyParser = require('koa-bodyparser');
const cors = require('@koa/cors');
const { PORT } = require('./config');
const routes = require('./routes');
const { setupWebSocket } = require('./ws/websocket');
const { setupSSE } = require('./sse/stream');

const app = new Koa();
app.use(cors());

// 30 МБ: файл 20 МБ в base64 занимает примерно 27 МБ.
app.use(bodyParser({ jsonLimit: '30mb' }));
// SSE ставим до роутинга: он сам обрабатывает /stream.
setupSSE(app);
app.use(routes.routes()).use(routes.allowedMethods());

const server = app.listen(PORT, () => {
  console.log(`Chaos Organizer backend: http://localhost:${PORT}`);
});

const { broadcast } = setupWebSocket(server);

// Одно событие — две рассылки: WebSocket и SSE.
app.on('new-message', (message) => {
  broadcast({ type: 'new-message', payload: message });
});

module.exports = { app, server };
