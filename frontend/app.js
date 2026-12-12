// Точка входа клиента: история, каналы реального времени и модули интерфейса.
import './styles.css';
import { connectWS } from './modules/ws.js';
import { loadInitial, setupScroll } from './modules/lazy-load.js';
import { setupUpload, setupEncryptedUpload } from './modules/upload.js';
import { setupSearch } from './modules/search.js';
import { setupGeolocation } from './modules/geolocation.js';
import { setupEmoji } from './modules/emoji.js';
import { setupCrypto } from './modules/crypto.js';
import { postMessage } from './modules/api.js';
import { parseCoordinates } from './modules/coordinates.js';

document.addEventListener('DOMContentLoaded', async () => {
  // Сначала история, затем подписка на новые сообщения.
  await loadInitial();
  setupScroll();
  connectWS();
  setupUpload();
  setupEncryptedUpload();
  setupSearch();
  setupGeolocation();
  setupEmoji();
  setupCrypto();

  document.getElementById('send-btn').addEventListener('click', sendCurrent);
  document.getElementById('message-input').addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && !e.ctrlKey && !e.shiftKey && !e.altKey && !e.metaKey) sendCurrent();
  });

  async function sendCurrent() {
    const input = document.getElementById('message-input');
    const text = input.value.trim();
    if (!text) return;

    // Если весь текст — координаты, отправляем гео и сохраняем исходный текст.
    const coordinates = parseCoordinates(text);
    if (coordinates) {
      await postMessage({ type: 'geo', lat: coordinates.lat, lng: coordinates.lng, text });
    } else {
      await postMessage({ type: 'text', text });
    }
    input.value = '';
  }
});
