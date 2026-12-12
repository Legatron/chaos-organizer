// Кнопка геолокации: координаты браузера округляются и уходят в ленту.
import { postMessage } from './api.js';

const COORDINATE_DECIMALS = 6;

function roundCoordinate(value) {
  // 6 знаков — как на сервере.
  return Number(Number(value).toFixed(COORDINATE_DECIMALS));
}

export function setupGeolocation() {
  const btn = document.getElementById('geo-btn');
  btn.addEventListener('click', () => {
    if (!navigator.geolocation) {
      alert('Геолокация недоступна');
      return;
    }
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const { latitude, longitude } = pos.coords;
        const result = await postMessage({
          type: 'geo',
          lat: roundCoordinate(latitude),
          lng: roundCoordinate(longitude),
        });
        if (result && result.error) {
          alert(`Не удалось отправить геолокацию: ${result.message || result.error}`);
        }
      },
      (err) => {
        alert('Не удалось получить геолокацию: ' + err.message);
      }
    );
  });
}
