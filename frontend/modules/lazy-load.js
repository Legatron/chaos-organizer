// Ленивая загрузка истории: страницы по 10 и автодогрузка до заполнения экрана.
import { fetchMessages } from './api.js';
import { renderMessage, prependMessages, focusLastMessage } from './render.js';

const PAGE_SIZE = 10;
const MAX_FILL_PAGES = 50;

let offset = 0;
let loading = false;
let hasMore = true;
let lazyEnabled = true;

export function setLazyEnabled(enabled) {
  lazyEnabled = Boolean(enabled);
}

function canFillViewport() {
  // Если лента не прокручивается, скролл-события не будет — грузим заранее.
  const container = document.getElementById('messages');
  if (!container) return false;
  return lazyEnabled && hasMore && !loading && container.scrollHeight <= container.clientHeight + 1;
}

async function fillViewport() {
  let pages = 0;
  while (canFillViewport() && pages < MAX_FILL_PAGES) {
    const before = offset;
    await loadMore();
    if (offset === before) break;
    pages += 1;
  }
}

export async function loadInitial() {
  offset = 0;
  hasMore = true;
  lazyEnabled = true;
  const messages = await fetchMessages(0, PAGE_SIZE);
  offset = messages.length;
  hasMore = messages.length === PAGE_SIZE;
  messages.forEach((msg) => renderMessage(msg, ''));
  await fillViewport();
  // После автодогрузки возвращаемся к последнему сообщению.
  focusLastMessage();
  if (document.readyState !== 'complete') {
    window.addEventListener('load', focusLastMessage, { once: true });
  }
}

export async function loadMore() {
  if (loading || !hasMore) return;
  loading = true;
  try {
    const messages = await fetchMessages(offset, PAGE_SIZE);
    if (messages.length === 0) {
      hasMore = false;
    } else {
      offset += messages.length;
      if (messages.length < PAGE_SIZE) hasMore = false;
      const container = document.getElementById('messages');
      const prevHeight = container.scrollHeight;
      prependMessages(messages, '');
      // Компенсируем высоту, чтобы вставка сверху не сдвигала вид.
      container.scrollTop = container.scrollHeight - prevHeight;
    }
  } finally {
    loading = false;
  }
}

export function setupScroll() {
  const container = document.getElementById('messages');
  container.addEventListener('scroll', () => {
    if (lazyEnabled && container.scrollTop <= 0) loadMore();
  });

  let resizeTimer = null;
  window.addEventListener('resize', () => {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(() => {
      fillViewport();
    }, 200);
  });
}
