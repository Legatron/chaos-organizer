// Модальное сообщение об ошибке в стиле окна пароля.
import { el } from './dom.js';

export function showMessage({ title = 'Сообщение', message = '', buttonText = 'OK' } = {}) {
  return new Promise((resolve) => {
    // Защита от повторного закрытия.
    let settled = false;

    const close = () => {
      if (settled) return;
      settled = true;
      document.removeEventListener('keydown', onKeyDown);
      overlay.remove();
      resolve();
    };

    const onKeyDown = (event) => {
      if (event.key === 'Enter' || event.key === 'Escape') {
        event.preventDefault();
        close();
      }
    };

    const titleNode = el('h3', { className: 'password-title', text: title });
    const messageNode = message ? el('p', { className: 'password-message', text: message }) : null;

    const dialog = el(
      'div',
      {
        className: 'password-dialog message-dialog',
        attrs: { role: 'alertdialog', 'aria-modal': 'true', 'aria-label': title },
      },
      titleNode,
      messageNode,
      el(
        'div',
        { className: 'password-actions' },
        el('button', {
          className: 'password-submit',
          text: buttonText,
          attrs: { type: 'button' },
          onClick: close,
        })
      )
    );

    const overlay = el('div', { className: 'password-overlay' }, dialog);
    overlay.addEventListener('mousedown', (event) => {
      if (event.target === overlay && event.button === 0) close();
    });

    document.body.appendChild(overlay);
    document.addEventListener('keydown', onKeyDown);
    dialog.querySelector('.password-submit').focus();
  });
}
