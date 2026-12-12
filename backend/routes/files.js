// Загрузка и выдача файлов: base64 → Buffer, лимит 20 МБ, inline/attachment.
const Router = require('koa-router');
const { addFile, getFile } = require('../store/files');

const router = new Router();

const MAX_FILE_SIZE = 20 * 1024 * 1024;

router.post('/files', async (ctx) => {
  const { name, mime, data } = ctx.request.body || {};

  if (!name || !data) {
    ctx.status = 400;
    ctx.body = { error: 'name and data required' };
    return;
  }

  // Лимит проверяем по реальному размеру после декодирования base64.
  const buffer = Buffer.from(data, 'base64');
  if (buffer.length > MAX_FILE_SIZE) {
    ctx.status = 413;
    ctx.body = {
      error: 'file too large',
      maxBytes: MAX_FILE_SIZE,
      actualBytes: buffer.length,
    };
    return;
  }

  ctx.body = addFile({
    name,
    mime: mime || 'application/octet-stream',
    buffer,
  });
});

// filename* по RFC 5987 — для корректных русских имён файлов.
function contentDisposition(type, name) {
  const fallback = String(name)
    .replace(/[^\x20-\x7e]/g, '_')
    .replace(/["\\]/g, '_');
  const encoded = encodeURIComponent(name).replace(
    /['()*]/g,
    (ch) => `%${ch.charCodeAt(0).toString(16).toUpperCase()}`
  );
  return `${type}; filename="${fallback}"; filename*=UTF-8''${encoded}`;
}

router.get('/files/:id', (ctx) => {
  const file = getFile(Number(ctx.params.id));
  if (!file) {
    ctx.status = 404;
    return;
  }

  // ?inline=1 — для <img>/<video>, иначе скачивание.
  const disposition = ctx.query.inline ? 'inline' : 'attachment';
  ctx.set('Content-Type', file.mime);
  ctx.set('Content-Disposition', contentDisposition(disposition, file.name));
  ctx.body = file.buffer;
});

module.exports = router;
