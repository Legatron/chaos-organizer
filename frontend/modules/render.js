// Отрисовка сообщений всех типов, подсветка поиска и прокрутка к новым.
import { fileUrl, inlineFileUrl, fetchFileBytes } from './api.js';
import { decryptText, decryptFileBytes } from './crypto.js';
import { el, link, linkifyFragment } from './dom.js';
import { askPassword } from './password-dialog.js';
import { showMessage } from './message-dialog.js';

const IMAGE_MIME_RE = /^image\//i;
const VIDEO_MIME_RE = /^video\//i;
const AUDIO_MIME_RE = /^audio\//i;

const SVG_NS = 'http://www.w3.org/2000/svg';

export function highlight(text, query) {
  const frag = document.createDocumentFragment();
  const source = String(text ?? '');
  const q = String(query ?? '').trim();

  if (!q) {
    frag.appendChild(document.createTextNode(source));
    return frag;
  }

  const lowerSource = source.toLowerCase();
  const lowerQuery = q.toLowerCase();
  let position = 0;
  let found = lowerSource.indexOf(lowerQuery);

  while (found !== -1) {
    if (found > position) {
      frag.appendChild(document.createTextNode(source.slice(position, found)));
    }
    frag.appendChild(el('mark', { text: source.slice(found, found + q.length) }));
    position = found + q.length;
    found = lowerSource.indexOf(lowerQuery, position);
  }

  if (position < source.length) {
    frag.appendChild(document.createTextNode(source.slice(position)));
  }
  return frag;
}

function buildInlineMedia(fileId, name, mime) {
  const src = inlineFileUrl(fileId);

  if (IMAGE_MIME_RE.test(mime)) {
    const img = el('img', {
      className: 'media-preview media-image',
      attrs: { alt: name, title: 'Открыть изображение полностью' },
      props: { loading: 'lazy', decoding: 'async' },
    });
    img.src = src;

    const a = el('a', { className: 'media-link' }, img);
    a.href = src;
    a.target = '_blank';
    a.rel = 'noopener';
    return a;
  }

  if (VIDEO_MIME_RE.test(mime)) {
    const video = el('video', {
      className: 'media-preview media-video',
      props: { controls: true, preload: 'metadata', playsInline: true },
    });
    video.src = src;
    return video;
  }

  if (AUDIO_MIME_RE.test(mime)) {
    const audio = el('audio', {
      className: 'media-preview media-audio',
      props: { controls: true, preload: 'metadata' },
    });
    audio.src = src;
    return audio;
  }

  return null;
}

function toDms(value, positive, negative) {
  const num = Number(value);
  if (!Number.isFinite(num)) return '';

  const abs = Math.abs(num);
  let degrees = Math.floor(abs);
  let minutes = Math.floor((abs - degrees) * 60);
  let seconds = Math.round(((abs - degrees) * 60 - minutes) * 60 * 10) / 10;

  if (seconds >= 60) {
    // Округление секунд может дать 60 — переносим.
    seconds = 0;
    minutes += 1;
  }
  if (minutes >= 60) {
    minutes = 0;
    degrees += 1;
  }

  const hemisphere = num >= 0 ? positive : negative;
  return `${degrees}°${minutes}′${seconds.toFixed(1)}″ ${hemisphere}`;
}

function formatDms(lat, lng) {
  const latDms = toDms(lat, 'N', 'S');
  const lngDms = toDms(lng, 'E', 'W');
  if (!latDms || !lngDms) return '';
  return `${latDms}, ${lngDms}`;
}

function buildCryptoElement(msg, query) {
  const enc = msg.text || '';
  // В ленте показываем только начало шифротекста.
  const preview = enc.length > 40 ? enc.slice(0, 40) + '…' : enc;

  const plain = el('div', { className: 'crypto-plain', hidden: true });
  const btn = el('button', {
    className: 'crypto-btn',
    text: '🔓 Расшифровать',
    attrs: { type: 'button', 'data-action': 'decrypt' },
    onClick: async () => {
      if (!plain.hidden) {
        plain.hidden = true;
        btn.textContent = '🔓 Расшифровать';
        return;
      }

      const password = await askPassword({
        title: 'Расшифровка сообщения',
        message: 'Введите пароль, которым зашифровано сообщение.',
      });
      if (!password) return;

      const decrypted = decryptText(enc, password);

      if (!decrypted) {
        await showMessage({
          title: 'Не удалось расшифровать',
          message: 'Неверный пароль или повреждённое сообщение. Попробуйте ещё раз.',
        });
        return;
      }

      plain.textContent = decrypted;
      plain.hidden = false;
      btn.textContent = '🔒 Скрыть';
    },
  });

  return el(
    'div',
    { className: 'message message-crypto', dataset: { id: msg.id } },
    el(
      'div',
      { className: 'crypto-row' },
      el('span', { className: 'crypto-lock', text: '🔒' }),
      el('code', { className: 'crypto-text' }, highlight(preview, query)),
      btn
    ),
    plain
  );
}

