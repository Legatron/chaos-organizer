// Разбор координат: DMS (градусы/минуты/секунды) и десятичные градусы.
// Группы: градусы, минуты, необязательные секунды и полушарие.
const PART =
  '([+-]?\\d{1,3}(?:[.,]\\d+)?)\\s*°\\s*' +
  "(\\d{1,2}(?:[.,]\\d+)?)\\s*['′]\\s*" +
  '(?:(\\d{1,2}(?:[.,]\\d+)?)\\s*["″]\\s*)?' +
  '([NSEWnsew])?';

const DMS_PAIR_RE = new RegExp(`^\\s*${PART}\\s*[,;]?\\s*${PART}\\s*$`);

function parseNumber(value) {
  return Number(String(value).replace(',', '.'));
}

function parsePart(degreesRaw, minutesRaw, secondsRaw, hemisphere, axis) {
  const degreesSigned = parseNumber(degreesRaw);
  const minutes = parseNumber(minutesRaw || '0');
  const seconds = parseNumber(secondsRaw || '0');

  if (![degreesSigned, minutes, seconds].every(Number.isFinite)) return null;
  if (minutes < 0 || minutes >= 60 || seconds < 0 || seconds >= 60) return null;

  let sign;
  // N/E — плюс, S/W — минус; без полушария знак берём из градусов.
  if (hemisphere) {
    const hemi = hemisphere.toUpperCase();
    const allowed = axis === 'lat' ? ['N', 'S'] : ['E', 'W'];
    if (!allowed.includes(hemi)) return null;
    sign = hemi === allowed[0] ? 1 : -1;
  } else {
    sign = degreesSigned < 0 ? -1 : 1;
  }

  const value = (Math.abs(degreesSigned) + minutes / 60 + seconds / 3600) * sign;
  const limit = axis === 'lat' ? 90 : 180;
  if (!Number.isFinite(value) || Math.abs(value) > limit) return null;

  // 6 знаков — как на сервере.
  return Number(value.toFixed(6));
}

export function parseDmsCoordinates(text) {
  const match = String(text ?? '')
    .trim()
    .match(DMS_PAIR_RE);
  if (!match) return null;

  const [, latDeg, latMin, latSec, latHemi, lngDeg, lngMin, lngSec, lngHemi] = match;
  const lat = parsePart(latDeg, latMin, latSec, latHemi, 'lat');
  const lng = parsePart(lngDeg, lngMin, lngSec, lngHemi, 'lng');
  if (lat == null || lng == null) return null;

  return { lat, lng };
}

// Десятичный формат требует точку и дробную часть: 55.11, 36.60.
const DECIMAL_LAT = '([+-]?\\d{1,3}\\.\\d+)\\s*°?\\s*([NSns])?';
const DECIMAL_LNG = '([+-]?\\d{1,3}\\.\\d+)\\s*°?\\s*([EWew])?';
const DECIMAL_PAIR_RE = new RegExp(`^\\s*${DECIMAL_LAT}\\s*[,;]\\s*${DECIMAL_LNG}\\s*$`);

function parseDecimalPart(raw, hemisphere, axis) {
  const parsed = Number(raw);
  if (!Number.isFinite(parsed)) return null;

  let sign = parsed < 0 ? -1 : 1;
  if (hemisphere) {
    const hemi = hemisphere.toUpperCase();
    const allowed = axis === 'lat' ? ['N', 'S'] : ['E', 'W'];
    if (!allowed.includes(hemi)) return null;
    sign = hemi === allowed[0] ? 1 : -1;
  }

  const value = Math.abs(parsed) * sign;
  const limit = axis === 'lat' ? 90 : 180;
  if (Math.abs(value) > limit) return null;
  return Number(value.toFixed(6));
}

export function parseDecimalCoordinates(text) {
  const match = String(text ?? '')
    .trim()
    .match(DECIMAL_PAIR_RE);
  if (!match) return null;

  const [, latRaw, latHemi, lngRaw, lngHemi] = match;
  const lat = parseDecimalPart(latRaw, latHemi, 'lat');
  const lng = parseDecimalPart(lngRaw, lngHemi, 'lng');
  if (lat == null || lng == null) return null;

  return { lat, lng };
}

export function parseCoordinates(text) {
  return parseDmsCoordinates(text) || parseDecimalCoordinates(text);
}
