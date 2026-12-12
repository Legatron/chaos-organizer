// SSE-канал /stream — резервный способ получать новые сообщения.
const { streamEvents } = require('http-event-stream');
const { getAllMessages } = require('../store/messages');

const EVENT_NAME = 'message';

function toSseEvent(message) {
  return {
    event: EVENT_NAME,
    // id события — основа Last-Event-ID для догрузки.
    id: String(message.id),
    data: JSON.stringify(message),
  };
}

function setupSSE(app) {
  app.use(async (ctx, next) => {
    if (ctx.path !== '/stream') return next();

    // Библиотека пишет в res напрямую — Koa не должен отправлять ответ.
    ctx.respond = false;

    try {
      await streamEvents(ctx.req, ctx.res, {
        fetch: async (lastEventId) => {
          const lastId = Number.parseInt(lastEventId, 10);
          const fromId = Number.isFinite(lastId) ? lastId : 0;
          return getAllMessages()
            .filter((message) => message.id > fromId)
            .map(toSseEvent);
        },
        stream: (streamContext) => {
          const onNewMessage = (message) => {
            streamContext.sendEvent(toSseEvent(message));
          };
          app.on('new-message', onNewMessage);
          // Отписка при закрытии соединения.
          return () => app.off('new-message', onNewMessage);
        },
        onError: (error) => {
          console.error('SSE error:', error && error.message ? error.message : error);
        },
      });
    } catch (error) {
      console.error('SSE setup failed:', error && error.message ? error.message : error);
      if (!ctx.res.headersSent) ctx.res.statusCode = 500;
      ctx.res.end();
    }
  });
}

module.exports = { setupSSE };
