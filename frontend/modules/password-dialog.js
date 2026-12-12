// Модальное окно пароля: звёздочки и глазок для показа символов.
import { el } from './dom.js';

const EYE_OPEN = '👁';
const EYE_CLOSED = '🙈';

export function askPassword({ title = 'Введите пароль', message = '' } = {}) {
  return new Promise((resolve) => {
    let password = '';
    let revealed = false;
    let settled = false;
    // Реальный пароль храним отдельно от строки звёздочек.

    const input = el('input', {
      className: 'password-input',
      attrs: {
        type: 'text',
        autocomplete: 'off',
        autocapitalize: 'off',
        spellcheck: 'false',
        'aria-label': title,
      },
    });

    const renderMasked = () => {
      input.value = '*'.repeat(password.length);
      input.setSelectionRange(input.value.length, input.value.length);
    };

    const renderRevealed = () => {
      input.value = password;
      input.setSelectionRange(password.length, password.length);
    };

    const eye = el('button', {
      className: 'password-eye',
      text: EYE_OPEN,
      attrs: { type: 'button', title: 'Показать пароль', 'aria-label': 'Показать пароль' },
      onClick: () => {
        revealed = !revealed;
        if (revealed) renderRevealed();
        else renderMasked();
        eye.textContent = revealed ? EYE_CLOSED : EYE_OPEN;
        eye.setAttribute('title', revealed ? 'Скрыть пароль' : 'Показать пароль');
        eye.setAttribute('aria-label', revealed ? 'Скрыть пароль' : 'Показать пароль');
        input.focus();
        input.setSelectionRange(input.value.length, input.value.length);
      },
    });

    const cancel = () => {
      if (settled) return;
      settled = true;
      overlay.remove();
      resolve(null);
    };

    const submit = () => {
      if (settled) return;
      settled = true;
      overlay.remove();
      resolve(password);
    };

    input.addEventListener('keydown', (event) => {
      // В режиме звёздочек ввод обрабатываем вручную.
      if (event.key === 'Enter') {
        event.preventDefault();
        submit();
        return;
      }
      if (event.key === 'Escape') {
        event.preventDefault();
        cancel();
        return;
      }
      if (revealed) return;
      if (event.ctrlKey || event.metaKey || event.altKey) return;

      if (event.key === 'Backspace' || event.key === 'Delete') {
        event.preventDefault();
        password = password.slice(0, -1);
        renderMasked();
        return;
      }

      if (event.key.length === 1) {
        event.preventDefault();
        password += event.key;
        renderMasked();
        return;
      }

      if (['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) {
        event.preventDefault();
        input.setSelectionRange(input.value.length, input.value.length);
      }
    });

    input.addEventListener('input', () => {
      if (revealed) password = input.value;
    });

    input.addEventListener('paste', (event) => {
      if (revealed) return;
      event.preventDefault();
      const pasted = (event.clipboardData && event.clipboardData.getData('text')) || '';
      password += pasted.replace(/[\r\n]/g, '');
      renderMasked();
    });

    input.addEventListener('click', () => {
      if (!revealed) input.setSelectionRange(input.value.length, input.value.length);
    });

    const titleNode = el('h3', { className: 'password-title', text: title });
    const messageNode = message ? el('p', { className: 'password-message', text: message }) : null;

    const dialog = el(
      'div',
      { className: 'password-dialog', attrs: { role: 'dialog', 'aria-modal': 'true', 'aria-label': title } },
      titleNode,
      messageNode,
      el('div', { className: 'password-field' }, input, eye),
      el(
        'div',
        { className: 'password-actions' },
        el('button', {
          className: 'password-cancel',
          text: 'Отмена',
          attrs: { type: 'button' },
          onClick: cancel,
        }),
        el('button', {
          className: 'password-submit',
          text: 'OK',
          attrs: { type: 'button' },
          onClick: submit,
        })
      )
    );

    const overlay = el('div', { className: 'password-overlay' }, dialog);
    overlay.addEventListener('mousedown', (event) => {
      if (event.target === overlay && event.button === 0) cancel();
    });

    document.body.appendChild(overlay);
    input.focus();
    renderMasked();
  });
}
