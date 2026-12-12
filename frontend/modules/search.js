// Поиск по сообщениям с дебаунсом и защитой от гонки ответов.
import { searchMessages } from './api.js';
import { clearMessages, renderMessage } from './render.js';
import { setLazyEnabled } from './lazy-load.js';

export function setupSearch() {
  const input = document.getElementById('search-input');
  const typeSelect = document.getElementById('search-type');

  let timer = null;
  let searchSeq = 0;

  const runSearch = async () => {
    // Номер запроса: устаревший ответ не должен перерисовать ленту.
    const seq = ++searchSeq;
    const q = input.value.trim();
    const type = typeSelect ? typeSelect.value : '';

    clearMessages();

    // В режиме поиска старые страницы ленты не подмешиваем.
    setLazyEnabled(false);

    const results = await searchMessages(q, type || undefined);

    if (seq !== searchSeq) return;

    if (results.length === 0) {
      const container = document.getElementById('messages');
      const empty = document.createElement('div');
      empty.className = 'empty';
      empty.textContent = 'Ничего не найдено';
      container.appendChild(empty);
      return;
    }
    results.forEach((msg) => renderMessage(msg, q));
  };

  input.addEventListener('input', () => {
    clearTimeout(timer);
    timer = setTimeout(runSearch, 300);
  });

  if (typeSelect) {
    typeSelect.addEventListener('change', () => {
      clearTimeout(timer);
      runSearch();
    });
  }
}