function renderDecryptedFile(container, msg, objectUrl) {
  const mime = String(msg.mime || '').toLowerCase();
  const children = [];

  if (IMAGE_MIME_RE.test(mime)) {
    const img = el('img', {
      className: 'media-preview media-image',
      attrs: { alt: msg.fileName || 'файл' },
    });
    img.src = objectUrl;
    children.push(img);
  } else if (VIDEO_MIME_RE.test(mime)) {
    const video = el('video', {
      className: 'media-preview media-video',
      props: { controls: true },
    });
    video.src = objectUrl;
    children.push(video);
  } else if (AUDIO_MIME_RE.test(mime)) {
    const audio = el('audio', {
      className: 'media-preview media-audio',
      props: { controls: true },
    });
    audio.src = objectUrl;
    children.push(audio);
  }

  const download = link(objectUrl, '💾 Скачать расшифрованный файл', {
    className: 'decrypted-download',
    download: msg.fileName || 'file',
  });
  children.push(download);

  container.replaceChildren(...children);
}

function buildEncryptedFileElement(msg, query) {
  const name = msg.fileName || 'файл';
  const box = el('div', { className: 'crypto-plain crypto-file', hidden: true });
  let objectUrl = null;

  const btn = el('button', {
    className: 'crypto-btn',
    text: '🔓 Расшифровать файл',
    attrs: { type: 'button', 'data-action': 'decrypt-file' },
  });

  const hide = () => {
    // Освобождаем blob-URL, иначе память будет течь.
    if (objectUrl) {
      URL.revokeObjectURL(objectUrl);
      objectUrl = null;
    }
    box.replaceChildren();
    box.hidden = true;
    btn.textContent = '🔓 Расшифровать файл';
  };

  btn.addEventListener('click', async () => {
    if (!box.hidden) {
      hide();
      return;
    }

    const password = await askPassword({
      title: 'Расшифровка файла',
      message: 'Введите пароль, которым зашифрован файл.',
    });
    if (!password) return;

    btn.disabled = true;
    btn.textContent = 'Расшифровка…';
    try {
      const encrypted = await fetchFileBytes(msg.fileId);
      const bytes = decryptFileBytes(encrypted, password);

      if (!bytes) {
        await showMessage({
          title: 'Не удалось расшифровать файл',
          message: 'Неверный пароль или повреждённый файл. Попробуйте ещё раз.',
        });
        return;
      }

      objectUrl = URL.createObjectURL(
        new Blob([bytes], { type: msg.mime || 'application/octet-stream' })
      );
      renderDecryptedFile(box, msg, objectUrl);
      box.hidden = false;
      btn.textContent = '🔒 Скрыть';
    } catch (e) {
      console.error('File decryption failed:', e);
      await showMessage({
        title: 'Не удалось расшифровать файл',
        message: e.message || 'Неизвестная ошибка при расшифровке.',
      });
    } finally {
      btn.disabled = false;
      if (box.hidden) btn.textContent = '🔓 Расшифровать файл';
    }
  });

  return el(
    'div',
    { className: 'message message-crypto', dataset: { id: msg.id } },
    el(
      'div',
      { className: 'crypto-row' },
      el('span', { className: 'crypto-lock', text: '🔒' }),
      el('code', { className: 'crypto-text' }, highlight(name, query)),
      btn
    ),
    box
  );
}

function buildFileElement(msg, messageNode, query) {
  const name = msg.fileName || 'файл';
  const mime = String(msg.mime || '').toLowerCase();
  const media = buildInlineMedia(msg.fileId, name, mime);

  if (media) {
    messageNode.classList.add('message-file');
    messageNode.appendChild(media);
  }

  const fileLink = link(fileUrl(msg.fileId), '', { download: name });
  fileLink.replaceChildren(highlight(name, query));

  const caption = el(
    'div',
    { className: media ? 'media-caption' : 'file-row' },
    '📎 ',
    fileLink
  );
  messageNode.appendChild(caption);
}

