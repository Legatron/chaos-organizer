// REST-маршруты сообщений: история, поиск, создание и валидация координат.
const Router = require('koa-router');
const { addMessage, getMessages, getMessagesAfter, searchMessages } = require('../store/messages');

const router = new Router();

router.get('/messages', (ctx) => {
  // after=<id> — досылка пропущенного после переподключения клиента.
  if (ctx.query.after !== undefined) {
    const after = parseInt(ctx.query.after, 10) || 0;
    const limit = parseInt(ctx.query.limit, 10) || 200;
    ctx.body = getMessagesAfter(after, limit);
    return;
  }
  const offset = parseInt(ctx.query.offset, 10) || 0;
  const limit = parseInt(ctx.query.limit, 10) || 10;
  ctx.body = getMessages(offset, limit);
});

router.get('/messages/search', (ctx) => {
  const q = ctx.query.q || '';
  const type = ctx.query.type || undefined;
  ctx.body = searchMessages(q, type);
});

const LAT_RANGE = [-90, 90];
const LNG_RANGE = [-180, 180];
const COORDINATE_DECIMALS = 6;

// Округляем до 6 знаков, чтобы убрать хвосты float.
function roundCoordinate(value) {
  return Number(value.toFixed(COORDINATE_DECIMALS));
}

function parseCoordinate(value) {
  if (typeof value === 'number') return value;
  if (typeof value === 'string' && value.trim() !== '') return Number(value);
  return NaN;
}

function validateCoordinates(lat, lng) {
  const invalid = [];
  const parsedLat = parseCoordinate(lat);
  const parsedLng = parseCoordinate(lng);

  const roundedLat = Number.isFinite(parsedLat) ? roundCoordinate(parsedLat) : NaN;
  const roundedLng = Number.isFinite(parsedLng) ? roundCoordinate(parsedLng) : NaN;

  // Диапазон проверяем после округления: 90.0000004 → 90.
  if (!Number.isFinite(roundedLat) || roundedLat < LAT_RANGE[0] || roundedLat > LAT_RANGE[1]) {
    invalid.push('lat');
  }
  if (!Number.isFinite(roundedLng) || roundedLng < LNG_RANGE[0] || roundedLng > LNG_RANGE[1]) {
    invalid.push('lng');
  }

  if (invalid.length) return { ok: false, invalid };
  return { ok: true, lat: roundedLat, lng: roundedLng };
}

router.post('/messages', (ctx) => {
  const { type, text, fileId, fileName, mime, lat, lng, encrypted } = ctx.request.body || {};

  const hasCoordinates = type === 'geo' || lat !== undefined || lng !== undefined;
  let coordinates;
  if (hasCoordinates) {
    coordinates = validateCoordinates(lat, lng);
    if (!coordinates.ok) {
      ctx.status = 400;
      // Возвращаем присланные значения, чтобы клиент показал, что не так.
      ctx.body = {
        error: 'invalid coordinates',
        message: 'Координаты должны быть числами: lat от -90 до 90, lng от -180 до 180.',
        invalid: coordinates.invalid,
        lat: lat === undefined ? null : lat,
        lng: lng === undefined ? null : lng,
      };
      return;
    }
  }

  const message = addMessage({
    type,
    text,
    fileId,
    fileName,
    mime,
    ...(coordinates ? { lat: coordinates.lat, lng: coordinates.lng } : {}),
    encrypted: encrypted === true ? true : undefined,
  });
  // Событие слушают WebSocket и SSE.
  ctx.app.emit('new-message', message);
  ctx.body = message;
});

module.exports = router;
