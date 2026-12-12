// Панель эмодзи: кнопки строятся DOM-API и вставляют символ в поле ввода.
import { el } from './dom.js';

const EMOJI = ['😀', '😂', '❤️', '👍', '🔥', '🎉', '😢', '😎', '🙏', '💡'];

export function setupEmoji() {
  const btn = document.getElementById('emoji-btn');
  const panel = document.getElementById('emoji-panel');
  const input = document.getElementById('message-input');

  if (!btn || !panel || !input) {
    console.error('Emoji: elements not found', { btn, panel, input });
    return;
  }

  panel.replaceChildren(
    ...EMOJI.map((emoji) =>
      el('button', { text: emoji, attrs: { type: 'button' } })
    )
  );

  btn.addEventListener('click', () => {
    panel.hidden = !panel.hidden;
  });

  panel.addEventListener('click', (e) => {
    const target = e.target.closest('button');
    if (target && panel.contains(target)) {
      input.value += target.textContent;
      input.focus();
    }
  });
}