function buildGeoIcon(size = 14) {
  const svg = document.createElementNS(SVG_NS, 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('width', String(size));
  svg.setAttribute('height', String(size));
  svg.setAttribute('class', 'geo-icon');
  svg.setAttribute('aria-hidden', 'true');
  svg.setAttribute('focusable', 'false');

  const ring = document.createElementNS(SVG_NS, 'circle');
  ring.setAttribute('cx', '12');
  ring.setAttribute('cy', '12');
  ring.setAttribute('r', '8');
  ring.setAttribute('fill', 'none');
  ring.setAttribute('stroke', 'currentColor');
  ring.setAttribute('stroke-width', '2');

  const dot = document.createElementNS(SVG_NS, 'circle');
  dot.setAttribute('cx', '12');
  dot.setAttribute('cy', '12');
  dot.setAttribute('r', '3.5');
  dot.setAttribute('fill', 'currentColor');

  const ticks = document.createElementNS(SVG_NS, 'path');
  ticks.setAttribute('d', 'M12 1.5v3M12 19.5v3M1.5 12h3M19.5 12h3');
  ticks.setAttribute('stroke', 'currentColor');
  ticks.setAttribute('stroke-width', '2');
  ticks.setAttribute('stroke-linecap', 'round');

  svg.appendChild(ring);
  svg.appendChild(dot);
  svg.appendChild(ticks);
  return svg;
}

function buildGeoElement(msg, messageNode, query) {
  const coords = `${msg.lat}, ${msg.lng}`;
  const dms = formatDms(msg.lat, msg.lng);

  const mapsLink = link(`https://maps.google.com/?q=${msg.lat},${msg.lng}`, '');
  mapsLink.replaceChildren(highlight(coords, query));

  messageNode.appendChild(buildGeoIcon(14));
  messageNode.appendChild(document.createTextNode(' '));
  messageNode.appendChild(mapsLink);

  if (dms) {
    messageNode.appendChild(document.createTextNode(' '));
    messageNode.appendChild(el('span', { className: 'geo-dms', text: `(${dms})` }));
  }
}

function formatMessageTime(timestamp) {
  const date = new Date(Number(timestamp));
  if (!Number.isFinite(date.getTime())) return '';

  const now = new Date();
  const time = date.toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' });
  if (date.toDateString() === now.toDateString()) return time;
  const day = date.toLocaleDateString('ru-RU', { day: '2-digit', month: '2-digit' });
  return `${day}, ${time}`;
}

function buildTimeElement(timestamp) {
  const date = new Date(Number(timestamp));
  if (!Number.isFinite(date.getTime())) return null;

  const full = date.toLocaleString('ru-RU');
  return el('time', {
    className: 'message-time',
    text: formatMessageTime(timestamp),
    attrs: { datetime: date.toISOString(), title: full },
  });
}

export function buildMessageElement(msg, query = '') {
  const q = String(query ?? '').trim();

  let messageNode;

  if (msg.type === 'crypto' && msg.text) {
    messageNode = buildCryptoElement(msg, q);
  } else if (msg.type === 'file' && msg.fileId && msg.encrypted) {
    messageNode = buildEncryptedFileElement(msg, q);
  } else {
    messageNode = el('div', { className: 'message', dataset: { id: msg.id } });

    if (msg.type === 'file' && msg.fileId) {
      buildFileElement(msg, messageNode, q);
    } else if (msg.type === 'geo' && msg.lat != null && msg.lng != null) {
      buildGeoElement(msg, messageNode, q);
    } else {
      messageNode.appendChild(linkifyFragment(msg.text || '', q));
    }
  }

  const timeNode = buildTimeElement(msg.timestamp);
  if (timeNode) messageNode.appendChild(timeNode);

  return messageNode;
}

function scrollToMessage(node) {
  const container = document.getElementById('messages');
  if (node === container.lastElementChild) {
    container.scrollTop = container.scrollHeight;
    return;
  }
  node.scrollIntoView({ block: 'end', inline: 'nearest' });
}

function focusMessage(node) {
  scrollToMessage(node);
  requestAnimationFrame(() => scrollToMessage(node));

  // Ждём загрузку медиа, иначе высота изменится и фокус уедет.
  node.querySelectorAll('img, video, audio').forEach((media) => {
    if (media.tagName === 'IMG') {
      if (!media.complete) media.addEventListener('load', () => scrollToMessage(node), { once: true });
    } else {
      media.addEventListener('loadedmetadata', () => scrollToMessage(node), { once: true });
    }
  });

  if (typeof ResizeObserver !== 'undefined') {
    const observer = new ResizeObserver(() => scrollToMessage(node));
    observer.observe(node);
    setTimeout(() => observer.disconnect(), 2000);
  }
}

export function focusLastMessage() {
  const container = document.getElementById('messages');
  const last = container.lastElementChild;
  if (!last) return;

  const scroll = () => scrollToMessage(last);
  scroll();
  requestAnimationFrame(scroll);

  container.querySelectorAll('img, video, audio').forEach((media) => {
    if (media.tagName === 'IMG') {
      if (!media.complete) media.addEventListener('load', scroll, { once: true });
    } else {
      media.addEventListener('loadedmetadata', scroll, { once: true });
    }
  });

  if (typeof ResizeObserver !== 'undefined') {
    const observer = new ResizeObserver(scroll);
    [...container.children].forEach((child) => observer.observe(child));
    setTimeout(() => observer.disconnect(), 3000);
  }
}

export function renderMessage(msg, query = '', options = {}) {
  const { focus = false } = options;
  const container = document.getElementById('messages');
  if (msg.id != null) {
    // Одно сообщение может прийти по WS и SSE — дубли отсекаем.
    const existing = container.querySelector(`.message[data-id="${msg.id}"]`);
    if (existing) {
      if (focus) focusMessage(existing);
      return;
    }
  }
  const node = buildMessageElement(msg, query);
  container.appendChild(node);
  if (focus) focusMessage(node);
  else container.scrollTop = container.scrollHeight;
}

export function prependMessages(messages, query = '') {
  const container = document.getElementById('messages');
  const frag = document.createDocumentFragment();
  messages.forEach((m) => frag.appendChild(buildMessageElement(m, query)));
  container.prepend(frag);
}

export function clearMessages() {
  document.getElementById('messages').replaceChildren();
}
